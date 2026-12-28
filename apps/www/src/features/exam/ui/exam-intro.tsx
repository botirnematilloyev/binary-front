"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { examsApi, type ExamDto, type ExamOverviewDto } from "@binary/api";
import { withFreshToken } from "@binary/session";
import { Button, buttonClass, Panel } from "@binary/ui";
import { SampleCertificate } from "@/features/certificate";
import { Link } from "@/i18n/navigation";
import { formatDateTime } from "@/shared/format";
import { apiLangOf, type Locale } from "@/shared/i18n/locales";
import { useExam } from "../exam-provider";
import { retryDays } from "../model";
import { SolvedMeter } from "./solved-meter";

/** Imtihondan oldin: holat, shartlar, boshlash va nima uchun topshirilishi. */
export function ExamIntro({
	subject,
	subjectName,
	overview,
}: {
	subject: string;
	subjectName: string;
	overview: ExamOverviewDto;
}) {
	const t = useTranslations("exam");
	const hours = overview.duration_sec / 3600;
	const days = retryDays(overview.retry_sec);
	const failed = overview.last_exam?.status === "failed";

	const rules = [
		{ title: t("ruleNoStop"), text: t("ruleNoStopText") },
		{ title: t("rulePaste"), text: t("rulePasteText") },
		{ title: t("ruleLeave"), text: t("ruleLeaveText") },
		{ title: t("ruleOldCode"), text: t("ruleOldCodeText") },
		{ title: t("ruleRetry"), text: days === null ? t("ruleRetrySoon") : t("ruleRetryText", { days }) },
	];

	return (
		<div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
			<div className="flex min-w-0 flex-col gap-5">
				{failed && <LastAttempt overview={overview} />}
				{overview.state === "locked" && <Locked subject={subject} overview={overview} />}

				<Panel className="px-5 py-5">
					<h2 className="text-lg font-bold">{t("rulesTitle")}</h2>
					<dl className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
						<Fact
							value={t("factProblemsValue", { count: overview.problem_count })}
							label={t("factProblems", { count: overview.problem_count })}
						/>
						<Fact value={t("factTimeValue", { hours })} label={t("factTime")} />
						<Fact value={t("factPassValue", { required: overview.required })} label={t("factPass")} />
					</dl>
					<ul className="mt-5 flex flex-col gap-3.5">
						{rules.map((rule) => (
							<li key={rule.title}>
								<p className="font-semibold">{rule.title}</p>
								<p className="text-[15px] text-fg-secondary">{rule.text}</p>
							</li>
						))}
					</ul>
					{overview.state === "available" && <Start subject={subject} hours={hours} />}
				</Panel>
			</div>

			<Panel className="p-4">
				<p className="mb-3 font-semibold">{t("reward")}</p>
				<SampleCertificate subjectName={subjectName} />
			</Panel>
		</div>
	);
}

function Fact({ value, label }: { value: string; label: string }) {
	return (
		<div className="flex flex-col-reverse justify-end rounded-control bg-surface-subtle px-3 py-3 sm:px-4">
			<dt className="mt-0.5 text-[13px] leading-snug text-fg-muted">{label}</dt>
			<dd className="font-display text-[19px] font-bold sm:text-[24px]">{value}</dd>
		</div>
	);
}

function Locked({ subject, overview }: { subject: string; overview: ExamOverviewDto }) {
	const t = useTranslations("exam");
	return (
		<Panel className="px-5 py-5">
			<h2 className="text-lg font-bold">
				{t("cardLocked", { left: overview.total - overview.solved })}
			</h2>
			<div
				role="progressbar"
				aria-label={t("lockedProgress", { solved: overview.solved, total: overview.total })}
				aria-valuemin={0}
				aria-valuemax={overview.total}
				aria-valuenow={overview.solved}
				className="mt-3 h-2.5 overflow-hidden rounded-pill bg-surface-muted"
			>
				<div
					className="h-full rounded-pill bg-accent"
					style={{ width: `${(overview.solved / Math.max(1, overview.total)) * 100}%` }}
				/>
			</div>
			<div className="mt-3 flex flex-wrap items-center justify-between gap-3">
				<p className="text-sm text-fg-muted">
					{t("lockedProgress", { solved: overview.solved, total: overview.total })}
				</p>
				<Link href={{ pathname: "/yol-xaritasi", query: { fan: subject } }} className={buttonClass()}>
					{t("toProblems")}
				</Link>
			</div>
		</Panel>
	);
}

function LastAttempt({ overview }: { overview: ExamOverviewDto }) {
	const t = useTranslations("exam");
	const last = overview.last_exam;
	const lang = apiLangOf(useLocale() as Locale);
	const [exam, setExam] = useState<ExamDto | null>(null);
	const lastId = last?.id;

	useEffect(() => {
		if (lastId === undefined) return;
		let cancelled = false;
		withFreshToken((token) => examsApi.getExam(lastId, lang, { token }))
			.then((next) => {
				if (!cancelled) setExam(next);
			})
			// Ro'yxatsiz ham natija va sana ko'rinadi.
			.catch(() => {});
		return () => {
			cancelled = true;
		};
	}, [lang, lastId]);

	if (last === null) return null;
	const missed = exam?.problems.filter((problem) => !problem.solved) ?? [];

	return (
		<Panel className="px-5 py-5">
			<h2 className="text-lg font-bold">{t("failedTitle", { left: last.required - last.solved })}</h2>
			<p className="mt-1 text-fg-secondary">
				{overview.retry_at === null
					? t("retryNow")
					: t("retryAt", { date: formatDateTime(overview.retry_at) })}
			</p>
			<div className="mt-4">
				<SolvedMeter
					solved={last.solved}
					total={exam?.problems.length ?? overview.problem_count}
					required={last.required}
				/>
			</div>
			{missed.length > 0 && (
				<>
					<p className="mt-4 font-semibold">{t("practice")}</p>
					<ul className="mt-2 flex flex-wrap gap-2">
						{missed.map((problem) => (
							<li key={problem.id}>
								<Link
									href={{ pathname: "/masalalar/[slug]", params: { slug: problem.slug } }}
									className="block rounded-pill border border-border-strong px-3 py-1.5 text-sm font-semibold transition-colors hover:border-accent hover:text-accent"
								>
									{problem.title}
								</Link>
							</li>
						))}
					</ul>
				</>
			)}
		</Panel>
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
		<div className="mt-6 border-t border-border-default pt-5">
			<label className="flex cursor-pointer items-start gap-3">
				<input
					type="checkbox"
					checked={agreed}
					onChange={(event) => setAgreed(event.target.checked)}
					className="mt-0.5 size-5 shrink-0 accent-accent"
				/>
				<span className="font-semibold">{t("agree", { hours })}</span>
			</label>
			<Button
				size="lg"
				variant="accent"
				className="mt-4 w-full sm:w-auto"
				disabled={!agreed || busy}
				onClick={() => void start()}
			>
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
