import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@binary/api";
import { serializeScene, type BoardElement, type Scene } from "@binary/board";
import { BoardSession, type BoardApi } from "./board-session";
import type { LocalBoardStore } from "./local-boards";
import { resolveBoard, type LocalBoard, type ServerBoard } from "./resolve-board";

const rect = (id: string): BoardElement =>
	({ id, type: "rect", x: 0, y: 0, w: 10, h: 10, color: "fg", stroke: 2 }) as BoardElement;
const text = (...ids: string[]) => JSON.stringify(serializeScene(ids.map(rect)));
const idsOf = (value: string) => (JSON.parse(value) as { elements: { id: string }[] }).elements.map((el) => el.id);

/** Backend qoidalarining o'zi: versiya tekshiruvi va "o'sha chizma — xato emas". */
class FakeServer implements BoardApi {
	board: ServerBoard | null = null;
	failLoad: unknown = null;
	failSave: unknown = null;
	/** Yozadi, lekin javobi yo'qoladi. */
	loseReply = false;
	saves: string[] = [];
	leaving: boolean[] = [];
	fresh = true;

	async load() {
		if (this.failLoad !== null) throw this.failLoad;
		return this.board;
	}
	async save(input: { text: string; baseRevision: number; leaving: boolean }) {
		this.saves.push(input.text);
		this.leaving.push(input.leaving);
		if (this.failSave !== null) throw this.failSave;
		if (this.board?.text !== input.text) {
			if ((this.board?.revision ?? 0) !== input.baseRevision) throw new ApiError(409, "stale");
			this.board = { text: input.text, revision: input.baseRevision + 1, at: Date.now() };
		}
		if (this.loseReply) throw new Error("javob yo'qoldi");
		return { revision: this.board!.revision };
	}
	canSaveNow() {
		return this.fresh;
	}
	set(revision: number, ...ids: string[]) {
		this.board = { text: text(...ids), revision, at: Date.now() };
	}
}

class FakeStore implements LocalBoardStore {
	board: LocalBoard | null = null;
	ok = true;
	async read() {
		return this.board;
	}
	async write(board: LocalBoard) {
		if (this.ok) this.board = board;
		return this.ok;
	}
	async remove() {
		this.board = null;
	}
}

let server: FakeServer;
let store: FakeStore;
let session: BoardSession;

const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const phase = () => session.getState().phase;
const status = () => session.getState().status;
const editor = () => {
	const current = phase();
	if (current.name !== "open") throw new Error(`doska ochiq emas: ${current.name}`);
	return current.editor;
};
const shown = () => editor().scene.map((el) => el.id);
const start = async (reviewSince: number | null = null) => {
	session = new BoardSession(server, store, reviewSince);
	await session.start();
	await wait(0);
};

beforeEach(() => {
	vi.useFakeTimers({ now: 1_000_000_000 });
	server = new FakeServer();
	store = new FakeStore();
});
afterEach(() => {
	session?.dispose();
	vi.useRealTimers();
});

