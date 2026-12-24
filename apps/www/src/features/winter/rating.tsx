"use client";

import { useTranslations } from "next-intl";
import { buttonClass, cn } from "@binary/ui";
import { Link } from "@/i18n/navigation";
import { useIsWinter } from "@/shared/season";
import { bulb, bulbDelay } from "./bulbs";

/** Sharf ranglari: oltin, kumush, bronza — asosiysi va osilgan uchi. */
const SCARVES = [
	["#f2c14e", "#b98a1f"],
	["#c3d3e6", "#8296ad"],
	["#dd9a68", "#a5663a"],
] as const;

/** Avatar. Qishda birinchi uchlik do'ppi va sharf kiyadi. */
export function RatingAvatar({ rank, initials }: { rank: number; initials: string }) {
	const winter = useIsWinter();

	if (winter && rank <= SCARVES.length) {
		return (
			<Snowman
				rank={rank}
				face={initials}
				className="-mx-[4.5px] -my-3 hidden h-[68px] w-[49px] sm:block"
			/>
		);
	}
	return (
		<div className="hidden size-10 shrink-0 items-center justify-center rounded-full bg-fg text-[12px] font-bold text-canvas sm:flex">
			{initials}
		</div>
	);
}

/**
 * O'rin raqami. Telefonda avatar yashirin (ismga joy yetmaydi), shuning
 * uchun do'ppili bola shu yerda, yuziga raqam yozilgan holda turadi.
 */
export function RatingRank({ rank }: { rank: number }) {
	const winter = useIsWinter();
	if (!winter || rank > SCARVES.length) return rank;

	return (
		<>
			<Snowman rank={rank} face={String(rank)} className="-ml-1.5 h-[50px] w-9 sm:hidden" />
			<span className="sr-only sm:not-sr-only">{rank}</span>
		</>
	);
}

function Snowman({ rank, face, className }: { rank: number; face: string; className: string }) {
	const [main, tail] = SCARVES[rank - 1] ?? SCARVES[0];
	return (
		<svg viewBox="6 4 48 67" className={cn("shrink-0 font-sans", className)} aria-hidden>
			<circle cx="30" cy="36" r="22" fill="#eef5fb" className="stroke-border-strong" />
			<text x="30" y={face.length > 1 ? 42 : 44} textAnchor="middle" fontSize={face.length > 1 ? 14 : 20} fontWeight="700" fill="#011627">
				{face}
			</text>
			<path d="M13 23Q12 8 30 6Q48 8 47 23Q30 17 13 23Z" fill="#10151d" stroke="#5f7e97" />
			<g fill="none" stroke="#fff" strokeWidth="1.6">
				<path d="M14 20.5Q30 14.5 46 20.5" strokeDasharray="1.6 2.6" />
				<path d="M20 14q3 -5 6 -1q-1 3 -3 1M34 13q3 -4 6 1q-3 2 -3 0" strokeLinecap="round" />
			</g>
			<path d="M38 53L45 67L37 69L32 55Z" fill={tail} />
			<path d="M10 47Q30 61 50 47L51 54Q30 68 9 54Z" fill={main} />
		</svg>
	);
}

const FLAKES = 9;

/** Haftalik ball → yongan chiroqlar soni. */
function litCount(change: number) {
	if (change < 10) return 2;
	if (change < 25) return 4;
	if (change < 45) return 6;
	return FLAKES;
}

/**
 * Faol foydalanuvchi qatori ostidagi girlyanda. Alohida `<tr>`: `<tr>`
 * ustiga absolyut joylashtirish eski Safari'da ishlamaydi.
 */
export function RatingGarland({ change }: { change: number }) {
	const winter = useIsWinter();
	if (!winter || change <= 0) return null;
	const lit = litCount(change);

	return (
		<tr aria-hidden>
			<td colSpan={5} className="p-0">
				<div className="flex h-6">
					{Array.from({ length: FLAKES }, (_, i) => (
						<div key={i} className="relative flex-1">
							<svg viewBox="0 0 100 10" preserveAspectRatio="none" className="absolute inset-x-0 top-0 h-2.5 w-full text-border-hover" fill="none">
								<path d="M0 1Q50 15 100 1" stroke="currentColor" strokeWidth="1.3" vectorEffect="non-scaling-stroke" />
							</svg>
							<Flake index={i} on={i < lit} />
						</div>
					))}
				</div>
			</td>
		</tr>
	);
}

function Flake({ index, on }: { index: number; on: boolean }) {
	return (
		<svg
			viewBox="-9 -9 18 18"
			className={cn("absolute left-1/2 top-[5px] size-[17px] -translate-x-1/2", on ? "text-fg-secondary" : "text-fg-subtle opacity-50")}
			strokeLinecap="round"
			aria-hidden
		>
			{[0, 1, 2, 3, 4, 5].map((i) => (
				<g key={i} transform={`rotate(${i * 60})`}>
					<path d="M0 0V-4.6" stroke="currentColor" strokeWidth="1.4" />
					<circle cy="-6.4" r="1.8" fill="currentColor" className={bulb(index, on)} style={bulbDelay(index)} />
				</g>
			))}
		</svg>
	);
}

/** Hafta davomida hech kim yangi masala yechmagan bo'lsa — chaqiriq. */
export function QuietWeek() {
	const t = useTranslations("winter");
	const winter = useIsWinter();
	if (!winter) return null;

	return (
		<div className="mb-5 flex flex-col items-start justify-between gap-3 rounded-card border border-border-default bg-surface-muted px-4 py-3.5 text-[15px] sm:flex-row sm:items-center sm:gap-6 sm:px-6">
			<p>{t("quietWeek")}</p>
			<Link href="/masalalar" className={cn(buttonClass(), "shrink-0")}>
				{t("pickProblem")}
			</Link>
		</div>
	);
}
