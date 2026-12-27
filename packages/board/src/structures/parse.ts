/** Bitta qatorni bo'laklarga: bo'sh joy, vergul va qavslar ajratadi. */
export function tokensOf(line: string): string[] {
	return line.split(/[\s,;[\]{}()]+/).filter((token) => token !== "");
}

export function linesOf(text: string): string[] {
	return text
		.replace(/\r\n?/g, "\n")
		.split("\n")
		.map((line) => line.trim())
		.filter((line) => line !== "");
}

export interface Edge {
	from: string;
	to: string;
	weight: string;
}

export interface EdgeList {
	vertices: string[];
	edges: Edge[];
}

const isCount = (token: string | undefined): token is string => token !== undefined && /^\d{1,6}$/.test(token);

/**
 * Qirralar ro'yxati: har qatorda `u v` yoki `u v og'irlik`.
 *
 * Birinchi qator `n` yoki `n m` bo'lishi mumkin (masalalardagi odatiy
 * kirish). `n m` faqat undan keyin roppa-rosa `m` qator kelsa va hamma
 * tugun `n` dan oshmasa sarlavha: aks holda u oddiy qirra. `null` — bunday ro'yxat emas.
 */
export function parseEdges(text: string): EdgeList | null {
	const rows = linesOf(text).map(tokensOf).filter((row) => row.length > 0);
	const head = rows[0];
	if (head === undefined) return null;
	const [n, m] = head;
	const inRange = (name: string | undefined) => isCount(name) && Number(name) <= Number(n);
	const hasHeader =
		isCount(n) &&
		(head.length === 1 ||
			(head.length === 2 &&
				rows.length > 1 &&
				Number(m) === rows.length - 1 &&
				rows.slice(1).every(([from, to]) => inRange(from) && inRange(to))));
	const body = hasHeader ? rows.slice(1) : rows;
	if (body.some((row) => row.length < 2 || row.length > 3)) return null;

	const vertices = new Set<string>();
	const edges = body.map(([from, to, weight]) => {
		vertices.add(from!).add(to!);
		return { from: from!, to: to!, weight: weight ?? "" };
	});

	// Qirrasiz tugunlar ham ko'rinsin. Raqamlash 0 dan yoki 1 dan.
	if (hasHeader && Number(n) <= MAX_VERTICES) {
		const base = vertices.has("0") ? 0 : 1;
		for (let i = 0; i < Number(n); i++) vertices.add(String(base + i));
	}
	const numeric = [...vertices].every((name) => /^\d+$/.test(name));
	return {
		vertices: numeric ? [...vertices].sort((a, b) => Number(a) - Number(b)) : [...vertices],
		edges,
	};
}

/** Bundan ko'p tugun ekranda baribir o'qilmaydi. */
export const MAX_VERTICES = 60;
