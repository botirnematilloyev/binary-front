import { z } from "zod";
import { containsPoint, expand } from "../geometry";
import { boxFields, boxShape } from "./box";
import type { ShapeDef } from "./shape";

const schema = z.object({ ...boxFields, type: z.literal("rect") });
export type RectElement = z.infer<typeof schema>;

const CORNER = 8;

export const rectShape: ShapeDef<RectElement> = {
	...boxShape,
	schema,

	draw(ctx, el, theme) {
		ctx.strokeStyle = theme[el.color];
		ctx.lineWidth = el.stroke;
		ctx.beginPath();
		ctx.roundRect(el.x, el.y, el.w, el.h, Math.min(CORNER, el.w / 4, el.h / 4));
		ctx.stroke();
	},

	/*
	 * Faqat chegarasi: ichi bo'sh. Ichini ham hisoblasak, katta ramka
	 * ichidagi shakllarni belgilab bo'lmay qolardi.
	 */
	hitTest(el, point, tolerance) {
		const reach = el.stroke / 2 + tolerance;
		if (!containsPoint(expand(el, reach), point)) return false;
		const inner = expand(el, -reach);
		return inner.w <= 0 || inner.h <= 0 || !containsPoint(inner, point);
	},
};
