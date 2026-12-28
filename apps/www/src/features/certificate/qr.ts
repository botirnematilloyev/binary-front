import { encode } from "uqr";

/** Sertifikatdagi QR kod: ochiq tekshirish sahifasiga olib boradi. */
export function certificateQr(number: string): { size: number; d: string } {
	const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.binary.uz").replace(/\/$/, "");
	const { data, size } = encode(`${site}/sertifikat/${number}`, { ecc: "M", border: 0 });

	// Yonma-yon kataklar bitta to'rtburchak: fayl kichik, orada chok yo'q.
	let d = "";
	for (const [y, row] of data.entries()) {
		for (let x = 0; x < size; x++) {
			if (!row[x]) continue;
			const start = x;
			while (row[x + 1]) x++;
			d += `M${start} ${y}h${x - start + 1}v1h-${x - start + 1}z`;
		}
	}
	return { size, d };
}
