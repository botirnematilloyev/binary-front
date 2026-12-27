export interface Point {
	x: number;
	y: number;
}

export interface Rect {
	x: number;
	y: number;
	w: number;
	h: number;
}

/** Ikki burchakdan to'rtburchak — qaysi tomonga tortilganidan qat'i nazar. */
export function rectFrom(a: Point, b: Point): Rect {
	return {
		x: Math.min(a.x, b.x),
		y: Math.min(a.y, b.y),
		w: Math.abs(a.x - b.x),
		h: Math.abs(a.y - b.y),
	};
}

export function containsPoint(r: Rect, p: Point): boolean {
	return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

export function containsRect(outer: Rect, inner: Rect): boolean {
	return (
		inner.x >= outer.x &&
		inner.y >= outer.y &&
		inner.x + inner.w <= outer.x + outer.w &&
		inner.y + inner.h <= outer.y + outer.h
	);
}

export function intersects(a: Rect, b: Rect): boolean {
	return a.x <= b.x + b.w && b.x <= a.x + a.w && a.y <= b.y + b.h && b.y <= a.y + a.h;
}

export function expand(r: Rect, by: number): Rect {
	return { x: r.x - by, y: r.y - by, w: r.w + by * 2, h: r.h + by * 2 };
}

export function union(rects: readonly Rect[]): Rect | null {
	if (rects.length === 0) return null;
	let left = Infinity;
	let top = Infinity;
	let right = -Infinity;
	let bottom = -Infinity;
	for (const r of rects) {
		left = Math.min(left, r.x);
		top = Math.min(top, r.y);
		right = Math.max(right, r.x + r.w);
		bottom = Math.max(bottom, r.y + r.h);
	}
	return { x: left, y: top, w: right - left, h: bottom - top };
}

export function distance(a: Point, b: Point): number {
	return Math.hypot(a.x - b.x, a.y - b.y);
}

export function distanceToSegment(p: Point, a: Point, b: Point): number {
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	const lengthSq = dx * dx + dy * dy;
	if (lengthSq === 0) return distance(p, a);
	const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq));
	return distance(p, { x: a.x + t * dx, y: a.y + t * dy });
}

/** 0.1 gacha: ko'zga farqi yo'q, saqlangan doska esa ancha kichik. */
export function round(value: number): number {
	const rounded = Math.round(value * 10) / 10;
	return rounded === 0 ? 0 : rounded; // `-0` JSON'dan `0` bo'lib qaytadi
}

/**
 * `from` ramkadagi nuqtaning `to` ramkadagi o'rni. Eni yoki bo'yi nol
 * bo'lsa (gorizontal chiziq), o'sha o'q bo'yicha faqat suriladi.
 */
export function mapPoint(p: Point, from: Rect, to: Rect): Point {
	const { sx, sy } = scaleBetween(from, to);
	return { x: to.x + (p.x - from.x) * sx, y: to.y + (p.y - from.y) * sy };
}

export function scaleBetween(from: Rect, to: Rect): { sx: number; sy: number } {
	return { sx: from.w === 0 ? 1 : to.w / from.w, sy: from.h === 0 ? 1 : to.h / from.h };
}
