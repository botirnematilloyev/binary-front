import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, setCharacterSpacing, type PDFFont } from "pdf-lib";
import {
	drawCertificate,
	PAGE,
	type CertificateContent,
	type CertificateTheme,
	type FontWeight,
} from "./design";

const A4_WIDTH = 841.89;
const SCALE = A4_WIDTH / PAGE.width;
const WEIGHTS = [400, 600, 700, 800] as const;

const asset = (name: string) => readFile(path.join(process.cwd(), "public", "certificate", name));

// Fayllar bir marta o'qiladi: ular build bilan keladi va o'zgarmaydi.
let assets: Promise<{ fonts: Buffer[]; logo: Buffer }> | null = null;
function loadAssets() {
	assets ??= Promise.all([Promise.all(WEIGHTS.map((weight) => asset(`cert-${weight}.ttf`))), asset("logo.png")])
		.then(([fonts, logo]) => ({ fonts, logo }))
		.catch((error: unknown) => {
			assets = null;
			throw error;
		});
	return assets;
}

function color(hex: string) {
	const channel = (from: number) => parseInt(hex.slice(from, from + 2), 16) / 255;
	return rgb(channel(1), channel(3), channel(5));
}

export async function renderCertificatePdf(
	content: CertificateContent,
	theme: CertificateTheme,
): Promise<Uint8Array> {
	const files = await loadAssets();
	const pdf = await PDFDocument.create();
	pdf.registerFontkit(fontkit);
	pdf.setTitle(`Sertifikat ${content.number ?? ""}`.trim());
	pdf.setAuthor("binary.uz");
	pdf.setLanguage("uz");

	const fonts = new Map<FontWeight, PDFFont>();
	for (const [index, weight] of WEIGHTS.entries()) {
		const bytes = files.fonts[index];
		if (bytes) fonts.set(weight, await pdf.embedFont(bytes, { subset: true }));
	}
	const font = (weight: FontWeight) => {
		const found = fonts.get(weight);
		if (!found) throw new Error(`sertifikat shrifti yo'q: ${weight}`);
		return found;
	};
	const measure = (text: string, weight: FontWeight) => font(weight).widthOfTextAtSize(text, 1000) / 1000;

	const logo = await pdf.embedPng(files.logo);
	const page = pdf.addPage([A4_WIDTH, PAGE.height * SCALE]);
	// PDF da y pastdan yuqoriga o'sadi.
	const flip = (y: number) => (PAGE.height - y) * SCALE;

	for (const item of drawCertificate(content, theme, measure)) {
		switch (item.kind) {
			case "rect":
				page.drawRectangle({
					x: item.x * SCALE,
					y: flip(item.y + item.height),
					width: item.width * SCALE,
					height: item.height * SCALE,
					color: color(item.fill),
				});
				break;
			case "path":
				page.drawSvgPath(item.d, {
					x: item.x * SCALE,
					y: flip(item.y),
					scale: item.scale * SCALE,
					color: color(item.fill),
				});
				break;
			case "logo":
				page.drawImage(logo, {
					x: item.x * SCALE,
					y: flip(item.y + item.height),
					width: item.width * SCALE,
					height: item.height * SCALE,
				});
				break;
			case "text": {
				const width = measure(item.text, item.weight) * item.size;
				page.pushOperators(setCharacterSpacing((item.spacing ?? 0) * SCALE));
				page.drawText(item.text, {
					x: (item.align === "right" ? item.x - width : item.x) * SCALE,
					y: flip(item.y),
					size: item.size * SCALE,
					font: font(item.weight),
					color: color(item.fill),
				});
				break;
			}
		}
	}
	return pdf.save();
}
