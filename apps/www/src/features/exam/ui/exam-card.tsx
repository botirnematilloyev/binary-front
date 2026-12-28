"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { examsApi, type ExamOverviewDto } from "@binary/api";
import { useSession, withFreshToken } from "@binary/session";
import { buttonClass, cn } from "@binary/ui";
import { Link } from "@/i18n/navigation";
import { formatDateTime } from "@/shared/format";

/**
 * Imtihonga kirish joyi. Imtihoni yo'q fanda (404) va javob kelmaganda
 * chizilmaydi — sahifa usiz ham to'liq.
 */
export function ExamCard({
	subject,
	hideUntilStarted = false,
	className,
}: {
	subject: string;
	/** Fanda hali bitta ham masala yechmagan odamga ko'rsatilmaydi. */
	hideUntilStarted?: boolean;
	className?: string;
}) {
	const t = useTranslations("exam");
	const { status } = useSession();
	const [overview, setOverview] = useState<ExamOverviewDto | null>(null);

	useEffect(() => {
		if (status !== "authenticated") {
			setOverview(null);
			return;
		}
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

	if (overview === null || (hideUntilStarted && overview.solved === 0)) return null;

	const { state } = overview;
	const locked = state === "locked";
	const action =
		state === "available"
			? t("cardStart")
			: state === "active"
				? t("back")
				: state === "passed"
					? t(overview.certificate === null ? "cardGet" : "cardView")
					: null;
	const text = locked
		? t("cardLocked", { left: overview.total - overview.solved })
		: state === "cooldown" && overview.retry_at !== null
			? t("retryAt", { date: formatDateTime(overview.retry_at) })
			: state === "passed" && overview.certificate === null
				? t("cardNoCertificate")
				: t(`card_${state}`);

	return (
		<Link
			href={{ pathname: "/imtihon/[subject]", params: { subject } }}
			className={cn(
				"flex items-center gap-x-4 gap-y-4 rounded-card border bg-surface p-4 transition-colors sm:gap-x-5 sm:px-5",
				action === null
					? "border-border-default hover:border-border-hover"
					: "flex-wrap border-accent hover:border-accent-hover",
				className,
			)}
		>
			<ExamMark />
			<span className={cn("min-w-0 flex-1", action !== null && "basis-[180px]")}>
				<span className="block font-display text-[17px] font-semibold">{t("title")}</span>
				<span className="mt-0.5 block text-sm text-fg-secondary">{text}</span>
				{locked && (
					<span aria-hidden className="mt-2.5 block h-1.5 overflow-hidden rounded-pill bg-surface-muted">
						<span
							className="block h-full rounded-pill bg-accent"
							style={{ width: `${(overview.solved / Math.max(1, overview.total)) * 100}%` }}
						/>
					</span>
				)}
			</span>
			{action === null ? (
				<span aria-hidden className="font-semibold text-accent">
					→
				</span>
			) : (
				<span className={buttonClass({ variant: "accent", className: "max-sm:w-full" })}>{action}</span>
			)}
		</Link>
	);
}

/** Sertifikatdagi 0 va 1 mozaikasining kichigi, mavzu ranglarida. */
function ExamMark() {
	return (
		<svg
			aria-hidden
			viewBox="0 0 300 200"
			className="h-12 w-[72px] shrink-0 rounded-[6px]"
		>
			<path className="fill-accent" d="M0 0H100V200H0Z" />
			<path className="fill-fg" d="M100 0H200V200H100Z" />
			<path className="fill-gold" d="M200 0H300V200H200Z" />
			<path
				className="fill-canvas"
				fillRule="evenodd"
				d="M0 50A50 50 0 0 1 100 50V150A50 50 0 0 1 0 150ZM32 50V150A18 18 0 0 0 68 150V50A18 18 0 0 0 32 50Z"
			/>
			<path className="fill-gold" d="M118 0H172V200H136V34H118Z" />
			<path
				className="fill-accent"
				fillRule="evenodd"
				d="M200 50A50 50 0 0 1 300 50V150A50 50 0 0 1 200 150ZM232 50V150A18 18 0 0 0 268 150V50A18 18 0 0 0 232 50Z"
			/>
		</svg>
	);
}
