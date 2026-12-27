/** Serverdagi doska. `text` — chizmaning JSON matni. */
export interface ServerBoard {
	text: string;
	revision: number;
	/** Unix millisekund. */
	at: number;
}

/** Brauzerdagi nusxa — FAQAT serverga hali yetib bormagan chizma. */
export interface LocalBoard {
	text: string;
	/** Chizma serverdagi qaysi versiya ustida chizilgan; 0 — doska yo'q edi. */
	base: number;
	/** Unix millisekund. */
	at: number;
	/** Yuborilgan, lekin javobi kelmagan chizma: server uni olgan bo'lishi mumkin. */
	unconfirmed: string | null;
}

export type Resolution =
	| { kind: "empty" }
	| { kind: "server"; server: ServerBoard }
	/** `revision` — endi shu versiya ustiga saqlanadi. */
	| { kind: "local"; local: LocalBoard; revision: number }
	| { kind: "conflict"; local: LocalBoard; server: ServerBoard };

/**
 * Doska ochilganda qaysi nusxa to'g'ri.
 *
 * Soatlar solishtirilMAYDI — versiyalar yetarli: server biz ko'rgandan
 * beri o'zgarmagan bo'lsa, brauzerdagi yangiroq. Ikkala tomon mustaqil
 * o'zgargan bo'lsa, tanlovni odam qiladi: chizmaning boshqa nusxasi yo'q.
 */
export function resolveBoard(local: LocalBoard | null, server: ServerBoard | null): Resolution {
	if (local === null) return server === null ? { kind: "empty" } : { kind: "server", server };
	if (server === null) return { kind: "local", local, revision: 0 };
	if (server.text === local.text) return { kind: "server", server };
	if (server.revision === local.base || server.text === local.unconfirmed) {
		return { kind: "local", local, revision: server.revision };
	}
	return { kind: "conflict", local, server };
}
