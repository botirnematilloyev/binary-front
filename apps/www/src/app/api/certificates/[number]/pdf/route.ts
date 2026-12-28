import type { NextRequest } from "next/server";
import { ApiError, examsApi } from "@binary/api";
import { certificateDate, toCertificateTheme } from "@/features/certificate/design";
import { certificateQr } from "@/features/certificate/qr";
import { renderCertificatePdf } from "@/features/certificate/render-pdf";

/**
 * PDF serverda yasaladi: Telegram ichidagi brauzer kabi muhitlar mijozda
 * yasalgan faylni yuklab ololmaydi. Token kerak emas — unda QR sahifasida
 * ochiq turgan ma'lumotdan boshqa narsa yo'q.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ number: string }> }) {
	const { number } = await params;
	try {
		const certificate = await examsApi.getCertificate(number);
		const pdf = await renderCertificatePdf(
			{
				name: certificate.full_name,
				number: certificate.number,
				date: certificateDate(certificate.issued_at),
				subject: certificate.subject.uz ?? "",
				qr: certificateQr(certificate.number),
			},
			toCertificateTheme(request.nextUrl.searchParams.get("theme")),
		);
		return new Response(new Uint8Array(pdf), {
			headers: {
				"Content-Type": "application/pdf",
				"Content-Disposition": `attachment; filename="binary-${certificate.number}.pdf"`,
				"Cache-Control": "no-store",
				"X-Robots-Tag": "noindex",
			},
		});
	} catch (error) {
		if (error instanceof ApiError && error.status === 404) return new Response("Not found", { status: 404 });
		console.error("sertifikat PDF yasalmadi", error);
		return new Response("Internal error", { status: 500 });
	}
}
