import { describe, expect, it } from "vitest";
import { MAX_ZOOM, toScene, toScreen, zoomTo } from "./camera";
import { parseScene, serializeScene } from "./format";
import { History } from "./history";
import { applyPatch, createId, invertPatch, removePatch, type Patch } from "./scene";
import { handlesFor } from "./handles";
import {
	boundsOf,
	frameOf,
	hitElement,
	resizeElement,
	restyleElement,
	type ArrowElement,
	type BoardElement,
	type PenElement,
	type RectElement,
	type TextElement,
} from "./shapes";

const rect: RectElement = { id: "r", type: "rect", x: 10, y: 10, w: 100, h: 60, color: "fg", stroke: 2 };
const pen: PenElement = {
	id: "p",
	type: "pen",
	x: 100,
	y: 100,
	points: [0, 0, 50, 0, 50, -30],
	color: "accent",
	stroke: 2,
};

const arrow: ArrowElement = { id: "w", type: "arrow", x: 0, y: 0, dx: 100, dy: 0, color: "fg", stroke: 2 };
const text: TextElement = { id: "t", type: "text", x: 0, y: 0, w: 60, h: 26, size: 20, text: "ўқғҳ", color: "fg" };
const box = { x: 0, y: 0, w: 100, h: 60, color: "fg", stroke: 2 } as const;
const every: BoardElement[] = [
	rect,
	{ ...box, id: "e", type: "ellipse" },
	{ ...box, id: "d", type: "diamond" },
	{ ...arrow, id: "l", type: "line", dy: 40 },
	arrow,
	pen,
	text,
];

describe("kamera", () => {
	it("zoom kursor ostidagi nuqtani qimirlatmaydi", () => {
		const camera = { x: 30, y: -20, zoom: 0.5 };
		const anchor = { x: 200, y: 120 };
		const zoomed = zoomTo(camera, 3, anchor);
		const point = toScreen(zoomed, toScene(camera, anchor));
		expect(point.x).toBeCloseTo(anchor.x);
		expect(point.y).toBeCloseTo(anchor.y);
	});

	it("chegaradan chiqmaydi", () => {
		expect(zoomTo({ x: 0, y: 0, zoom: 1 }, 999, { x: 0, y: 0 }).zoom).toBe(MAX_ZOOM);
	});
});

describe("sahna", () => {
	it("aralash o'zgarishning teskarisi aynan oldingi holatni beradi", () => {
		const scene = ["a", "b", "c", "d"].map((id): BoardElement => ({ ...rect, id }));
		const patch: Patch = [
			...removePatch(scene, new Set(["a", "c"])),
			{ before: scene[3]!, after: { ...scene[3]!, x: 999 } },
			{ index: 1, before: null, after: pen },
		];
		const changed = applyPatch(scene, patch);
		expect(changed.map((el) => el.id)).toEqual(["b", "p", "d"]);
		expect(applyPatch(changed, invertPatch(patch))).toEqual(scene);
	});

	it("yangi amaldan keyin redo yo'qoladi", () => {
		const history = new History();
		history.push([]);
		history.undo();
		expect(history.canRedo).toBe(true);
		history.push([]);
		expect(history.canRedo).toBe(false);
	});

	it("id takrorlanmaydi", () => {
		expect(new Set(Array.from({ length: 5000 }, createId)).size).toBe(5000);
	});
});

describe("shakllar", () => {
	it("to'rtburchakning chegarasi bosiladi, ichi emas", () => {
		expect(hitElement(rect, { x: 10, y: 40 }, 4)).toBe(true);
		expect(hitElement(rect, { x: 60, y: 40 }, 4)).toBe(false);
		expect(hitElement(rect, { x: 0, y: 40 }, 4)).toBe(false);
	});

	it("qalam: nuqtalar orasidagi kesma ham bosiladi", () => {
		expect(hitElement(pen, { x: 125, y: 102 }, 2)).toBe(true);
		expect(hitElement(pen, { x: 120, y: 80 }, 2)).toBe(false);
	});

	it("bitta nuqtali chiziq ham bosiladi va o'lchami bor", () => {
		const dot: PenElement = { ...pen, points: [0, 0] };
		expect(hitElement(dot, { x: 101, y: 101 }, 1)).toBe(true);
		expect(boundsOf(dot).w).toBeGreaterThan(0);
	});
});