describe("saqlash", () => {
	it("chizilmaguncha hech narsa yubormaydi", async () => {
		await start();
		editor().panBy(10, 10);
		session.hide();
		await wait(60_000);
		expect(server.saves).toEqual([]);
		expect(status()).toBe("idle");
	});

	it("avval brauzerga, keyin serverga yozadi va nusxani tozalaydi", async () => {
		await start();
		editor().add(rect("a"));
		await wait(300);
		expect(store.board).toMatchObject({ text: text("a"), base: 0 });
		expect(server.saves).toEqual([]);
		await wait(1_700);
		expect(server.board).toMatchObject({ text: text("a"), revision: 1 });
		expect(store.board).toBeNull();
		expect(status()).toBe("saved");

		editor().add(rect("b"));
		await wait(17_999);
		expect(server.saves).toHaveLength(1);
		await wait(2_001);
		expect(server.board?.revision).toBe(2);
	});

	it("chizib qaytarilgan bo'sh doska uchun yozuv ochilmaydi", async () => {
		await start();
		editor().add(rect("a"));
		editor().undo();
		await wait(30_000);
		expect(server.saves).toEqual([]);
		expect(store.board).toBeNull();
	});

	it("tarmoq uzilganda brauzerda qoladi, qaytganda yuboradi", async () => {
		await start();
		server.failSave = new Error("tarmoq");
		editor().add(rect("a"));
		await wait(2_000);
		expect(status()).toBe("localOnly");
		server.failSave = null;
		await wait(20_000);
		expect(server.board?.revision).toBe(1);
		expect(status()).toBe("saved");
	});

	it("yopilayotganda darhol yuboradi, token eskirgan bo'lsa — keyingi ochilishda", async () => {
		await start();
		server.fresh = false;
		editor().add(rect("a"));
		session.hide();
		await wait(0);
		expect(server.saves).toEqual([]);
		expect(store.board?.text).toBe(text("a"));
		server.fresh = true;
		session.hide();
		await wait(0);
		expect(server.leaving).toEqual([true]);
		expect(server.board?.text).toBe(text("a"));
	});

	it("sahifadan ketganda oxirgi chiziq ham ketadi", async () => {
		await start();
		editor().add(rect("a"));
		session.dispose();
		await wait(30_000);
		expect(server.board?.text).toBe(text("a"));
		expect(server.saves).toHaveLength(1);
	});

	it("juda katta doska serverga yuborilmaydi va buni aytadi", async () => {
		await start();
		const big = Array.from({ length: 5_001 }, (_, i) => rect(`r${i}`));
		editor().insertCopies(big);
		await wait(30_000);
		expect(status()).toBe("tooLarge");
		expect(server.saves).toEqual([]);
		expect(store.board).toBeNull();
		editor().undo();
		await wait(300);
		expect(status()).not.toBe("tooLarge");
	});

	it("ikkala qatlam ham ishlamasa — xato ko'rinadi", async () => {
		store.ok = false;
		server.failSave = new Error("tarmoq");
		await start();
		editor().add(rect("a"));
		await wait(2_000);
		expect(status()).toBe("failed");
	});
});

describe("ochish", () => {
	const local = (base: number, ids: string[], unconfirmed: string | null = null): LocalBoard => ({
		text: text(...ids),
		base,
		at: Date.now(),
		unconfirmed,
	});

	it("nusxalardan to'g'risini tanlaydi", () => {
		const remote: ServerBoard = { text: text("s"), revision: 3, at: 1 };
		expect(resolveBoard(null, null).kind).toBe("empty");
		expect(resolveBoard(null, remote).kind).toBe("server");
		expect(resolveBoard(local(3, ["l"]), null)).toMatchObject({ kind: "local", revision: 0 });
		expect(resolveBoard(local(3, ["l"]), remote)).toMatchObject({ kind: "local", revision: 3 });
		expect(resolveBoard(local(2, ["s"]), remote).kind).toBe("server");
		expect(resolveBoard(local(2, ["l"], text("s")), remote)).toMatchObject({ kind: "local", revision: 3 });
		expect(resolveBoard(local(2, ["l"]), remote).kind).toBe("conflict");
	});

	it("yuborilmagan nusxani ochib, darhol yuboradi", async () => {
		server.set(3, "s");
		store.board = local(3, ["s", "l"]);
		await start();
		expect(shown()).toEqual(["s", "l"]);
		expect(server.board).toMatchObject({ text: text("s", "l"), revision: 4 });
		expect(store.board).toBeNull();
	});

	it("server javob bermasa: nusxa bor — ochiladi, yo'q — xato, bo'sh doska emas", async () => {
		server.failLoad = new Error("tarmoq");
		await start();
		expect(phase().name).toBe("loadError");
		server.failLoad = null;
		server.set(1, "s");
		await session.start();
		expect(shown()).toEqual(["s"]);

		server.failLoad = new Error("tarmoq");
		server.failSave = new Error("tarmoq");
		store.board = local(1, ["l"]);
		await start();
		expect(shown()).toEqual(["l"]);
		expect(status()).toBe("localOnly");
	});

	it("backend'da doska bo'lmasa faqat brauzerda ishlaydi", async () => {
		server.failLoad = new ApiError(404, "yo'q");
		await start();
		expect(status()).toBe("localOnly");
		editor().add(rect("a"));
		await wait(60_000);
		expect(server.saves).toEqual([]);
		expect(store.board?.text).toBe(text("a"));
		expect(status()).toBe("localOnly");
	});

	it("o'qib bo'lmaydigan chizma ustidan yozmaydi", async () => {
		server.board = { text: `{"version":99,"elements":[]}`, revision: 5, at: 1 };
		await start();
		expect(phase().name).toBe("unreadable");
		session.hide();
		await wait(60_000);
		expect(server.saves).toEqual([]);
	});
});

