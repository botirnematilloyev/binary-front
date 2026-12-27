import { toScene, type Camera } from "./camera";
import { readClipboard, writeClipboard } from "./clipboard";
import type { BoardEditor } from "./editor";
import type { Point } from "./geometry";
import { Pinch } from "./pinch";
import { renderOverlay, renderScene, type Surface } from "./render";
import { createId, type Scene } from "./scene";
import { MAX_TEXT, measureText } from "./shapes";
import { FONT_SIZES } from "./style";
import { LabelInput } from "./label-input";
import { TextInput, type CanvasInput } from "./text-input";
import type { BoardTheme } from "./theme";
import { TOOL_IDS, TOOL_KEYS } from "./tools";

/** Pastki qatlam qaysi holat uchun chizilgan. Biror narsa farq qilsa — qayta. */
interface Painted {
	scene: Scene;
	camera: Camera;
	theme: BoardTheme;
	hiddenKey: string;
}

/**
 * Editor bilan brauzer orasidagi yagona joy: canvas va hodisalar.
 *
 * Ikki qatlam: pastkisida butun chizma, ustkisida faqat hozir
 * o'zgarayotgan narsa. Qalam yurganda pastki qatlamga tegilmaydi, ya'ni
 * tezlik doskada nechta element borligiga bog'liq emas.
 */
export class BoardView {
	private readonly base: HTMLCanvasElement;
	private readonly overlay: HTMLCanvasElement;
	private readonly surfaces: { base: Surface; overlay: Surface };
	private readonly resize: ResizeObserver;
	private readonly abort = new AbortController();
	private readonly stopListening: () => void;

	private frame: number | null = null;
	private painted: Painted | null = null;
	private pointerId: number | null = null;
	private pointerType: string | null = null;
	/** Doskaga tegib turgan barmoqlar. */
	private readonly fingers = new Map<number, Point>();
	private pinch: Pinch | null = null;
	private penSeen = false;
	private gestureScale = 1;
	private input: CanvasInput | null = null;
	private hover: Point | null = null;
	private spaceHeld = false;

	/** `host` o'lchamga ega bo'lishi va `position` i `static` bo'lmasligi kerak. */
	constructor(
		private readonly host: HTMLElement,
		private readonly editor: BoardEditor,
		private theme: BoardTheme,
	) {
		this.base = createLayer(host);
		this.overlay = createLayer(host);
		this.surfaces = { base: createSurface(this.base), overlay: createSurface(this.overlay) };
		this.listen();
		this.stopListening = editor.onViewChange(() => {
			// Kadrni kutmasdan: telefon klaviaturasi faqat bosish hodisasi
			// ichida berilgan fokusda ochiladi.
			this.syncInput();
			this.schedule();
		});
		this.resize = new ResizeObserver(() => this.measure());
		this.resize.observe(host);
		this.measure();
	}

	setTheme(theme: BoardTheme): void {
		this.theme = theme;
		this.schedule();
	}

	/** Yozilayotgan matnni sahnaga o'tkazish — sahifa yopilayotganda. */
	commitText(): void {
		this.input?.finish();
	}

	dispose(): void {
		this.commitText();
		this.editor.cancel();
		this.abort.abort();
		this.resize.disconnect();
		this.stopListening();
		if (this.frame !== null) cancelAnimationFrame(this.frame);
		this.base.remove();
		this.overlay.remove();
	}

	// ---- chizish ----

	private measure(): void {
		const { clientWidth: width, clientHeight: height } = this.host;
		const ratio = window.devicePixelRatio || 1;
		for (const surface of [this.surfaces.base, this.surfaces.overlay]) {
			surface.width = width;
			surface.height = height;
			surface.ratio = ratio;
			surface.ctx.canvas.width = Math.round(width * ratio);
			surface.ctx.canvas.height = Math.round(height * ratio);
		}
		this.painted = null;
		this.editor.setViewport(width, height);
		// O'lcham berish canvas'ni tozalaydi: kadr kutilsa, doska lipillaydi.
		this.paint();
	}

