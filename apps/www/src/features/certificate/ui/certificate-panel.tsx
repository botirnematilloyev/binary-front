"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ApiError, examsApi, type CertificateDto } from "@binary/api";
import { withFreshToken } from "@binary/session";
import { Button, buttonClass, Panel } from "@binary/ui";
import { Link } from "@/i18n/navigation";
import { normalizeName } from "../certificate-name";
import { certificateDate, type CertificateContent } from "../design";
import { certificateQr } from "../qr";
import { useCertificateTheme } from "../use-certificate-theme";
import { CertificateSvg } from "./certificate-svg";

export function CertificatePanel({
	subject,
	subjectName,
	issued,
	onChanged,
}: {
	/** Fan slug'i. */
	subject: string;
	/** Fanning o'zbekcha nomi — sertifikat matni uchun. */
	subjectName: string;
	issued: CertificateDto | null;
	onChanged: () => void;
}) {
	return issued === null ? (
		<IssueForm subject={subject} subjectName={subjectName} onIssued={onChanged} />
	) : (
		<Issued certificate={issued} fallbackSubject={subjectName} />
	);
}

function Issued({ certificate, fallbackSubject }: { certificate: CertificateDto; fallbackSubject: string }) {
	const t = useTranslations("certificate");
	const theme = useCertificateTheme();
	const content = useMemo<CertificateContent>(
		() => ({
			name: certificate.full_name,
			number: certificate.number,
			date: certificateDate(certificate.issued_at),
			subject: certificate.subject.uz ?? fallbackSubject,
			qr: certificateQr(certificate.number),
		}),
		[certificate, fallbackSubject],
	);

	return (
		<Panel className="grid gap-x-8 gap-y-5 px-5 py-5 lg:grid-cols-[minmax(0,1fr)_300px]">
			<CertificateSvg content={content} theme={theme} label={`${t("title")}: ${certificate.full_name}`} />
			<div>
				<h2 className="text-lg font-bold">{t("yours")}</h2>
				<div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
					<a
						href={`/api/certificates/${encodeURIComponent(certificate.number)}/pdf?theme=${theme}`}
						download
						className={buttonClass({ size: "lg", variant: "accent" })}
					>
						{t("download")}
					</a>
					<Link
						href={{ pathname: "/sertifikat/[number]", params: { number: certificate.number } }}
						className="text-sm font-semibold text-accent hover:text-accent-hover"
					>
						{t("publicPage")}
					</Link>
				</div>
				<p className="mt-3 text-sm text-fg-muted">{t("themeHint")}</p>
			</div>
		</Panel>
	);
}

function IssueForm({
	subject,
	subjectName,
	onIssued,
}: {
	subject: string;
	subjectName: string;
	onIssued: () => void;
}) {
	const t = useTranslations("certificate");
	const theme = useCertificateTheme();
	const [raw, setRaw] = useState("");
	const [step, setStep] = useState<"edit" | "confirm" | "saving">("edit");
	const [error, setError] = useState<"invalid" | "failed" | null>(null);
	const name = normalizeName(raw);

	const content = useMemo<CertificateContent>(
		() => ({
			name: name ?? (raw.trim() || t("namePlaceholder")),
			number: null,
			date: certificateDate(Date.now() / 1000),
			subject: subjectName,
			qr: null,
		}),
		[name, raw, subjectName, t],
	);

	async function issue() {
		if (name === null) return;
		setStep("saving");
		setError(null);
		try {
			await withFreshToken((token) => examsApi.issueCertificate(subject, name, { token }));
			onIssued();
		} catch (cause) {
			// 409 — boshqa tabda olib bo'lingan: tayyor sertifikat ko'rsatiladi.
			if (cause instanceof ApiError && cause.status === 409) {
				onIssued();
				return;
			}
			setError(cause instanceof ApiError && cause.status === 400 ? "invalid" : "failed");
			setStep("edit");
		}
	}

	return (
		<Panel className="grid gap-x-8 gap-y-6 px-5 py-5 lg:grid-cols-2">
			<div>
				<h2 className="text-lg font-bold">{t("getTitle")}</h2>

				{step === "edit" ? (
					<form
						className="mt-3"
						onSubmit={(event) => {
							event.preventDefault();
							setError(name === null ? "invalid" : null);
							if (name !== null) setStep("confirm");
						}}
					>
						<label className="block text-sm font-semibold" htmlFor="certificate-name">
							{t("nameLabel")}
						</label>
						<div className="mt-1.5 flex flex-wrap gap-3">
							<input
								id="certificate-name"
								value={raw}
								onChange={(event) => {
									setRaw(event.target.value);
									setError(null);
								}}
								maxLength={80}
								autoComplete="name"
								autoCapitalize="words"
								spellCheck={false}
								placeholder={t("namePlaceholder")}
								aria-invalid={error === "invalid"}
								aria-describedby="certificate-name-hint"
								className="h-11 min-w-0 flex-1 basis-[260px] rounded-control border border-border-strong bg-surface px-3 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
							/>
							<Button type="submit" size="lg" variant="accent">
								{t("continue")}
							</Button>
						</div>
						<p
							id="certificate-name-hint"
							role={error === null ? undefined : "alert"}
							className={`mt-2 text-sm ${error === null ? "text-fg-muted" : "text-danger"}`}
						>
							{t(error === "invalid" ? "nameInvalid" : error === "failed" ? "failed" : "nameHint")}
						</p>
					</form>
				) : (
					<div className="mt-3 rounded-control bg-warning-tint px-4 py-4">
						<p className="text-xl font-bold">{name}</p>
						<p className="mt-1 text-warning">{t("confirmText")}</p>
						<div className="mt-4 flex flex-wrap gap-3">
							<Button variant="accent" disabled={step === "saving"} onClick={() => void issue()}>
								{t("confirm")}
							</Button>
							<Button variant="outline" disabled={step === "saving"} onClick={() => setStep("edit")}>
								{t("edit")}
							</Button>
						</div>
					</div>
				)}
			</div>
			<CertificateSvg content={content} theme={theme} label={t("preview")} />
		</Panel>
	);
}
