"use client";

import { useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { examsApi } from "@binary/api";
import { withFreshToken } from "@binary/session";
import { Button, buttonClass, cn, Panel } from "@binary/ui";
import { Link, useRouter } from "@/i18n/navigation";
import { apiLangOf, type Locale } from "@/shared/i18n/locales";
import type { SyncedExam } from "../clock";
import { useExam } from "../exam-provider";
import { nextProblem } from "../model";
import { ExamTimer } from "./exam-bar";
import { SolvedMeter } from "./solved-meter";

/** Ketayotgan imtihon: vaqt, chegaragacha qancha qolgani va masalalar. */
export function ExamRunning({ synced }: { synced: SyncedExam }) {
	const t = useTranslations("exam");
	const lang = apiLangOf(useLocale() as Locale);
	const router = useRouter();
	const { accept, refresh } = useExam();
	const dialog = useRef<HTMLDialogElement>(null);
	const [busy, setBusy] = useState(false);
	const [failed, setFailed] = useState(false);
	const { exam } = synced;
	const enough = exam.solved >= exam.required;
	const next = nextProblem(exam.problems);

	async function finish() {
		dialog.current?.close();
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
			<Panel className="px-5 py-5">
				<div className="flex flex-wrap items-end gap-x-8 gap-y-4">
					<div>
						<p className="text-sm text-fg-muted">{t("timeLeft")}</p>
						<ExamTimer synced={synced} className="text-[34px] leading-tight" />
					</div>
					<div>
						<p className="text-sm text-fg-muted">{t("solved")}</p>
						<p className="font-mono text-[34px] leading-tight font-bold">
							{exam.solved}
							<span className="text-fg-subtle">/{exam.problems.length}</span>
						</p>
					</div>
					<div className="flex flex-wrap gap-3 max-sm:w-full sm:ml-auto">
						{enough && (
							<Button
								size="lg"
								variant={next === null ? "accent" : "outline"}
								className="max-sm:flex-1"
								disabled={busy}
								onClick={() => (next === null ? void finish() : dialog.current?.showModal())}
							>
								{t("finish")}
							</Button>
						)}
						{next !== null && (
							<Link
								href={{
									pathname: "/imtihon/[subject]/[slug]",
									params: { subject: exam.subject, slug: next.slug },
								}}
								className={buttonClass({ size: "lg", variant: "accent", className: "max-sm:flex-1" })}
							>
								{t(exam.problems.some((p) => p.attempts > 0) ? "nextProblem" : "firstProblem")}
							</Link>
						)}
					</div>
				</div>
				<div className="mt-5">
					<SolvedMeter solved={exam.solved} total={exam.problems.length} required={exam.required} />
				</div>
				<p className={cn("mt-3 font-semibold", enough ? "text-success" : "text-fg-secondary")}>
					{enough ? t("enough") : t("needMore", { left: exam.required - exam.solved })}
				</p>
				{failed && (
					<p role="alert" className="mt-2 text-sm text-danger">
						{t("actionError")}
					</p>
				)}
			</Panel>

			<ol className="grid gap-3 sm:grid-cols-2">
				{exam.problems.map((problem) => (
					<li key={problem.id}>
						<Link
							href={{
								pathname: "/imtihon/[subject]/[slug]",
								params: { subject: exam.subject, slug: problem.slug },
							}}
							className="flex h-full items-center gap-3.5 rounded-card border border-border-default bg-surface px-4 py-3 transition-colors hover:border-accent"
						>
							<span
								aria-hidden
								className={cn(
									"flex size-9 shrink-0 items-center justify-center rounded-control font-mono text-sm font-bold",
									problem.solved
										? "bg-success-tint text-success"
										: problem.attempts > 0
											? "bg-warning-tint text-warning"
											: "bg-surface-muted text-fg-secondary",
								)}
							>
								{problem.solved ? "✓" : problem.ordinal}
							</span>
							<span className="min-w-0">
								<span className="block font-semibold">{problem.title}</span>
								{(problem.solved || problem.attempts > 0) && (
									<span className={cn("block text-[13px]", problem.solved ? "text-success" : "text-warning")}>
										{problem.solved ? t("solved") : t("attempts", { count: problem.attempts })}
									</span>
								)}
							</span>
						</Link>
					</li>
				))}
			</ol>

			<dialog
				ref={dialog}
				aria-labelledby="exam-finish-title"
				className="m-auto w-[min(440px,calc(100vw-32px))] rounded-card border border-border-default bg-canvas p-5 text-fg shadow-xl backdrop:bg-black/50"
			>
				<h2 id="exam-finish-title" className="text-lg font-bold">
					{t("finishTitle")}
				</h2>
				<p className="mt-2 text-fg-secondary">
					{t("finishText", { left: exam.problems.length - exam.solved })}
				</p>
				<div className="mt-5 flex flex-wrap justify-end gap-2">
					<Button variant="outline" onClick={() => dialog.current?.close()}>
						{t("keepGoing")}
					</Button>
					<Button variant="accent" onClick={() => void finish()}>
						{t("finish")}
					</Button>
				</div>
			</dialog>
		</div>
	);
}
