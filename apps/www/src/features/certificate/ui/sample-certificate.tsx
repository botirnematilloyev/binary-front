"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { certificateDate } from "../design";
import { useCertificateTheme } from "../use-certificate-theme";
import { CertificateSvg } from "./certificate-svg";

/** Imtihondan oldin: o'tganda nima olinishi. */
export function SampleCertificate({ subjectName }: { subjectName: string }) {
	const t = useTranslations("certificate");
	const theme = useCertificateTheme();
	const content = useMemo(
		() => ({
			name: t("namePlaceholder"),
			number: null,
			date: certificateDate(Date.now() / 1000),
			subject: subjectName,
			qr: null,
		}),
		[subjectName, t],
	);
	return <CertificateSvg content={content} theme={theme} label={t("preview")} />;
}
