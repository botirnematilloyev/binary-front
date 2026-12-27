import { describe, expect, it } from "vitest";
import { BoardEditor } from "./editor";
import { distance, intersects, type Point } from "./geometry";
import { parseScene, serializeScene } from "./format";
import { boundsOf, cellRect, endsOf, frameOf, type BoardElement, type GridElement, type NodeElement } from "./shapes";
import { buildStructure, type StructureKind } from "./structures";
import { parseEdges } from "./structures/parse";

const measure = (text: string, size: number) => ({ w: text.length * size * 0.5, h: size * 1.3 });
const build = (kind: StructureKind, text: string, directed = false) =>
	buildStructure(kind, text, { style: { color: "fg", level: "thin" }, directed, measure });
function ok(kind: StructureKind, text: string, directed = false): BoardElement[] {
	const result = build(kind, text, directed);
	if (typeof result === "string") throw new Error(result);
	return result;
}

const node = (id: string, x: number, y: number): NodeElement => ({ id, type: "node", x, y, d: 40, text: id, color: "fg" });
const grid = (cells: string[], cols = cells.length): GridElement => ({
	id: "g", type: "grid", x: 0, y: 0, cell: 40, cols, rows: cells.length / cols, cells, color: "fg",
});

function drag(editor: BoardEditor, from: Point, to: Point, shift = false) {
	editor.pointerDown(from, { shift });
	editor.pointerMove(to, { shift });
	editor.pointerUp(to, { shift });
}
const click = (editor: BoardEditor, at: Point) => {
	editor.pointerDown(at);
	editor.pointerUp(at);
};
const segment = (editor: BoardEditor) => {
	const el = editor.scene.find((item) => item.type === "arrow" || item.type === "line");
	if (el?.type !== "arrow" && el?.type !== "line") throw new Error("chiziq yo'q");
	return el;
};

