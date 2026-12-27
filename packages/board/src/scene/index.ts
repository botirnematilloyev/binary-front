import type { BoardElement } from "../shapes";

/** Chizilish tartibida: oxirgisi eng ustda. Massiv ham, elementlar ham o'zgarmas. */
export type Scene = readonly BoardElement[];

/**
 * Bitta elementning o'zgarishi, teskarisi bilan birga.
 *
 * `before: null` — qo'shildi, `after: null` — o'chirildi. `index` —
 * qaysi qatlamga qo'shilgani yoki qayerdan olingani.
 */
export type Change =
	| { index: number; before: null; after: BoardElement }
	| { index: number; before: BoardElement; after: null }
	| { before: BoardElement; after: BoardElement };

/** Foydalanuvchining bitta amali. O'zgarishlar ketma-ket qo'llanadi. */
export type Patch = readonly Change[];

export function applyPatch(scene: Scene, patch: Patch): Scene {
	const next = [...scene];
	let positions: Map<string, number> | null = null;
	const locate = (id: string): number => {
		positions ??= new Map(next.map((el, i) => [el.id, i]));
		const at = positions.get(id);
		if (at === undefined) throw new Error(`Doskada bunday element yo'q: ${id}`);
		return at;
	};

	for (const change of patch) {
		if (change.before === null) {
			next.splice(change.index, 0, change.after);
			positions = null;
		} else if (change.after === null) {
			next.splice(locate(change.before.id), 1);
			positions = null;
		} else {
			next[locate(change.before.id)] = change.after;
		}
	}
	return next;
}

/** Tartib ham teskari: indekslar o'sha paytdagi sahnaga tegishli. */
export function invertPatch(patch: Patch): Patch {
	return patch
		.map((change): Change => {
			if (change.before === null) return { index: change.index, before: change.after, after: null };
			if (change.after === null) return { index: change.index, before: null, after: change.before };
			return { before: change.after, after: change.before };
		})
		.reverse();
}

export function addPatch(scene: Scene, element: BoardElement): Patch {
	return [{ index: scene.length, before: null, after: element }];
}

export function removePatch(scene: Scene, ids: ReadonlySet<string>): Patch {
	const patch: Change[] = [];
	scene.forEach((el, i) => {
		// Oldin o'chirilganlar bu elementni chapga surgan.
		if (ids.has(el.id)) patch.push({ index: i - patch.length, before: el, after: null });
	});
	return patch;
}

export function updatePatch(scene: Scene, updated: readonly BoardElement[]): Patch {
	const byId = new Map(updated.map((el) => [el.id, el]));
	const patch: Change[] = [];
	for (const before of scene) {
		const after = byId.get(before.id);
		if (after !== undefined && after !== before) patch.push({ before, after });
	}
	return patch;
}

/** 10 belgi. `randomUUID` emas: u HTTP orqali (telefonda sinash) ishlamaydi. */
export function createId(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(10));
	return Array.from(bytes, (b) => (b % 36).toString(36)).join("");
}
