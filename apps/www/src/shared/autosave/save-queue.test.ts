import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SaveQueue } from "./save-queue";

let sent: string[];
let saved: string | null;
let finish: ((error?: unknown) => void) | null;
let queue: SaveQueue<string>;

beforeEach(() => {
	vi.useFakeTimers({ now: 1_000_000 });
	sent = [];
	saved = null;
	finish = null;
	queue = new SaveQueue({
		minDelayMs: 2_000,
		intervalMs: 10_000,
		isSaved: (value) => value === saved,
		shouldRetry: (error) => error === "retry",
		send: (value) => {
			sent.push(value);
			return new Promise((resolve, reject) => {
				finish = (error) => (error === undefined ? resolve() : reject(error));
			});
		},
	});
});
afterEach(() => void vi.useRealTimers());

const settle = async (error?: unknown) => {
	finish?.(error);
	await vi.advanceTimersByTimeAsync(0);
};

it("faqat oxirgi qiymat ketadi va so'rovlar oralig'i saqlanadi", async () => {
	queue.schedule("a");
	queue.schedule("b");
	await vi.advanceTimersByTimeAsync(2_000);
	expect(sent).toEqual(["b"]);
	await settle();
	queue.schedule("c");
	await vi.advanceTimersByTimeAsync(9_999);
	expect(sent).toEqual(["b"]);
	await vi.advanceTimersByTimeAsync(1);
	expect(sent).toEqual(["b", "c"]);
});

it("so'rov ketayotganda take ham, flush ham ikkinchisini boshlamaydi", async () => {
	queue.schedule("a");
	queue.flush();
	queue.schedule("b");
	queue.flush();
	expect(queue.take()).toBeNull();
	expect(sent).toEqual(["a"]);
	await settle();
	expect(queue.take()).toBe("b");
	await vi.advanceTimersByTimeAsync(60_000);
	expect(sent).toEqual(["a"]);
});

it("qayta urinish yangiroq qiymatni bosib ketmaydi", async () => {
	queue.schedule("a");
	queue.flush();
	queue.schedule("b");
	await settle("retry");
	await vi.advanceTimersByTimeAsync(10_000);
	expect(sent).toEqual(["a", "b"]);
	await settle("fatal");
	await vi.advanceTimersByTimeAsync(60_000);
	expect(sent).toEqual(["a", "b"]);
});

it("saqlangan va tashlangan qiymat yuborilmaydi", async () => {
	saved = "a";
	queue.schedule("a");
	expect(queue.take()).toBeNull();
	queue.flush();
	queue.schedule("b");
	queue.clear();
	await vi.advanceTimersByTimeAsync(60_000);
	expect(sent).toEqual([]);
});
