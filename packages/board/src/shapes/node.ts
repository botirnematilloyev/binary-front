import { z } from "zod";
import { mapPoint, round, scaleBetween } from "../geometry";
import { levelOf, SHAPE_SIZES } from "../style";
import { drawLabel, labelSchema, type LabelSlot } from "./label";
import { baseFields, type ShapeDef } from "./shape";

const MIN = 8;
const MAX = 1_000;

const schema = z.object({
	...baseFields,
	type: z.literal("node"),
	/** Diametr. */
	d: z.number().min(MIN).max(MAX),
	text: labelSchema,
});

/** Daraxt yoki graf tuguni. */
export type NodeElement = z.infer<typeof schema>;

function slot(el: NodeElement): LabelSlot {
	// Doira ichiga chizilgan to'rtburchak: maydon chegarani yopmasin.
	const [w, h] = [el.d * 0.8, el.d * 0.5];
	return {
		key: 0,
		box: { x: el.x + (el.d - w) / 2, y: el.y + (el.d - h) / 2, w, h },
		text: el.text,
		size: el.d * 0.42,
		next: null,
	};
}

export const nodeShape: ShapeDef<NodeElement> = {
	schema,

	draw(ctx, el, theme) {
		const r = el.d / 2;
		ctx.strokeStyle = theme[el.color];
		ctx.fillStyle = theme[el.color];
		ctx.lineWidth = el.d / 22;
		ctx.beginPath();
		ctx.arc(el.x + r, el.y + r, r, 0, Math.PI * 2);
		ctx.stroke();
		drawLabel(ctx, el.text, { cx: el.x + r, cy: el.y + r, size: el.d * 0.42, maxWidth: el.d * 0.8 }, theme);
	},

	frame: (el) => ({ x: el.x, y: el.y, w: el.d, h: el.d }),
	outset: (el) => el.d / 44,
	hitTest: (el, point, tolerance) => {
		const r = el.d / 2;
		return Math.hypot(point.x - el.x - r, point.y - el.y - r) <= r + tolerance;
	},

	resize(el, from, to) {
		const { sx, sy } = scaleBetween(from, to);
		const { x, y } = mapPoint(el, from, to);
		const d = Math.max(MIN, Math.min(MAX, el.d * Math.min(sx, sy)));
		return { ...el, x: round(x), y: round(y), d: round(d) };
	},

	level: (el) => levelOf(SHAPE_SIZES, el.d),
	/** Markaz joyida qoladi: chiziqlari qiyshaymasin. */
	withLevel: (el, level) => {
		const d = SHAPE_SIZES[level];
		const shift = (el.d - d) / 2;
		return { ...el, d, x: round(el.x + shift), y: round(el.y + shift) };
	},

	label: { at: slot, slot, write: (el, _key, text) => ({ ...el, text }) },
};
