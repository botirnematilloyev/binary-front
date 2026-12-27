import { containsPoint, containsRect, distance, rectFrom, round, type Point } from "../geometry";
import type { Handle } from "../handles";
import { mapLinks } from "../links";
import { boundsOf, type BoardElement } from "../shapes";
import type { Tool } from "./tool";

/** Shuncha piksel siljimaguncha bu surish emas, bosish. */
const DRAG_THRESHOLD = 3;

type Gesture =
	| {
			kind: "move";
			from: Point;
			fromScreen: Point;
			started: boolean;
			originals: readonly BoardElement[];
			/** Surilmasa, tanlov shunga almashadi (ko'pchilik ichidan bittasini bosish). */
			onClick: readonly string[] | null;
	  }
	| { kind: "resize"; handle: Handle; from: Point; started: boolean }
	| { kind: "marquee"; from: Point; keep: ReadonlySet<string> };

export function createSelectTool(): Tool {
	let gesture: Gesture | null = null;

	return {
		cursor: "default",

		cursorAt(point, editor) {
			const handle = editor.handleAt(point);
			if (handle !== null) return handle.cursor;
			const box = editor.selectionBounds();
			if (box !== null && containsPoint(box, point)) return "move";
			return editor.hit(point) === null ? "default" : "move";
		},

		onDown({ scene, screen, shift }, editor) {
			const handle = editor.handleAt(scene);
			if (handle !== null) {
				gesture = { kind: "resize", handle, from: scene, started: false };
				return;
			}

			const hit = editor.hit(scene);
			const box = editor.selectionBounds();

			if (hit !== null && shift) {
				const next = new Set(editor.selection);
				if (!next.delete(hit.id)) next.add(hit.id);
				editor.select(next);
				if (!next.has(hit.id)) return;
			} else if (hit !== null && !editor.selection.has(hit.id)) {
				editor.select([hit.id]);
			} else if (hit === null && (shift || box === null || !containsPoint(box, scene))) {
				if (!shift) editor.select([]);
				gesture = { kind: "marquee", from: scene, keep: new Set(editor.selection) };
				return;
			}

			gesture = {
				kind: "move",
				from: scene,
				fromScreen: screen,
				started: false,
				originals: editor.selectedElements(),
				onClick: shift ? null : hit === null ? [] : [hit.id],
			};
		},

		onMove({ scene, screen, shift }, editor) {
			if (gesture === null) return;

			if (gesture.kind === "resize") {
				gesture.started = true;
				editor.setPreview(gesture.handle.drag(grabbed(gesture, scene), shift));
				return;
			}

			if (gesture.kind === "marquee") {
				const area = rectFrom(gesture.from, scene);
				const ids = new Set(gesture.keep);
				for (const el of editor.scene) if (containsRect(area, boundsOf(el))) ids.add(el.id);
				editor.setMarquee(area);
				editor.select(ids);
				return;
			}

			if (!gesture.started && distance(screen, gesture.fromScreen) < DRAG_THRESHOLD) return;
			gesture.started = true;
			editor.setPreview(moved(gesture.originals, gesture.from, scene));
		},

		onUp({ scene, shift }, editor) {
			const done = gesture;
			gesture = null;
			if (done?.kind === "resize" && done.started) {
				editor.update(done.handle.drag(grabbed(done, scene), shift));
			}
			if (done?.kind !== "move") return;
			if (done.started) editor.update(moved(done.originals, done.from, scene));
			else if (done.onClick !== null) editor.select(done.onClick);
		},

		onCancel() {
			gesture = null;
		},
	};
}

/** Tutqich markazidan emas, chetidan ushlangan bo'lsa ham shakl sakramaydi. */
function grabbed({ handle, from }: { handle: Handle; from: Point }, to: Point): Point {
	return { x: handle.point.x + to.x - from.x, y: handle.point.y + to.y - from.y };
}

function moved(elements: readonly BoardElement[], from: Point, to: Point): BoardElement[] {
	const dx = to.x - from.x;
	const dy = to.y - from.y;
	// Chiziqning o'zi surilsa, birga surilmagan shakldan uziladi — aks holda
	// darhol joyiga qaytib qolardi.
	const ids = new Set(elements.map((el) => el.id));
	return elements.map((el) => ({
		...mapLinks(el, (link) => (ids.has(link.id) ? link : undefined)),
		x: round(el.x + dx),
		y: round(el.y + dy),
	}));
}