describe("yangi shakllar", () => {
	it("ellipse va romb: chegara bosiladi, ichi va burchagi emas", () => {
		for (const type of ["ellipse", "diamond"] as const) {
			const el: BoardElement = { ...box, id: "x", type };
			expect(hitElement(el, { x: 50, y: 0 }, 3)).toBe(true);
			expect(hitElement(el, { x: 100, y: 30 }, 3)).toBe(true);
			expect(hitElement(el, { x: 50, y: 30 }, 3)).toBe(false);
			expect(hitElement(el, { x: 2, y: 2 }, 3)).toBe(false);
		}
	});

	it("strelka uchi ko'rinadigan chegaraga kiradi", () => {
		expect(frameOf(arrow).h).toBe(0);
		expect(boundsOf(arrow).h).toBeGreaterThan(10);
	});

	it.each(every.map((el) => [el.type, el] as const))("o'lcham o'zgarsa ramka moslashadi: %s", (_t, el) => {
		const from = frameOf(el);
		const to = { x: 500, y: 300, w: from.w * 2, h: from.h * 2 };
		const next = frameOf(resizeElement(el, from, to));
		for (const key of ["x", "y", "w", "h"] as const) expect(next[key]).toBeCloseTo(to[key], 0);
	});

	it("qalinlik matnda shrift o'lchami, ramkasi ham o'sadi", () => {
		expect(restyleElement(text, { level: "thick" })).toMatchObject({ size: 40, w: 120, h: 52 });
		expect(restyleElement(rect, { level: "thin", color: "fg" })).toBe(rect);
	});
});

describe("tutqichlar", () => {
	const corner = (elements: BoardElement[]) => handlesFor(elements, 1, () => undefined).at(-1)!;

	it("burchak tortilganda qarama-qarshisi joyida qoladi", () => {
		const handle = corner([rect]);
		const [next] = handle.drag({ x: handle.point.x + 50, y: handle.point.y + 20 }, false);
		expect(next).toMatchObject({ x: 10, y: 10, w: 150, h: 80 });
	});

	it("shakl ag'darilmaydi va yo'qolib ketmaydi", () => {
		const [next] = corner([rect]).drag({ x: -900, y: -900 }, false);
		expect(next).toMatchObject({ x: 10, y: 10, w: 4, h: 4 });
	});

	it("matn bor tanlovda nisbat saqlanadi", () => {
		const handle = corner([text]);
		const [next] = handle.drag({ x: handle.point.x + 60, y: handle.point.y }, false);
		expect(next).toMatchObject({ size: 40, w: 120, h: 52 });
	});

	it("strelkaning ikki uchi bor, Shift burchakni yaxlitlaydi", () => {
		const handles = handlesFor([arrow], 1, () => undefined);
		expect(handles).toHaveLength(2);
		const [next] = handles[1]!.drag({ x: 80, y: 6 }, true);
		expect(next).toMatchObject({ x: 0, y: 0, dy: 0 });
	});
});

describe("format", () => {
	it("JSON orqali o'tib o'zgarmay qaytadi", () => {
		const json: unknown = JSON.parse(JSON.stringify(serializeScene(every)));
		expect(parseScene(json)).toEqual(every);
	});

	it.each([
		["yangiroq versiya", { version: 2, elements: [] }],
		["noma'lum shakl", { version: 1, elements: [{ ...rect, type: "star" }] }],
		["noto'g'ri rang", { version: 1, elements: [{ ...rect, color: "red" }] }],
		["toq sonli nuqtalar", { version: 1, elements: [{ ...pen, points: [0, 0, 1] }] }],
		["takror id", { version: 1, elements: [rect, rect] }],
		["bo'sh qiymat", null],
	])("rad etadi: %s", (_name, value) => {
		expect(parseScene(value)).toBeNull();
	});
});

describe("format matni", () => {
	it("qayta o'qilgan chizma aynan o'sha matnni beradi", () => {
		const reversed = Object.fromEntries(Object.entries(rect).reverse()) as BoardElement;
		const text = JSON.stringify(serializeScene([reversed]));
		expect(JSON.stringify(serializeScene(parseScene(JSON.parse(text))!))).toBe(text);
		expect(JSON.stringify(serializeScene([rect]))).toBe(text);
	});
});