	private repaint(): void {
		this.painted = null;
		this.schedule();
	}

	private syncInput(): void {
		const input = this.createInput();
		if (input === null) return;
		this.input = input;
		input.layout(this.editor.camera, this.theme);
		input.focus();
	}

	/** `null` — hech narsa yozilmayapti yoki maydoni allaqachon ochiq. */
	private createInput(): CanvasInput | null {
		const { editingText: text, editingLabel: label } = this.editor;
		if (text !== null && this.input?.draft !== text) {
			const input = new TextInput(this.host, text, (value) => {
				this.input = null;
				this.editor.finishText(value, measureText(value, text.size, this.theme.font));
			});
			input.onInput(() => input.layout(this.editor.camera, this.theme));
			return input;
		}
		if (label !== null && this.input?.draft !== label) {
			return new LabelInput(this.host, label, (value, advance) => {
				this.input = null;
				this.editor.finishLabel(value, advance);
			});
		}
		return null;
	}

	/** Bitta kadrda nechta o'zgarish bo'lsa ham bir marta chiziladi. */
	private schedule(): void {
		this.frame ??= requestAnimationFrame(() => {
			this.frame = null;
			// Oyna boshqa zichlikdagi ekranga ko'chgan yoki brauzer zoom'i o'zgargan.
			if (window.devicePixelRatio !== this.surfaces.base.ratio) this.measure();
			else this.paint();
		});
	}

	private paint(): void {
		const { editor, theme } = this;
		const { scene, camera } = editor;
		// Ustki qatlamda (yoki matn maydonida) turganlar pastda chizilmaydi.
		const away = [...editor.preview.map((el) => el.id), ...editor.erasing];
		if (editor.editingText !== null) away.push(editor.editingText.id);
		const hiddenKey = away.join();
		const last = this.painted;
		if (
			last === null ||
			last.scene !== scene ||
			last.camera !== camera ||
			last.theme !== theme ||
			last.hiddenKey !== hiddenKey
		) {
			renderScene(this.surfaces.base, scene, camera, theme, new Set(away));
			this.painted = { scene, camera, theme, hiddenKey };
		}
		renderOverlay(this.surfaces.overlay, editor, theme);
		this.input?.layout(camera, theme);
		this.updateCursor();
	}

	private updateCursor(): void {
		if (this.spaceHeld) this.host.style.cursor = this.editor.isBusy ? "grabbing" : "grab";
		else this.host.style.cursor = this.editor.cursorAt(this.hover);
	}

	// ---- hodisalar ----

	private listen(): void {
		const { host, editor } = this;
		const { signal } = this.abort;

		host.addEventListener("pointerdown", (event) => this.onPointerDown(event), { signal });
		host.addEventListener("pointermove", (event) => this.onPointerMove(event), { signal });
		host.addEventListener("pointerup", (event) => this.onPointerEnd(event, true), { signal });
		// `pointerup` dan keyin ham keladi — u paytda harakat allaqachon tugagan.
		for (const type of ["pointercancel", "lostpointercapture"] as const) {
			host.addEventListener(type, (event) => this.onPointerEnd(event, false), { signal });
		}
		host.addEventListener("pointerleave", () => (this.hover = null), { signal });
		host.addEventListener(
			"dblclick",
			(event) => {
				if (!this.input?.owns(event.target)) editor.doubleClick(this.locate(event));
			},
			{ signal },
		);
		// Uzoq bosish menyusi telefonda chizishni to'xtatib qo'yadi.
		host.addEventListener(
			"contextmenu",
			(event) => {
				if (!this.input?.owns(event.target)) event.preventDefault();
			},
			{ signal },
		);
		for (const type of ["gesturestart", "gesturechange", "gestureend"]) {
			host.addEventListener(type, (event) => this.onGesture(event), { signal, passive: false });
		}
		for (const type of ["copy", "cut", "paste"] as const) {
			document.addEventListener(type, (event) => this.onClipboard(event), { signal });
		}
		document.fonts.addEventListener("loadingdone", () => this.repaint(), { signal });

		// `passive: false` — aks holda sahifa ham birga aylanadi.
		host.addEventListener("wheel", (event) => this.onWheel(event), { signal, passive: false });
		host.addEventListener("keydown", (event) => this.onKeyDown(event), { signal });
		host.addEventListener(
			"keyup",
			(event) => {
				if (event.code === "Space") this.setSpace(false);
			},
			{ signal },
		);
		host.addEventListener("blur", () => this.setSpace(false), { signal });
	}

