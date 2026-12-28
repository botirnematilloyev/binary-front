"use client";

import { useTranslations } from "next-intl";
import type { ExamDto } from "@binary/api";
import { buttonClass, Container, Panel } from "@binary/ui";
import { Link, usePathname } from "@/i18n/navigation";
import { formatClock, useRemaining } from "../clock";
import { useExam } from "../exam-provider";

const examHref = (exam: ExamDto) =>
	({ pathname: "/imtihon/[subject]", params: { subject: exam.subject } }) as const;

/** Imtihon ketayotganda saytning qolgan sahifalarida turadigan qator. */
export function ExamBanner() {
	const t = useTranslations("exam");
	const { synced } = useExam();
	const remaining = useRemaining(synced);
	const pathname = usePathname();
	if (synced === null || pathname.startsWith("/imtihon")) return null;

	return (
		<div className="border-b border-border-default bg-accent-tint">
			<Container className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2 text-sm">
				<span className="font-semibold">{t("inProgress")}</span>
				<span className="font-mono font-semibold" role="timer">
					{formatClock(remaining)}
				</span>
				<Link href={examHref(synced.exam)} className="ml-auto font-semibold text-accent hover:text-accent-hover">
					{t("back")} →
				</Link>
			</Container>
		</div>
	);
}

/** Oddiy masala sahifasida muharrir o'rniga. */
export function ActiveExamNotice({ exam }: { exam: ExamDto }) {
	const t = useTranslations("exam");
	return (
		<Panel className="px-5 py-6">
			<p className="font-semibold">{t("inProgress")}</p>
			<p className="mt-1 text-fg-secondary">{t("lockedHere")}</p>
			<Link href={examHref(exam)} className={buttonClass({ size: "md", className: "mt-4" })}>
				{t("back")}
			</Link>
		</Panel>
	);
}
