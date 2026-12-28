"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { examsApi, type LanguageDto } from "@binary/api";
import { useSession, withFreshToken } from "@binary/session";
import { buttonClass, Container, Panel } from "@binary/ui";
import { ExamBar, useExam } from "@/features/exam";
import { SubmitPanel } from "@/features/submission";
import { Link } from "@/i18n/navigation";

/** Imtihon masalasi: tepada vaqt, chapda shart, o'ngda muharrir. */
export function ExamWorkspace({
	subject,
	slug,
	problemId,
	languages,
	samples,
	testCount,
	children,
}: {
	subject: string;
	slug: string;
	problemId: number;
	languages: LanguageDto[];
	samples: { input: string; expected_output: string }[];
	testCount: number;
	/** Shart. */
	children: ReactNode;
}) {
	const t = useTranslations("exam");
	const { status: sessionStatus } = useSession();
	const { status, synced, refresh } = useExam();
	const [pasteBlocked, setPasteBlocked] = useState(false);
	const examId = synced?.exam.id;

	// Shu sahifada turganda tugagan bo'lsa, xabar boshqa.
	const [wasRunning, setWasRunning] = useState(false);
	useEffect(() => {
		if (examId !== undefined) setWasRunning(true);
	}, [examId]);

	const onBlockedPaste = useCallback(() => {
		setPasteBlocked(true);
		if (examId === undefined) return;
		withFreshToken((token) => examsApi.addExamEvent(examId, "paste", { token })).catch(() => {});
	}, [examId]);
	const onJudged = useCallback(() => void refresh(), [refresh]);

	const waiting = sessionStatus !== "anonymous" && status === "loading";
	if (synced === null || !synced.exam.problems.some((problem) => problem.id === problemId)) {
		return (
			<Container className="py-9">
				{waiting ? (
					<Panel className="h-64 animate-pulse bg-surface-subtle" />
				) : (
					<Panel className="px-5 py-6">
						<p className="text-fg-secondary">{t(synced === null && wasRunning ? "ended" : "notRunning")}</p>
						<Link
							href={{ pathname: "/imtihon/[subject]", params: { subject } }}
							className={buttonClass({ className: "mt-4" })}
						>
							{t("toExam")}
						</Link>
					</Panel>
				)}
			</Container>
		);
	}

	return (
		<>
			<ExamBar synced={synced} currentSlug={slug} />
			<Container className="max-w-[1400px] py-7">
				<div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,540px)]">
					{children}
					<aside className="min-w-0 lg:sticky lg:top-[72px] lg:self-start">
						{pasteBlocked && (
							<p
								role="alert"
								className="mb-3 flex items-start gap-3 rounded-control bg-warning-tint px-3 py-2 text-sm text-warning"
							>
								<span className="flex-1">{t("pasteBlocked")}</span>
								<button
									type="button"
									onClick={() => setPasteBlocked(false)}
									aria-label={t("close")}
									className="cursor-pointer font-bold"
								>
									✕
								</button>
							</p>
						)}
						<SubmitPanel
							slug={slug}
							problemId={problemId}
							languages={languages}
							samples={samples}
							testCount={testCount}
							exam={{ id: synced.exam.id, startedAt: synced.exam.started_at, onBlockedPaste, onJudged }}
						/>
					</aside>
				</div>
			</Container>
		</>
	);
}
