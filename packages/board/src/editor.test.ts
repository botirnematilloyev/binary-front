import { beforeEach, describe, expect, it } from "vitest";
import { BoardEditor } from "./editor";
import type { Point } from "./geometry";
import type { RectElement } from "./shapes";

function rect(id: string, x: number, y: number, w = 100, h = 100): RectElement {
	return { id, type: "rect", x, y, w, h, color: "fg", stroke: 2 };
}

function drag(editor: BoardEditor, from: Point, to: Point, shift = false) {
	editor.pointerDown(from, { shift });
	editor.pointerMove({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }, { shift });
	editor.pointerMove(to, { shift });
	editor.pointerUp(to, { shift });
}

const click = (editor: BoardEditor, at: Point, shift = false) => {
	editor.pointerDown(at, { shift });
	editor.pointerUp(at, { shift });
};

const ids = (editor: BoardEditor) => [...editor.selection].sort();

describe("chizish", () => {
	it("to'rtburchak istalgan tomonga tortiladi, keyin tanlangan bo'ladi", () => {
		const editor = new BoardEditor();
		editor.setTool("rect");
		drag(editor, { x: 100, y: 80 }, { x: 20, y: 30 });
		expect(editor.scene).toMatchObject([{ type: "rect", x: 20, y: 30, w: 80, h: 50 }]);
		expect(editor.getState()).toMatchObject({ tool: "select", selectedCount: 1, canUndo: true });
		expect(editor.preview).toEqual([]);
	});

	it("Shift bilan kvadrat", () => {
		const editor = new BoardEditor();
		editor.setTool("rect");
		drag(editor, { x: 100, y: 100 }, { x: 40, y: 80 }, true);
		expect(editor.scene).toMatchObject([{ x: 40, y: 40, w: 60, h: 60 }]);
	});

	it("tasodifiy bosish to'rtburchak qoldirmaydi", () => {
		const editor = new BoardEditor();
		editor.setTool("rect");
		click(editor, { x: 10, y: 10 });
		expect(editor.scene).toEqual([]);
		expect(editor.getState().canUndo).toBe(false);
	});

	it("qalam: zoom hisobga olinadi, juda yaqin nuqtalar tashlanadi", () => {
		const editor = new BoardEditor();
		editor.zoomBy(2, { x: 0, y: 0 });
		editor.setTool("pen");
		editor.pointerDown({ x: 20, y: 20 });
		editor.pointerMove({ x: 21, y: 20 });
		editor.pointerMove({ x: 40, y: 20 });
		editor.pointerUp({ x: 40, y: 20 });
		expect(editor.scene).toMatchObject([{ type: "pen", x: 10, y: 10, points: [0, 0, 10, 0] }]);
		expect(editor.getState().tool).toBe("pen");
	});

	it("bekor qilingan harakat iz qoldirmaydi", () => {
		const editor = new BoardEditor();
		editor.setTool("pen");
		editor.pointerDown({ x: 0, y: 0 });
		editor.pointerMove({ x: 50, y: 50 });
		editor.cancel();
		editor.pointerMove({ x: 90, y: 90 });
		editor.pointerUp({ x: 90, y: 90 });
		expect(editor.scene).toEqual([]);
		expect(editor.preview).toEqual([]);
	});
});

