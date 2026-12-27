import { toScreen, type Camera } from "./camera";
import type { LabelDraft } from "./editor";
import { FONT_WEIGHT, MAX_LABEL } from "./shapes";
import type { CanvasInput } from "./text-input";
import type { BoardTheme } from "./theme";

/**
 * Katak yoki tugun ustidagi bir qatorli maydon. Foni to'liq: ostidagi
 * eski yozuv ko'rinmaydi, chizmani qayta chizish ham kerak emas.
 *
 * Tab yoki Enter — keyingi katak, Escape — tugatish.
 */
export class LabelInput implements CanvasInput {
	private readonly field = document.createElement("input");
	private done = false;

	constructor(
		host: HTMLElement,
		readonly draft: LabelDraft,
		private readonly onFinish: (text: string, advance: boolean) => void,
	) {
		const { field } = this;
		field.value = draft.slot.text;
		field.maxLength = MAX_LABEL;
		field.spellcheck = false;
		field.autocomplete = "off";
		field.enterKeyHint = draft.slot.next === null ? "done" : "next";
		field.style.cssText =
			"position:absolute;margin:0;padding:0;border:0;outline:none;text-align:center;" +
			"touch-action:auto;user-select:text;-webkit-user-select:text";
		field.addEventListener("blur", () => this.finish());
		field.addEventListener("keydown", (event) => {
			event.stopPropagation();
			if (event.isComposing) return;
			const advance = event.key === "Enter" || (event.key === "Tab" && !event.shiftKey);
			if (!advance && event.key !== "Escape") return;
			event.preventDefault();
			if (advance && draft.slot.next !== null) this.finish(true);
			else host.focus({ preventScroll: true }); // `blur` saqlaydi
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

	layout(camera: Camera, theme: BoardTheme): void {
		const { box, size } = this.draft.slot;
		const { x, y } = toScreen(camera, box);
		const { zoom } = camera;
		// Katak chizig'i ochiq qolsin: qaysi katak ekani ko'rinadi.
		const inset = Math.min(2, (box.h * zoom) / 10);
		Object.assign(this.field.style, {
			left: `${x + inset}px`,
			top: `${y + inset}px`,
			width: `${box.w * zoom - inset * 2}px`,
			height: `${box.h * zoom - inset * 2}px`,
			font: `${FONT_WEIGHT} ${size * zoom}px ${theme.font}`,
			color: theme[this.draft.color],
			background: theme.handle,
			caretColor: theme.accent,
		});
	}

	/** Bir marta: maydonni olib tashlash ham `blur` chaqiradi. */
	finish(advance = false): void {
		if (this.done) return;
		this.done = true;
		const text = this.field.value.trim();
		this.field.remove();
		this.onFinish(text, advance);
	}
}
