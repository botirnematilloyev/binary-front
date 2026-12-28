/**
 * Sertifikat chizmasi — bitta manba.
 *
 * Ekrandagi ko'rinish (SVG) ham, PDF ham shu elementlardan chiziladi:
 * o'quvchi tasdiqlagan narsa bilan yuklab olgani bir xil bo'ladi.
 * O'lchamlar A4 yotiq varaqda, 96 dpi piksel.
 */
export const PAGE = { width: 1123, height: 794 };

export const CERTIFICATE_THEMES = ["light", "night-owl", "aura"] as const;
export type CertificateTheme = (typeof CERTIFICATE_THEMES)[number];

export function toCertificateTheme(value: string | null | undefined): CertificateTheme {
	return CERTIFICATE_THEMES.find((theme) => theme === value) ?? "light";
}

export type FontWeight = 400 | 600 | 700 | 800;

export type Item =
	| { kind: "rect"; x: number; y: number; width: number; height: number; fill: string }
	/** Teshiklari teskari yo'nalishda chizilgan: PDF faqat `nonzero` ni biladi. */
	| { kind: "path"; d: string; x: number; y: number; scale: number; fill: string }
	| { kind: "logo"; x: number; y: number; width: number; height: number }
	| {
			kind: "text";
			text: string;
			x: number;
			/** Asos chizig'i. */
			y: number;
			size: number;
			weight: FontWeight;
			fill: string;
			align?: "right";
			/** Harflar oralig'i, px. */
			spacing?: number;
	  };

export interface CertificateContent {
	name: string;
	/** `null` — hali berilmagan, faqat ko'rinish. */
	number: string | null;
	date: string;
	/** Yo'nalish nomi; sertifikat matni doim o'zbekcha. */
	subject: string;
	/** Tekshirish sahifasi QR kodi; `null` — o'rni bo'sh. */
	qr: { size: number; d: string } | null;
}

/** 1 px o'lchamdagi matn kengligi. */
export type Measure = (text: string, weight: FontWeight) => number;

interface Palette {
	main: string;
	dark: string;
	tint: string;
	/** Sarlavha: asosiy rangning oq fonda o'qiladigan tusi. */
	accent: string;
	ink: string;
}

const PALETTES: Record<CertificateTheme, Palette> = {
	light: { main: "#2b50d8", dark: "#14161a", tint: "#f5c518", accent: "#2b50d8", ink: "#14161a" },
	"night-owl": { main: "#82aaff", dark: "#011627", tint: "#ecc48d", accent: "#2a5aa8", ink: "#011627" },
	aura: { main: "#a277ff", dark: "#15141b", tint: "#61ffca", accent: "#7443e0", ink: "#15141b" },
};

const WHITE = "#ffffff";
const MUTED = "#5b6370";
const BODY = "#3f4650";

const LEFT = 461;
const RIGHT = 1059;
const NAME_SIZE = 66;
const NAME_SPACING = -0.025;

const ZERO =
	"M0 50A50 50 0 0 1 100 50V150A50 50 0 0 1 0 150ZM32 50V150A18 18 0 0 0 68 150V50A18 18 0 0 0 32 50Z";
const ONE = "M18 0H72V200H36V34H18Z";

