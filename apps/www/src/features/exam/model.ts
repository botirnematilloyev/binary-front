import type { ExamDto } from "@binary/api";

type Problem = ExamDto["problems"][number];

/** Kartani bosh sahifa va profilda qaysi fan uchun ko'rsatish. */
export const EXAM_SUBJECT = "fundamentals";

/**
 * Navbatdagi masala: avval hali urinilmagani, keyin urinib yechilmagani —
 * bitta qiyin masalada vaqt ketib qolmasin. Hammasi yechilgan bo'lsa `null`.
 */
export function nextProblem(problems: Problem[]): Problem | null {
	const left = problems.filter((problem) => !problem.solved);
	return left.find((problem) => problem.attempts === 0) ?? left[0] ?? null;
}

/** Kutish muddati kunlarda; server hali aytmasa — `null`. */
export function retryDays(retrySec: number | undefined): number | null {
	return retrySec === undefined ? null : Math.ceil(retrySec / 86_400);
}
