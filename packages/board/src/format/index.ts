import { z } from "zod";
import type { Scene } from "../scene";
import { elementSchema } from "../shapes";

/**
 * Saqlanadigan format. Element shakli mos kelmaydigan tarzda o'zgarsa:
 * versiya oshiriladi va `parseScene` da eskisidan yangisiga o'giriladi.
 */
export const FORMAT_VERSION = 1;

const fileSchema = z.object({
	version: z.literal(FORMAT_VERSION),
	elements: z
		.array(elementSchema)
		.max(5_000)
		.refine((elements) => new Set(elements.map((el) => el.id)).size === elements.length),
});

export type SceneFile = z.infer<typeof fileSchema>;

export function serializeScene(scene: Scene): SceneFile {
	return { version: FORMAT_VERSION, elements: [...scene] };
}

/**
 * `null` — o'qib bo'lmadi (buzilgan yoki yangiroq versiyada yozilgan).
 * Chaqiruvchi buni bo'sh doska deb HISOBLAMASLIGI kerak: ustidan
 * saqlansa, odamning chizmasi yo'qoladi.
 */
export function parseScene(value: unknown): Scene | null {
	const result = fileSchema.safeParse(value);
	return result.success ? result.data.elements : null;
}
