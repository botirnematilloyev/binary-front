import { pan, toScene, zoomTo, type Camera } from "./camera";
import { distance, expand, round, union, type Point, type Rect } from "./geometry";
import { handlesFor, selectionFrame, type Handle } from "./handles";
import { History } from "./history";
import {
	addPatch,
	applyPatch,
	createId,
	removePatch,
	updatePatch,
	type Patch,
	type Scene,
} from "./scene";
import {
	boundsOf,
	elementLevel,
	hitElement,
	LINE_HEIGHT,
	restyleElement,
	type BoardElement,
	type TextElement,
} from "./shapes";
import { FONT_SIZES, levelOf, type BoardStyle, type Level } from "./style";
import type { ColorName } from "./theme";
import { createTools, type Tool, type ToolId } from "./tools";

/** Panel ko'rsatadigan holat. O'zgarmasa, ob'ekt ham o'sha-o'sha qoladi. */
export interface EditorState {
	tool: ToolId;
	zoom: number;
	canUndo: boolean;
	canRedo: boolean;
	selectedCount: number;
	editingText: boolean;
	/** Tanlangan elementlarniki, tanlov bo'lmasa — keyingisi uchun. `null` — har xil. */
	color: ColorName | null;
	level: Level | null;
}

/** Yozilayotgan matn. Maydonni `BoardView` ko'rsatadi. */
export interface TextDraft extends Pick<TextElement, "id" | "x" | "y" | "text" | "size" | "color"> {
	isNew: boolean;
}

/** Bosish uchun chidamlilik, ekran pikselida. Barmoq sichqonchadan yo'g'on. */
const HIT_TOLERANCE = { fine: 8, coarse: 16 };
const PASTE_OFFSET = 20;

const NOTHING: ReadonlySet<string> = new Set();

/**
 * Doskaning butun mantig'i — DOM'siz va React'siz.
 *
 * Ekranga chizish va hodisalarni tinglash `BoardView` da; shu tufayli bu
 * sinf brauzersiz testlanadi.
 */
export class BoardEditor {
	private current: Scene;
	private currentCamera: Camera = { x: 0, y: 0, zoom: 1 };
	private selected: ReadonlySet<string> = NOTHING;
	private previewElements: readonly BoardElement[] = [];
	private marqueeRect: Rect | null = null;
	private erasingIds: ReadonlySet<string> = NOTHING;
	private textDraft: TextDraft | null = null;
	private currentStyle: BoardStyle = { color: "fg", level: "thin" };
	private coarse = false;

	private readonly history = new History();
	private readonly tools = createTools();
	private toolId: ToolId = "select";
	/** Ayni damda bosib turilgan asbob. */
	private active: Tool | null = null;

	private viewport = { width: 0, height: 0 };
	/** Saqlangan chizma boshqa ekranda chizilgan bo'lishi mumkin: birinchi o'lchamda ko'rinadigan qilinadi. */
	private fitPending: boolean;
	private state: EditorState;
	private readonly stateListeners = new Set<() => void>();
	private readonly viewListeners = new Set<() => void>();

	constructor(scene: Scene = []) {
		this.current = scene;
		this.fitPending = scene.length > 0;
		this.state = this.readState();
	}

	// ---- o'qish ----

	get scene(): Scene {
		return this.current;
	}

	get camera(): Camera {
		return this.currentCamera;
	}

	get selection(): ReadonlySet<string> {
		return this.selected;
	}

	/** Harakat tugamagan elementlar: yangisi yoki sahnadagining surilgan nusxasi. */
	get preview(): readonly BoardElement[] {
		return this.previewElements;
	}

	get marquee(): Rect | null {
		return this.marqueeRect;
	}

	/** O'chirg'ich tekkan, lekin hali o'chmagan elementlar. */
	get erasing(): ReadonlySet<string> {
		return this.erasingIds;
	}

	get editingText(): TextDraft | null {
		return this.textDraft;
	}

	/** Keyingi chiziladigan element uchun. */
	get style(): BoardStyle {
		return this.currentStyle;
	}