describe("tanlash va surish", () => {
	let editor: BoardEditor;
	beforeEach(() => {
		editor = new BoardEditor([rect("a", 0, 0), rect("b", 200, 0), rect("c", 0, 0, 400, 400)]);
	});

	it("surish bitta undo qadami, sahna faqat oxirida o'zgaradi", () => {
		const before = editor.scene;
		editor.pointerDown({ x: 200, y: 50 });
		editor.pointerMove({ x: 250, y: 60 });
		expect(editor.scene).toBe(before);
		expect(editor.selectedElements()).toMatchObject([{ id: "b", x: 250, y: 10 }]);
		editor.pointerMove({ x: 300, y: 70 });
		editor.pointerUp({ x: 300, y: 70 });
		expect(editor.scene[1]).toMatchObject({ id: "b", x: 300, y: 20 });
		editor.undo();
		expect(editor.scene).toEqual(before);
		expect(editor.getState().canUndo).toBe(false);
		editor.redo();
		expect(editor.scene[1]).toMatchObject({ x: 300, y: 20 });
	});

	it("bir-ikki piksel titrash surish emas", () => {
		editor.pointerDown({ x: 200, y: 50 });
		editor.pointerMove({ x: 201, y: 51 });
		editor.pointerUp({ x: 201, y: 51 });
		expect(editor.getState()).toMatchObject({ canUndo: false, selectedCount: 1 });
	});

	it("ramka faqat to'liq ichiga tushganlarni oladi", () => {
		drag(editor, { x: 310, y: 150 }, { x: 190, y: -10 });
		expect(ids(editor)).toEqual(["b"]);
		expect(editor.marquee).toBeNull();
	});

	it("Shift qo'shadi va olib tashlaydi", () => {
		click(editor, { x: 200, y: 50 });
		click(editor, { x: 100, y: 50 }, true);
		expect(ids(editor)).toEqual(["a", "b"]);
		click(editor, { x: 200, y: 50 }, true);
		expect(ids(editor)).toEqual(["a"]);
	});

	it("ko'pchilik birga suriladi, bosilsa bittasi qoladi", () => {
		editor.select(["a", "b"]);
		drag(editor, { x: 200, y: 50 }, { x: 210, y: 60 });
		expect(editor.scene).toMatchObject([{ x: 10, y: 10 }, { x: 210, y: 10 }, { x: 0, y: 0 }]);
		expect(ids(editor)).toEqual(["a", "b"]);
		click(editor, { x: 210, y: 60 });
		expect(ids(editor)).toEqual(["b"]);
	});

	it("bo'sh joy bosilsa tanlov yo'qoladi — tanlov ramkasi ichida ham", () => {
		editor.select(["a"]);
		click(editor, { x: 50, y: 50 });
		expect(ids(editor)).toEqual([]);
	});

	it("o'chirish qaytarilsa qatlam tartibi tiklanadi", () => {
		const before = editor.scene;
		editor.select(["a", "c"]);
		editor.removeSelected();
		expect(editor.scene.map((el) => el.id)).toEqual(["b"]);
		expect(editor.getState().selectedCount).toBe(0);
		editor.undo();
		expect(editor.scene).toEqual(before);
	});
});

describe("kamera va holat", () => {
	it("qo'l bilan surish sahna nuqtasini barmoq ostida ushlaydi", () => {
		const editor = new BoardEditor();
		editor.zoomBy(2, { x: 0, y: 0 });
		editor.setTool("hand");
		drag(editor, { x: 0, y: 0 }, { x: 100, y: 40 });
		expect(editor.camera).toEqual({ x: -50, y: -20, zoom: 2 });
	});

	it("vaqtincha surish asbobni almashtirmaydi", () => {
		const editor = new BoardEditor();
		editor.setTool("pen");
		editor.pointerDown({ x: 0, y: 0 }, { panning: true });
		editor.pointerMove({ x: 10, y: 0 });
		editor.pointerUp({ x: 10, y: 0 });
		expect(editor.scene).toEqual([]);
		expect(editor.camera.x).toBe(-10);
		expect(editor.getState().tool).toBe("pen");
	});

	it("saqlangan chizma birinchi ko'rinishda bir marta ekranga sig'diriladi", () => {
		const editor = new BoardEditor([rect("a", 5000, 5000, 100, 100)]);
		editor.setViewport(0, 0);
		editor.setViewport(800, 600);
		expect(editor.camera).toEqual({ x: 5050 - 400, y: 5050 - 300, zoom: 1 });
		editor.panBy(10, 0);
		const { camera } = editor;
		editor.setViewport(0, 0); // yashirildi va qaytdi
		editor.setViewport(700, 600);
		expect(editor.camera).toBe(camera);
	});

	it("hammasini ko'rsatish chizmani ekranga sig'diradi", () => {
		const editor = new BoardEditor([rect("a", -1000, -1000, 4000, 100)]);
		editor.setViewport(800, 600);
		editor.zoomToFit();
		const { x, zoom } = editor.camera;
		expect(x).toBeLessThan(-1000);
		expect(x + 800 / zoom).toBeGreaterThan(3000);
	});

	it("panel faqat o'z holati o'zgarganda xabar oladi", () => {
		const editor = new BoardEditor();
		let calls = 0;
		editor.subscribe(() => calls++);
		const state = editor.getState();
		editor.panBy(10, 10);
		expect(calls).toBe(0);
		expect(editor.getState()).toBe(state);
		editor.setTool("pen");
		expect(calls).toBe(1);
	});
});

