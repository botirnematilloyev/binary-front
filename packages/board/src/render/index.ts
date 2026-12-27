import { toScreen, visibleRect, type Camera } from "../camera";
import type { BoardEditor } from "../editor";
import { expand, intersects, type Rect } from "../geometry";
import { isSegment, regionOf } from "../links";
import type { Scene } from "../scene";
import { boundsOf, drawElement, frameOf } from "../shapes";
import type { BoardTheme } from "../theme";

export interface Surface {
	ctx: CanvasRenderingContext2D;
	/** CSS pikselda. */
	width: number;
	height: number;
	/** Bitta CSS pikselga nechta haqiqiy piksel. */
	ratio: number;
}

/** Pastki qatlam: tugallangan chizma. Harakatdagi (`hidden`) elementlar tashlanadi. */
export function renderScene(
	surface: Surface,
	scene: Scene,
	camera: Camera,
	theme: BoardTheme,
	hidden: ReadonlySet<string>,
): void {
	clear(surface);
	useSceneSpace(surface, camera);
	const visible = visibleRect(camera, surface.width, surface.height);
	for (const el of scene) {
		if (!hidden.has(el.id) && intersects(boundsOf(el), visible)) drawElement(surface.ctx, el, theme);
	}
}

const HANDLE_SIZE = 8;

/** Ustki qatlam: chizilayotgan element, tanlov ramkasi, tutqichlar. */
export function renderOverlay(surface: Surface, editor: BoardEditor, theme: BoardTheme): void {
	const { ctx, ratio } = surface;
	const { camera } = editor;
	clear(surface);
	useSceneSpace(surface, camera);
	for (const el of editor.preview) drawElement(ctx, el, theme);
	if (editor.erasing.size > 0) {
		ctx.globalAlpha = 0.25;
		for (const el of editor.scene) if (editor.erasing.has(el.id)) drawElement(ctx, el, theme);
		ctx.globalAlpha = 1;
	}

	// Ramkalar ekran koordinatasida: zoom ularni qalinlashtirmaydi.
	ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
	ctx.strokeStyle = theme.accent;
	ctx.lineWidth = 1;
	const selected = editor.selectedElements();
	if (selected.length > 1) for (const el of selected) strokeBox(ctx, camera, frameOf(el));
	const only = selected.length === 1 ? selected[0] : undefined;
	const box = editor.selectionBounds();
	// Bitta chiziqqa ramka kerak emas: uning ikki uchi bor.
	if (box !== null && only?.type !== "line" && only?.type !== "arrow") strokeBox(ctx, camera, box);

	// Chiziq uchi nimaga yopishayotgani qo'yib yuborishdan oldin ko'rinsin.
	const dragged = editor.preview.length === 1 ? editor.preview[0] : undefined;
	if (dragged !== undefined && isSegment(dragged)) {
		for (const link of [dragged.from, dragged.to]) {
			const target = link && editor.find(link.id);
			if (link && target) strokeBox(ctx, camera, expand(regionOf(target, link).rect, 3));
		}
	}

	if (editor.marquee === null) {
		ctx.fillStyle = theme.handle;
		for (const { point } of editor.handles()) {
			const { x, y } = toScreen(camera, point);
			ctx.beginPath();
			ctx.roundRect(x - HANDLE_SIZE / 2, y - HANDLE_SIZE / 2, HANDLE_SIZE, HANDLE_SIZE, 2);
			ctx.fill();
			ctx.stroke();
		}
	}

	if (editor.marquee !== null) {
		const { x, y, w, h } = toScreenRect(camera, editor.marquee);
		ctx.globalAlpha = 0.1;
		ctx.fillStyle = theme.accent;
		ctx.fillRect(x, y, w, h);
		ctx.globalAlpha = 1;
		ctx.strokeRect(x, y, w, h);
	}
}

function clear({ ctx, width, height, ratio }: Surface): void {
	ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
	ctx.clearRect(0, 0, width, height);
}

function useSceneSpace({ ctx, ratio }: Surface, { x, y, zoom }: Camera): void {
	const scale = ratio * zoom;
	ctx.setTransform(scale, 0, 0, scale, -x * scale, -y * scale);
}

function toScreenRect(camera: Camera, rect: Rect): Rect {
	const { x, y } = toScreen(camera, rect);
	return { x, y, w: rect.w * camera.zoom, h: rect.h * camera.zoom };
}

function strokeBox(ctx: CanvasRenderingContext2D, camera: Camera, rect: Rect): void {
	const { x, y, w, h } = toScreenRect(camera, rect);
	ctx.strokeRect(x, y, w, h);
}
