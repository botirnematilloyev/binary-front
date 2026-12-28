"use client";

import { useCallback, useEffect, useState } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { ApiError, examsApi, type ExamOverviewDto } from "@binary/api";
import { useSession, withFreshToken } from "@binary/session";
import { Badge, Button, buttonClass, Panel } from "@binary/ui";
import { CertificatePanel } from "@/features/certificate";
import { Link, useRouter } from "@/i18n/navigation";
import { apiLangOf, type Locale } from "@/shared/i18n/locales";
import type { SyncedExam } from "../clock";
import { useExam } from "../exam-provider";
import { ExamTimer } from "./exam-bar";

type State =
	| { phase: "loading" }
	| { phase: "ready"; overview: ExamOverviewDto }
	| { phase: "missing" }
	| { phase: "error" };

const JUDGING_POLL_MS = 4_000;

/** Imtihon sahifasi: shartlar, boshlash, ketayotgan imtihon va natija. */
export function ExamView({ subject, subjectName }: { subject: string; subjectName: string }) {
	const t = useTranslations("exam");
	const { status: sessionStatus } = useSession();
	const { synced, status: examStatus } = useExam();
	const [state, setState] = useState<State>({ phase: "loading" });
	const running = synced !== null && synced.exam.subject === subject ? synced : null;
	const runningId = running?.exam.id;

	const load = useCallback(async () => {
		try {
			const overview = await withFreshToken((token) => examsApi.getOverview(subject, { token }));
			setState({ phase: "ready", overview });
		} catch (cause) {
			setState({ phase: cause instanceof ApiError && cause.status === 404 ? "missing" : "error" });
		}
	}, [subject]);

	// Imtihon tugaganda (`runningId` yo'qoladi) natija qayta olinadi.
	useEffect(() => {
		if (sessionStatus === "authenticated" && runningId === undefined) void load();
	}, [load, runningId, sessionStatus]);

	const overviewState = state.phase === "ready" ? state.overview.state : null;
	useEffect(() => {
		// `active` — vaqt mijozda bir lahza oldin tugagan bo'lishi mumkin.
		if (runningId !== undefined || (overviewState !== "judging" && overviewState !== "active")) return;
		const timer = setInterval(() => void load(), JUDGING_POLL_MS);
		return () => clearInterval(timer);
	}, [load, overviewState, runningId]);

	if (sessionStatus === "anonymous") {
		return (
			<Panel className="px-5 py-6">
				<p className="text-fg-secondary">{t("loginRequired")}</p>
				<a
					href={`/kirish?next=${encodeURIComponent(`/imtihon/${subject}`)}`}
					className={buttonClass({ className: "mt-4" })}
				>
					{t("login")}
				</a>
			</Panel>
		);
	}
	if (running !== null) return <Running synced={running} />;
	if (state.phase === "missing") {
		return (
			<Panel className="px-5 py-6">
				<p className="text-fg-secondary">{t("missing")}</p>
			</Panel>
		);
	}
	if (state.phase === "error") {
		return (
			<Panel className="px-5 py-6">
				<p className="text-fg-secondary">{t("loadError")}</p>
				<Button size="sm" variant="outline" className="mt-3" onClick={() => void load()}>
					{t("retry")}
				</Button>
			</Panel>
		);
	}
	if (state.phase === "loading" || examStatus === "loading") {
		return <Panel className="h-64 animate-pulse bg-surface-subtle" />;
	}
	return <Overview
			subject={subject}
			subjectName={subjectName}
			overview={state.overview}
			onChanged={() => void load()}
		/>;
}

function Overview({
	subject,
	subjectName,
	overview,
	onChanged,
}: {
	subject: string;
	subjectName: string;
	overview: ExamOverviewDto;
	onChanged: () => void;
}) {
	const t = useTranslations("exam");
	const format = useFormatter();
	const last = overview.last_exam;

	if (overview.state === "judging" || overview.state === "active") {
		return (
			<Panel className="px-5 py-6">
				<h2 className="text-lg font-bold">{t("timeUp")}</h2>
				<p className="mt-1 text-fg-secondary">{t("judging")}</p>
			</Panel>
		);
	}
	if (overview.state === "passed") {
		return (
			<div className="flex flex-col gap-5">
				<Panel className="border-success px-5 py-5">
					<h2 className="text-lg font-bold text-success">{t("passed")}</h2>
					<p className="mt-1 text-fg-secondary">
						{t("resultPassed", { solved: last?.solved ?? 0, total: overview.problem_count })}
					</p>
				</Panel>
				<CertificatePanel
					subject={subject}
					subjectName={subjectName}
					issued={overview.certificate}
					onChanged={onChanged}
				/>
			</div>
		);
	}

	const percent = overview.total === 0 ? 0 : Math.floor((overview.solved / overview.total) * 100);

	return (
		<div className="flex flex-col gap-5">
			{last?.status === "failed" && (
				<Panel className="px-5 py-4">
					<p className="font-semibold">
						{t("resultFailed", { solved: last.solved, required: last.required })}
					</p>
					{overview.retry_at !== null && (
						<p className="mt-1 text-fg-secondary">
							{t("retryAt", {
								date: format.dateTime(new Date(overview.retry_at * 1000), {
									day: "2-digit",
									month: "2-digit",
									year: "numeric",
									hour: "2-digit",
									minute: "2-digit",
								}),
							})}
						</p>
					)}
				</Panel>
			)}

			{overview.state === "locked" && (
				<Panel className="px-5 py-5">
					<p className="font-semibold">{t("lockedTitle")}</p>
					<div
						role="progressbar"
						aria-valuemin={0}
						aria-valuemax={overview.total}
						aria-valuenow={overview.solved}
						className="mt-3 h-2 overflow-hidden rounded-pill bg-surface-muted"
					>
						<div className="h-full bg-accent" style={{ width: `${percent}%` }} />
					</div>
					<p className="mt-2 text-sm text-fg-muted">
						{t("lockedProgress", { solved: overview.solved, total: overview.total })}
					</p>
					<Link
						href={{ pathname: "/yol-xaritasi", query: { fan: subject } }}
						className={buttonClass({ variant: "outline", size: "sm", className: "mt-4" })}
					>
						{t("toProblems")}
					</Link>
				</Panel>
			)}

			<Panel className="px-5 py-5">
				<h2 className="text-lg font-bold">{t("rulesTitle")}</h2>
				<ul className="mt-3 flex list-disc flex-col gap-2 pl-5 text-fg-secondary">
					<li>{t("rulePick", { count: overview.problem_count })}</li>
					<li>{t("ruleTime", { hours: overview.duration_sec / 3600 })}</li>
					<li>{t("rulePass", { required: overview.required })}</li>
					<li>{t("ruleNoStop")}</li>
					<li>{t("ruleOldCode")}</li>
					<li>{t("rulePaste")}</li>
					<li>{t("ruleRetry")}</li>
				</ul>
				{overview.state === "available" && <Start subject={subject} hours={overview.duration_sec / 3600} />}
			</Panel>
		</div>
	);
}

