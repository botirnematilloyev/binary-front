import type { Point } from "../geometry";
import type { EdgeList } from "./parse";

/** Tugunlar MARKAZI, diametr birligida. */
export type Positions = Map<string, Point>;

const LEVEL = 1.7;
/** Og'irligi bor daraxtda: son qirrani butunlay yopib qo'ymasin. */
const WEIGHTED_LEVEL = 2.6;

/** Aylana bo'ylab, birinchisi tepada. Qo'shni tugunlar orasi doim bir xil. */
export function circleLayout(vertices: readonly string[]): Positions {
	// Kichik grafda qirra va uning og'irligiga joy, kattasida — ekranga sig'ish.
	const spacing = vertices.length > 14 ? 1.9 : 3;
	const radius = vertices.length < 2 ? 0 : Math.max(1.6, (vertices.length * spacing) / (2 * Math.PI));
	return new Map(
		vertices.map((name, i) => {
			const angle = (i / vertices.length) * 2 * Math.PI - Math.PI / 2;
			return [name, { x: radius * Math.cos(angle), y: radius * Math.sin(angle) }];
		}),
	);
}

/**
 * Ildizdan pastga: barglar ketma-ket, ota — bolalarining o'rtasida.
 * `null` — daraxt emas (sikl bor yoki bog'lanmagan).
 */
export function treeLayout({ vertices, edges }: EdgeList): Positions | null {
	const root = vertices.includes("1") ? "1" : vertices[0];
	if (root === undefined || edges.length !== vertices.length - 1) return null;
	const neighbours = new Map<string, string[]>(vertices.map((name) => [name, []]));
	for (const { from, to } of edges) {
		neighbours.get(from)!.push(to);
		neighbours.get(to)!.push(from);
	}

	const level = edges.some(({ weight }) => weight !== "") ? WEIGHTED_LEVEL : LEVEL;
	const positions: Positions = new Map();
	let leaves = 0;
	const visit = (name: string, parent: string | null, depth: number): number => {
		// Joyi oldindan belgilanadi: sikl bo'lsa, cheksiz aylanmasin.
		positions.set(name, { x: 0, y: depth * level });
		const xs = neighbours
			.get(name)!
			.filter((next) => next !== parent && !positions.has(next))
			.map((next) => visit(next, name, depth + 1));
		const x = xs.length === 0 ? leaves++ * 1.5 : (xs[0]! + xs.at(-1)!) / 2;
		positions.set(name, { x, y: depth * level });
		return x;
	};
	visit(root, null, 0);
	return positions.size === vertices.length ? positions : null;
}

export interface BinaryTree {
	/** Kalit — tartib raqami: qiymatlar takrorlanishi mumkin. */
	values: Map<string, string>;
	edges: { from: string; to: string }[];
	positions: Positions;
}

const MISSING = /^(null|none|nil|-|#)$/i;

/**
 * Qatlamma-qatlam yozilgan ikkilik daraxt: `1 2 3 null 5`. Bo'sh joyning
 * bolalari yozilmaydi. Tugun o'rni — inorder tartibida: bitta bola ham
 * chapda yoki o'ngda ekani ko'rinadi, tugunlar esa ustma-ust tushmaydi.
 */
export function binaryTree(tokens: readonly string[]): BinaryTree | null {
	if (tokens.length === 0 || MISSING.test(tokens[0]!)) return null;
	const children = new Map<string, [string | null, string | null]>([["0", [null, null]]]);
	const queue = ["0"];
	const edges: BinaryTree["edges"] = [];
	let at = 1;
	for (const parent of queue) {
		for (const side of [0, 1] as const) {
			const key = String(at);
			const token = tokens[at++];
			if (token === undefined || MISSING.test(token)) continue;
			children.get(parent)![side] = key;
			children.set(key, [null, null]);
			edges.push({ from: parent, to: key });
			queue.push(key);
		}
	}
	// Otasi yo'q tugunlar qolib ketgan bo'lsa, yozuv noto'g'ri.
	if (at < tokens.length) return null;

	const positions: Positions = new Map();
	let order = 0;
	const visit = (key: string | null, depth: number): void => {
		if (key === null) return;
		const [left, right] = children.get(key)!;
		visit(left, depth + 1);
		positions.set(key, { x: order++ * 0.8, y: depth * LEVEL });
		visit(right, depth + 1);
	};
	visit("0", 0);
	return { values: new Map(queue.map((key) => [key, tokens[Number(key)]!])), edges, positions };
}
