import { z } from "zod";
import type { Rect } from "../geometry";
import type { BoardTheme } from "../theme";
import { fontOf } from "./text";

/** Element ichidagi qisqa yozuv: katak, tugun yoki chiziq ustidagi son. */
export const MAX_LABEL = 40;
export const labelSchema = z.string().max(MAX_LABEL);

/** Yozuv turadigan joy — tahrirlash maydoni aynan shu yerda ochiladi. */
export interface LabelSlot {
	key: number;
	/** Sahnada. */
	box: Rect;
	text: string;
	/** Shrift o'lchami, sahna birligida. */
	size: number;
	/** Tab yoki Enter bosilganda o'tiladigan joy. */
	next: number | null;
}

/** O'rtasi (cx, cy) da; sig'masa shrift kichrayadi. Rang oldindan beriladi. */
export function drawLabel(
	ctx: CanvasRenderingContext2D,
	text: string,
	at: { cx: number; cy: number; size: number; maxWidth: number },
	theme: BoardTheme,
): void {
	if (text === "") return;
	ctx.textAlign = "center";
	ctx.textBaseline = "middle";
	ctx.font = fontOf(at.size, theme.font);
	const { width } = ctx.measureText(text);
	if (width > at.maxWidth) ctx.font = fontOf((at.size * at.maxWidth) / width, theme.font);
	ctx.fillText(text, at.cx, at.cy);
	ctx.textAlign = "start";
}