function Start({ subject, hours }: { subject: string; hours: number }) {
	const t = useTranslations("exam");
	const lang = apiLangOf(useLocale() as Locale);
	const { accept, refresh } = useExam();
	const [agreed, setAgreed] = useState(false);
	const [busy, setBusy] = useState(false);
	const [failed, setFailed] = useState(false);

	async function start() {
		setBusy(true);
		setFailed(false);
		try {
			accept(await withFreshToken((token) => examsApi.startExam(subject, lang, { token })));
		} catch {
			// Javob yo'lda yo'qolgan bo'lishi mumkin: boshlangan bo'lsa ochiladi.
			await refresh();
			setFailed(true);
			setBusy(false);
		}
	}

	return (
		<div className="mt-5 border-t border-border-default pt-5">
			<label className="flex cursor-pointer items-start gap-3">
				<input
					type="checkbox"
					checked={agreed}
					onChange={(event) => setAgreed(event.target.checked)}
					className="mt-1 size-4 accent-accent"
				/>
				<span className="font-semibold">{t("agree", { hours })}</span>
			</label>
			<Button size="lg" className="mt-4" disabled={!agreed || busy} onClick={() => void start()}>
				{t("start")}
			</Button>
			{failed && (
				<p role="alert" className="mt-3 text-sm text-danger">
					{t("actionError")}
				</p>
			)}
		</div>
	);
}

function Running({ synced }: { synced: SyncedExam }) {
	const t = useTranslations("exam");
	const lang = apiLangOf(useLocale() as Locale);
	const router = useRouter();
	const { accept, refresh } = useExam();
	const [busy, setBusy] = useState(false);
	const [failed, setFailed] = useState(false);
	const { exam } = synced;
	const enough = exam.solved >= exam.required;

	async function finish() {
		if (!window.confirm(t("finishConfirm"))) return;
		setBusy(true);
		setFailed(false);
		try {
			accept(await withFreshToken((token) => examsApi.finishExam(exam.id, lang, { token })));
			router.refresh();
		} catch {
			await refresh();
			setFailed(true);
			setBusy(false);
		}
	}

	return (
		<div className="flex flex-col gap-5">
			<Panel className="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4">
				<div>
					<p className="text-sm text-fg-muted">{t("timeLeft")}</p>
					<ExamTimer synced={synced} className="text-[28px] leading-tight" />
				</div>
				<div>
					<p className="text-sm text-fg-muted">{t("solved")}</p>
					<p className="font-mono text-[28px] leading-tight font-bold">
						{exam.solved}/{exam.problems.length}
					</p>
				</div>
				<p className="basis-full text-sm text-fg-secondary sm:ml-auto sm:basis-auto">
					{enough ? t("enough") : t("needMore", { left: exam.required - exam.solved })}
				</p>
				{enough && (
					<Button disabled={busy} onClick={() => void finish()}>
						{t("finish")}
					</Button>
				)}
			</Panel>
			{failed && (
				<p role="alert" className="text-sm text-danger">
					{t("actionError")}
				</p>
			)}

			<Panel>
				<ol>
					{exam.problems.map((problem) => (
						<li key={problem.id} className="border-b border-border-default last:border-0">
							<Link
								href={{
									pathname: "/imtihon/[subject]/[slug]",
									params: { subject: exam.subject, slug: problem.slug },
								}}
								className="flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-surface-hover"
							>
								<span className="w-6 text-right font-mono text-sm text-fg-subtle">{problem.ordinal}</span>
								<span className="min-w-0 flex-1 font-semibold">{problem.title}</span>
								{problem.solved ? (
									<Badge tone="success">{t("solved")}</Badge>
								) : (
									problem.attempts > 0 && (
										<span className="text-sm text-fg-muted">{t("attempts", { count: problem.attempts })}</span>
									)
								)}
							</Link>
						</li>
					))}
				</ol>
			</Panel>
		</div>
	);
}
