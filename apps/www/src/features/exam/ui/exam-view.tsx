"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ApiError, examsApi, type ExamOverviewDto } from "@binary/api";
import { useSession, withFreshToken } from "@binary/session";
import { Button, buttonClass, Panel } from "@binary/ui";
import { CertificatePanel } from "@/features/certificate";
import { useExam } from "../exam-provider";
import { ExamIntro } from "./exam-intro";
import { ExamRunning } from "./exam-running";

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
	if (running !== null) return <ExamRunning synced={running} />;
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
	return (
		<Overview
			subject={subject}
			subjectName={subjectName}
			overview={state.overview}
			onChanged={() => void load()}
		/>
	);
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
	const last = overview.last_exam;

	if (overview.state === "judging" || overview.state === "active") {
		return (
			<Panel className="px-5 py-6">
				<span aria-hidden className="mb-4 block h-1.5 animate-pulse rounded-pill bg-accent" />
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
						{overview.certificate === null && ` ${t("passedNext")}`}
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

	return <ExamIntro subject={subject} subjectName={subjectName} overview={overview} />;
}
