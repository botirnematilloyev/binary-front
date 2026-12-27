import { parseScene, serializeScene } from "./format";
import type { BoardElement } from "./shapes";

/**
 * Doska elementlari o'z turida, matnlari esa oddiy matn bo'lib ham
 * yoziladi: kod muharririga tashlansa, JSON emas, o'qiladigan narsa tushadi.
 */
const MIME = "application/x-binary-board";

export function writeClipboard(data: DataTransfer, elements: readonly BoardElement[]): void {
	data.setData(MIME, JSON.stringify(serializeScene(elements)));
	const texts = elements.flatMap((el) => (el.type === "text" ? [el.text] : []));
	data.setData("text/plain", texts.join("\n"));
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