describe("ziddiyat", () => {
	const collide = async () => {
		server.set(1, "a");
		await start();
		server.set(2, "a", "tablet", "tablet2");
		editor().add(rect("laptop"));
		await wait(2_000);
	};

	it("so'raydi va tanlanmaguncha hech narsani bosib ketmaydi", async () => {
		await collide();
		expect(phase()).toMatchObject({ name: "conflict", mine: { elements: 2 }, server: { elements: 3 } });
		await wait(60_000);
		session.hide();
		expect(server.board?.revision).toBe(2);
		expect(store.board).toMatchObject({ text: text("a", "laptop"), base: 1 });
	});

	it("shu qurilmadagisi tanlansa — ustidan yozadi, undo joyida", async () => {
		await collide();
		session.resolveConflict("mine");
		await wait(0);
		expect(server.board).toMatchObject({ text: text("a", "laptop"), revision: 3 });
		expect(editor().getState().canUndo).toBe(true);
		expect(store.board).toBeNull();
	});

	it("serverdagisi tanlansa — o'sha ochiladi", async () => {
		await collide();
		session.resolveConflict("server");
		await wait(60_000);
		expect(shown()).toEqual(["a", "tablet", "tablet2"]);
		expect(server.board?.revision).toBe(2);
		expect(store.board).toBeNull();
		editor().add(rect("b"));
		await wait(20_000);
		expect(server.board?.revision).toBe(3);
	});

	it("ochilishda chiqqan ziddiyatda ham ishlaydi", async () => {
		server.set(4, "s");
		store.board = { text: text("l"), base: 2, at: 1, unconfirmed: null };
		await start();
		expect(phase().name).toBe("conflict");
		session.resolveConflict("mine");
		await wait(0);
		expect(shown()).toEqual(["l"]);
		expect(server.board).toMatchObject({ text: text("l"), revision: 5 });
	});

	it("javobi yo'qolgan o'z so'rovimiz ziddiyat emas", async () => {
		await start();
		server.loseReply = true;
		editor().add(rect("a"));
		await wait(2_000);
		server.loseReply = false;
		editor().add(rect("b"));
		await wait(20_000);
		expect(phase().name).toBe("open");
		expect(idsOf(server.board!.text)).toEqual(["a", "b"]);
	});

	it("javob yo'qolib, sahifa yangilansa ham ziddiyat chiqmaydi", async () => {
		await start();
		server.loseReply = true;
		editor().add(rect("a"));
		await wait(2_000);
		editor().add(rect("b"));
		await wait(300);
		server.loseReply = false;
		const left = store.board;
		session.dispose();
		store.board = left;
		server.set(1, "a");
		await start();
		expect(shown()).toEqual(["a", "b"]);
		expect(idsOf(server.board!.text)).toEqual(["a", "b"]);
	});
});

describe("charxlash", () => {
	const due = () => Date.now() + 1;

	it("muddatdan oldingi chizma so'ramasdan ochilmaydi", async () => {
		server.set(1, "a");
		await start(due());
		expect(phase().name).toBe("old");
		session.resolveOld("open");
		expect(shown()).toEqual(["a"]);
		await wait(60_000);
		expect(server.saves).toEqual([]);
	});

	it("toza boshlash eskisini o'chiradi", async () => {
		server.set(1, "a");
		await start(due());
		session.resolveOld("clear");
		await wait(0);
		expect(shown()).toEqual([]);
		expect(server.board).toMatchObject({ text: text(), revision: 2 });
		expect(store.board).toBeNull();
	});

	it("bo'sh yoki muddatdan keyingi chizma darhol ochiladi", async () => {
		server.set(1);
		await start(due());
		expect(shown()).toEqual([]);
		server.set(2, "a");
		await start(Date.now());
		expect(shown()).toEqual(["a"]);
	});
});
