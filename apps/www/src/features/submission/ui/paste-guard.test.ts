import { EditorSelection, EditorState } from "@codemirror/state";
import { describe, expect, it, vi } from "vitest";
import { pasteGuard, rememberCopy } from "./paste-guard";

function editor(doc: string) {
	const onBlocked = vi.fn();
	return { state: EditorState.create({ doc, extensions: [pasteGuard(onBlocked)] }), onBlocked };
}

function insert(state: EditorState, text: string, userEvent: string): string {
	return state
		.update({ changes: { from: state.doc.length, insert: text }, userEvent })
		.state.doc.toString();
}

const FOREIGN = "for i in range(n):\n    print(i)";

describe("pasteGuard", () => {
	it.each(["input.paste", "input.drop"])("tashqi matn: %s rad etiladi", async (event) => {
		const { state, onBlocked } = editor("n = 5\n");
		expect(insert(state, FOREIGN, event)).toBe("n = 5\n");
		await Promise.resolve();
		expect(onBlocked).toHaveBeenCalledOnce();
	});

	it("qisqa tashqi nusxa ham o'tmaydi", () => {
		expect(insert(editor("").state, "x", "input.paste")).toBe("");
	});

	it("klaviatura buferidan kelgan uzun matn yozish deb hisoblanmaydi", () => {
		expect(insert(editor("").state, "a".repeat(41), "input.type")).toBe("");
		expect(insert(editor("").state, "print", "input.type")).toBe("print");
	});

	it("muharrirdagi kodni nusxalash mumkin", () => {
		const { state, onBlocked } = editor(`${FOREIGN}\n`);
		expect(insert(state, "    print(i)\r\n", "input.paste")).toContain("print(i)\n    print(i)");
		expect(onBlocked).not.toHaveBeenCalled();
	});

	it("qirqib olingan kod boshqa masalada ham qo'yiladi", () => {
		const source = EditorState.create({
			doc: "total = 41 + 1",
			selection: EditorSelection.range(0, 14),
		});
		rememberCopy(source);
		expect(insert(editor("").state, "total = 41 + 1", "input.paste")).toBe("total = 41 + 1");
	});

	it("dastur o'zi qo'ygan kod (qoralama) va bekor qilish tegilmaydi", () => {
		const { state } = editor("");
		expect(state.update({ changes: { from: 0, insert: FOREIGN } }).state.doc.toString()).toBe(FOREIGN);
		expect(insert(state, FOREIGN, "undo")).toBe(FOREIGN);
	});
});
