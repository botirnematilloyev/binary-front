import { z } from "zod";
import { distanceToSegment, type Point } from "../geometry";
import { boxFields, boxShape } from "./box";
import type { ShapeDef } from "./shape";

const schema = z.object({ ...boxFields, type: z.literal("diamond") });
export type DiamondElement = z.infer<typeof schema>;

function corners({ x, y, w, h }: DiamondElement): [Point, Point, Point, Point] {
	return [
		{ x: x + w / 2, y },
		{ x: x + w, y: y + h / 2 },
		{ x: x + w / 2, y: y + h },
		{ x, y: y + h / 2 },
	];
}

export const diamondShape: ShapeDef<DiamondElement> = {
	...boxShape,
	schema,

	draw(ctx, el, theme) {
		ctx.strokeStyle = theme[el.color];
		ctx.lineWidth = el.stroke;
		ctx.lineJoin = "round";
		ctx.beginPath();
		for (const { x, y } of corners(el)) ctx.lineTo(x, y);
		ctx.closePath();
		ctx.stroke();
	},

	hitTest(el, point, tolerance) {
		const reach = el.stroke / 2 + tolerance;
		const points = corners(el);
		return points.some((a, i) => distanceToSegment(point, a, points[(i + 1) % 4]!) <= reach);
	},
};
