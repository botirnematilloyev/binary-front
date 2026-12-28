import { describe, expect, it } from "vitest";
import type { ExamDto } from "@binary/api";
import { formatClock, remainingSeconds } from "./clock";

const exam = { server_now: 1000, deadline_at: 1010 } as ExamDto;

describe("clock", () => {
	it("server vaqtidan hisoblaydi", () => {
		expect(remainingSeconds({ exam, at: 5000 }, 5000)).toBe(10);
		expect(remainingSeconds({ exam, at: 5000 }, 9001)).toBe(6);
		expect(remainingSeconds({ exam, at: 5000 }, 99_000)).toBe(0);
	});
	it("formatlaydi", () => {
		expect(formatClock(10_800)).toBe("3:00:00");
		expect(formatClock(3_725)).toBe("1:02:05");
	});
});
