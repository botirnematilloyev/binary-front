import { z } from "zod";
import type { Point, Rect } from "../geometry";
import { levelOf, STROKES, type Level } from "../style";
import { COLOR_NAMES, type BoardTheme } from "../theme";
import type { LabelSlot } from "./label";

/** Buzilgan yoki yasama faylda cheksiz koordinata kelmasin. */
export const coordinate = z.number().min(-1e6).max(1e6);
export const size = z.number().min(0).max(1e6);

/** Hamma shaklda bor maydonlar. */
export const baseFields = {
	id: z.string().min(1).max(32),
	x: coordinate,
	y: coordinate,
	color: z.enum(COLOR_NAMES),
};

/** Chiziq bilan chiziladigan shakllarda: qalinlik, sahna birligida. */
export const strokeField = { stroke: z.number().min(0.5).max(40) };

/**
 * Bitta shakl turi haqidagi HAMMA bilim.
 *
 * Yangi shakl = shu interfeysdagi bitta fayl + `shapes/index.ts` dagi
 * ro'yxatga bitta qator. Editor, chizish va format unga tegmaydi.
 */
export interface ShapeDef<E> {
	schema: z.ZodType<E>;
	draw(ctx: CanvasRenderingContext2D, element: E, theme: BoardTheme): void;
	/** Geometrik ramka, chiziq qalinligisiz. Tanlov va o'lcham shunga qaraydi. */
	frame(element: E): Rect;
	/** Bo'yoq ramkadan qanchaga chiqadi. */
	outset(element: E): number;
	/** `tolerance` — sahna birligida: ekranda doim bir xil masofa. */
	hitTest(element: E, point: Point, tolerance: number): boolean;
	/** `from` ramkani `to` ga aylantiradigan o'zgarishni qo'llaydi. */
	resize(element: E, from: Rect, to: Rect): E;
	level(element: E): Level | null;
	withLevel(element: E, level: Level): E;
	/** Ichida tahrirlanadigan yozuvi bor shakllarda. */
	label?: {
		/** Shu nuqtaga tegishli yozuv. */
		at(element: E, point: Point): LabelSlot | null;
		slot(element: E, key: number): LabelSlot | null;
		write(element: E, key: number, text: string): E;
	};
}

/** `stroke` li shakllar uchun umumiy qism. */
export const strokeLevel = {
	level: (el: { stroke: number }) => levelOf(STROKES, el.stroke),
	withLevel: <E extends { stroke: number }>(el: E, level: Level): E => ({
		...el,
		stroke: STROKES[level],
	}),
};
