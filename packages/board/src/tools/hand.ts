import type { Point } from "../geometry";
import type { Tool } from "./tool";

export function createHandTool(): Tool {
	let last: Point | null = null;
	return {
		cursor: "grab",
		onDown({ screen }) {
			last = screen;
		},
		onMove({ screen }, editor) {
			if (last === null) return;
			editor.panBy(screen.x - last.x, screen.y - last.y);
			last = screen;
		},
		onUp() {
			last = null;
		},
		onCancel() {
			last = null;
		},
	};
}
