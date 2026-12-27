import { z } from "zod";
import { request, type RequestOptions } from "../http";

/*
 * Masala doskasi — har foydalanuvchining har masalada bitta chizmasi.
 * Chizma formatini `@binary/board` biladi; API uchun u shunchaki JSON.
 */
const savedSchema = z.object({
	/** Har saqlashda oshadi. */
	revision: z.number().int(),
	/** Unix sekund, server soati bilan. */
	updated_at: z.number().int(),
});

const boardSchema = savedSchema.extend({ scene: z.unknown() });

export type BoardDto = z.infer<typeof boardSchema>;

/** Backenddagi `MaxSceneBytes` bilan bir xil. */
export const MAX_SCENE_BYTES = 512 * 1024;

/** `board: null` — bu masalada hali chizilmagan. */
export function getBoard(slug: string, options: RequestOptions & { token: string }) {
	return request(
		`/problems/${encodeURIComponent(slug)}/board`,
		z.object({ board: boardSchema.nullable() }),
		{ cache: "no-store", ...options },
	);
}

/**
 * `baseRevision` — mijoz oxirgi ko'rgan versiya, 0 — doska yo'q edi.
 * Undan keyin boshqa joyda o'zgargan bo'lsa 409. Aynan o'sha chizmani
 * takror yuborish xavfsiz.
 */
export function saveBoard(
	slug: string,
	input: { scene: unknown; baseRevision: number },
	options: RequestOptions & { token: string },
) {
	return request(`/problems/${encodeURIComponent(slug)}/board`, savedSchema, {
		...options,
		method: "PUT",
		body: { scene: input.scene, base_revision: input.baseRevision },
	});
}
