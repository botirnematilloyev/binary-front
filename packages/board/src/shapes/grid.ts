import { z } from "zod";
import { containsPoint, expand, mapPoint, round, scaleBetween, type Point, type Rect } from "../geometry";
import { levelOf, SHAPE_SIZES } from "../style";
import { drawLabel, labelSchema, type LabelSlot } from "./label";
import { baseFields, type ShapeDef } from "./shape";

export const MAX_SIDE = 50;
const MIN_CELL = 8;
const MAX_CELL = 1_000;

const schema = z
	.object({
		...baseFields,
		type: z.literal("grid"),
		/** Katak balandligi. Eni yozuvlardan kelib chiqadi. */
		cell: z.number().min(MIN_CELL).max(MAX_CELL),
		cols: z.number().int().min(1).max(MAX_SIDE),
		rows: z.number().int().min(1).max(MAX_SIDE),
		/** Qatorma-qator. */
		cells: z.array(labelSchema),
	})
	.refine((el) => el.cells.length === el.cols * el.rows);

/** Massiv (bitta qator) yoki jadval — indekslari bilan. */
export type GridElement = z.infer<typeof schema>;

const widths = new WeakMap<readonly string[], number>();

/** Hamma ustun bir xil: eng uzun yozuv sig'adigan, lekin kvadratdan tor emas. */
function cellWidth(el: GridElement): number {
	let ratio = widths.get(el.cells);
	if (ratio === undefined) {
		const longest = el.cells.reduce((max, text) => Math.max(max, text.length), 0);
		ratio = Math.min(6, Math.max(1, 0.4 + longest * 0.3));
		widths.set(el.cells, ratio);
	}
	return round(el.cell * ratio);
}

function frame(el: GridElement): Rect {
	return { x: el.x, y: el.y, w: cellWidth(el) * el.cols, h: el.cell * el.rows };
}

const clamp = (value: number, max: number) => Math.max(0, Math.min(max, value));

/** Nuqtaga eng yaqin katak. */
export function cellAt(el: GridElement, point: Point): { col: number; row: number } {
	return {
		col: clamp(Math.floor((point.x - el.x) / cellWidth(el)), el.cols - 1),
		row: clamp(Math.floor((point.y - el.y) / el.cell), el.rows - 1),
	};
}

export function cellRect(el: GridElement, col: number, row: number): Rect {
	const w = cellWidth(el);
	// Ustun o'chirilgan bo'lsa, unga yopishgan strelka oxirgisiga o'tadi.
	return {
		x: el.x + clamp(col, el.cols - 1) * w,
		y: el.y + clamp(row, el.rows - 1) * el.cell,
		w,
		h: el.cell,
	};
}

function slot(el: GridElement, key: number): LabelSlot | null {
	const text = el.cells[key];
	if (text === undefined) return null;
	return {
		key,
		box: cellRect(el, key % el.cols, Math.floor(key / el.cols)),
		text,
		size: el.cell * 0.45,
		next: key + 1 < el.cells.length ? key + 1 : null,
	};
}

/** Ustun va qator qo'shish yoki olish — o'ngdan va pastdan. */
export function resizeGrid(el: GridElement, dCols: number, dRows: number): GridElement {
	const cols = Math.max(1, Math.min(MAX_SIDE, el.cols + dCols));
	const rows = Math.max(1, Math.min(MAX_SIDE, el.rows + dRows));
	if (cols === el.cols && rows === el.rows) return el;
	const cells = Array.from({ length: cols * rows }, (_, i) => {
		const col = i % cols;
		const row = Math.floor(i / cols);
		return col < el.cols && row < el.rows ? el.cells[row * el.cols + col]! : "";
	});
	return { ...el, cols, rows, cells };
}

const INDEX_SIZE = 0.28;

export const gridShape: ShapeDef<GridElement> = {
	schema,

	draw(ctx, el, theme) {
		const { x, y, w, h } = frame(el);
		const width = cellWidth(el);
		ctx.strokeStyle = theme[el.color];
		ctx.fillStyle = theme[el.color];
		ctx.lineWidth = el.cell / 22;
		ctx.beginPath();
		for (let col = 0; col <= el.cols; col++) {
			ctx.moveTo(x + col * width, y);
			ctx.lineTo(x + col * width, y + h);
		}
		for (let row = 0; row <= el.rows; row++) {
			ctx.moveTo(x, y + row * el.cell);
			ctx.lineTo(x + w, y + row * el.cell);
		}
		ctx.lineCap = "square";
		ctx.stroke();

		const center = (col: number, row: number) => ({
			cx: x + (col + 0.5) * width,
			cy: y + (row + 0.5) * el.cell,
		});
		el.cells.forEach((text, i) => {
			const at = center(i % el.cols, Math.floor(i / el.cols));
			drawLabel(ctx, text, { ...at, size: el.cell * 0.45, maxWidth: width * 0.86 }, theme);
		});

		// O'chirg'ich tekkanda butun shakl xira chiziladi — ustiga ko'paytiriladi.
		const alpha = ctx.globalAlpha;
		ctx.globalAlpha = alpha * 0.6;
		const size = el.cell * INDEX_SIZE;
		for (let col = 0; col < el.cols; col++) {
			drawLabel(ctx, String(col), { cx: center(col, 0).cx, cy: y - size, size, maxWidth: width }, theme);
		}
		if (el.rows > 1) {
			for (let row = 0; row < el.rows; row++) {
				drawLabel(ctx, String(row), { cx: x - size, cy: center(0, row).cy, size, maxWidth: el.cell }, theme);
			}
		}
		ctx.globalAlpha = alpha;
	},

	frame,
	outset: (el) => el.cell * INDEX_SIZE * 2,
	/** Butun yuzasi: kataklar orasidan bosib o'tib ketmasin. */
	hitTest: (el, point, tolerance) => containsPoint(expand(frame(el), tolerance), point),

	/** Nisbat saqlanadi: kataklar cho'zilmaydi. */
	resize(el, from, to) {
		const { sx, sy } = scaleBetween(from, to);
		const { x, y } = mapPoint(el, from, to);
		const cell = Math.max(MIN_CELL, Math.min(MAX_CELL, el.cell * Math.min(sx, sy)));
		return { ...el, x: round(x), y: round(y), cell: round(cell) };
	},

	level: (el) => levelOf(SHAPE_SIZES, el.cell),
	withLevel: (el, level) => ({ ...el, cell: SHAPE_SIZES[level] }),

	label: {
		at: (el, point) => {
			const { col, row } = cellAt(el, point);
			return slot(el, row * el.cols + col);
		},
		slot,
		write: (el, key, text) => ({ ...el, cells: el.cells.map((cell, i) => (i === key ? text : cell)) }),
	},
};
