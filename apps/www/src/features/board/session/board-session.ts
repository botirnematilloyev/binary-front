import { ApiError, boardsApi } from "@binary/api";
import { BoardEditor, MAX_ELEMENTS, parseScene, serializeScene, type Scene } from "@binary/board";
import { autosaveStatus, isTransient, SaveQueue, type AutosaveStatus } from "@/shared/autosave";
import type { LocalBoardStore } from "./local-boards";
import { resolveBoard, type LocalBoard, type ServerBoard } from "./resolve-board";

export interface BoardApi {
	load(signal?: AbortSignal): Promise<ServerBoard | null>;
	/** `leaving` — sahifa yopilyapti: tokenni yangilashni kutib bo'lmaydi. */
	save(input: { text: string; baseRevision: number; leaving: boolean }): Promise<{ revision: number }>;
	/** Hozir, kutmasdan yuborsa bo'ladimi. */
	canSaveNow(): boolean;
}

/** Tanlash oynasida ko'rsatiladi. */
export interface Version {
	at: number;
	elements: number;
}

export type BoardPhase =
	| { name: "loading" }
	| { name: "loadError" }
	/** Chizma bu kod o'qiy olmaydigan formatda. Ustidan yozilMAYDI. */
	| { name: "unreadable" }
	/** Charxlash: chizma takrorlash muddatidan oldingi. */
	| { name: "old"; at: number }
	| { name: "conflict"; mine: Version; server: Version }
	| { name: "open"; editor: BoardEditor };

export interface BoardSessionState {
	phase: BoardPhase;
	status: AutosaveStatus | "tooLarge";
}

const LOCAL_DELAY_MS = 300;
/** Chizma koddan katta, shuning uchun server so'rovi ham ikki barobar siyrak. */
const SERVER_INTERVAL_MS = 20_000;
const SERVER_MIN_DELAY_MS = 2_000;
/** Brauzerda nusxa bor bo'lsa, sekin serverni uzoq kutmaymiz. */
const LOAD_TIMEOUT_MS = 4_000;

const EMPTY_TEXT = toText([]);

function toText(scene: Scene): string {
	return JSON.stringify(serializeScene(scene));
}

function toScene(text: string): Scene | null {
	try {
		return parseScene(JSON.parse(text));
	} catch {
		return null;
	}
}

function hasStatus(error: unknown, status: number): boolean {
	return error instanceof ApiError && error.status === status;
}

/**
 * Bitta masaladagi doska: ochish, ikki qatlamli avtosaqlash va ziddiyat.
 * React'siz — brauzersiz testlanadi.
 *
 *   1. Brauzer (IndexedDB) — har o'zgarishdan ~300 ms keyin.
 *   2. Server — ko'pi bilan har 20 s da bitta so'rov, bittadan.
 */
export class BoardSession {
	private state: BoardSessionState = { phase: { name: "loading" }, status: "idle" };
	private readonly listeners = new Set<() => void>();

	private editor: BoardEditor | null = null;
	private scene: Scene = [];
	private changedAt = 0;
	private lastText: { scene: Scene; text: string } | null = null;

	/** Serverdagi biz bilgan versiya va uning matni; `null` — matni noma'lum. */
	private revision = 0;
	private serverText: string | null = null;
	private unconfirmed: string | null = null;

	private localTimer: ReturnType<typeof setTimeout> | null = null;
	private localOk: boolean | null = null;
	private serverOk: boolean | null = null;
	/** Backend'da doska yo'q (hali yangilanmagan): faqat brauzerda saqlanadi. */
	private localOnly = false;
	private leaving = false;
	private disposed = false;

	private held: { scene: Scene; push: boolean } | null = null;
	private conflict: { mine: LocalBoard; server: ServerBoard } | null = null;

	private readonly queue = new SaveQueue<Scene>({
		minDelayMs: SERVER_MIN_DELAY_MS,
		intervalMs: SERVER_INTERVAL_MS,
		isSaved: (scene) => this.textOf(scene) === this.serverText,
		shouldRetry: (error) => !this.disposed && isTransient(error),
		send: (scene) => this.send(scene),
	});

	constructor(
		private readonly api: BoardApi,
		private readonly local: LocalBoardStore,
		/** Charxlash muddati (Unix ms): undan oldingi chizma darhol ochilmaydi. */
		private readonly reviewSince: number | null = null,
	) {}

