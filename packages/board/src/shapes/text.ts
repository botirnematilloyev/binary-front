import { z } from "zod";
import { containsPoint, expand, mapPoint, round, scaleBetween } from "../geometry";
import { FONT_SIZES, levelOf } from "../style";
import { baseFields, size, type ShapeDef } from "./shape";

export const MAX_TEXT = 5_000;
export const LINE_HEIGHT = 1.3;
export const FONT_WEIGHT = 500;

const schema = z.object({
	...baseFields,
	type: z.literal("text"),
	text: z.string().min(1).max(MAX_TEXT),
	/** Shrift o'lchami. */
	size: z.number().min(4).max(1_000),
	/** Yozilgan paytda o'lchangan: chegara uchun shrift yuklanishini kutmaymiz. */
	w: size,
	h: size,
});

export type TextElement = z.infer<typeof schema>;

export function fontOf(fontSize: number, family: string): string {
	return `${FONT_WEIGHT} ${fontSize}px ${family}`;
}

let ruler: CanvasRenderingContext2D | null = null;

/** Faqat brauzerda. */
export function measureText(text: string, fontSize: number, family: string): { w: number; h: number } {
	ruler ??= document.createElement("canvas").getContext("2d");
	if (ruler === null) throw new Error("Canvas 2D ishlamayapti");
	ruler.font = fontOf(fontSize, family);
	const lines = text.split("\n");
	const widths = lines.map((line) => ruler!.measureText(line).width);
	return { w: round(Math.max(...widths)), h: round(lines.length * fontSize * LINE_HEIGHT) };
}

function scaled(el: TextElement, factor: number): TextElement {
	return { ...el, size: round(el.size * factor), w: round(el.w * factor), h: round(el.h * factor) };
}

export const textShape: ShapeDef<TextElement> = {
	schema,

	draw(ctx, el, theme) {
		ctx.font = fontOf(el.size, theme.font);
		ctx.fillStyle = theme[el.color];
		ctx.textBaseline = "alphabetic";
		// Asos chizig'i CSS bilan bir xil hisoblanadi: tahrirlash
		// tugaganda matn joyidan sakramaydi.
		const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = ctx.measureText("x");
		const line = el.size * LINE_HEIGHT;
		const baseline = el.y + (line - up - down) / 2 + up;
		el.text.split("\n").forEach((text, i) => ctx.fillText(text, el.x, baseline + i * line));
	},

	frame: ({ x, y, w, h }) => ({ x, y, w, h }),
	outset: () => 0,
	hitTest: (el, point, tolerance) => containsPoint(expand(el, tolerance), point),

	/** Matn cho'zilmaydi — shrift o'lchami o'zgaradi. */
	resize(el, from, to) {
		const { sx, sy } = scaleBetween(from, to);
		const { x, y } = mapPoint(el, from, to);
		const factor = Math.max(4 / el.size, Math.min(1_000 / el.size, Math.min(sx, sy)));
		return { ...scaled(el, factor), x: round(x), y: round(y) };
	},

	level: (el) => levelOf(FONT_SIZES, el.size),
	withLevel: (el, level) => ({ ...scaled(el, FONT_SIZES[level] / el.size), size: FONT_SIZES[level] }),
};
