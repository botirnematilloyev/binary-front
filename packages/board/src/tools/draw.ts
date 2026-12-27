import type { BoardEditor } from "../editor";
import { rectFrom, round, type Point } from "../geometry";
import { snapAngle } from "../handles";
import { createId } from "../scene";
import { frameOf, withEnds, type BoardElement } from "../shapes";
import { STROKES } from "../style";
import type { BoardPointer, Tool } from "./tool";

/** Ekranda shundan kichigi — tasodifiy bosish. */
const MIN_SCREEN_SIZE = 4;

interface Draft {
	id: string;
	from: Point;
}

type Build = (draft: Draft, pointer: BoardPointer, editor: BoardEditor) => BoardElement;

/** Bosib tortib chiziladigan shakllar. Farqi — faqat elementni yasash. */
function createDragTool(build: Build): Tool {
	let draft: Draft | null = null;
	return {
		cursor: "crosshair",
		onDown({ scene }) {
			draft = { id: createId(), from: scene };
		},
		onMove(pointer, editor) {
			if (draft !== null) editor.setPreview([build(draft, pointer, editor)]);
		},
		onUp(pointer, editor) {
			if (draft === null) return;
			const element = build(draft, pointer, editor);
			draft = null;
			const { w, h } = frameOf(element);
			if (Math.max(w, h) * editor.camera.zoom < MIN_SCREEN_SIZE) return;
			editor.add(element);
			// Chizilgan shaklni darhol surish mumkin bo'lsin.
			editor.setTool("select");
			editor.select([element.id]);
		},
		onCancel() {
			draft = null;
		},
	};
}

/** Shift — teng tomonli. */
export function createBoxTool(type: "rect" | "ellipse" | "diamond"): Tool {
	return createDragTool(({ id, from }, { scene, shift }, { style }) => {
		let to = scene;
		if (shift) {
			const side = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));
			to = {
				x: from.x + (to.x < from.x ? -side : side),
				y: from.y + (to.y < from.y ? -side : side),
			};
		}
		const { x, y, w, h } = rectFrom(from, to);
		return {
			id,
			type,
			x: round(x),
			y: round(y),
			w: round(w),
			h: round(h),
			color: style.color,
			stroke: STROKES[style.level],
		};
	});
}

/** Shift — burchak 15° qadam bilan. */
export function createLineTool(type: "line" | "arrow"): Tool {
	return createDragTool(({ id, from }, { scene, shift }, { style }) =>
		withEnds(
			{ id, type, x: 0, y: 0, dx: 0, dy: 0, color: style.color, stroke: STROKES[style.level] },
			from,
			shift ? snapAngle(from, scene) : scene,
		),
	);
}
