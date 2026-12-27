import { z } from "zod";
import { distanceToSegment, mapPoint, rectFrom, round, type Point } from "../geometry";
import { baseFields, coordinate, strokeField, strokeLevel, type ShapeDef } from "./shape";

const fields = {
	...baseFields,
	...strokeField,
	/** Oxiri, boshiga nisbatan: surishda faqat `x`/`y` o'zgaradi. */
	dx: coordinate,
	dy: coordinate,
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
	} satisfies Partial<ShapeDef<E>>;
}

export const lineShape: ShapeDef<LineElement> = {
	...shapeFor(lineSchema),
	outset: (el) => el.stroke / 2,
	draw(ctx, el, theme) {
		trace(ctx, el, theme[el.color]);
		ctx.stroke();
	},
};

export const arrowShape: ShapeDef<ArrowElement> = {
	...shapeFor(arrowSchema),
	outset: (el) => el.stroke / 2 + headLength(el) * Math.sin(HEAD_ANGLE),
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
	},
};
