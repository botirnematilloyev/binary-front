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
			editor.startText(hit?.type === "text" ? hit : scene);
		},
		onCancel() {},
	};
}