describe("matndan yasash", () => {
	it("massiv: qavs va vergullar ham tushuniladi", () => {
		expect(ok("array", "[3, 1, 4]")).toMatchObject([{ type: "grid", cols: 3, rows: 1, cells: ["3", "1", "4"] }]);
	});

	it("jadval: qisqa qator to'ldiriladi, 2x3 va 2х3 (kirill) — bo'sh jadval", () => {
		expect(ok("table", "1 2 3\n4 5")).toMatchObject([{ cols: 3, rows: 2, cells: ["1", "2", "3", "4", "5", ""] }]);
		for (const text of ["2x3", "2х3"]) expect(ok("table", text)).toMatchObject([{ cols: 3, rows: 2 }]);
		expect(ok("table", "#.\n.#")).toMatchObject([{ cells: ["#", ".", ".", "#"] }]);
	});

	it("namuna: son — matn, qator — massiv, bir xil qatorlar — jadval", () => {
		const elements = ok("auto", "5\n3 1 4 1 5\n1 2\n3 4\n");
		expect(elements).toMatchObject([
			{ type: "text", text: "5" },
			{ type: "grid", cols: 5, rows: 1 },
			{ type: "grid", cols: 2, rows: 2 },
		]);
		const [a, b, c] = elements.map(boundsOf);
		expect(intersects(a!, b!) || intersects(b!, c!)).toBe(false);
	});

	it("namuna: xarita belgilarga bo'linadi, ustundagi sonlar esa yo'q", () => {
		expect(ok("auto", "2 3\n#.#\n..#")).toMatchObject([{ cols: 2 }, { cols: 3, rows: 2 }]);
		expect(ok("auto", "10\n20").map((el) => el.type)).toEqual(["text", "text"]);
		expect(ok("auto", "1.5\n2.5").map((el) => el.type)).toEqual(["text", "text"]);
		expect(ok("auto", "(()())")).toMatchObject([{ type: "text", text: "(()())" }]);
	});

	it("ikkilik daraxt: bitta bola ham o'z tomonida, tugunlar ustma-ust tushmaydi", () => {
		const elements = ok("tree", "1 2 3 null 5 6");
		const at = (text: string) => frameOf(elements.find((el) => el.type === "node" && el.text === text)!);
		expect(at("2").x).toBeLessThan(at("1").x);
		expect(at("5").x).toBeGreaterThan(at("2").x);
		expect(at("6").x).toBeLessThan(at("3").x);
		expect(at("5").y).toBe(at("6").y);
		expect(elements.filter((el) => el.type === "line")).toHaveLength(4);
	});

	it.each([
		["ikkilik", Array.from({ length: 31 }, () => "7").join(" ")],
		["qirralar", "9\n1 2\n1 3\n2 4\n2 5\n3 6\n3 7\n7 8\n7 9"],
	])("daraxt tugunlari kesishmaydi: %s", (_name, text) => {
		const nodes = ok("tree", text).filter((el) => el.type === "node").map(frameOf);
		for (const [i, a] of nodes.entries()) {
			for (const b of nodes.slice(i + 1)) expect(distance(a, b)).toBeGreaterThan(a.w);
		}
	});

	it("daraxt emas: sikl, uzilgan, otasiz tugun", () => {
		expect(build("tree", "1 2\n2 3\n3 1")).toBe("notTree");
		expect(build("tree", "4\n1 2\n3 4")).toBe("notTree");
		expect(build("tree", "4\n1 2\n1 2\n3 4")).toBe("notTree");
		expect(build("tree", "1 null null 5")).toBe("notTree");
	});

	it("graf: sarlavha, og'irlik, yakka tugun, o'ziga qirra", () => {
		const elements = ok("graph", "4 3\n1 2 7\n2 3\n3 3", true);
		expect(elements.filter((el) => el.type === "node").map((el) => el.text)).toEqual(["1", "2", "3", "4"]);
		expect(elements.filter((el) => el.type === "arrow")).toHaveLength(2);
		expect(elements).toContainEqual(expect.objectContaining({ type: "arrow", text: "7" }));
	});

	it("`n m` faqat m qator kelganda sarlavha", () => {
		expect(parseEdges("1 2\n2 3\n3 4")?.edges).toHaveLength(3);
		expect(parseEdges("3 2\n1 2\n2 3")?.edges).toHaveLength(2);
		expect(parseEdges("3\n0 1\n1 2")?.vertices).toEqual(["0", "1", "2"]);
		expect(parseEdges("salom")).toBeNull();
	});

	it("xatolar", () => {
		expect(build("array", " \n ")).toBe("empty");
		expect(build("array", Array(51).fill("1").join(" "))).toBe("tooBig");
		expect(build("table", "99x99")).toBe("tooBig");
		expect(build("graph", "a b c d")).toBe("notEdges");
		expect(build("graph", "100000\n1 2")).not.toBe("empty");
	});

	it("hammasi formatdan yo'qotishsiz o'tadi", () => {
		for (const elements of [ok("array", "1 2"), ok("graph", "1 2 5\n2 3", true), ok("tree", "1 2 3")]) {
			const file = JSON.parse(JSON.stringify(serializeScene(elements))) as unknown;
			const scene = parseScene(file);
			expect(scene).toEqual(elements);
			expect(JSON.stringify(serializeScene(scene!))).toBe(JSON.stringify(file));
		}
	});

	it("katak soni mos kelmaydigan jadval o'qilmaydi", () => {
		expect(parseScene({ version: 1, elements: [{ ...grid(["1", "2"]), cols: 3 }] })).toBeNull();
	});
});