	private locate(event: MouseEvent): Point {
		const box = this.base.getBoundingClientRect();
		return { x: event.clientX - box.left, y: event.clientY - box.top };
	}

	/**
	 * Barmoq va stilus birga ishlatilganda: bir marta stilus tekkan
	 * bo'lsa, barmoq chizmaydi — faqat suradi. Aks holda qog'ozga
	 * qo'yilgandek tirkalgan kaft chiziq qoldirardi.
	 */
	private onPointerDown(event: PointerEvent): void {
		if (this.input?.owns(event.target)) return;
		const at = this.locate(event);
		const touch = event.pointerType === "touch";
		if (event.pointerType === "pen") {
			this.penSeen = true;
			this.pinch = null; // ikki joyi tekkan kaft stilusni to'smasin
		}

		if (touch) {
			this.fingers.set(event.pointerId, at);
			this.host.setPointerCapture(event.pointerId);
			if (this.fingers.size === 2 && this.pointerType !== "pen") {
				this.release();
				this.pinch = new Pinch(this.editor, this.fingers);
				return;
			}
			if (this.fingers.size > 1) return;
		}

		const middle = event.button === 1;
		if (event.button !== 0 && !middle) return;
		// Kaft stilusdan oldin tekkan bo'lsa, u boshlagan harakat tashlanadi.
		if (event.pointerType === "pen" && this.pointerType === "touch") this.release();
		if (this.pointerId !== null || this.pinch !== null) return;

		event.preventDefault(); // o'rta tugmaning avtomatik aylantirishi
		this.host.focus({ preventScroll: true });
		this.host.setPointerCapture(event.pointerId);
		this.pointerId = event.pointerId;
		this.pointerType = event.pointerType;
		this.editor.pointerDown(at, {
			shift: event.shiftKey,
			panning: middle || this.spaceHeld || (touch && this.penSeen),
			coarse: touch,
		});
	}

	private onPointerMove(event: PointerEvent): void {
		const at = this.locate(event);
		if (this.fingers.has(event.pointerId)) {
			this.fingers.set(event.pointerId, at);
			if (this.pinch !== null) {
				this.pinch.update();
				return;
			}
		}

		this.hover = event.pointerType === "touch" ? null : at;
		if (event.pointerId !== this.pointerId) {
			this.updateCursor();
			return;
		}
		// Brauzer bir kadrdagi harakatlarni bittaga yig'adi. Hammasi
		// olinmasa, tez chizilgan egri siniq chiziqqa aylanadi.
		const events = event.getCoalescedEvents?.() ?? [];
		for (const item of events.length > 0 ? events : [event]) {
			this.editor.pointerMove(this.locate(item), { shift: event.shiftKey });
		}
	}

	private onPointerEnd(event: PointerEvent, completed: boolean): void {
		this.fingers.delete(event.pointerId);
		if (this.fingers.size < 2) this.pinch = null;
		if (event.pointerId !== this.pointerId) return;
		if (!completed) {
			this.release();
			return;
		}
		this.pointerId = null;
		this.pointerType = null;
		this.editor.pointerUp(this.locate(event), { shift: event.shiftKey });
	}

	/** Boshlangan harakatni izsiz tashlash. */
	private release(): void {
		this.pointerId = null;
		this.pointerType = null;
		this.editor.cancel();
	}

