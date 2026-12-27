import { distance, type Point } from "../geometry";
import type { Tool } from "./tool";

/** Yo'l shuncha ekran pikselida bir tekshiriladi: tez surilganda sakramasin. */
const STEP = 6;

export function createEraserTool(): Tool {
	let last: Point | null = null;
	let ids = new Set<string>();

	return {
		cursor: "cell",
		onDown({ scene }, editor) {
			last = scene;
			ids = new Set(editor.hitAll(scene));
			editor.setErasing(ids);
		},
		onMove({ scene }, editor) {
			if (last === null) return;
			const steps = Math.max(1, Math.ceil((distance(last, scene) * editor.camera.zoom) / STEP));
			const next = new Set(ids);
			for (let i = 1; i <= steps; i++) {
				const t = i / steps;
				const at = { x: last.x + (scene.x - last.x) * t, y: last.y + (scene.y - last.y) * t };
				for (const id of editor.hitAll(at)) next.add(id);
			}
			last = scene;
			if (next.size === ids.size) return;
			ids = next;
			editor.setErasing(ids);
		},
		onUp(_pointer, editor) {
			last = null;
			editor.remove(ids);
		},
		onCancel() {
			last = null;
		},
	};
}
