import { labelAt } from "../shapes";
import type { Tool } from "./tool";

export function createTextTool(): Tool {
	return {
		cursor: "text",
		onDown() {},
		onMove() {},
		// `onUp` da: brauzer bosishda fokusni doskaga beradi va endigina
		// ochilgan matn maydoni darhol yopilib qolardi.
		onUp({ scene }, editor) {
			const hit = editor.hit(scene);
			// Chiziq bunga kirmaydi: uning yonidan oddiy matn boshlash kerak bo'ladi.
			const slot = hit?.type === "grid" || hit?.type === "node" ? labelAt(hit, scene) : null;
			if (hit !== null && slot !== null) editor.startLabel(hit, slot.key);
			else editor.startText(hit?.type === "text" ? hit : scene);
		},
		onCancel() {},
	};
}