describe("2-bosqich amallari", () => {
	it.each(["ellipse", "diamond", "arrow", "line"] as const)("chiziladi: %s", (tool) => {
		const editor = new BoardEditor();
		editor.setStyle({ color: "danger", level: "thick" });
		editor.setTool(tool);
		drag(editor, { x: 10, y: 10 }, { x: 90, y: 50 });
		expect(editor.scene).toMatchObject([{ type: tool, x: 10, y: 10, color: "danger", stroke: 7 }]);
	});

	it("tutqich bilan o'lcham o'zgarishi bitta undo qadami", () => {
		const editor = new BoardEditor([rect("a", 0, 0)]);
		editor.select(["a"]);
		drag(editor, { x: 108, y: 108 }, { x: 158, y: 128 });
		expect(editor.scene).toMatchObject([{ x: 0, y: 0, w: 150, h: 120 }]);
		editor.undo();
		expect(editor.scene).toMatchObject([{ w: 100, h: 100 }]);
	});

	it("o'chirg'ich tez surilganda ham yo'lidagini oladi, bekor qilinsa hech narsani", () => {
		const scene = [rect("a", 0, 0), rect("b", 200, 0), rect("c", 0, 500)];
		const editor = new BoardEditor(scene);
		editor.setTool("eraser");
		editor.pointerDown({ x: -50, y: 50 });
		editor.pointerMove({ x: 400, y: 50 });
		expect([...editor.erasing].sort()).toEqual(["a", "b"]);
		expect(editor.scene).toBe(scene);
		editor.cancel();
		expect(editor.erasing.size).toBe(0);
		drag(editor, { x: -50, y: 50 }, { x: 400, y: 50 });
		expect(editor.scene.map((el) => el.id)).toEqual(["c"]);
		editor.undo();
		expect(editor.scene).toEqual(scene);
	});

	it("rang tanlanganlarga qo'llanadi, har xil bo'lsa null", () => {
		const editor = new BoardEditor([rect("a", 0, 0), rect("b", 200, 0)]);
		editor.select(["a"]);
		editor.setStyle({ color: "accent" });
		expect(editor.scene.map((el) => el.color)).toEqual(["accent", "fg"]);
		editor.select(["a", "b"]);
		expect(editor.getState()).toMatchObject({ color: null, level: "thin" });
		editor.setStyle({ color: "accent" });
		editor.undo();
		editor.undo();
		expect(editor.getState().canUndo).toBe(false);
	});

	it("nusxa yangi id oladi va tanlanadi", () => {
		const editor = new BoardEditor([rect("a", 0, 0), rect("b", 200, 0)]);
		editor.select(["a", "b"]);
		editor.duplicateSelected();
		expect(editor.scene).toHaveLength(4);
		expect(new Set(editor.scene.map((el) => el.id)).size).toBe(4);
		expect(ids(editor)).toEqual(editor.scene.slice(2).map((el) => el.id).sort());
		editor.undo();
		expect(editor.scene).toHaveLength(2);
	});
});

describe("matn", () => {
	const box = { w: 50, h: 23.4 };

	it("yoziladi, tahrirlanadi, bo'shatilsa o'chadi", () => {
		const editor = new BoardEditor();
		editor.setTool("text");
		click(editor, { x: 100, y: 100 });
		expect(editor.editingText).toMatchObject({ isNew: true, x: 100, size: 18 });
		editor.finishText("салом", box);
		expect(editor.scene).toMatchObject([{ type: "text", text: "салом", ...box }]);
		expect(editor.getState()).toMatchObject({ tool: "select", selectedCount: 1 });

		editor.doubleClick({ x: 110, y: 100 });
		expect(editor.editingText).toMatchObject({ isNew: false, text: "салом" });
		editor.finishText("", { w: 0, h: 0 });
		expect(editor.scene).toEqual([]);
		editor.undo();
		expect(editor.scene).toMatchObject([{ text: "салом" }]);
	});

	it("hech narsa yozilmasa yoki o'zgarmasa undo qadami ham yo'q", () => {
		const editor = new BoardEditor();
		editor.doubleClick({ x: 10, y: 10 });
		editor.finishText("  ", box);
		expect(editor.getState().canUndo).toBe(false);
		expect(editor.editingText).toBeNull();
	});
});
