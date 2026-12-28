/**
 * Yuborilmagan kod — brauzerda.
 *
 * Autosave'ning birinchi qatlami: tarmoqsiz, darhol, va sahifa
 * yangilanganda ham yo'qolmaydi. Server qatlami (`use-draft-autosave`)
 * buning ustida — boshqa qurilma va tozalangan sayt ma'lumotlari uchun.
 *
 * Kalit foydalanuvchi bo'yicha: umumiy kompyuterda bir odamning kodi
 * boshqasining muharririda ochilmasligi kerak. Har til alohida — C++ dan
 * Python ga o'tib qaytgan odam C++ dagi kodini yo'qotmaydi.
 *
 * `localStorage` ~5 MB: eng ko'pi `MAX_DRAFTS` ta qoralama saqlanadi va
 * eng eskisi o'chadi. Xususiy rejimda yoki ma'lumotlar bloklanganda u
 * xato tashlaydi — unda qoralama shunchaki saqlanmaydi, server qatlami
 * baribir ishlaydi.
 */

const PREFIX = "binary.draft.v1:";
const MAX_DRAFTS = 50;

/** Masala id'si yoki imtihon ichidagi masala — ularning qoralamasi alohida. */
export type DraftScope = number | `exam${number}-${number}`;

export interface LocalDraft {
	code: string;
	/** Unix millisekund, mijoz soati bilan. */
	updatedAt: number;
	/** Shu kod serverga yetib borganmi. Yetmagan bo'lsa keyingi ochilishda yuboriladi. */
	synced: boolean;
	/**
	 * Shu tilning serverdagi qoralamasi biz oxirgi ko'rgan paytdagi vaqti
	 * (Unix sekund). Server qoralamasi undan keyin o'zgarmagan bo'lsa,
	 * boshqa qurilma yozmagan — soatlarni solishtirish shart emas.
	 */
	base?: number;
}

function keyOf(userId: number, scope: DraftScope, language: string): string {
	return `${PREFIX}${userId}:${scope}:${language}`;
}

function parse(raw: string | null): LocalDraft | null {
	if (raw === null) return null;
	try {
		const value: unknown = JSON.parse(raw);
		if (
			typeof value === "object" &&
			value !== null &&
			"code" in value &&
			typeof value.code === "string" &&
			"updatedAt" in value &&
			typeof value.updatedAt === "number"
		) {
			const draft: LocalDraft = {
				code: value.code,
				updatedAt: value.updatedAt,
				synced: "synced" in value && value.synced === true,
			};
			if ("base" in value && typeof value.base === "number") draft.base = value.base;
			return draft;
		}
	} catch {
		// Buzilgan yozuv — yo'qdek hisoblanadi.
	}
	return null;
}

export function readLocalDraft(userId: number, scope: DraftScope, language: string): LocalDraft | null {
	try {
		return parse(window.localStorage.getItem(keyOf(userId, scope, language)));
	} catch {
		return null;
	}
}

/** Masaladagi hamma tillar bo'yicha qoralamalar: `til → qoralama`. */
export function readLocalDrafts(userId: number, scope: DraftScope): Map<string, LocalDraft> {
	const out = new Map<string, LocalDraft>();
	const prefix = `${PREFIX}${userId}:${scope}:`;
	try {
		const storage = window.localStorage;
		for (let i = 0; i < storage.length; i++) {
			const key = storage.key(i);
			if (key === null || !key.startsWith(prefix)) continue;
			const draft = parse(storage.getItem(key));
			if (draft !== null) out.set(key.slice(prefix.length), draft);
		}
	} catch {
		// Saqlash ishlamaydi — bo'sh ro'yxat.
	}
	return out;
}

export function writeLocalDraft(
	userId: number,
	scope: DraftScope,
	language: string,
	draft: LocalDraft,
): boolean {
	const key = keyOf(userId, scope, language);
	const value = JSON.stringify(draft);
	try {
		const storage = window.localStorage;
		// Eski qoralamalar faqat YANGI kalit qo'shilganda tozalanadi: har
		// saqlashda butun `localStorage` ni aylanib chiqish keraksiz.
		if (storage.getItem(key) === null) evict(storage, MAX_DRAFTS - 1);
		try {
			storage.setItem(key, value);
		} catch {
			// Joy tugagan bo'lishi mumkin: yarmini bo'shatib bir marta qayta urinamiz.
			evict(storage, Math.floor(MAX_DRAFTS / 2));
			storage.setItem(key, value);
		}
		return true;
	} catch {
		return false;
	}
}

/** Kod serverga yetib borgach: faqat o'sha kod hali joyida bo'lsa belgilanadi. */
export function markLocalDraftSynced(
	userId: number,
	scope: DraftScope,
	language: string,
	code: string,
	serverAt: number,
): void {
	const current = readLocalDraft(userId, scope, language);
	if (current === null || current.code !== code) return;
	writeLocalDraft(userId, scope, language, { ...current, synced: true, base: serverAt });
}

/** Eng eskilarini o'chirib, qoralamalar sonini `keep` taga tushiradi. */
function evict(storage: Storage, keep: number): void {
	const entries: { key: string; updatedAt: number }[] = [];
	for (let i = 0; i < storage.length; i++) {
		const key = storage.key(i);
		if (key === null || !key.startsWith(PREFIX)) continue;
		entries.push({ key, updatedAt: parse(storage.getItem(key))?.updatedAt ?? 0 });
	}
	if (entries.length <= keep) return;

	entries.sort((a, b) => a.updatedAt - b.updatedAt);
	for (const entry of entries.slice(0, entries.length - keep)) {
		storage.removeItem(entry.key);
	}
}
