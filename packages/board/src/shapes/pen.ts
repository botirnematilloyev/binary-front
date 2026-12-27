import { getStroke } from "perfect-freehand";
import { z } from "zod";
import {
	containsPoint,
	distance,
	distanceToSegment,
	expand,
	mapPoint,
	round,
	scaleBetween,
	type Point,
} from "../geometry";
import { baseFields, coordinate, strokeField, strokeLevel, type ShapeDef } from "./shape";

const schema = z.object({
	...baseFields,
	...strokeField,
	type: z.literal("pen"),
	/** `[x0, y0, x1, y1, …]`, `x`/`y` ga nisbatan: surishda nuqtalarga tegilmaydi. */
	points: z
		.array(coordinate)
		.min(2)
		.max(20_000)
		.refine((points) => points.length % 2 === 0),
});

export type PenElement = z.infer<typeof schema>;

/** Bosim taqlid qilinganda chiziq ingichkalashadi, shuning uchun asos kattaroq. */
const SIZE_FACTOR = 2.5;

/**
 * Tayyor kontur. Kalit — `points` massivi, element emas: surilgan
 * nusxa ham shu massivni ishlatadi, ya'ni sudrashda qayta hisoblanmaydi.
 * Qalinlik ham konturga kiradi, u o'zgarsa qayta yasaladi.
 */
const outlines = new WeakMap<readonly number[], { stroke: number; path: Path2D }>();

function outlineOf(el: PenElement): Path2D {
	const cached = outlines.get(el.points);
	if (cached?.stroke === el.stroke) return cached.path;

	const input: [number, number][] = [];
	forEachPoint(el.points, (x, y) => input.push([x, y]));
	const outline = getStroke(input, {
		size: el.stroke * SIZE_FACTOR,
		thinning: 0.5,
		smoothing: 0.5,
		streamline: 0.4,
		// Chizish paytida ham: usiz silliqlash oxirgi nuqtadan orqada
		// qoladi va chiziq kursorga yetmay to'xtaydi.
		last: true,
	});

	const path = new Path2D();
	const first = outline[0];
	if (first !== undefined) {
		// Nuqtalar orasidagi o'rtalardan o'tuvchi egri — burchaklar silliq.
		path.moveTo(first[0]!, first[1]!);
		for (let i = 0; i < outline.length; i++) {
			const a = outline[i]!;
			const b = outline[(i + 1) % outline.length]!;
			path.quadraticCurveTo(a[0]!, a[1]!, (a[0]! + b[0]!) / 2, (a[1]! + b[1]!) / 2);
		}
		path.closePath();
	}
	outlines.set(el.points, { stroke: el.stroke, path });
	return path;
}

function forEachPoint(points: readonly number[], visit: (x: number, y: number) => void): void {
	for (let i = 0; i + 1 < points.length; i += 2) visit(points[i]!, points[i + 1]!);
}

export const penShape: ShapeDef<PenElement> = {
	...strokeLevel,
	schema,

	draw(ctx, el, theme) {
		ctx.save();
		ctx.translate(el.x, el.y);
		ctx.fillStyle = theme[el.color];
		ctx.fill(outlineOf(el));
		ctx.restore();
	},

	frame(el) {
		let left = Infinity;
		let top = Infinity;
		let right = -Infinity;
		let bottom = -Infinity;
		forEachPoint(el.points, (x, y) => {
			left = Math.min(left, x);
			top = Math.min(top, y);
			right = Math.max(right, x);
			bottom = Math.max(bottom, y);
		});
		return { x: el.x + left, y: el.y + top, w: right - left, h: bottom - top };
	},

	outset: (el) => (el.stroke * SIZE_FACTOR) / 2,

	resize(el, from, to) {
		const { x, y } = mapPoint(el, from, to);
		const { sx, sy } = scaleBetween(from, to);
		const points = el.points.map((value, i) => round(value * (i % 2 === 0 ? sx : sy)));
		return { ...el, x: round(x), y: round(y), points };
	},

	hitTest(el, point, tolerance) {
		const reach = el.stroke + tolerance;
		if (!containsPoint(expand(penShape.frame(el), reach), point)) return false;

		const local = { x: point.x - el.x, y: point.y - el.y };
		let previous: Point | null = null;
		let hit = false;
		forEachPoint(el.points, (x, y) => {
			const current = { x, y };
			const away =
				previous === null ? distance(local, current) : distanceToSegment(local, previous, current);
			if (away <= reach) hit = true;
			previous = current;
		});
		return hit;
	},
};
