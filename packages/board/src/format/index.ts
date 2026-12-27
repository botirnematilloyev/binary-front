import { z } from "zod";
import type { Scene } from "../scene";
import { elementSchema } from "../shapes";

/**
 * Saqlanadigan format. Element shakli mos kelmaydigan tarzda o'zgarsa:
 * versiya oshiriladi va `parseScene` da eskisidan yangisiga o'giriladi.
 */
export const FORMAT_VERSION = 1;

/** Bundan ko'pi o'qilmaydi, ya'ni saqlanmasligi ham kerak. */
export const MAX_ELEMENTS = 5_000;

const fileSchema = z.object({
	version: z.literal(FORMAT_VERSION),
	elements: z
		.array(elementSchema)
		.max(MAX_ELEMENTS)
		.refine((elements) => new Set(elements.map((el) => el.id)).size === elements.length),
});

export type SceneFile = z.infer<typeof fileSchema>;

/**
 * Bir xil chizma har doim bir xil JSON beradi: maydonlar alifbo
 * tartibida. Aks holda endigina chizilgan element va uning qayta
 * o'qilgan nusxasi boshqa-boshqa matn bo'lib, "o'zgargan" ko'rinardi.
 */
export function serializeScene(scene: Scene): SceneFile {
	return { version: FORMAT_VERSION, elements: scene.map(sortKeys) };
}

function isObject(value: unknown): value is object {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function sortKeys<T extends object>(value: T): T {
	return Object.fromEntries(
		Object.entries(value)
			.sort(([a], [b]) => (a < b ? -1 : 1))
			.map(([key, inner]) => [key, isObject(inner) ? sortKeys(inner) : inner]),
	) as T;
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
