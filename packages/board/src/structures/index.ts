import { round, type Point } from "../geometry";
import { routeLine } from "../links";
import { createId } from "../scene";
import { frameOf, MAX_LABEL, MAX_SIDE, type BoardElement, type GridElement } from "../shapes";
import { FONT_SIZES, SHAPE_SIZES, STROKES, type BoardStyle } from "../style";
import { binaryTree, circleLayout, treeLayout, type Positions } from "./layout";
import { linesOf, MAX_VERTICES, parseEdges, tokensOf } from "./parse";

/** `auto` — masala namunasi: har qator nimaga o'xshasa, o'shanday chiziladi. */
export const STRUCTURE_KINDS = ["auto", "array", "table", "tree", "graph"] as const;
export type StructureKind = (typeof STRUCTURE_KINDS)[number];

export type StructureError = "empty" | "tooBig" | "notEdges" | "notTree";

export interface StructureOptions {
	style: BoardStyle;
	/** Grafda strelkali qirralar. */
	directed: boolean;
	/** Matn o'lchami — shrift faqat brauzerda bor. */
	measure(text: string, fontSize: number): { w: number; h: number };
}

/** Matndan tayyor elementlar. Joylashtirish — `BoardEditor.place` ishi. */
export function buildStructure(
	kind: StructureKind,
	text: string,
	options: StructureOptions,
): BoardElement[] | StructureError {
	if (text.trim() === "") return "empty";
	switch (kind) {
		case "auto":
			return sample(text, options);
		case "array":
			return blank(text, options) ?? grid([linesOf(text).flatMap(tokensOf)], options);
		case "table":
			return blank(text, options) ?? grid(tableRows(linesOf(text)), options);
		case "tree":
			return tree(text, options);
		case "graph":
			return graph(text, options);
	}
}

// ---- massiv va jadval ----

function grid(rows: readonly string[][], { style }: StructureOptions): BoardElement[] | StructureError {
	const cols = Math.max(0, ...rows.map((row) => row.length));
	if (cols === 0) return "empty";
	if (cols > MAX_SIDE || rows.length > MAX_SIDE) return "tooBig";
	const element: GridElement = {
		id: createId(),
		type: "grid",
		x: 0,
		y: 0,
		cell: SHAPE_SIZES[style.level],
		cols,
		rows: rows.length,
		cells: rows.flatMap((row) => Array.from({ length: cols }, (_, i) => (row[i] ?? "").slice(0, MAX_LABEL))),
		color: style.color,
	};
	return [element];
}

/** `3x8` — bo'sh jadval. Kirillcha `х` ham: klaviatura almashtirilmasin. */
function blank(text: string, options: StructureOptions): BoardElement[] | StructureError | null {
	const match = /^(\d{1,4})\s*[x×*хX]\s*(\d{1,4})$/.exec(text.trim());
	if (match === null) return null;
	const [rows, cols] = [Number(match[1]), Number(match[2])];
	if (rows > MAX_SIDE || cols > MAX_SIDE) return "tooBig";
	return grid(Array.from({ length: rows }, () => new Array<string>(cols).fill("")), options);
}

/** `#..#` ko'rinishidagi xarita — har belgi alohida katak. */
function isMap(lines: readonly string[]): boolean {
	const width = lines[0]?.length ?? 0;
	return (
		lines.length > 1 &&
		width > 1 &&
		lines.every((line) => line.length === width && !/\s/.test(line)) &&
		// Bir xil uzunlikdagi sonlar xarita emas; 0 va 1 dan iborati — xarita.
		(lines.every((line) => /^[01]{3,}$/.test(line)) || !lines.every((line) => /^-?\d+(\.\d+)?$/.test(line)))
	);
}

function tableRows(lines: readonly string[]): string[][] {
	return isMap(lines) ? lines.map((line) => [...line]) : lines.map(tokensOf);
}

// ---- namuna ----

const MAX_BLOCKS = 40;
const MAX_LINE = 200;

/**
 * Yonma-yon bir xil uzunlikdagi qatorlar — jadval, bitta ko'p sonli
 * qator — massiv, yolg'iz qiymat — oddiy matn.
 */
