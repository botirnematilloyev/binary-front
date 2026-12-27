import type { Point, Rect } from "../geometry";

/**
 * `x`, `y` — ekranning chap yuqori burchagi sahnaning qayerida turgani.
 * Ekran = (sahna − kamera) × zoom.
 */
export interface Camera {
	x: number;
	y: number;
	zoom: number;
}

export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 8;

export function toScene(camera: Camera, p: Point): Point {
	return { x: p.x / camera.zoom + camera.x, y: p.y / camera.zoom + camera.y };
}

export function toScreen(camera: Camera, p: Point): Point {
	return { x: (p.x - camera.x) * camera.zoom, y: (p.y - camera.y) * camera.zoom };
}

/** `dx`, `dy` — ekran piksellarida. */
export function pan(camera: Camera, dx: number, dy: number): Camera {
	return { ...camera, x: camera.x - dx / camera.zoom, y: camera.y - dy / camera.zoom };
}

/** `anchor` (ekranda) ostidagi sahna nuqtasi joyidan qimirlamaydi. */
export function zoomTo(camera: Camera, zoom: number, anchor: Point): Camera {
	const next = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom));
	const fixed = toScene(camera, anchor);
	return { x: fixed.x - anchor.x / next, y: fixed.y - anchor.y / next, zoom: next };
}

/** Ekranda ko'rinib turgan sahna bo'lagi. */
export function visibleRect(camera: Camera, width: number, height: number): Rect {
	return { x: camera.x, y: camera.y, w: width / camera.zoom, h: height / camera.zoom };
}
