import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ApiError, examsApi, type CertificateDto } from "@binary/api";
import { Badge, buttonClass, Container, Panel } from "@binary/ui";
import { certificateDate } from "@/features/certificate/design";
import { pickName } from "@/features/problem-catalog";
import { Link } from "@/i18n/navigation";
import { apiLangOf, type Locale } from "@/shared/i18n/locales";

interface PageProps {
	params: Promise<{ locale: Locale; number: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
	const { locale } = await params;
	const t = await getTranslations({ locale, namespace: "certificate" });
	// Bolalarning ismi qidiruvga tushmasin.
	return { title: t("title"), robots: { index: false, follow: false } };
}

async function find(number: string): Promise<CertificateDto | null> {
	try {
		return await examsApi.getCertificate(number);
	} catch (error) {
		if (error instanceof ApiError && error.status === 404) return null;
		throw error;
	}
}

/** QR kod shu yerga olib keladi: bazadagi ma'lumot, varaqdagi bilan solishtirish uchun. */
export default async function CertificatePage({ params }: PageProps) {
	const { locale, number } = await params;
	setRequestLocale(locale);
	const t = await getTranslations("certificate");
	const certificate = await find(number);

	if (certificate === null) {
		return (
			<Container className="max-w-[640px] py-12">
				<Panel className="px-6 py-7">
					<Badge tone="danger">{t("invalid")}</Badge>
					<h1 className="mt-3 text-[24px] font-bold">{t("notFound")}</h1>
					<p className="mt-2 text-fg-secondary">{t("notFoundHint")}</p>
				</Panel>
			</Container>
		);
	}

	const rows = [
		[t("direction"), pickName(certificate.subject, apiLangOf(locale))],
		[t("issuedAt"), certificateDate(certificate.issued_at)],
		["ID", certificate.number],
	] as const;

	return (
		<Container className="max-w-[640px] py-12">
			<Panel className="px-6 py-7">
				<Badge tone="success">✓ {t("valid")}</Badge>
				<h1 className="mt-3 text-[30px] leading-tight font-bold break-words">{certificate.full_name}</h1>
				<dl className="mt-6 flex flex-col">
					{rows.map(([label, value]) => (
						<div key={label} className="flex flex-wrap justify-between gap-x-6 border-t border-border-default py-3">
							<dt className="text-fg-muted">{label}</dt>
							<dd className="font-semibold">{value}</dd>
						</div>
					))}
				</dl>
				<p className="mt-3 text-sm text-fg-muted">{t("compare")}</p>
				<Link href="/" className={buttonClass({ variant: "outline", size: "sm", className: "mt-5" })}>
					binary.uz
				</Link>
			</Panel>
		</Container>
	);
}
