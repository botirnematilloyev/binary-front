import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@binary/ui";
import { ReviewList } from "@/features/review";
import { apiLangOf, type Locale } from "@/shared/i18n/locales";

interface PageProps {
	params: Promise<{ locale: Locale }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
	const { locale } = await params;
	const t = await getTranslations({ locale, namespace: "review" });

	// Shaxsiy sahifa — profil bilan bir xil sababga ko'ra indekslanmaydi.
	return { title: t("title"), robots: { index: false, follow: false } };
}

export default async function ReviewPage({ params }: PageProps) {
	const { locale } = await params;
	setRequestLocale(locale);
	const t = await getTranslations("review");

	return (
		<Container className="py-9">
			<h1 className="mb-7 text-[28px] font-bold">{t("title")}</h1>
			<ReviewList apiLang={apiLangOf(locale)} />
		</Container>
	);
}
