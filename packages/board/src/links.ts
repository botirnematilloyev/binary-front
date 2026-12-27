import { containsPoint, expand, type Point, type Rect } from "./geometry";
import {
	cellAt,
	cellRect,
	frameOf,
	withEnds,
	type ArrowElement,
	type BoardElement,
	type LineElement,
	type Link,
} from "./shapes";

/*
 * Yopishgan chiziqlar.
 *
 * Chiziqda ham bog'lanish (`from`/`to`), ham hisoblangan uchlar turadi.
 * Shu tufayli chizish va bosishni aniqlash bog'lanishni bilmaydi, nishoni
 * o'chirilgan chiziq esa shunchaki joyida qoladi.
 */

type Segment = LineElement | ArrowElement;
export type LinkEnd = "from" | "to";
type Find = (id: string) => BoardElement | undefined;

/** Chiziq uchi bilan shakl orasidagi bo'shliq. */
const GAP = 4;

export function isSegment(el: BoardElement): el is Segment {
	return el.type === "line" || el.type === "arrow";
}

/**
 * Chiziq uchi shu nuqtada nimaga yopishadi: eng kichik mos shakl.
 *
 * `other` (chiziqning ikkinchi uchi) ham o'sha shakl ichida bo'lsa — yo'q:
 * katta ramka ICHIDA chizilgan strelka ramkaga yopishib qolardi.
 */
export function linkAt(
	scene: readonly BoardElement[],
	point: Point,
	other: Point,
	tolerance: number,
): Link | undefined {
	let best: { link: Link; area: number } | undefined;
	for (const el of scene) {
		if (isSegment(el) || el.type === "pen" || el.type === "text") continue;
		const frame = frameOf(el);
		if (!containsPoint(expand(frame, tolerance), point)) continue;
		const link: Link = el.type === "grid" ? { id: el.id, ...cellAt(el, point) } : { id: el.id };
		const { rect } = regionOf(el, link);
		if (containsPoint(rect, other)) continue;
		const area = frame.w * frame.h;
		if (best === undefined || area <= best.area) best = { link, area };
	}
	return best?.link;
}

interface Region {
	rect: Rect;
	form: "box" | "round" | "diamond" | "cell";
	/** Katak ustidagi indeksga joy: strelka uni bosib qolmasin. */
	above?: number;
}

/** Chiziq yopishadigan yuza; massivda — bitta katak. */
export function regionOf(el: BoardElement, link: Link): Region {
	if (el.type === "grid") {
		const rect = cellRect(el, link.col ?? 0, link.row ?? 0);
		return { rect, form: "cell", above: rect.y === el.y ? el.cell * 0.5 : 0 };
	}
	const form = el.type === "node" || el.type === "ellipse" ? "round" : el.type === "diamond" ? "diamond" : "box";
	return { rect: frameOf(el), form };
}

const centerOf = (r: Rect): Point => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

/**
 * Katakka tomonining O'RTASIDAN ulanadi: qiya kelgan strelkaning uchi
 * qo'shni katak chegarasiga tushsa, qaysi element ekani bilinmasdi.
 */
function cellSide({ rect, above = 0 }: Region, toward: Point): Point {
	const center = centerOf(rect);
	if (toward.y < rect.y) return { x: center.x, y: rect.y - GAP - above };
	if (toward.y > rect.y + rect.h) return { x: center.x, y: rect.y + rect.h + GAP };
	return { x: toward.x < center.x ? rect.x - GAP : rect.x + rect.w + GAP, y: center.y };
}

/** Markazdan `toward` ga qarab yurganda yuza chegarasi (biroz tashqarida). */
function edgePoint(region: Region, toward: Point): Point {
	const { rect, form } = region;
	if (form === "cell") return cellSide(region, toward);
	const center = centerOf(rect);
	const dx = toward.x - center.x;
	const dy = toward.y - center.y;
	const length = Math.hypot(dx, dy);
	if (length === 0) return center;
	const nx = Math.abs(dx) / (rect.w / 2 || 1);
	const ny = Math.abs(dy) / (rect.h / 2 || 1);
	const reach = form === "round" ? Math.hypot(nx, ny) : form === "diamond" ? nx + ny : Math.max(nx, ny);
	// Shakllar ustma-ust tushsa, uch nishondan o'tib ketmasin.
	const t = Math.min(1, 1 / reach + GAP / length);
	return { x: center.x + dx * t, y: center.y + dy * t };
}

export function routeLine<E extends Segment>(el: E, find: Find): E {
	const region = (link: Link | undefined) => {
		const target = link === undefined ? undefined : find(link.id);
		return target === undefined ? null : regionOf(target, link!);
	};
	const from = region(el.from);
	const to = region(el.to);
	if (from === null && to === null) return el;
	const start = { x: el.x, y: el.y };
	const end = { x: el.x + el.dx, y: el.y + el.dy };
	const startCenter = from === null ? start : centerOf(from.rect);
	const endCenter = to === null ? end : centerOf(to.rect);
	// Katakning ulanish joyi markazidan chetda — ikkinchi uch shunga qaraydi.
	const startAim = from?.form === "cell" ? cellSide(from, endCenter) : startCenter;
	const endAim = to?.form === "cell" ? cellSide(to, startCenter) : endCenter;
	const next = withEnds(
		el,
		from === null ? start : edgePoint(from, endAim),
		to === null ? end : edgePoint(to, startAim),
	);
	const same = next.x === el.x && next.y === el.y && next.dx === el.dx && next.dy === el.dy;
	return same ? el : next;
}

/** O'zgargan elementlar va ularga ergashadigan chiziqlar. */
export function withFollowers(
	scene: readonly BoardElement[],
	find: Find,
	updated: readonly BoardElement[],
): BoardElement[] {
	const byId = new Map(updated.map((el) => [el.id, el]));
	const lookup: Find = (id) => byId.get(id) ?? find(id);
	const result = updated.map((el) => (isSegment(el) ? routeLine(el, lookup) : el));
	for (const el of scene) {
		if (!isSegment(el) || byId.has(el.id)) continue;
		if ([el.from, el.to].some((link) => link !== undefined && byId.has(link.id))) {
			result.push(routeLine(el, lookup));
		}
	}
	return result;
}

function sameLink(a: Link, b: Link): boolean {
	return a.id === b.id && a.col === b.col && a.row === b.row;
}

/** Bog'lanishlarni almashtirish; `undefined` qaytsa — uziladi. */
export function mapLinks(el: BoardElement, map: (link: Link) => Link | undefined): BoardElement {
	if (!isSegment(el) || (el.from === undefined && el.to === undefined)) return el;
	const { from, to, ...rest } = el;
	const next = { from: from && map(from), to: to && map(to) };
	return {
		...rest,
		...(next.from ? { from: next.from } : {}),
		...(next.to ? { to: next.to } : {}),
	};
}

/**
 * Uchni qo'yib yuborilgan joydagi shaklga ulash yoki undan uzish. Ikkala
 * uch bitta joyga ulanmaydi: chiziq nolga yig'ilib, ko'rinmay qolardi.
 */
export function relink<E extends Segment>(el: E, end: LinkEnd, link: Link | undefined): E {
	const { [end]: _old, ...rest } = el;
	const other = end === "from" ? el.to : el.from;
	const useless = link === undefined || (other !== undefined && sameLink(link, other));
	return (useless ? rest : { ...rest, [end]: link }) as E;
}
