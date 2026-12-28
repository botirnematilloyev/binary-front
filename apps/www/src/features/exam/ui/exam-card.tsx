"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { examsApi, type ExamOverviewDto } from "@binary/api";
import { useSession, withFreshToken } from "@binary/session";
import { cn } from "@binary/ui";
import { Link } from "@/i18n/navigation";

/**
 * Yo'l xaritasidagi kirish joyi. Imtihoni yo'q fanda (404) va javob
 * kelmaganda chizilmaydi — xarita usiz ham to'liq.
 */
export function ExamCard({ subject }: { subject: string }) {
	const t = useTranslations("exam");
	const { status } = useSession();
	const [overview, setOverview] = useState<ExamOverviewDto | null>(null);

	useEffect(() => {
		if (status !== "authenticated") return;
		let cancelled = false;
		withFreshToken((token) => examsApi.getOverview(subject, { token }))
			.then((next) => {
				if (!cancelled) setOverview(next);
			})
			.catch(() => {});
		return () => {
			cancelled = true;
		};
	}, [status, subject]);

	if (overview === null) return null;
	const locked = overview.state === "locked";

	return (
		<Link
			href={{ pathname: "/imtihon/[subject]", params: { subject } }}
			className={cn(
				"mt-6 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-card border px-5 py-4 transition-colors",
				locked
					? "border-border-default bg-surface hover:border-border-hover"
					: "border-accent bg-accent-tint hover:border-accent-hover",
			)}
		>
			<span className="font-bold">{t("title")}</span>
			<span className="text-sm text-fg-muted">
				{locked
					? t("cardLocked", { left: overview.total - overview.solved })
					: t(`card_${overview.state}`)}
			</span>
			<span aria-hidden className="ml-auto font-semibold text-accent">
				→
			</span>
		</Link>
	);
}
