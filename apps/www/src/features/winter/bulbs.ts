import { cn } from "@binary/ui";

/** Girlyanda chiroqlari: kunduzgi temada to'qroq, aks holda oqda yo'qoladi. */
const BULBS = [
	"text-[#d99100] dark:text-[#ffd75e]",
	"text-[#e0353f] dark:text-[#ff6b6b]",
	"text-[#2f6fe0] dark:text-[#7db8ff]",
];

export function bulb(index: number, on: boolean) {
	return on ? cn("bnry-bulb", BULBS[index % 3]) : "text-fg-subtle";
}

export const bulbDelay = (index: number) => ({ animationDelay: `${(index % 3) * 0.8}s` });
