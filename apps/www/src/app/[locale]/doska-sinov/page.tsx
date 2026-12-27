import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Board } from "@/features/board";
import type { Locale } from "@/shared/i18n/locales";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * Doskani qo'lda sinash uchun — FAQAT dev'da, prodda 404. Hech narsa
 * saqlanmaydi. Doska masala sahifasiga ulangach o'chiriladi.
 */
export default async function BoardPlaygroundPage({ params }: { params: Promise<{ locale: Locale }> }) {
	if (process.env.NODE_ENV === "production") notFound();
	setRequestLocale((await params).locale);

	return (
		<main className="h-[calc(100dvh-90px)] p-4">
			<Board />
		</main>
	);
}