/** "Sertifikat" — Poppins 600, 28 px. Bitta so'z uchun shrift yuklanmaydi. */
const TITLE =
	"M1.43 -5.63H5.63Q5.71 -4.42 6.48 -3.72Q7.25 -3.02 8.6 -3.02Q9.97 -3.02 10.75 -3.68Q11.54 -4.34 11.54 -5.4Q11.54 -6.27 11 -6.83Q10.47 -7.39 9.67 -7.71Q8.88 -8.04 7.48 -8.43Q5.57 -8.99 4.38 -9.53Q3.19 -10.08 2.34 -11.19Q1.48 -12.29 1.48 -14.14Q1.48 -15.88 2.35 -17.16Q3.22 -18.45 4.79 -19.14Q6.36 -19.82 8.37 -19.82Q11.4 -19.82 13.29 -18.35Q15.18 -16.88 15.37 -14.25H11.06Q11 -15.26 10.21 -15.92Q9.41 -16.58 8.09 -16.58Q6.94 -16.58 6.26 -15.99Q5.57 -15.4 5.57 -14.28Q5.57 -13.5 6.09 -12.98Q6.61 -12.46 7.38 -12.14Q8.15 -11.82 9.55 -11.4Q11.45 -10.84 12.66 -10.28Q13.86 -9.72 14.73 -8.6Q15.6 -7.48 15.6 -5.66Q15.6 -4.09 14.78 -2.74Q13.97 -1.4 12.4 -0.6Q10.84 0.2 8.68 0.2Q6.64 0.2 5 -0.5Q3.36 -1.2 2.41 -2.52Q1.46 -3.84 1.43 -5.63ZM33.29 -6.58H21.95Q22.09 -4.9 23.13 -3.95Q24.16 -3 25.68 -3Q27.86 -3 28.78 -4.87H33.01Q32.34 -2.63 30.44 -1.19Q28.53 0.25 25.76 0.25Q23.52 0.25 21.74 -0.74Q19.96 -1.74 18.97 -3.56Q17.98 -5.38 17.98 -7.76Q17.98 -10.16 18.96 -11.98Q19.94 -13.8 21.7 -14.78Q23.46 -15.76 25.76 -15.76Q27.97 -15.76 29.72 -14.81Q31.47 -13.86 32.44 -12.11Q33.4 -10.36 33.4 -8.09Q33.4 -7.25 33.29 -6.58ZM29.34 -9.21Q29.32 -10.72 28.25 -11.63Q27.19 -12.54 25.65 -12.54Q24.19 -12.54 23.2 -11.66Q22.2 -10.78 21.98 -9.21ZM44.94 -15.74V-11.62H43.9Q42.06 -11.62 41.12 -10.75Q40.18 -9.88 40.18 -7.73V0H36.26V-15.51H40.18V-13.1Q40.94 -14.34 42.15 -15.04Q43.37 -15.74 44.94 -15.74ZM52.14 -12.29V-4.79Q52.14 -4 52.51 -3.65Q52.89 -3.3 53.79 -3.3H55.61V0H53.14Q48.19 0 48.19 -4.82V-12.29H46.34V-15.51H48.19V-19.35H52.14V-15.51H55.61V-12.29ZM58.02 -19.66Q58.02 -20.64 58.7 -21.29Q59.39 -21.95 60.42 -21.95Q61.46 -21.95 62.15 -21.29Q62.83 -20.64 62.83 -19.66Q62.83 -18.68 62.15 -18.02Q61.46 -17.36 60.42 -17.36Q59.39 -17.36 58.7 -18.02Q58.02 -18.68 58.02 -19.66ZM62.36 -15.51V0H58.44V-15.51ZM73.33 -12.29H70.62V0H66.64V-12.29H64.88V-15.51H66.64V-16.3Q66.64 -19.15 68.26 -20.5Q69.89 -21.84 73.16 -21.76V-18.45Q71.74 -18.48 71.18 -17.98Q70.62 -17.47 70.62 -16.16V-15.51H73.33ZM75.46 -19.66Q75.46 -20.64 76.15 -21.29Q76.83 -21.95 77.87 -21.95Q78.9 -21.95 79.59 -21.29Q80.28 -20.64 80.28 -19.66Q80.28 -18.68 79.59 -18.02Q78.9 -17.36 77.87 -17.36Q76.83 -17.36 76.15 -18.02Q75.46 -18.68 75.46 -19.66ZM79.8 -15.51V0H75.88V-15.51ZM92.85 0 87.58 -6.61V0H83.66V-20.72H87.58V-8.93L92.79 -15.51H97.89L91.06 -7.73L97.94 0ZM106.09 -15.76Q107.83 -15.76 109.13 -15.06Q110.43 -14.36 111.22 -13.3V-15.51H115.16V0H111.22V-2.27Q110.46 -1.18 109.13 -0.46Q107.8 0.25 106.06 0.25Q104.1 0.25 102.49 -0.76Q100.88 -1.76 99.95 -3.6Q99.01 -5.43 99.01 -7.81Q99.01 -10.16 99.95 -11.98Q100.88 -13.8 102.49 -14.78Q104.1 -15.76 106.09 -15.76ZM107.1 -12.32Q106.01 -12.32 105.08 -11.79Q104.16 -11.26 103.59 -10.23Q103.01 -9.21 103.01 -7.81Q103.01 -6.41 103.59 -5.36Q104.16 -4.31 105.1 -3.75Q106.04 -3.19 107.1 -3.19Q108.19 -3.19 109.14 -3.74Q110.1 -4.28 110.66 -5.31Q111.22 -6.33 111.22 -7.76Q111.22 -9.18 110.66 -10.21Q110.1 -11.23 109.14 -11.77Q108.19 -12.32 107.1 -12.32ZM123.56 -12.29V-4.79Q123.56 -4 123.94 -3.65Q124.32 -3.3 125.22 -3.3H127.04V0H124.57Q119.62 0 119.62 -4.82V-12.29H117.77V-15.51H119.62V-19.35H123.56V-15.51H127.04V-12.29Z";