function sample(text: string, options: StructureOptions): BoardElement[] | StructureError {
	const lines = linesOf(text);
	const blocks: string[][] = [];
	for (let i = 0; i < lines.length; ) {
		const end = blockEnd(lines, i);
		blocks.push(lines.slice(i, end));
		i = end;
	}
	if (blocks.length > MAX_BLOCKS) return "tooBig";

	const result: BoardElement[] = [];
	// Indekslar jadvaldan tashqarida turadi — ularga ham joy.
	const gap = SHAPE_SIZES[options.style.level] * 1.3;
	let y = 0;
	for (const block of blocks) {
		const rows = tableRows(block);
		const wide = rows[0]!.length > 1;
		const [element] = wide ? takeGrid(rows, options) : [];
		const placed = element ?? textElement(block.join("\n"), options);
		if (placed === null) return "tooBig";
		result.push({ ...placed, y: round(y) });
		y += frameOf(placed).h + gap;
	}
	return result;
}

function takeGrid(rows: string[][], options: StructureOptions): BoardElement[] {
	const built = grid(rows, options);
	return typeof built === "string" ? [] : built;
}

function blockEnd(lines: readonly string[], start: number): number {
	let map = start + 1;
	while (map < lines.length && isMap(lines.slice(start, map + 1))) map++;
	if (map > start + 1) return map;
	const width = tokensOf(lines[start]!).length;
	if (width < 2) return start + 1;
	let end = start + 1;
	while (end < lines.length && tokensOf(lines[end]!).length === width) end++;
	return end;
}

function textElement(text: string, { style, measure }: StructureOptions): BoardElement | null {
	if (text.length > MAX_LINE) return null;
	const size = FONT_SIZES[style.level];
	return { id: createId(), type: "text", x: 0, y: 0, text, size, color: style.color, ...measure(text, size) };
}

// ---- daraxt va graf ----

interface Link {
	from: string;
	to: string;
	weight?: string;
}

function tree(text: string, options: StructureOptions): BoardElement[] | StructureError {
	const lines = linesOf(text);
	if (lines.length === 1) {
		const tokens = tokensOf(lines[0]!);
		if (tokens.length > MAX_VERTICES * 2) return "tooBig";
		const built = binaryTree(tokens);
		if (built === null) return "notTree";
		if (built.positions.size > MAX_VERTICES) return "tooBig";
		return network(built.positions, built.values, built.edges, "line", options);
	}
	const list = parseEdges(text);
	if (list === null) return "notEdges";
	if (list.vertices.length > MAX_VERTICES) return "tooBig";
	const positions = treeLayout(list);
	return positions === null ? "notTree" : network(positions, null, list.edges, "line", options);
}

function graph(text: string, options: StructureOptions): BoardElement[] | StructureError {
	const list = parseEdges(text);
	if (list === null) return "notEdges";
	if (list.vertices.length === 0) return "empty";
	if (list.vertices.length > MAX_VERTICES || list.edges.length > MAX_VERTICES * 5) return "tooBig";
	// O'ziga qaytadigan qirra chizilmaydi: to'g'ri chiziq bilan ko'rsatib bo'lmaydi.
	const edges = list.edges.filter(({ from, to }) => from !== to);
	return network(circleLayout(list.vertices), null, edges, options.directed ? "arrow" : "line", options);
}

/** Tugunlar va ularga yopishgan qirralar: tugun surilsa, qirra ergashadi. */
function network(
	positions: Positions,
	values: ReadonlyMap<string, string> | null,
	links: readonly Link[],
	type: "line" | "arrow",
	{ style }: StructureOptions,
): BoardElement[] {
	const d = SHAPE_SIZES[style.level];
	const nodes = new Map<string, BoardElement>();
	const byId = new Map<string, BoardElement>();
	positions.forEach((at: Point, name) => {
		const node: BoardElement = {
			id: createId(),
			type: "node",
			x: round((at.x - 0.5) * d),
			y: round((at.y - 0.5) * d),
			d,
			text: (values?.get(name) ?? name).slice(0, MAX_LABEL),
			color: style.color,
		};
		nodes.set(name, node);
		byId.set(node.id, node);
	});
	const lines = links.map(({ from, to, weight }) =>
		routeLine(
			{
				id: createId(),
				type,
				x: 0,
				y: 0,
				dx: 0,
				dy: 0,
				color: style.color,
				stroke: STROKES[style.level],
				from: { id: nodes.get(from)!.id },
				to: { id: nodes.get(to)!.id },
				...(weight ? { text: weight.slice(0, MAX_LABEL) } : {}),
			},
			(id) => byId.get(id),
		),
	);
	return [...lines, ...nodes.values()];
}
