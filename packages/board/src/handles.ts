import { expand, union, type Point, type Rect } from "./geometry";
import { relink, type LinkEnd } from "./links";
import { endsOf, frameOf, resizeElement, withEnds, type BoardElement, type Link } from "./shapes";

/** Tanlovni o'zgartiradigan nuqta: ramka burchagi yoki chiziq uchi. */
export interface Handle {
	/** Sahnada. */
	point: Point;
	cursor: string;
	/** Tutqich `to` ga olib borilsa, elementlar qanday bo'ladi. */
	drag(to: Point, keepRatio: boolean): BoardElement[];
}

/** Ramka bilan shakl orasidagi bo'shliq, ekran pikselida. */
export const FRAME_GAP = 6;
/** Bundan kichik tanlovda tutqichlar uni surishga joy qoldirmaydi. */
const MIN_SCREEN_SIZE = 24;
/** Shakl nolga yig'ilib, qayta tutib bo'lmaydigan bo'lib qolmasin. */
const MIN_SIZE = 4;
const SNAP = Math.PI / 12;
const RIGID: ReadonlySet<BoardElement["type"]> = new Set(["text", "grid", "node"]);

/** Chiziq uchi shu nuqtada nimaga yopishadi; `other` — ikkinchi uchi. */
export type FindLink = (point: Point, other: Point) => Link | undefined;

export function handlesFor(
	elements: readonly BoardElement[],
	zoom: number,
	findLink: FindLink,
): Handle[] {
	const only = elements.length === 1 ? elements[0] : undefined;
	if (only?.type === "line" || only?.type === "arrow") {
		const { start, end } = endsOf(only);
		const handle = (point: Point, other: Point, side: LinkEnd): Handle => ({
			point,
			cursor: "move",
			drag(to, snap) {
				// Shift — aniq burchak kerak: shaklga yopishsa, u buzilardi.
				const at = snap ? snapAngle(other, to) : to;
				const linked = relink(only, side, snap ? undefined : findLink(at, other));
				return [side === "from" ? withEnds(linked, at, other) : withEnds(linked, other, at)];
			},
		});
		return [handle(start, end, "from"), handle(end, start, "to")];
	}

	const frame = union(elements.map(frameOf));
	if (frame === null || Math.max(frame.w, frame.h) * zoom < MIN_SCREEN_SIZE) return [];
	// Matn, katak va tugun cho'zilmaydi, ular bor joyda nisbat doim saqlanadi.
	const rigid = elements.some((el) => RIGID.has(el.type));
	const gap = FRAME_GAP / zoom;

	return ([-1, 1] as const).flatMap((sx) =>
		([-1, 1] as const).map((sy): Handle => {
			const corner = {
				x: sx < 0 ? frame.x : frame.x + frame.w,
				y: sy < 0 ? frame.y : frame.y + frame.h,
			};
			return {
				point: { x: corner.x + sx * gap, y: corner.y + sy * gap },
				cursor: sx === sy ? "nwse-resize" : "nesw-resize",
				drag(to, keepRatio) {
					// Tutqich burchakdan `gap` ga uzoq — shakl unga sakramasin.
					const target = { x: to.x - sx * gap, y: to.y - sy * gap };
					const next = stretch(frame, sx, sy, target, keepRatio || rigid);
					return elements.map((el) => resizeElement(el, frame, next));
				},
			};
		}),
	);
}

/** Qarama-qarshi burchak joyida qoladi, shakl ag'darilmaydi. */
function stretch(frame: Rect, sx: number, sy: number, to: Point, keepRatio: boolean): Rect {
	const anchor = {
		x: sx < 0 ? frame.x + frame.w : frame.x,
		y: sy < 0 ? frame.y + frame.h : frame.y,
	};
	let w = frame.w === 0 ? 0 : Math.max(MIN_SIZE, (to.x - anchor.x) * sx);
	let h = frame.h === 0 ? 0 : Math.max(MIN_SIZE, (to.y - anchor.y) * sy);
	if (keepRatio && frame.w > 0 && frame.h > 0) {
		const scale = Math.max(w / frame.w, h / frame.h);
		w = frame.w * scale;
		h = frame.h * scale;
	}
	return { x: sx < 0 ? anchor.x - w : anchor.x, y: sy < 0 ? anchor.y - h : anchor.y, w, h };
}

/** `from` dan qaraganda burchakni 15° ga yaxlitlaydi. */
export function snapAngle(from: Point, to: Point): Point {
	const length = Math.hypot(to.x - from.x, to.y - from.y);
	const angle = Math.round(Math.atan2(to.y - from.y, to.x - from.x) / SNAP) * SNAP;
	return { x: from.x + length * Math.cos(angle), y: from.y + length * Math.sin(angle) };
}

export function selectionFrame(elements: readonly BoardElement[], zoom: number): Rect | null {
	const frame = union(elements.map(frameOf));
	return frame === null ? null : expand(frame, FRAME_GAP / zoom);
}
