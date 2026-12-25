"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@binary/ui";
import { useReviews } from "../review-provider";
import { BoltIcon } from "./bolt-icon";

/**
 * "Sevimlilar" kabi tugma: bosilsa ro'yxatga tushadi, yana bosilsa chiqadi.
 *
 * Yechilmagan masalada umuman CHIZILMAYDI — server baribir rad etadi, va
 * bosib bo'lmaydigan belgi katalogni bekorga to'ldirardi.
 */
export function ReviewToggle({
	problemId,
	slug,
	solved,
	withLabel = false,
}: {
	problemId: number;
	slug: string;
	solved: boolean;
	withLabel?: boolean;
}) {
	const t = useTranslations("review");
	const { status, active, justSolved, add, remove } = useReviews();
	const [busy, setBusy] = useState(false);
	const [failed, setFailed] = useState(false);

	const on = active.has(problemId);
	if (status !== "ready" || !(on || solved || justSolved.has(problemId))) return null;

	async function toggle() {
		// Olib tashlash bosqichni ham o'chiradi, qaytarib bo'lmaydi.
		if (on && !window.confirm(t("removeConfirm"))) return;
		setBusy(true);
		setFailed(false);
		try {
			await (on ? remove(slug) : add(slug));
		} catch {
			setFailed(true);
		} finally {
			setBusy(false);
		}
	}

	const label = failed ? t("actionError") : on ? t("inList") : t("add");

	return (
		<button
			type="button"
			onClick={() => void toggle()}
			disabled={busy}
			aria-pressed={on}
			aria-label={withLabel ? undefined : label}
			title={on ? t("remove") : t("addHint")}
			className={cn(
				"inline-flex cursor-pointer items-center justify-center gap-2 rounded-control transition-colors",
				"focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent disabled:opacity-55",
				withLabel
					? "h-8 border px-3 text-[13px] font-semibold whitespace-nowrap"
					: "size-8 hover:bg-surface-hover",
				failed
					? "border-danger text-danger"
					: on
						? "border-gold bg-gold/15 text-gold"
						: cn(
								"border-border-strong hover:border-gold hover:text-gold",
								withLabel ? "text-fg" : "text-fg-subtle",
							),
			)}
		>
			<BoltIcon filled={on} />
			{withLabel && <span aria-live="polite">{label}</span>}
		</button>
	);
}