describe("yopishadigan chiziqlar", () => {
	const setup = () => {
		const editor = new BoardEditor([node("a", 0, 0), node("b", 200, 0)]);
		editor.setTool("arrow");
		drag(editor, { x: 20, y: 20 }, { x: 220, y: 20 });
		return editor;
	};

	it("uchlari tugun chetida, tugun surilsa ergashadi, undo ikkalasini qaytaradi", () => {
		const editor = setup();
		expect(segment(editor)).toMatchObject({ x: 44, y: 20, dx: 152, dy: 0, from: { id: "a" }, to: { id: "b" } });
		const before = editor.scene;
		editor.select([]);
		drag(editor, { x: 220, y: 20 }, { x: 220, y: 220 });
		const { end } = endsOf(segment(editor));
		expect(distance(end, { x: 220, y: 220 })).toBeCloseTo(24, 0);
		editor.undo();
		expect(editor.scene).toEqual(before);
	});

	it("surish paytida ham birga ko'rinadi", () => {
		const editor = setup();
		editor.select([]);
		editor.pointerDown({ x: 220, y: 20 });
		editor.pointerMove({ x: 220, y: 120 });
		expect(editor.preview.map((el) => el.type).sort()).toEqual(["arrow", "node"]);
	});

	it("chiziqning o'zi surilsa uziladi", () => {
		const editor = setup();
		editor.select([]);
		drag(editor, { x: 120, y: 20 }, { x: 120, y: 90 });
		expect(segment(editor)).toMatchObject({ y: 90, dx: 152 });
		expect(segment(editor)).not.toHaveProperty("from");
	});

	it("uchidan tortib boshqa joyga ulanadi yoki uziladi", () => {
		const editor = setup();
		drag(editor, { x: 196, y: 20 }, { x: 120, y: 200 });
		expect(segment(editor)).not.toHaveProperty("to");
		expect(segment(editor)).toMatchObject({ from: { id: "a" } });
		drag(editor, endsOf(segment(editor)).end, { x: 220, y: 20 });
		expect(segment(editor)).toMatchObject({ to: { id: "b" } });
		// Ikkala uchi bitta tugunga — ulanmaydi, ko'rinmas chiziq qolmaydi.
		drag(editor, endsOf(segment(editor)).end, { x: 20, y: 20 });
		expect(segment(editor)).not.toHaveProperty("to");
	});

	it("nishon o'chirilsa chiziq joyida qoladi", () => {
		const editor = setup();
		const { x, dx } = segment(editor);
		editor.remove(new Set(["b"]));
		editor.select([]);
		drag(editor, { x: 20, y: 20 }, { x: 20, y: 20.4 });
		expect(segment(editor)).toMatchObject({ x, dx });
	});

	it("ramka ichida chizilgan strelka ramkaga yopishmaydi, Shift bilan ham", () => {
		const frame: BoardElement = { id: "r", type: "rect", x: 0, y: 0, w: 400, h: 400, color: "fg", stroke: 2 };
		const inside = new BoardEditor([frame]);
		inside.setTool("arrow");
		drag(inside, { x: 100, y: 100 }, { x: 200, y: 200 });
		expect(segment(inside)).not.toHaveProperty("from");
		const snapped = new BoardEditor([node("a", 0, 0), node("b", 200, 0)]);
		snapped.setTool("line");
		drag(snapped, { x: 20, y: 20 }, { x: 220, y: 20 }, true);
		expect(segment(snapped)).not.toHaveProperty("to");
	});

	it("massivda bitta katakka yopishadi va kengaysa ham o'sha katakda", () => {
		const editor = new BoardEditor([grid(["1", "2", "3"])]);
		editor.setTool("arrow");
		drag(editor, { x: 100, y: 150 }, { x: 100, y: 30 });
		expect(segment(editor)).toMatchObject({ to: { id: "g", col: 2, row: 0 } });
		editor.startLabel(editor.find("g")!, 0);
		editor.finishLabel("1000000", false);
		const cell = cellRect(editor.find("g") as GridElement, 2, 0);
		const { end } = endsOf(segment(editor));
		expect(end.x).toBeCloseTo(cell.x + cell.w / 2, 0);
		expect(end.y).toBeCloseTo(cell.y + cell.h + 4, 0);
	});

	it("nusxadagi chiziq nusxadagi tugunlarga ulanadi", () => {
		const editor = setup();
		editor.selectAll();
		editor.duplicateSelected();
		const copy = editor.scene.filter((el) => el.type === "arrow")[1];
		const names = editor.scene.slice(3).map((el) => el.id);
		expect(copy).toMatchObject({ from: { id: expect.toSatisfy((id: string) => names.includes(id)) } });
		editor.select([copy!.id]);
		editor.duplicateSelected();
		expect(editor.scene.at(-1)).not.toHaveProperty("from");
	});
});