	readonly subscribe = (listener: () => void): (() => void) => {
		this.listeners.add(listener);
		return () => this.listeners.delete(listener);
	};

	readonly getState = (): BoardSessionState => this.state;

	// ---- ochish ----

	async start(): Promise<void> {
		this.setPhase({ name: "loading" });
		const local = await this.local.read();
		let server: ServerBoard | null = null;
		try {
			server = await this.api.load(local === null ? undefined : AbortSignal.timeout(LOAD_TIMEOUT_MS));
		} catch (error) {
			if (this.disposed) return;
			this.localOnly = hasStatus(error, 404);
			// Bo'sh doska ko'rsatilMAYDI: odam chizmasi yo'qolgan deb o'ylardi.
			if (local === null && !this.localOnly) {
				this.setPhase({ name: "loadError" });
				return;
			}
			this.localOk = true;
			this.serverOk = false;
			this.revision = local?.base ?? 0;
			this.unconfirmed = local?.unconfirmed ?? null;
			this.present(local?.text ?? EMPTY_TEXT, local?.at ?? 0, true);
			return;
		}
		if (this.disposed) return;

		const result = resolveBoard(local, server);
		this.revision = server?.revision ?? 0;
		this.serverText = server?.text ?? EMPTY_TEXT;
		switch (result.kind) {
			case "empty":
				this.present(EMPTY_TEXT, 0, false);
				break;
			case "server":
				// Yopilishda yetib borgan, lekin javobini sahifa ko'rmagan nusxa.
				if (local !== null) void this.local.remove();
				this.present(result.server.text, result.server.at, false);
				break;
			case "local":
				this.present(result.local.text, result.local.at, true);
				break;
			case "conflict":
				this.revision = result.local.base;
				this.enterConflict(result.local, result.server);
				break;
		}
	}

	private present(text: string, at: number, push: boolean): void {
		const scene = toScene(text);
		if (scene === null) {
			this.setPhase({ name: "unreadable" });
			return;
		}
		this.changedAt = at;
		if (this.reviewSince !== null && at < this.reviewSince && scene.length > 0) {
			this.held = { scene, push };
			this.setPhase({ name: "old", at });
			return;
		}
		this.open(scene, push);
	}

	private open(scene: Scene, push: boolean): void {
		this.editor = new BoardEditor(scene);
		this.scene = scene;
		this.editor.onViewChange(this.onEditorChange);
		this.setPhase({ name: "open", editor: this.editor });
		if (push) this.pushNow(scene);
	}

	/** Kutmasdan: keyingi o'zgarish yuborilmagan nusxa bilan aralashmasin. */
	private pushNow(scene: Scene): void {
		if (this.localOnly) return;
		this.queue.schedule(scene);
		this.queue.flush();
	}

	/** Eski doska: ochish yoki o'chirib, bo'shidan boshlash. */
	resolveOld(choice: "open" | "clear"): void {
		if (this.held === null) return;
		const { scene, push } = this.held;
		this.held = null;
		if (choice === "open") {
			this.open(scene, push);
			return;
		}
		this.changedAt = Date.now();
		this.open([], true);
		this.saveLocal();
	}

	// ---- saqlash ----

	private readonly onEditorChange = (): void => {
		const scene = this.editor?.scene;
		if (scene === undefined || scene === this.scene) return;
		this.scene = scene;
		this.changedAt = Date.now();
		if (this.localTimer !== null) clearTimeout(this.localTimer);
		this.localTimer = setTimeout(() => this.saveLocal(), LOCAL_DELAY_MS);
		if (!this.localOnly && this.conflict === null) this.queue.schedule(scene);
	};

	private saveLocal(): void {
		if (this.localTimer !== null) clearTimeout(this.localTimer);
		this.localTimer = null;
		// Yopilgandan keyin nusxa keyingi ochilgan sessiyaniki.
		if (this.editor === null || this.disposed) return;

		const text = this.textOf(this.scene);
		if (text === this.serverText) {
			// `null` qoladi: hali chizilmagan doskada "Saqlandi" chalg'itardi.
			if (this.localOk !== null) this.localOk = true;
			void this.local.remove();
			this.publish();
			return;
		}
		if (this.scene.length > MAX_ELEMENTS) {
			this.publish();
			return;
		}
		const { revision: base, changedAt: at, unconfirmed } = this;
		void this.local.write({ text, base, at, unconfirmed }).then((ok) => {
			this.localOk = ok;
			this.publish();
		});
	}

