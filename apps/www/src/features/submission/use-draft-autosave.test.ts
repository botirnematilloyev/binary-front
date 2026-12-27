// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, submissionsApi } from "@binary/api";
import { readLocalDraft } from "./local-drafts";
import { useDraftAutosave } from "./use-draft-autosave";

const session = vi.hoisted(() => ({ token: "t" as string | null }));

vi.mock("@binary/session", () => ({
	getFreshAccessTokenSync: () => session.token,
	withFreshToken: (call: (token: string) => Promise<unknown>) => call("t"),
}));
vi.mock("@binary/api", async (original) => ({
	...(await original<typeof import("@binary/api")>()),
	submissionsApi: { saveDraft: vi.fn() },
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const saveDraft = vi.mocked(submissionsApi.saveDraft);
const language = { code: "py3" } as never;
const saved = (at = 100) => ({ language, source_code: "", updated_at: at });
const sentCodes = () => saveDraft.mock.calls.map(([, input]) => input.sourceCode);

let root: Root;
let hook: ReturnType<typeof useDraftAutosave>;

function Host({ userId }: { userId: number | null }) {
	hook = useDraftAutosave({ slug: "a", problemId: 1, userId });
	return null;
}

const mount = (userId: number | null = 7) => act(async () => root.render(createElement(Host, { userId })));
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const type = (code: string) => act(async () => hook.schedule("py3", code));

beforeEach(async () => {
	vi.useFakeTimers({ now: 1_000_000 });
	localStorage.clear();
	session.token = "t";
	saveDraft.mockReset().mockResolvedValue(saved());
	root = createRoot(document.createElement("div"));
	await mount();
});

afterEach(async () => {
	await act(async () => root.unmount());
	vi.useRealTimers();
});

describe("useDraftAutosave", () => {
	it("brauzerga 300 ms da, serverga 2 s da yozadi", async () => {
		await type("a");
		await wait(299);
		expect(readLocalDraft(7, 1, "py3")).toBeNull();
		await wait(1);
		expect(readLocalDraft(7, 1, "py3")).toMatchObject({ code: "a", synced: false });
		expect(hook.status).toBe("saved");

		await wait(1_699);
		expect(saveDraft).not.toHaveBeenCalled();
		await wait(1);
		expect(sentCodes()).toEqual(["a"]);
		expect(readLocalDraft(7, 1, "py3")).toMatchObject({ synced: true, base: 100 });
	});

	it("to'xtovsiz yozganda ham har 10 s da yuboradi", async () => {
		for (let i = 0; i < 25; i++) {
			await type(`v${i}`);
			await wait(1_000);
		}
		expect(saveDraft).toHaveBeenCalledTimes(3);
	});

	it("oldingi so'rov tugamaguncha keyingisi ketmaydi", async () => {
		let finish!: () => void;
		saveDraft.mockReturnValueOnce(new Promise((resolve) => (finish = () => resolve(saved()))));
		await type("a");
		await wait(2_000);
		await type("b");
		await act(async () => hook.flush());
		await wait(30_000);
		expect(sentCodes()).toEqual(["a"]);

		await act(async () => finish());
		await wait(2_000);
		expect(sentCodes()).toEqual(["a", "b"]);
	});

	it("o'tkinchi xatoda qayta urinadi, 4xx da yo'q", async () => {
		saveDraft.mockRejectedValueOnce(new Error("tarmoq"));
		await type("a");
		await wait(2_000);
		expect(hook.status).toBe("localOnly");
		await wait(10_000);
		expect(sentCodes()).toEqual(["a", "a"]);
		expect(hook.status).toBe("saved");

		saveDraft.mockRejectedValueOnce(new ApiError(413, "katta"));
		await type("b");
		await wait(60_000);
		expect(sentCodes()).toEqual(["a", "a", "b"]);
		expect(hook.status).toBe("localOnly");
	});

	it("xatodan keyin eskisini emas, yangi kodni yuboradi", async () => {
		let fail!: () => void;
		saveDraft.mockReturnValueOnce(new Promise((_, reject) => (fail = () => reject(new Error("x")))));
		await type("a");
		await wait(2_000);
		await type("b");
		await act(async () => fail());
		await wait(10_000);
		expect(sentCodes()).toEqual(["a", "b"]);
	});

	it("flush kutmasdan yuboradi, serverda bor kodni esa yubormaydi", async () => {
		await type("a");
		await act(async () => hook.flush());
		expect(sentCodes()).toEqual(["a"]);
		await type("a");
		await act(async () => hook.flush());
		await wait(20_000);
		expect(sentCodes()).toEqual(["a"]);
	});

	it("yopilishda darhol va keepalive bilan yuboradi", async () => {
		await type("a");
		await act(async () => void window.dispatchEvent(new Event("pagehide")));
		expect(saveDraft).toHaveBeenCalledExactlyOnceWith(
			"a",
			{ language: "py3", sourceCode: "a" },
			{ token: "t", keepalive: true },
		);
		expect(readLocalDraft(7, 1, "py3")).toMatchObject({ code: "a", synced: true });
		await wait(20_000);
		expect(saveDraft).toHaveBeenCalledTimes(1);
	});

	it("yopilishda token eskirgan bo'lsa faqat brauzerda qoladi, taymer esa ishlayveradi", async () => {
		session.token = null;
		await type("a");
		await act(async () => void window.dispatchEvent(new Event("pagehide")));
		expect(saveDraft).not.toHaveBeenCalled();
		expect(readLocalDraft(7, 1, "py3")).toMatchObject({ code: "a", synced: false });
		await wait(2_000);
		expect(sentCodes()).toEqual(["a"]);
	});

	it("komponent ketganda saqlaydi va taymer qoldirmaydi", async () => {
		await type("a");
		await act(async () => root.render(null));
		expect(sentCodes()).toEqual(["a"]);
		await wait(20_000);
		expect(saveDraft).toHaveBeenCalledTimes(1);
	});

	it("mehmon uchun hech narsa saqlamaydi", async () => {
		await mount(null);
		await type("a");
		await wait(20_000);
		expect(saveDraft).not.toHaveBeenCalled();
		expect(localStorage).toHaveLength(0);
	});
});
