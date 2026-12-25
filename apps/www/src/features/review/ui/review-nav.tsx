"use client";

import { useTranslations } from "next-intl";
import { useSession } from "@binary/session";
import { cn } from "@binary/ui";
import { Link, usePathname } from "@/i18n/navigation";
import { useReviews } from "../review-provider";
import { BoltIcon } from "./bolt-icon";

/**
 * Sarlavhaning o'ng qismidagi chaqmoq.
 *
 * Vazifa bor paytda u "uradi" va yonida son turadi; hammasi bajarilgan
 * bo'lsa tinch — harakatning o'zi "ish bor" degan xabar.
 */
export function ReviewNav() {
	const t = useTranslations("review");
	const { due } = useReviews();
	const { status } = useSession();
	const active = usePathname() === "/charxlash";
	const count = due.size;
	const label = count > 0 ? `${t("title")}: ${t("dueCount", { count })}` : t("title");

	return (
		<Link
			href="/charxlash"
			title={label}
			aria-label={label}
			aria-current={active ? "page" : undefined}
			className={cn(
				"relative flex size-[34px] shrink-0 items-center justify-center rounded-pill border transition-colors",
				count > 0
					? "bnry-due border-gold bg-gold/15 text-gold"
					: active
						? "border-gold text-gold"
						: "border-border-default text-fg-muted hover:border-gold hover:text-gold",
				// "Kirish" tugmasi avatardan keng: telefonda ikkalasi bir qatorga sig'maydi.
				status === "anonymous" && "hidden sm:flex",
			)}
		>
			<BoltIcon filled={count > 0 || active} className={cn("size-[18px]", count > 0 && "bnry-bolt")} />
			{count > 0 && (
				<span
					aria-hidden
					className="absolute -top-1.5 -right-1.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-pill bg-danger px-1 text-[10px] leading-none font-bold text-canvas"
				>
					{count > 99 ? "99+" : count}
				</span>
			)}
		</Link>
	);
}
