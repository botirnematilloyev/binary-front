import { EditorState, type Extension, type Transaction } from "@codemirror/state";
import { EditorView } from "@codemirror/view";

/**
 * Imtihon muharriri: tashqaridan nusxa qo'yib bo'lmaydi, o'z kodini
 * ko'chirish esa mumkin.
 *
 * `paste` hodisasini emas, TRANZAKSIYANI tekshiradi: matn sudrab
 * tashlash yoki telefon klaviaturasidagi "bufer" tugmasi bilan ham keladi
 * va oxirgisi oddiy yozish bo'lib ko'rinadi.
 */

/** Bir urinishda bundan uzun matn "yozilgan" bo'lishi mumkin emas. */
const MAX_TYPED = 40;
/** Oxirgi ko'chirilgan bo'laklar: qirqib olingan kod hujjatda qolmaydi. */
const MAX_COPIES = 20;

// Modul darajasida: bir imtihon masalasidan boshqasiga ko'chirish ham mumkin.
const copies: string[] = [];

/** Qator oxirlari va chetdagi bo'shliqlar farqi hisobga olinmaydi. */
function normalize(text: string): string {
	return text.replace(/\r\n?/g, "\n").trim();
}

export function rememberCopy(state: EditorState): void {
	const parts = state.selection.ranges.map((range) =>
		// Tanlov bo'sh bo'lsa CodeMirror butun qatorni ko'chiradi.
		range.empty ? state.doc.lineAt(range.head).text : state.sliceDoc(range.from, range.to),
	);
	const text = normalize(parts.join("\n"));
	if (text === "") return;
	copies.push(text);
	if (copies.length > MAX_COPIES) copies.shift();
}

export function isForeign(tr: Transaction): boolean {
	const pasted = tr.isUserEvent("input.paste") || tr.isUserEvent("input.drop");
	if (!pasted && !tr.isUserEvent("input.type")) return false;

	const inserted: string[] = [];
	tr.changes.iterChanges((_fromA, _toA, _fromB, _toB, text) => {
		inserted.push(text.toString());
	});
	const text = normalize(inserted.join("\n"));
	if (text === "" || (!pasted && text.length <= MAX_TYPED)) return false;

	return !copies.includes(text) && !normalize(tr.startState.doc.toString()).includes(text);
}

export function pasteGuard(onBlocked: () => void): Extension {
	const remember = (_event: Event, view: EditorView) => {
		rememberCopy(view.state);
		return false;
	};
	return [
		EditorView.domEventHandlers({ copy: remember, cut: remember }),
		EditorState.transactionFilter.of((tr) => {
			if (!tr.docChanged || !isForeign(tr)) return tr;
			// Filtr ichida React holatini o'zgartirib bo'lmaydi.
			queueMicrotask(onBlocked);
			return [];
		}),
	];
}
