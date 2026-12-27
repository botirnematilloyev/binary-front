import { pan, toScene, zoomTo, type Camera } from "./camera";
import { distance, expand, intersects, round, union, type Point, type Rect } from "./geometry";
import { handlesFor, selectionFrame, type Handle } from "./handles";
import { History } from "./history";
import { isSegment, linkAt, mapLinks, routeLine, withFollowers } from "./links";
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
	labelAt,
	labelSlot,
	LINE_HEIGHT,
	resizeGrid,
	restyleElement,
	writeLabel,
	type BoardElement,
	type LabelSlot,
	type Link,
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
	/** Bitta jadval tanlangan bo'lsa — uning o'lchami. */
	gridCols: number | null;
	gridRows: number | null;
}

/** Yozilayotgan matn. Maydonni `BoardView` ko'rsatadi. */
export interface TextDraft extends Pick<TextElement, "id" | "x" | "y" | "text" | "size" | "color"> {
	isNew: boolean;
}

/** Katak, tugun yoki chiziqdagi yozuv tahriri. */
export interface LabelDraft {
	id: string;
	color: ColorName;
	slot: LabelSlot;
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
	private labelDraft: LabelDraft | null = null;
	private index: { scene: Scene; byId: ReadonlyMap<string, BoardElement> } | null = null;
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

	get editingLabel(): LabelDraft | null {
		return this.labelDraft;
	}

	readonly find = (id: string): BoardElement | undefined => {
		if (this.index?.scene !== this.current) {
			this.index = { scene: this.current, byId: new Map(this.current.map((el) => [el.id, el])) };
		}
		return this.index.byId.get(id);
	};

	readonly linkAt = (point: Point, other: Point): Link | undefined =>
		linkAt(this.current, point, other, this.tolerance());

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
		return handlesFor(this.selectedElements(), this.currentCamera.zoom, this.linkAt);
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
			editingText: this.textDraft !== null || this.labelDraft !== null,
			...this.shownStyle(),
			...this.shownGrid(),
		};
	}

	private selectedGrid() {
		const [only, more] = this.current.filter((el) => this.selected.has(el.id));
		return more === undefined && only?.type === "grid" ? only : null;
	}

	private shownGrid(): Pick<EditorState, "gridCols" | "gridRows"> {
		const grid = this.selected.size === 1 ? this.selectedGrid() : null;
		return { gridCols: grid?.cols ?? null, gridRows: grid?.rows ?? null };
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
		const routed = isSegment(element) ? routeLine(element, this.find) : element;
		this.commit(addPatch(this.current, routed));
	}

	update(elements: readonly BoardElement[]): void {
		this.commit(updatePatch(this.current, withFollowers(this.current, this.find, elements)));
	}

	remove(ids: ReadonlySet<string>): void {
		this.commit(removePatch(this.current, ids));
	}

	removeSelected(): void {
		this.cancel();
		this.remove(this.selected);
	}

	/** Tanlangan jadvalga ustun yoki qator qo'shish (manfiy — olish). */
	resizeGrid(cols: number, rows: number): void {
		const grid = this.selectedGrid();
		if (grid !== null) this.update([resizeGrid(grid, cols, rows)]);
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
		// Nusxadagi chiziqlar nusxadagi shakllarga ulanadi, asliga emas.
		const ids = new Map(elements.map((el) => [el.id, createId()]));
		const copies = elements.map((el) => ({
			...mapLinks(el, (link) => {
				const id = ids.get(link.id);
				return id === undefined ? undefined : { ...link, id };
			}),
			id: ids.get(el.id)!,
			x: round(el.x + dx),
			y: round(el.y + dy),
		}));
		this.setTool("select");
		this.commit(
			copies.map((after, i) => ({ index: this.current.length + i, before: null, after })),
		);
		this.select(copies.map((el) => el.id));
	}

	/** Ko'rinayotgan joyning o'rtasiga, u band bo'lsa — bor chizmaning ostiga. */
	place(elements: readonly BoardElement[]): void {
		const box = union(elements.map(boundsOf));
		if (box === null) return;
		const center = toScene(this.currentCamera, this.center());
		const target = expand({ x: center.x - box.w / 2, y: center.y - box.h / 2, w: box.w, h: box.h }, PASTE_OFFSET);
		const taken = this.current.map(boundsOf);
		// Har qadam kamida bitta to'siqdan pastga tushadi, ya'ni tugaydi.
		for (;;) {
			const hit = union(taken.filter((rect) => intersects(rect, target)));
			if (hit === null) break;
			target.y = hit.y + hit.h + 1;
		}
		this.insertCopies(elements, { x: center.x, y: target.y + target.h / 2 });
		this.reveal(target);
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
		this.previewElements = withFollowers(this.current, this.find, elements);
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

	// ---- yozuv ----

	startLabel(target: BoardElement, key: number): void {
		const slot = labelSlot(target, key);
		if (slot === null) return;
		this.cancel();
		this.selected = new Set([target.id]);
		this.labelDraft = { id: target.id, color: target.color, slot };
		this.changed();
	}

	/** `advance` — keyingi katakka o'tish: massiv ketma-ket to'ldiriladi. */
	finishLabel(text: string, advance: boolean): void {
		const draft = this.labelDraft;
		if (draft === null) return;
		this.labelDraft = null;
		const before = this.find(draft.id);
		if (before !== undefined && text !== draft.slot.text) {
			this.update([writeLabel(before, draft.slot.key, text)]);
		}
		const after = this.find(draft.id);
		if (advance && after !== undefined && draft.slot.next !== null) {
			this.startLabel(after, draft.slot.next);
			return;
		}
		// Tugun asbobi hali tanlangan bo'lsa, tanlov uning ishiga xalaqit beradi.
		if (this.toolId !== "select") this.selected = NOTHING;
		this.changed();
	}

	/** Tanlangan yagona elementning yozuvi — klaviaturadan. */
	editSelected(): boolean {
		const [only, more] = this.selectedElements();
		if (only === undefined || more !== undefined) return false;
		if (only.type === "text") this.startText(only);
		else this.startLabel(only, 0);
		return this.textDraft !== null || this.labelDraft !== null;
	}

	/** Matn yoki yozuv ustida — tahrirlash, bo'sh joyda — yangi matn. */
	doubleClick(screen: Point): void {
		if (this.toolId !== "select" || this.active !== null) return;
		const point = toScene(this.currentCamera, screen);
		const hit = this.hit(point);
		if (hit === null) this.startText(point);
		else if (hit.type === "text") this.startText(hit);
		else {
			const slot = labelAt(hit, point);
			if (slot !== null) this.startLabel(hit, slot.key);
		}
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

	/** Ko'rinmayotgan bo'lsa — kamera shu joyga suriladi, sig'masa uzoqlashadi. */
	private reveal(rect: Rect): void {
		const { width, height } = this.viewport;
		if (width === 0 || height === 0) return;
		// Yuqorida va pastda panellar turadi.
		const box = expand(rect, 70);
		const zoom = Math.min(this.currentCamera.zoom, width / rect.w, height / box.h);
		const fitted = zoomTo({ x: 0, y: 0, zoom: 1 }, zoom, { x: 0, y: 0 }).zoom;
		this.setCamera({
			zoom: fitted,
			x: rect.x + rect.w / 2 - width / 2 / fitted,
			y: rect.y + rect.h / 2 - height / 2 / fitted,
		});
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
