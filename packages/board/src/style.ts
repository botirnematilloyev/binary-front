import type { ColorName } from "./theme";

/**
 * Qalinlik uch darajada tanlanadi, elementda esa SON saqlanadi: o'lcham
 * o'zgartirilgan matn darajalar orasida qolishi mumkin.
 */
export const LEVELS = ["thin", "medium", "thick"] as const;
export type Level = (typeof LEVELS)[number];

export const STROKES: Record<Level, number> = { thin: 2, medium: 4, thick: 7 };
export const FONT_SIZES: Record<Level, number> = { thin: 18, medium: 26, thick: 40 };

/** Massiv katagi balandligi va tugun diametri. */
export const SHAPE_SIZES: Record<Level, number> = { thin: 44, medium: 60, thick: 84 };

export interface BoardStyle {
	color: ColorName;
	level: Level;
}

export function levelOf(scale: Record<Level, number>, value: number): Level | null {
	return LEVELS.find((level) => scale[level] === value) ?? null;
}
