"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { cn, Container } from "@binary/ui";
import { Link } from "@/i18n/navigation";
import { formatClock, useRemaining, type SyncedExam } from "../clock";

/** Shuncha qolganda taymer qizaradi. */
const WARN_SECONDS = 10 * 60;

export function ExamTimer({ synced, className }: { synced: SyncedExam; className?: string }) {
	const t = useTranslations("exam");
	const remaining = useRemaining(synced);
	return (
		<span
			role="timer"
			aria-label={t("timeLeft")}
			className={cn("font-mono font-bold tabular-nums", remaining <= WARN_SECONDS && "text-danger", className)}
		>
			{formatClock(remaining)}
		</span>
	);
}

/** Imtihon masalasi tepasidagi qator: vaqt, natija va masalalar raqami. */
export function ExamBar({ synced, currentSlug }: { synced: SyncedExam; currentSlug: string }) {
	const t = useTranslations("exam");
	const { exam } = synced;
	const nav = useRef<HTMLElement>(null);

	// Telefonda raqamlar sig'maydi: joriy masala ko'rinib tursin.
	useEffect(() => {
		const element = nav.current;
		const current = element?.querySelector<HTMLElement>("[aria-current]");
		if (!element || !current) return;
		element.scrollLeft = current.offsetLeft - element.offsetLeft - element.clientWidth / 2;
	}, [currentSlug]);

	const list = { pathname: "/imtihon/[subject]", params: { subject: exam.subject } } as const;

	return (
		<div className="sticky top-0 z-40 border-b border-border-default bg-canvas">
			<Container className="flex max-w-[1400px] flex-wrap items-center gap-x-5 gap-y-2 py-2.5">
				<ExamTimer synced={synced} className="text-lg" />
				<Link href={list} className={cn(
						"text-sm font-semibold hover:text-accent",
						exam.solved >= exam.required ? "text-success" : "text-fg-secondary",
					)}
				>
					{t(exam.solved >= exam.required ? "enoughBar" : "solvedOf", {
						solved: exam.solved,
						required: exam.required,
					})}
				</Link>
				<nav
					ref={nav}
					aria-label={t("problems")}
					className="flex min-w-0 gap-1.5 overflow-x-auto p-1 [scrollbar-width:none] md:ml-auto"
				>
					{exam.problems.map((problem) => (
						<Link
							key={problem.id}
							href={{
								pathname: "/imtihon/[subject]/[slug]",
								params: { subject: exam.subject, slug: problem.slug },
							}}
							title={problem.title}
							aria-label={`${problem.ordinal}. ${problem.title}${problem.solved ? ` — ${t("solved")}` : ""}`}
							aria-current={problem.slug === currentSlug ? "page" : undefined}
							className={cn(
								"flex size-8 shrink-0 items-center justify-center rounded-control border font-mono text-[13px] font-semibold transition-colors",
								problem.solved
									? "border-success bg-success-tint text-success"
									: problem.attempts > 0
										? "border-warning text-warning"
										: "border-border-default text-fg-secondary hover:border-border-hover",
								problem.slug === currentSlug && "outline-2 outline-offset-1 outline-accent",
							)}
						>
							{problem.ordinal}
						</Link>
					))}
				</nav>
			</Container>
		</div>
	);
}
