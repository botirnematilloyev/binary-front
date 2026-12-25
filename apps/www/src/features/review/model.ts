import type { ReviewDto } from "@binary/api";

/** Takrorlar orasidagi kunlar — backenddagi `intervals` bilan bir xil. */
export const INTERVALS = [1, 3, 7, 21] as const;

const DAY = 24 * 60 * 60;

/**
 * Muddatgacha qolgan kunlar: musbat — kelajakda, 0 — bugun, manfiy —
 * kechikkan. `due_at` kunning boshlanishi, shuning uchun mintaqani bilish
 * shart emas: oldinda bo'lsa yuqoriga, o'tgan bo'lsa pastga yaxlitlanadi.
 */
export function daysUntil(dueAt: number, now: number): number {
	const diff = dueAt - now;
	return diff > 0 ? Math.ceil(diff / DAY) : -Math.floor(-diff / DAY);
}

export function groupReviews(reviews: readonly ReviewDto[]) {
	return {
		due: reviews.filter((item) => item.is_due),
		upcoming: reviews.filter((item) => !item.is_due && item.due_at !== null),
		done: reviews.filter((item) => item.due_at === null),
	};
}
