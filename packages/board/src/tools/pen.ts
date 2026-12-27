import { distance, round, type Point } from "../geometry";
import { createId } from "../scene";
import type { PenElement } from "../shapes";
import { STROKES, type BoardStyle } from "../style";
import type { Tool } from "./tool";

/**
 * Nuqtalar orasidagi eng kichik masofa, ekran pikselida. Qo'l titrashi
 * ham, saqlanadigan hajm ham shu bilan kamayadi. Siyraklashtirish
 * chizish PAYTIDA: tugagach qilinsa, chiziq ko'z oldida sakrardi.
 */
const MIN_STEP = 2;
/** Formatdagi chegaradan past (20 000 son). To'lsa, chiziq shu yerda tugaydi. */
const MAX_POINTS = 9_000;

export function createPenTool(): Tool {
	let draft: { id: string; origin: Point; last: Point; points: number[] } | null = null;

	function build({ id, origin, points }: NonNullable<typeof draft>, style: BoardStyle): PenElement {
		// Nusxa: element o'zgarmas, kontur keshi ham massiv bo'yicha.
		return {
			id,
			type: "pen",
			x: origin.x,
			y: origin.y,
			points: [...points],
			color: style.color,
			stroke: STROKES[style.level],
		};
	}

	return {
		cursor: "crosshair",
		onDown({ scene }, editor) {
			const origin = { x: round(scene.x), y: round(scene.y) };
			draft = { id: createId(), origin, last: scene, points: [0, 0] };
			editor.setPreview([build(draft, editor.style)]);
		},
		onMove({ scene }, editor) {
			if (draft === null || draft.points.length >= MAX_POINTS * 2) return;
			if (distance(scene, draft.last) * editor.camera.zoom < MIN_STEP) return;
			draft.last = scene;
			draft.points.push(round(scene.x - draft.origin.x), round(scene.y - draft.origin.y));
			editor.setPreview([build(draft, editor.style)]);
		},
		onUp(_pointer, editor) {
			if (draft === null) return;
			const stroke = build(draft, editor.style);
			draft = null;
			editor.add(stroke);
		},
		onCancel() {
			draft = null;
		},
	};
}
