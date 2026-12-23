"use client";

import { useTranslations } from "next-intl";
import { cn } from "@binary/ui";
import { useIsWinter } from "@/shared/season";
import { toggleMusic, toggleSnow, useMusic, useSnow } from "./settings";

/** Girlyanda chiroqlari: kunduzgi temada to'qroq, aks holda oqda yo'qoladi. */
const BULBS = [
	"text-[#d99100] dark:text-[#ffd75e]",
	"text-[#e0353f] dark:text-[#ff6b6b]",
	"text-[#2f6fe0] dark:text-[#7db8ff]",
];

function bulb(index: number, on: boolean) {
	return cn(on ? cn("bnry-bulb", BULBS[index % 3]) : "text-fg-subtle");
}
const delay = (index: number) => ({ animationDelay: `${(index % 3) * 0.8}s` });

/** Qor va musiqa tugmalari. Mavsumdan tashqarida umuman chiqmaydi. */
export function WinterControls({ className }: { className?: string }) {
	const t = useTranslations("winter");
	const winter = useIsWinter();
	const snow = useSnow();
	const music = useMusic();
	if (!winter) return null;

	return (
		<div className={cn("flex shrink-0 items-center gap-2", className)}>
			<Toggle
				on={snow}
				label={t(snow ? "snowOff" : "snowOn")}
				onClick={toggleSnow}
			>
				<SnowflakeIcon on={snow} />
			</Toggle>
			<Toggle
				on={music}
				label={t(music ? "musicOff" : "musicOn")}
				onClick={toggleMusic}
			>
				<MusicIcon on={music} />
			</Toggle>
		</div>
	);
}

/*
 * Yorliqning o'zi amalni aytadi ("Qorni o'chirish") va holat bilan
 * almashadi, shuning uchun `aria-pressed` qo'yilmagan: ikkalasi birga
 * "Qorni yoqish, bosilmagan" kabi chalkash o'qilardi.
 */
function Toggle({
	on,
	label,
	onClick,
	children,
}: {
	on: boolean;
	label: string;
	onClick: () => void;
	children: React.ReactNode;
}) {
	return (
		<button
			type="button"
			title={label}
			aria-label={label}
			onClick={onClick}
			className={cn(
				"flex size-[34px] cursor-pointer items-center justify-center rounded-pill border border-border-default transition-colors hover:border-border-hover",
				on ? "bg-surface-muted text-fg" : "text-fg-subtle",
			)}
		>
			{children}
		</button>
	);
}

/** Qor parcha; olti nurining uchida — chiroq. */
function SnowflakeIcon({ on }: { on: boolean }) {
	return (
		<svg viewBox="-16 -16 32 32" className="size-[26px]" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
			{[0, 1, 2, 3, 4, 5].map((i) => (
				<g key={i} transform={`rotate(${i * 60})`}>
					<path d="M0 0V-9.4M-2.8 -8L0 -5.2L2.8 -8" stroke="currentColor" strokeWidth="1.7" />
					<circle cy="-12.2" r="2.4" fill="currentColor" className={bulb(i, on)} style={delay(i)} />
				</g>
			))}
		</svg>
	);
}

/** Nota; boshlari — girlyanda chiroqlari. O'chiqda ustidan chiziq tortiladi. */
function MusicIcon({ on }: { on: boolean }) {
	return (
		<svg viewBox="0 0 32 32" className="size-[26px]" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
			<path d="M12 23V8.5L24 6V20.5M12 13L24 10.5" stroke="currentColor" strokeWidth="2" />
			<ellipse cx="9" cy="23.2" rx="3.9" ry="3.2" fill="currentColor" className={bulb(1, on)} style={delay(1)} />
			<ellipse cx="21" cy="20.7" rx="3.9" ry="3.2" fill="currentColor" className={bulb(0, on)} style={delay(0)} />
			{!on && <path d="M5 5L27 27" stroke="currentColor" strokeWidth="2" />}
		</svg>
	);
}
