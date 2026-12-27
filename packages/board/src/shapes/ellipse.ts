import { z } from "zod";
import { boxFields, boxShape } from "./box";
import type { ShapeDef } from "./shape";

const schema = z.object({ ...boxFields, type: z.literal("ellipse") });
export type EllipseElement = z.infer<typeof schema>;

/** Markazi (0,0) dagi ellips ichidami. */
function inside(x: number, y: number, rx: number, ry: number): boolean {
	return rx > 0 && ry > 0 && (x / rx) ** 2 + (y / ry) ** 2 <= 1;
}

export const ellipseShape: ShapeDef<EllipseElement> = {
	...boxShape,
	schema,

	draw(ctx, el, theme) {
		ctx.strokeStyle = theme[el.color];
		ctx.lineWidth = el.stroke;
		ctx.beginPath();
		ctx.ellipse(el.x + el.w / 2, el.y + el.h / 2, el.w / 2, el.h / 2, 0, 0, Math.PI * 2);
		ctx.stroke();
	},

	hitTest(el, point, tolerance) {
		const reach = el.stroke / 2 + tolerance;
		const x = point.x - (el.x + el.w / 2);
		const y = point.y - (el.y + el.h / 2);
		const [rx, ry] = [el.w / 2, el.h / 2];
		return inside(x, y, rx + reach, ry + reach) && !inside(x, y, rx - reach, ry - reach);
	},
};
