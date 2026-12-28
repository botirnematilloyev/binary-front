"use client";

import { useEffect, useState } from "react";
import type { ExamDto } from "@binary/api";

/**
 * Server soati, `performance.now()` bilan yuritiladi: qurilma soatini
 * orqaga surish taymerni o'zgartirmaydi. Haqiqiy chegara baribir serverda.
 */
export interface SyncedExam {
	exam: ExamDto;
	/** Javob kelgan lahza, `performance.now()`. */
	at: number;
}

export function remainingSeconds({ exam, at }: SyncedExam, now: number): number {
	return Math.max(0, Math.ceil(exam.deadline_at - exam.server_now - (now - at) / 1000));
}

export function formatClock(seconds: number): string {
	const pad = (value: number) => String(value).padStart(2, "0");
	return `${Math.floor(seconds / 3600)}:${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}`;
}

export function useRemaining(synced: SyncedExam | null): number {
	const [, tick] = useState(0);
	useEffect(() => {
		if (synced === null) return;
		const timer = setInterval(() => tick((n) => n + 1), 1000);
		return () => clearInterval(timer);
	}, [synced]);
	return synced === null ? 0 : remainingSeconds(synced, performance.now());
}
