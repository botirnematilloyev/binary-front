import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { taxonomyApi } from "@binary/api";
import { Container } from "@binary/ui";
import { ExamView } from "@/features/exam";
import { pickName } from "@/features/problem-catalog";
import { apiLangOf, type Locale } from "@/shared/i18n/locales";

interface PageProps {
	params: Promise<{ locale: Locale; subject: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
	const { locale } = await params;
	const t = await getTranslations({ locale, namespace: "exam" });
	return { title: t("title"), robots: { index: false, follow: false } };
}

export default async function ExamPage({ params }: PageProps) {
	const { locale, subject: slug } = await params;
	setRequestLocale(locale);
	const t = await getTranslations("exam");
	const { subjects } = await taxonomyApi.listSubjects({ revalidate: 3600 });
	const subject = subjects.find((item) => item.slug === slug);
	if (subject === undefined) notFound();

	return (
		<Container className="py-9">
			<p className="text-sm font-semibold text-fg-muted">{pickName(subject.name, apiLangOf(locale))}</p>
			<h1 className="mb-6 text-[28px] font-bold">{t("title")}</h1>
			<ExamView key={slug} subject={slug} subjectName={pickName(subject.name, "uz")} />
		</Container>
	);
}