describe("yozuvlar", () => {
	it("tugun asbobi: qo'yadi, yozuv so'raydi, asbob o'zgarmaydi", () => {
		const editor = new BoardEditor();
		editor.setTool("node");
		click(editor, { x: 100, y: 100 });
		expect(editor.editingLabel).toMatchObject({ slot: { text: "", next: null } });
		editor.finishLabel("7", false);
		expect(editor.scene).toMatchObject([{ type: "node", text: "7", x: 78, y: 78, d: 44 }]);
		expect(editor.getState()).toMatchObject({ tool: "node", selectedCount: 0, editingText: false });
		click(editor, { x: 100, y: 100 });
		expect(editor.scene).toHaveLength(1);
		expect(editor.editingLabel).toMatchObject({ slot: { text: "7" } });
	});

	it("katakdan katakka o'tadi, oxirida to'xtaydi, o'zgarmasa undo qadami yo'q", () => {
		const editor = new BoardEditor([grid(["1", "2"])]);
		editor.doubleClick({ x: 20, y: 20 });
		expect(editor.editingLabel?.slot).toMatchObject({ key: 0, text: "1", next: 1 });
		editor.finishLabel("1", true);
		expect(editor.editingLabel?.slot).toMatchObject({ key: 1, text: "2", next: null });
		expect(editor.getState().canUndo).toBe(false);
		editor.finishLabel("9", true);
		expect(editor.editingLabel).toBeNull();
		expect(editor.scene).toMatchObject([{ cells: ["1", "9"] }]);
	});

	it("qirraga og'irlik yoziladi va bo'shatilsa maydon ham qolmaydi", () => {
		const editor = new BoardEditor([
			{ id: "l", type: "line", x: 0, y: 0, dx: 200, dy: 0, color: "fg", stroke: 2 },
		]);
		editor.doubleClick({ x: 100, y: 0 });
		editor.finishLabel("12", false);
		expect(editor.scene).toMatchObject([{ text: "12" }]);
		editor.editSelected();
		editor.finishLabel("", false);
		expect(editor.scene[0]).not.toHaveProperty("text");
	});

	it("ustun va qator: qiymatlar o'z joyida qoladi, bittadan kam bo'lmaydi", () => {
		const editor = new BoardEditor([grid(["1", "2", "3", "4"], 2)]);
		editor.select(["g"]);
		expect(editor.getState()).toMatchObject({ gridCols: 2, gridRows: 2 });
		editor.resizeGrid(1, 0);
		expect(editor.scene).toMatchObject([{ cells: ["1", "2", "", "3", "4", ""] }]);
		editor.resizeGrid(-2, -5);
		expect(editor.scene).toMatchObject([{ cols: 1, rows: 1, cells: ["1"] }]);
	});
});

describe("joylashtirish", () => {
	it("band joyga tushmaydi, tanlanadi va bitta undo bilan ketadi", () => {
		const editor = new BoardEditor();
		editor.setViewport(800, 600);
		editor.place(ok("array", "1 2 3"));
		editor.place(ok("array", "4 5 6"));
		editor.place(ok("graph", "1 2\n2 3"));
		const [a, b, ...rest] = editor.scene.map(boundsOf);
		expect(intersects(a!, b!)).toBe(false);
		for (const box of rest) expect(intersects(box, a!) || intersects(box, b!)).toBe(false);
		expect(editor.getState().selectedCount).toBe(5);
		editor.undo();
		expect(editor.scene).toHaveLength(2);
	});
});
