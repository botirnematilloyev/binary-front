/**
 * Sertifikatga tushadigan ism. Backenddagi `NormalizeName` bilan BIR XIL
 * qoida: odam ko'rib tasdiqlagan ism bilan yozilgani farq qilmasin.
 * Hal qiluvchisi — server.
 */
const LATIN = "A-Za-zÁáŃńǴǵÓóÚúıİÑñ";
const CYRILLIC = "А-яЁёЎўҚқҒғҲҳ";
const WORD = new RegExp(`^[${LATIN}${CYRILLIC}](?:[${LATIN}${CYRILLIC}’‘]|-(?=[${LATIN}${CYRILLIC}]))*$`);
const SUFFIXES = new Set(["O‘g‘li", "Qizi", "Ўғли", "Қизи"]);

export function normalizeName(raw: string): string | null {
	const words = raw.trim().split(/\s+/);
	if (words.length < 2 || words.length > 5) return null;

	const out: string[] = [];
	for (const [index, source] of words.entries()) {
		const word = source
			.toLowerCase()
			// o‘ va g‘ — harfning qismi, qolgani tutuq belgisi.
			.replace(/(^|.)['`‘’ʻʼ]/gu, (_match, before: string) => before + (/[og]/.test(before) ? "‘" : "’"))
			.replace(/(^|-)(\p{L})/gu, (_match, before: string, letter: string) => before + letter.toUpperCase());
		if (!WORD.test(word) || (word.match(/\p{L}/gu) ?? []).length < 2) return null;
		out.push(index > 0 && SUFFIXES.has(word) ? word.toLowerCase() : word);
	}

	const name = out.join(" ");
	// Aralash yozuv — deyarli doim klaviatura xatosi.
	if (/\p{Script=Latin}/u.test(name) && /\p{Script=Cyrillic}/u.test(name)) return null;
	return [...name].length > 60 ? null : name;
}