	/** Surilayotgan bo'lsa — surilgan joyida. */
	selectedElements(): BoardElement[] {
		if (this.selected.size === 0) return [];
		const preview = new Map(this.previewElements.map((el) => [el.id, el]));
		return this.current
			.filter((el) => this.selected.has(el.id))
			.map((el) => preview.get(el.id) ?? el);
	}

	selectionBounds(): Rect | null {
		return selectionFrame(this.selectedElements(), this.currentCamera.zoom);
	}

	handles(): Handle[] {
		return handlesFor(this.selectedElements(), this.currentCamera.zoom);
	}

	handleAt(point: Point): Handle | null {
		const reach = this.tolerance();
		return this.handles().find((handle) => distance(handle.point, point) <= reach) ?? null;
	}

	private tolerance(): number {
		return (this.coarse ? HIT_TOLERANCE.coarse : HIT_TOLERANCE.fine) / this.currentCamera.zoom;
	}

	/** Nuqta ostidagi eng ustki element. */
	hit(point: Point): BoardElement | null {
		const tolerance = this.tolerance();
		for (let i = this.current.length - 1; i >= 0; i--) {
			const el = this.current[i]!;
			if (hitElement(el, point, tolerance)) return el;
		}
		return null;
	}

	hitAll(point: Point): string[] {
		const tolerance = this.tolerance();
		return this.current.filter((el) => hitElement(el, point, tolerance)).map((el) => el.id);
	}

	cursorAt(screen: Point | null): string {
		const tool = this.active ?? this.tools[this.toolId];
		if (this.active !== null || screen === null) return tool.cursor;
		return tool.cursorAt?.(toScene(this.currentCamera, screen), this) ?? tool.cursor;
	}

	// ---- obuna ----

	/** Panel uchun: faqat `getState()` natijasi o'zgarganda. */
	readonly subscribe = (listener: () => void): (() => void) => {
		this.stateListeners.add(listener);
		return () => this.stateListeners.delete(listener);
	};

	readonly getState = (): EditorState => this.state;

	/** Chizish uchun: ko'rinishga ta'sir qiladigan HAR o'zgarishda. */
	onViewChange(listener: () => void): () => void {
		this.viewListeners.add(listener);
		return () => this.viewListeners.delete(listener);
	}

	private changed(): void {
		for (const listener of this.viewListeners) listener();

		const next = this.readState();
		const keys = Object.keys(next) as (keyof EditorState)[];
		if (keys.every((key) => next[key] === this.state[key])) return;
		this.state = next;
		for (const listener of this.stateListeners) listener();
	}

	private readState(): EditorState {
		return {
			tool: this.toolId,
			zoom: this.currentCamera.zoom,
			canUndo: this.history.canUndo,
			canRedo: this.history.canRedo,
			selectedCount: this.selected.size,
			editingText: this.textDraft !== null,
			...this.shownStyle(),
		};
	}

	private shownStyle(): Pick<EditorState, "color" | "level"> {
		if (this.textDraft !== null) {
			const { color, size } = this.textDraft;
			return { color, level: levelOf(FONT_SIZES, size) };
		}
		if (this.selected.size === 0) return this.currentStyle;
		const elements = this.current.filter((el) => this.selected.has(el.id));
		const color = elements[0]?.color ?? null;
		const level = elements[0] === undefined ? null : elementLevel(elements[0]);
		return {
			color: elements.every((el) => el.color === color) ? color : null,
			level: elements.every((el) => elementLevel(el) === level) ? level : null,
		};
	}

	// ---- sahnani o'zgartirish: har chaqiruv — bitta undo qadami ----

	add(element: BoardElement): void {
		this.commit(addPatch(this.current, element));
	}

	update(elements: readonly BoardElement[]): void {
		this.commit(updatePatch(this.current, elements));
	}

	remove(ids: ReadonlySet<string>): void {
		this.commit(removePatch(this.current, ids));
	}

	removeSelected(): void {
		this.cancel();
		this.remove(this.selected);
	}

