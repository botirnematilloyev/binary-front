"use client";

import { Fragment } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@binary/ui";
import { INTERVALS } from "../model";
import { BoltIcon } from "./bolt-icon";

/**
 * 1 → 3 → 7 → 21 yo'li: izoh matni o'rniga.
 *
 * Bajarilgani — ✓, navbatdagisi — ajratilgan (muddati kelsa yonib turadi),
 * qolganlari xira. Skrin rider uchun ma'no bitta yorliqda aytiladi.
 */
export function ReviewTrack({
	stage,
	due = false,
	large = false,
}: {
	stage: number;
	due?: boolean;
	large?: boolean;
}) {
	const t = useTranslations("review");
	const label = t("progress", { done: stage, total: INTERVALS.length });

	return (
		<div role="img" aria-label={label} className="flex shrink-0 items-center">
			{large && (
				<span className="flex size-14 items-center justify-center rounded-full bg-gold/15 text-gold">
					<BoltIcon filled className="bnry-bolt size-7" />
				</span>
			)}
			{INTERVALS.map((days, index) => {
				const done = index < stage;
				const current = index === stage;
				return (
					<Fragment key={days}>
						{(large || index > 0) && (
							<span
								className={cn(
									"h-0.5",
									large ? "w-4 sm:w-9" : "w-2.5 sm:w-4",
									index <= stage ? "bg-gold" : "bg-border-strong",
								)}
							/>
						)}
						<span
							className={cn(
								"flex items-center justify-center rounded-full border-2 font-mono font-bold",
								large ? "size-11 text-[15px] sm:size-12" : "size-7 text-[11px]",
								done
									? "border-success bg-success-tint text-success"
									: current
										? due
											? "bnry-due border-gold bg-gold text-black"
											: "border-gold text-fg"
										: "border-border-strong text-fg-subtle",
							)}
						>
							{done ? "✓" : days}
						</span>
					</Fragment>
				);
			})}
		</div>
	);
}