	/** Safari trackpad'dagi zoomni `wheel` bilan emas, shu hodisa bilan beradi. */
	private onGesture(event: Event): void {
		event.preventDefault();
		if (this.fingers.size > 0) return; // telefonda buni `Pinch` qiladi
		const { scale, clientX, clientY } = event as MouseEvent & { scale: number };
		if (event.type === "gesturechange") {
			const box = this.base.getBoundingClientRect();
			this.editor.zoomBy(scale / this.gestureScale, {
				x: clientX - box.left,
				y: clientY - box.top,
			});
		}
		this.gestureScale = scale;
	}

	private onClipboard(event: ClipboardEvent): void {
		const { editor } = this;
		const data = event.clipboardData;
		// `document` dan keladi: fokus boshqa joyda bo'lsa, bu bizniki emas.
		if (data === null || document.activeElement !== this.host) return;

		if (event.type !== "paste") {
			if (editor.selection.size === 0) return;
			event.preventDefault();
			writeClipboard(data, editor.selectedElements());
			if (event.type === "cut") editor.removeSelected();
			return;
		}

		event.preventDefault();
		const { elements, text } = readClipboard(data);
		const center = toScene(editor.camera, this.hover ?? editor.center());
		if (elements.length > 0) editor.insertCopies(elements, center);
		else if (text.trim() !== "") {
			const content = text.replace(/\r\n?/g, "\n").replace(/\t/g, "    ").trimEnd().slice(0, MAX_TEXT);
			const { color, level } = editor.style;
			const size = FONT_SIZES[level];
			const box = measureText(content, size, this.theme.font);
			editor.insertCopies(
				[{ id: createId(), type: "text", x: 0, y: 0, text: content, size, color, ...box }],
				center,
			);
		}
	}

	private onWheel(event: WheelEvent): void {
		event.preventDefault();
		const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1;
		let dx = event.deltaX * unit;
		let dy = event.deltaY * unit;
		// Trackpad'dagi ikki barmoqli zoom ham `ctrlKey` bilan keladi.
		if (event.ctrlKey || event.metaKey) {
			// Chegara: sichqoncha g'ildiragi bir martada 100+ beradi.
			const step = Math.max(-20, Math.min(20, dy));
			this.editor.zoomBy(Math.exp(-step * 0.01), this.locate(event));
			return;
		}
		if (event.shiftKey && dx === 0) [dx, dy] = [dy, 0];
		this.editor.panBy(-dx, -dy);
	}

	private onKeyDown(event: KeyboardEvent): void {
		if (this.handleKey(event)) event.preventDefault();
	}

	private handleKey(event: KeyboardEvent): boolean {
		const { editor } = this;
		if (event.altKey) return false;

		if (event.ctrlKey || event.metaKey) {
			if (event.code === "KeyZ") {
				if (event.shiftKey) editor.redo();
				else editor.undo();
				return true;
			}
			if (event.code === "KeyY") {
				editor.redo();
				return true;
			}
			if (event.code === "KeyD") {
				editor.duplicateSelected();
				return true;
			}
			if (event.code === "KeyA") {
				editor.selectAll();
				return true;
			}
			return false;
		}

		switch (event.code) {
			case "Space":
				this.setSpace(true);
				return true;
			case "Delete":
			case "Backspace":
				editor.removeSelected();
				return true;
			case "Enter":
				return editor.editSelected();
			case "Escape":
				if (editor.isBusy) editor.cancel();
				else {
					editor.setTool("select");
					editor.select([]);
				}
				return true;
		}

		const tool = TOOL_IDS.find((id) => TOOL_KEYS[id] === event.code);
		if (tool === undefined || event.shiftKey) return false;
		editor.setTool(tool);
		return true;
	}

	private setSpace(held: boolean): void {
		if (this.spaceHeld === held) return;
		this.spaceHeld = held;
		this.updateCursor();
	}
}

function createLayer(host: HTMLElement): HTMLCanvasElement {
	const canvas = document.createElement("canvas");
	canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
	host.append(canvas);
	return canvas;
}

function createSurface(canvas: HTMLCanvasElement): Surface {
	const ctx = canvas.getContext("2d");
	if (ctx === null) throw new Error("Canvas 2D ishlamayapti");
	return { ctx, width: 0, height: 0, ratio: 1 };
}