	/** Tanlangan elementlarga va keyingi chiziladiganlarga. */
	setStyle(style: Partial<BoardStyle>): void {
		this.currentStyle = { ...this.currentStyle, ...style };
		this.update(this.selectedElements().map((el) => restyleElement(el, style)));
		this.changed();
	}

	/**
	 * Nusxalarni qo'shib, ularni tanlaydi. `center` berilsa — o'rtasi
	 * o'sha yerda, aks holda asl nusxadan biroz siljigan.
	 */
	insertCopies(elements: readonly BoardElement[], center?: Point): void {
		const box = union(elements.map(boundsOf));
		if (box === null) return;
		const dx = center === undefined ? PASTE_OFFSET : center.x - box.x - box.w / 2;
		const dy = center === undefined ? PASTE_OFFSET : center.y - box.y - box.h / 2;
		const copies = elements.map((el) => ({
			...el,
			id: createId(),
			x: round(el.x + dx),
			y: round(el.y + dy),
		}));
		this.setTool("select");
		this.commit(
			copies.map((after, i) => ({ index: this.current.length + i, before: null, after })),
		);
		this.select(copies.map((el) => el.id));
	}

	duplicateSelected(): void {
		this.insertCopies(this.selectedElements());
	}

	undo(): void {
		this.cancel();
		const patch = this.history.undo();
		if (patch !== null) this.apply(patch);
	}

	redo(): void {
		this.cancel();
		const patch = this.history.redo();
		if (patch !== null) this.apply(patch);
	}

	private commit(patch: Patch): void {
		if (patch.length === 0) return;
		this.history.push(patch);
		this.apply(patch);
	}

	private apply(patch: Patch): void {
		this.current = applyPatch(this.current, patch);
		if (this.selected.size > 0) {
			// Yo'q bo'lgan element tanlangan bo'lib qolmasin.
			const alive = this.current.filter((el) => this.selected.has(el.id));
			this.selected = new Set(alive.map((el) => el.id));
		}
		this.changed();
	}

	// ---- tanlov va vaqtinchalik ko'rinish ----

	select(ids: Iterable<string>): void {
		this.selected = new Set(ids);
		this.changed();
	}

	selectAll(): void {
		this.setTool("select");
		this.select(this.current.map((el) => el.id));
	}

	setPreview(elements: readonly BoardElement[]): void {
		this.previewElements = elements;
		this.changed();
	}

	setMarquee(rect: Rect): void {
		this.marqueeRect = rect;
		this.changed();
	}

	setErasing(ids: ReadonlySet<string>): void {
		this.erasingIds = ids;
		this.changed();
	}

	// ---- matn ----

	/** Bor matnni tahrirlash yoki nuqtadan yangisini boshlash. */
	startText(target: TextElement | Point): void {
		this.setTool("select");
		this.selected = NOTHING;
		if ("type" in target) {
			const { id, x, y, text, size, color } = target;
			this.textDraft = { id, x, y, text, size, color, isNew: false };
		} else {
			const { color, level } = this.currentStyle;
			const size = FONT_SIZES[level];
			this.textDraft = {
				id: createId(),
				x: round(target.x),
				// Bosilgan joy — birinchi qatorning o'rtasi.
				y: round(target.y - (size * LINE_HEIGHT) / 2),
				text: "",
				size,
				color,
				isNew: true,
			};
		}
		this.changed();
	}

	/** Bo'sh matn element bo'lib qolmaydi: yangisi tashlanadi, eskisi o'chadi. */
	finishText(text: string, size: { w: number; h: number }): void {
		const draft = this.textDraft;
		if (draft === null) return;
		this.textDraft = null;

		const before = this.current.find((el) => el.id === draft.id);
		if (text.trim() === "") {
			if (before !== undefined) this.remove(new Set([draft.id]));
		} else if (draft.isNew) {
			const { id, x, y, size: fontSize, color } = draft;
			this.add({ id, type: "text", x, y, text, size: fontSize, color, ...size });
			this.selected = new Set([id]);
		} else if (before?.type === "text") {
			if (before.text !== text) this.update([{ ...before, text, ...size }]);
			this.selected = new Set([draft.id]);
		}
		this.changed();
	}