function mosaic({ main, dark, tint }: Palette): Item[] {
	const grid = [
		[["0", main, WHITE], ["1", dark, tint], ["0", tint, main]],
		[["1", tint, dark], ["0", main, dark], ["1", main, WHITE]],
		[["0", dark, main], ["1", WHITE, main], ["0", main, tint]],
	] as const;
	const tile = PAGE.height / 6;
	return grid.flatMap((row, r) =>
		row.flatMap(([digit, background, fill], c): Item[] => {
			const x = c * tile;
			const y = r * 2 * tile;
			return [
				// Yarim piksel ustma-ust: kataklar orasida oq chiziq ko'rinmasin.
				{ kind: "rect", x, y, width: tile + (c < 2 ? 0.5 : 0), height: 2 * tile + (r < 2 ? 0.5 : 0), fill: background },
				{ kind: "path", d: digit === "0" ? ZERO : ONE, x, y, scale: tile / 100, fill },
			];
		}),
	);
}

/** Matnni ko'pi bilan ikki qatorga, qatorlar uzunligi eng yaqin qilib bo'ladi. */
export function nameLines(name: string, width: (text: string) => number): string[] {
	const words = name.split(" ").filter(Boolean);
	if (words.length < 2) return [name];
	let best = [name];
	let bestWidth = Infinity;
	for (let i = 1; i < words.length; i++) {
		const lines = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
		const widest = Math.max(...lines.map(width));
		if (widest < bestWidth) {
			best = lines;
			bestWidth = widest;
		}
	}
	return best;
}

function wrap(text: string, max: number, width: (text: string) => number): string[] {
	const lines: string[] = [];
	for (const word of text.split(" ")) {
		const last = lines.at(-1);
		if (last !== undefined && width(`${last} ${word}`) <= max) lines[lines.length - 1] = `${last} ${word}`;
		else lines.push(word);
	}
	return lines;
}

export function drawCertificate(
	content: CertificateContent,
	theme: CertificateTheme,
	measure: Measure,
): Item[] {
	const palette = PALETTES[theme];
	const { ink, accent } = palette;

	const nameWidth = (text: string) => measure(text, 800) + NAME_SPACING * [...text].length;
	const lines = nameLines(content.name, nameWidth);
	const size = Math.min(NAME_SIZE, (RIGHT - LEFT) / Math.max(1, ...lines.map(nameWidth)));
	const firstLine = 413 - (lines.length - 1) * size * 1.08;

	const body = wrap(
		`binary.uz platformasida “${content.subject}” yo‘nalishini muvaffaqiyatli yakunladi.`,
		540,
		(text) => measure(text, 400) * 19,
	);

	return [
		{ kind: "rect", x: 0, y: 0, ...PAGE, fill: WHITE },
		...mosaic(palette),
		{ kind: "logo", x: LEFT, y: 60, width: 158, height: 48 },
		{ kind: "text", text: `ID: ${content.number ?? "…"}`, x: RIGHT, y: 89.5, size: 16, weight: 700, fill: ink, align: "right" },

		{ kind: "path", d: TITLE, x: LEFT, y: firstLine - size * 0.95 - 28, scale: 1, fill: accent },
		...lines.map((text, i): Item => ({
			kind: "text",
			text,
			x: LEFT,
			y: firstLine + i * size * 1.08,
			size,
			weight: 800,
			fill: ink,
			spacing: NAME_SPACING * size,
		})),
		...body.map((text, i): Item => ({ kind: "text", text, x: LEFT, y: 467 + i * 29.45, size: 19, weight: 400, fill: BODY })),

		{ kind: "rect", x: LEFT, y: 622, width: RIGHT - LEFT, height: 2, fill: ink },
		{ kind: "text", text: "Berilgan sana", x: LEFT, y: 659, size: 12, weight: 600, fill: MUTED },
		{ kind: "text", text: content.date, x: LEFT, y: 684, size: 16, weight: 700, fill: ink },
		{ kind: "text", text: "Haqiqiyligini", x: 953, y: 688, size: 12, weight: 600, fill: MUTED, align: "right" },
		{ kind: "text", text: "tekshirish", x: 953, y: 705, size: 12, weight: 600, fill: MUTED, align: "right" },
		content.qr === null
			? { kind: "rect", x: 967, y: 646, width: 92, height: 92, fill: "#eceef1" }
			: { kind: "path", d: content.qr.d, x: 967, y: 646, scale: 92 / content.qr.size, fill: ink },
	];
}

/** Toshkent kuni: `28.12.2026`. */
export function certificateDate(unixSeconds: number): string {
	const date = new Date((unixSeconds + 5 * 3600) * 1000);
	const pad = (value: number) => String(value).padStart(2, "0");
	return `${pad(date.getUTCDate())}.${pad(date.getUTCMonth() + 1)}.${date.getUTCFullYear()}`;
}
