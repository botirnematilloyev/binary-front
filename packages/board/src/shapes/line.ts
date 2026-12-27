import { z } from "zod";
import type { BoardTheme } from "../theme";
import { distanceToSegment, mapPoint, rectFrom, round, type Point } from "../geometry";
import { drawLabel, labelSchema, type LabelSlot } from "./label";
import { baseFields, coordinate, strokeField, strokeLevel, type ShapeDef } from "./shape";
import { fontOf } from "./text";

/** Chiziq uchi yopishgan element; massivda — uning katagi. */
const linkSchema = z.object({
	id: z.string().min(1).max(32),
	col: z.number().int().min(0).optional(),
	row: z.number().int().min(0).optional(),
});
export type Link = z.infer<typeof linkSchema>;

const fields = {
	...baseFields,
	...strokeField,
	/** Oxiri, boshiga nisbatan: surishda faqat `x`/`y` o'zgaradi. */
	dx: coordinate,
	dy: coordinate,
	from: linkSchema.optional(),
	to: linkSchema.optional(),
	/** Graf qirrasining og'irligi. */
	text: labelSchema.optional(),
};

const lineSchema = z.object({ ...fields, type: z.literal("line") });
const arrowSchema = z.object({ ...fields, type: z.literal("arrow") });
export type LineElement = z.infer<typeof lineSchema>;
export type ArrowElement = z.infer<typeof arrowSchema>;
type Segment = LineElement | ArrowElement;

export function endsOf(el: Segment): { start: Point; end: Point } {
	return { start: { x: el.x, y: el.y }, end: { x: el.x + el.dx, y: el.y + el.dy } };
}

export function withEnds<E extends Segment>(el: E, start: Point, end: Point): E {
	const x = round(start.x);
	const y = round(start.y);
	return { ...el, x, y, dx: round(end.x - x), dy: round(end.y - y) };
}

const HEAD_ANGLE = Math.PI / 7;

function headLength(el: Segment): number {
	return Math.min(10 + el.stroke * 2.5, Math.hypot(el.dx, el.dy) / 2);
}

const labelSize = (el: Segment) => 14 + el.stroke * 2;

function labelSlot(el: Segment): LabelSlot {
	const size = labelSize(el);
	const w = size * Math.max(3, (el.text?.length ?? 0) * 0.7 + 1);
	const h = size * 1.4;
	return {
		key: 0,
		box: { x: el.x + el.dx / 2 - w / 2, y: el.y + el.dy / 2 - h / 2, w, h },
		text: el.text ?? "",
		size,
		next: null,
	};
}

/** Yozuv ostidagi chiziq yopiladi, aks holda son o'qilmaydi. */
function drawText(ctx: CanvasRenderingContext2D, el: Segment, theme: BoardTheme): void {
	if (!el.text) return;
	const size = labelSize(el);
	const [cx, cy] = [el.x + el.dx / 2, el.y + el.dy / 2];
	ctx.font = fontOf(size, theme.font);
	const w = ctx.measureText(el.text).width + size * 0.5;
	ctx.fillStyle = theme.handle;
	ctx.fillRect(cx - w / 2, cy - size * 0.6, w, size * 1.2);
	ctx.fillStyle = theme[el.color];
	drawLabel(ctx, el.text, { cx, cy, size, maxWidth: Infinity }, theme);
}

/** Yozuv qisqa chiziqdan tashqariga chiqadi. */
function labelOutset(el: Segment): number {
	return el.text ? labelSlot(el).box.w / 2 : 0;
}

function trace(ctx: CanvasRenderingContext2D, el: Segment, color: string): void {
	ctx.strokeStyle = color;
	ctx.lineWidth = el.stroke;
	ctx.lineCap = "round";
	ctx.lineJoin = "round";
	ctx.beginPath();
	ctx.moveTo(el.x, el.y);
	ctx.lineTo(el.x + el.dx, el.y + el.dy);
}

function shapeFor<E extends Segment>(schema: z.ZodType<E>) {
	return {
		...strokeLevel,
		schema,
		frame: (el: E) => {
			const { start, end } = endsOf(el);
			return rectFrom(start, end);
		},
		hitTest: (el: E, point: Point, tolerance: number) => {
			const { start, end } = endsOf(el);
			return distanceToSegment(point, start, end) <= el.stroke / 2 + tolerance;
		},
		resize: (el, from, to) => {
			const { start, end } = endsOf(el);
			return withEnds(el, mapPoint(start, from, to), mapPoint(end, from, to));
		},
		label: {
			at: labelSlot,
			slot: labelSlot,
			write: (el, _key, text) => {
				const { text: _old, ...rest } = el;
				return (text === "" ? rest : { ...rest, text }) as E;
			},
		},
	} satisfies Partial<ShapeDef<E>>;
}

export const lineShape: ShapeDef<LineElement> = {
	...shapeFor(lineSchema),
	outset: (el) => Math.max(el.stroke / 2, labelOutset(el)),
	draw(ctx, el, theme) {
		trace(ctx, el, theme[el.color]);
		ctx.stroke();
		drawText(ctx, el, theme);
	},
};

export const arrowShape: ShapeDef<ArrowElement> = {
	...shapeFor(arrowSchema),
	outset: (el) => Math.max(el.stroke / 2 + headLength(el) * Math.sin(HEAD_ANGLE), labelOutset(el)),
	draw(ctx, el, theme) {
		trace(ctx, el, theme[el.color]);
		const { end } = endsOf(el);
		const angle = Math.atan2(el.dy, el.dx);
		const length = headLength(el);
		const wing = (turn: number): [number, number] => [
			end.x - length * Math.cos(angle + turn),
			end.y - length * Math.sin(angle + turn),
		];
		ctx.moveTo(...wing(HEAD_ANGLE));
		ctx.lineTo(end.x, end.y);
		ctx.lineTo(...wing(-HEAD_ANGLE));
		ctx.stroke();
		drawText(ctx, el, theme);
	},
};