	/** Matn ustida — tahrirlash, bo'sh joyda — yangi matn. */
	doubleClick(screen: Point): void {
		if (this.toolId !== "select" || this.active !== null) return;
		const point = toScene(this.currentCamera, screen);
		const hit = this.hit(point);
		if (hit === null) this.startText(point);
		else if (hit.type === "text") this.startText(hit);
	}

	// ---- asbob va harakat ----

	setTool(id: ToolId): void {
		this.cancel();
		this.toolId = id;
		if (id !== "select") this.selected = NOTHING;
		this.changed();
	}

	get isBusy(): boolean {
		return this.active !== null;
	}

	/** `panning` — tanlangan asbobdan qat'i nazar surish (Space, o'rta tugma). */
	pointerDown(
		screen: Point,
		options: { shift?: boolean; panning?: boolean; coarse?: boolean } = {},
	): void {
		this.cancel();
		this.coarse = options.coarse ?? false;
		this.active = options.panning ? this.tools.hand : this.tools[this.toolId];
		this.active.onDown(this.pointer(screen, options.shift), this);
		this.changed();
	}

	pointerMove(screen: Point, options: { shift?: boolean } = {}): void {
		this.active?.onMove(this.pointer(screen, options.shift), this);
	}

	pointerUp(screen: Point, options: { shift?: boolean } = {}): void {
		const tool = this.active;
		if (tool === null) return;
		// Avval bo'shatiladi: `onUp` asbobni almashtirsa, bu bekor qilish emas.
		this.active = null;
		this.clearTransient();
		tool.onUp(this.pointer(screen, options.shift), this);
		this.changed();
	}

	/** Harakatni izsiz bekor qilish: Escape, ikkinchi barmoq, `pointercancel`. */
	cancel(): void {
		if (this.active === null) return;
		this.active.onCancel();
		this.active = null;
		this.clearTransient();
		this.changed();
	}

	private clearTransient(): void {
		this.previewElements = [];
		this.marqueeRect = null;
		this.erasingIds = NOTHING;
	}

	private pointer(screen: Point, shift = false) {
		return { screen, scene: toScene(this.currentCamera, screen), shift };
	}

	// ---- kamera ----

	setViewport(width: number, height: number): void {
		this.viewport = { width, height };
		// Yashirilgan doskaning o'lchami 0 — u hali birinchi ko'rinish emas.
		if (this.fitPending && width > 0 && height > 0) {
			this.fitPending = false;
			this.zoomToFit();
		}
		this.changed();
	}

	panBy(dx: number, dy: number): void {
		this.setCamera(pan(this.currentCamera, dx, dy));
	}

	zoomBy(factor: number, anchor: Point = this.center()): void {
		this.setCamera(zoomTo(this.currentCamera, this.currentCamera.zoom * factor, anchor));
	}

	resetZoom(): void {
		this.setCamera(zoomTo(this.currentCamera, 1, this.center()));
	}

	/** Hamma chizma ko'rinsin. Kichik chizma kattalashtirilmaydi. */
	zoomToFit(): void {
		const content = union(this.current.map(boundsOf));
		const { width, height } = this.viewport;
		if (content === null || width === 0 || height === 0) return;
		const box = expand(content, 40);
		const zoom = Math.min(1, width / box.w, height / box.h);
		const fitted = zoomTo({ x: 0, y: 0, zoom: 1 }, zoom, { x: 0, y: 0 });
		this.setCamera({
			zoom: fitted.zoom,
			x: box.x + box.w / 2 - width / 2 / fitted.zoom,
			y: box.y + box.h / 2 - height / 2 / fitted.zoom,
		});
	}

	center(): Point {
		return { x: this.viewport.width / 2, y: this.viewport.height / 2 };
	}

	private setCamera(camera: Camera): void {
		this.currentCamera = camera;
		this.changed();
	}
}
