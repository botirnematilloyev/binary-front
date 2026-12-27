import { z } from "zod";
import { mapPoint, round, scaleBetween, type Rect } from "../geometry";
import { baseFields, size, strokeField, strokeLevel } from "./shape";

/** Ramkasi bilan to'liq aniqlanadigan shakllar: to'rtburchak, ellipse, romb. */
export const boxFields = { ...baseFields, ...strokeField, w: size, h: size };

const boxSchema = z.object(boxFields);
export type Box = z.infer<typeof boxSchema>;

export const boxShape = {
	...strokeLevel,
	frame: ({ x, y, w, h }: Box): Rect => ({ x, y, w, h }),
	outset: (el: Box) => el.stroke / 2,
	resize<E extends Box>(el: E, from: Rect, to: Rect): E {
		const { x, y } = mapPoint(el, from, to);
		const { sx, sy } = scaleBetween(from, to);
		return { ...el, x: round(x), y: round(y), w: round(el.w * sx), h: round(el.h * sy) };
	},
};
