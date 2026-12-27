import { parseScene, serializeScene } from "./format";
import type { BoardElement } from "./shapes";

/**
 * Doska elementlari o'z turida, matnlari esa oddiy matn bo'lib ham
 * yoziladi: kod muharririga tashlansa, JSON emas, o'qiladigan narsa tushadi.
 */
const MIME = "application/x-binary-board";

export function writeClipboard(data: DataTransfer, elements: readonly BoardElement[]): void {
	data.setData(MIME, JSON.stringify(serializeScene(elements)));
	const texts = elements.flatMap(plainText);
	data.setData("text/plain", texts.join("\n"));
}

/** Massiv sonlari bo'sh joy bilan: "o'z kirishim" maydoniga tashlasa bo'ladi. */
function plainText(el: BoardElement): string[] {
	if (el.type === "text") return [el.text];
	if (el.type !== "grid") return [];
	return Array.from({ length: el.rows }, (_, row) =>
		el.cells.slice(row * el.cols, (row + 1) * el.cols).join(" "),
	);
}

/** Boshqa ilovadan kelgan bo'lishi mumkin — shuning uchun to'liq tekshiriladi. */
export function readClipboard(data: DataTransfer): { elements: readonly BoardElement[]; text: string } {
	let elements: readonly BoardElement[] = [];
	try {
		elements = parseScene(JSON.parse(data.getData(MIME))) ?? [];
	} catch {
		// Doskadan emas — oddiy matn sifatida ishlatiladi.
	}
	return { elements, text: data.getData("text/plain") };
}
