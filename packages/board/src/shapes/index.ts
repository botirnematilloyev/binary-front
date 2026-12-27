import { z } from "zod";
import { expand, type Point, type Rect } from "../geometry";
import type { BoardStyle, Level } from "../style";
import type { BoardTheme } from "../theme";
import { diamondShape, type DiamondElement } from "./diamond";
import { ellipseShape, type EllipseElement } from "./ellipse";
import { gridShape, type GridElement } from "./grid";
import type { LabelSlot } from "./label";
import { arrowShape, lineShape, type ArrowElement, type LineElement } from "./line";
import { nodeShape, type NodeElement } from "./node";
import { penShape, type PenElement } from "./pen";
import { rectShape, type RectElement } from "./rect";
import type { ShapeDef } from "./shape";
import { textShape, type TextElement } from "./text";

export { cellAt, cellRect, MAX_SIDE, resizeGrid } from "./grid";
export { MAX_LABEL, type LabelSlot } from "./label";
export { endsOf, withEnds, type Link } from "./line";
export { fontOf, FONT_WEIGHT, LINE_HEIGHT, MAX_TEXT, measureText } from "./text";
export type {
	ArrowElement,
	DiamondElement,
	EllipseElement,
	GridElement,
	LineElement,
	NodeElement,
	PenElement,
	RectElement,
	TextElement,
};

export type BoardElement =
	| RectElement
	| EllipseElement
	| DiamondElement
	| LineElement
	| ArrowElement
	| PenElement
	| TextElement
	| GridElement
	| NodeElement;

type Shapes = { [T in BoardElement["type"]]: ShapeDef<Extract<BoardElement, { type: T }>> };

/** Shakllar ro'yxati. Turi to'liq bo'lmasa, kompilyatsiya o'tmaydi. */
const SHAPES: Shapes = {
	rect: rectShape,
	ellipse: ellipseShape,
	diamond: diamondShape,
	line: lineShape,
	arrow: arrowShape,
	pen: penShape,
	text: textShape,
	grid: gridShape,
	node: nodeShape,
};

export const elementSchema: z.ZodType<BoardElement> = z.union([
	rectShape.schema,
	ellipseShape.schema,
	diamondShape.schema,
	lineShape.schema,
	arrowShape.schema,
	penShape.schema,
	textShape.schema,
	gridShape.schema,
	nodeShape.schema,
]);

/*
 * TypeScript `SHAPES[el.type]` va `el` bir turdan ekanini bog'lay
 * olmaydi. Moslikni `Shapes` turi kafolatlaydi, shuning uchun
 * o'girish bir marta, shu yerda qilinadi.
 */
function shapeOf(el: BoardElement): ShapeDef<BoardElement> {
	return SHAPES[el.type] as unknown as ShapeDef<BoardElement>;
}

export function drawElement(ctx: CanvasRenderingContext2D, el: BoardElement, theme: BoardTheme): void {
	shapeOf(el).draw(ctx, el, theme);
}

export function hitElement(el: BoardElement, point: Point, tolerance: number): boolean {
	return shapeOf(el).hitTest(el, point, tolerance);
}

export function resizeElement(el: BoardElement, from: Rect, to: Rect): BoardElement {
	return shapeOf(el).resize(el, from, to);
}

export function elementLevel(el: BoardElement): Level | null {
	return shapeOf(el).level(el);
}

export function labelAt(el: BoardElement, point: Point): LabelSlot | null {
	return shapeOf(el).label?.at(el, point) ?? null;
}

export function labelSlot(el: BoardElement, key: number): LabelSlot | null {
	return shapeOf(el).label?.slot(el, key) ?? null;
}

export function writeLabel(el: BoardElement, key: number, text: string): BoardElement {
	return shapeOf(el).label?.write(el, key, text) ?? el;
}

/** O'zgarish bo'lmasa, elementning o'zi qaytadi. */
export function restyleElement(el: BoardElement, { color, level }: Partial<BoardStyle>): BoardElement {
	let next = el;
	if (color !== undefined && color !== next.color) next = { ...next, color };
	if (level !== undefined && level !== elementLevel(next)) next = shapeOf(next).withLevel(next, level);
	return next;
}

// Elementlar o'zgarmas — ramka bir marta hisoblanadi.
const frames = new WeakMap<BoardElement, Rect>();

export function frameOf(el: BoardElement): Rect {
	let frame = frames.get(el);
	if (frame === undefined) {
		frame = shapeOf(el).frame(el);
		frames.set(el, frame);
	}
	return frame;
}

/** Bo'yalgan joyning hammasi — ko'rinadimi yoki yo'qmi shunga qarab hal bo'ladi. */
export function boundsOf(el: BoardElement): Rect {
	return expand(frameOf(el), shapeOf(el).outset(el));
}
