import type { BoardEditor } from "../editor";
import { rectFrom, round, type Point } from "../geometry";
import { snapAngle } from "../handles";
import { relink } from "../links";
import { createId } from "../scene";
import { frameOf, withEnds, type BoardElement } from "../shapes";
import { SHAPE_SIZES, STROKES } from "../style";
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

/** Uchlari shaklga yopishadi. Shift — burchak 15° qadam bilan, yopishmasdan. */
export function createLineTool(type: "line" | "arrow"): Tool {
	return createDragTool(({ id, from }, { scene, shift }, editor) => {
		const { color, level } = editor.style;
		const to = shift ? snapAngle(from, scene) : scene;
		const line = withEnds(
			{ id, type, x: 0, y: 0, dx: 0, dy: 0, color, stroke: STROKES[level] },
			from,
			to,
		);
		if (shift) return line;
		return relink(relink(line, "from", editor.linkAt(from, to)), "to", editor.linkAt(to, from));
	});
}

/** Bosilgan joyga tugun qo'yadi va yozuvini so'raydi; bor tugunda — uni tahrirlaydi. */
export function createNodeTool(): Tool {
	return {
		cursor: "crosshair",
		onDown() {},
		onMove() {},
		// `onUp` da — matn asbobidagi sabab bilan.
		onUp({ scene }, editor) {
			const hit = editor.hit(scene);
			if (hit?.type === "node") {
				editor.startLabel(hit, 0);
				return;
			}
			const { color, level } = editor.style;
			const d = SHAPE_SIZES[level];
			const id = createId();
			editor.add({ id, type: "node", x: round(scene.x - d / 2), y: round(scene.y - d / 2), d, text: "", color });
			const node = editor.scene.at(-1);
			// Asbob o'zgarmaydi: graf ketma-ket bosib teriladi.
			if (node?.id === id) editor.startLabel(node, 0);
		},
		onCancel() {},
	};
}
