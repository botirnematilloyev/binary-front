import type { AdminExamDto, ExamStatus } from "@binary/api";

export const EXAM_STATUS: Record<
	ExamStatus,
	{ label: string; tone: "success" | "danger" | "warning" | "accent" }
> = {
	passed: { label: "O'tdi", tone: "success" },
	failed: { label: "O'tmadi", tone: "danger" },
	active: { label: "Ketyapti", tone: "accent" },
	judging: { label: "Tekshirilmoqda", tone: "warning" },
};

/** `1 soat 12 daq`; bir daqiqadan kami — soniyada. */
export function formatDuration(seconds: number): string {
	const total = Math.max(0, Math.round(seconds));
	if (total < 60) return `${total} s`;
	const hours = Math.floor(total / 3600);
	const minutes = Math.floor((total % 3600) / 60);
	if (hours === 0) return `${minutes} daq`;
	return minutes === 0 ? `${hours} soat` : `${hours} soat ${minutes} daq`;
}

/** Imtihonga ketgan vaqt; hali ketayotgan bo'lsa `null`. */
export function spentSeconds(exam: AdminExamDto): number | null {
	if (exam.status === "active") return null;
	return (exam.finished_at ?? exam.deadline_at) - exam.started_at;
}

export function subjectName(subject: Record<string, string>): string {
	return subject["uz"] ?? Object.values(subject)[0] ?? "";
}