	private async send(scene: Scene): Promise<void> {
		const text = this.textOf(scene);
		if (!this.fits(scene)) return;
		const previous = this.unconfirmed;
		this.unconfirmed = text;
		this.saveLocal();
		try {
			const saved = await this.api.save({ text, baseRevision: this.revision, leaving: this.leaving });
			this.confirm(saved.revision, text);
		} catch (error) {
			if (hasStatus(error, 409)) {
				this.unconfirmed = previous;
				await this.onStale(scene);
				return;
			}
			if (hasStatus(error, 404)) {
				this.localOnly = true;
				this.queue.clear();
			}
			this.serverOk = false;
			this.publish();
			throw error;
		}
	}

	private confirm(revision: number, text: string): void {
		this.revision = revision;
		this.serverText = text;
		this.unconfirmed = null;
		this.serverOk = true;
		this.saveLocal();
		this.publish();
	}

	/**
	 * Server "boshqa joyda o'zgargan" dedi. Haqiqiy ziddiyat bo'lmasligi
	 * ham mumkin: javobi yo'qolgan so'rovimiz aslida yetib borgan.
	 */
	private async onStale(scene: Scene): Promise<void> {
		const server = await this.api.load();
		if (server === null || server.text === this.unconfirmed) {
			this.confirm(server?.revision ?? 0, server?.text ?? EMPTY_TEXT);
			await this.send(scene);
			return;
		}
		this.queue.clear();
		if (this.disposed) return;
		const mine = { text: this.textOf(this.scene), base: this.revision, at: this.changedAt, unconfirmed: null };
		this.enterConflict(mine, server);
	}

	private enterConflict(mine: LocalBoard, server: ServerBoard): void {
		this.conflict = { mine, server };
		const count = (text: string) => toScene(text)?.length ?? 0;
		this.setPhase({
			name: "conflict",
			mine: { at: mine.at, elements: count(mine.text) },
			server: { at: server.at, elements: count(server.text) },
		});
	}

	resolveConflict(choice: "mine" | "server"): void {
		if (this.conflict === null) return;
		const { mine, server } = this.conflict;
		this.conflict = null;
		this.revision = server.revision;
		this.serverText = server.text;
		this.unconfirmed = null;

		if (choice === "server") {
			this.dropEditor();
			void this.local.remove();
			this.present(server.text, server.at, false);
		} else if (this.editor !== null) {
			// Chizish paytida chiqqan ziddiyat: undo tarixi va joylashuv saqlansin.
			this.setPhase({ name: "open", editor: this.editor });
			this.pushNow(this.scene);
		} else {
			this.present(mine.text, mine.at, true);
		}
	}

	/** Sahifa yashirilyapti yoki yopilyapti: kutmasdan yozish. */
	hide(): void {
		this.saveLocal();
		if (!this.api.canSaveNow()) return;
		this.leaving = true;
		this.queue.flush(); // `send` ning boshi sinxron ishlaydi
		this.leaving = false;
	}

	dispose(): void {
		this.saveLocal();
		this.queue.flush();
		this.queue.stopTimer();
		this.disposed = true;
		this.dropEditor();
	}

	private dropEditor(): void {
		if (this.localTimer !== null) clearTimeout(this.localTimer);
		this.localTimer = null;
		this.editor = null;
	}

	// ---- holat ----

	private textOf(scene: Scene): string {
		if (this.lastText?.scene !== scene) this.lastText = { scene, text: toText(scene) };
		return this.lastText.text;
	}

	private fits(scene: Scene): boolean {
		return (
			scene.length <= MAX_ELEMENTS &&
			new TextEncoder().encode(this.textOf(scene)).length <= boardsApi.MAX_SCENE_BYTES
		);
	}

	private setPhase(phase: BoardPhase): void {
		this.state = { ...this.state, phase };
		this.publish(true);
	}

	private publish(force = false): void {
		const status = this.fits(this.scene) ? autosaveStatus(this.localOk, this.serverOk) : "tooLarge";
		if (!force && status === this.state.status) return;
		this.state = { ...this.state, status };
		for (const listener of this.listeners) listener();
	}
}
