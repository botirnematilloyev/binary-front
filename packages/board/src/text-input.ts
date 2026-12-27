import { toScreen, type Camera } from "./camera";
import type { TextDraft } from "./editor";
import { FONT_WEIGHT, LINE_HEIGHT, MAX_TEXT, measureText } from "./shapes";
import type { BoardTheme } from "./theme";

/** Canvas ustida ochilgan maydon: erkin matn yoki element yozuvi. */
export interface CanvasInput {
	readonly draft: object;
	focus(): void;
	owns(target: EventTarget | null): boolean;
	layout(camera: Camera, theme: BoardTheme): void;
	finish(): void;
}

/**
 * Canvas ustidagi matn maydoni. Haqiqiy `textarea`: kirill, telefon
 * klaviaturasi, tanlash va avtotuzatish brauzerning o'zida ishlaydi.
 */
export class TextInput implements CanvasInput {
	private readonly field = document.createElement("textarea");
	private done = false;

	constructor(
		host: HTMLElement,
		readonly draft: TextDraft,
		private readonly onFinish: (text: string) => void,
	) {
		const { field } = this;
		field.value = draft.text;
		field.maxLength = MAX_TEXT;
		field.wrap = "off";
		field.spellcheck = false;
		field.style.cssText =
			"position:absolute;margin:0;padding:0;border:0;outline:none;resize:none;overflow:hidden;" +
			"background:transparent;white-space:pre;touch-action:auto;user-select:text;-webkit-user-select:text";
		field.addEventListener("blur", () => this.finish());
		field.addEventListener("keydown", (event) => {
			// Doskaga yetmasin: u yerda harf — asbob, Escape — tanlovni bekor qilish.
			event.stopPropagation();
			// Shu bosishning o'zi klaviatura tilini yakunlayotgan bo'lishi mumkin.
			if (event.isComposing) return;
			const submit = event.key === "Enter" && (event.ctrlKey || event.metaKey);
			if (event.key !== "Escape" && !submit) return;
			event.preventDefault();
			host.focus({ preventScroll: true }); // `blur` matnni saqlaydi
		});
		host.append(field);
	}

	focus(): void {
		this.field.focus({ preventScroll: true });
		this.field.select();
	}

	owns(target: EventTarget | null): boolean {
		return target === this.field;
	}

	onInput(listener: () => void): void {
		this.field.addEventListener("input", listener);
	}

	layout(camera: Camera, theme: BoardTheme): void {
		const { draft, field } = this;
		const { x, y } = toScreen(camera, draft);
		const fontSize = draft.size * camera.zoom;
		const { w, h } = measureText(field.value, fontSize, theme.font);
		Object.assign(field.style, {
			left: `${x}px`,
			top: `${y}px`,
			// Zaxira: kursor va keyingi harf ham sig'sin, aks holda matn siljiydi.
			width: `${w + fontSize}px`,
			height: `${h}px`,
			font: `${FONT_WEIGHT} ${fontSize}px/${LINE_HEIGHT} ${theme.font}`,
			color: theme[draft.color],
			caretColor: theme.accent,
		});
	}

	/** Bir marta: maydonni olib tashlash ham `blur` chaqiradi. */
	finish(): void {
		if (this.done) return;
		this.done = true;
		const text = this.field.value.replace(/\s+$/, "");
		this.field.remove();
		this.onFinish(text);
	}
}
