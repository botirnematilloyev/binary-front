"use client";

import { useEffect, useRef, useState } from "react";
import { ApiError, adminExamsApi, type CertificateDto } from "@binary/api";
import { withFreshToken } from "@binary/session";
import { Button } from "@binary/ui";

export function RenameCertificateDialog({
	certificate,
	onClose,
}: {
	certificate: CertificateDto;
	/** `null` — o'zgarish bo'lmadi. */
	onClose: (updated: CertificateDto | null) => void;
}) {
	const ref = useRef<HTMLDialogElement>(null);
	const updated = useRef<CertificateDto | null>(null);
	const [name, setName] = useState(certificate.full_name);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		ref.current?.showModal();
	}, []);

	const save = async () => {
		setSaving(true);
		setError(null);
		try {
			updated.current = await withFreshToken((token) =>
				adminExamsApi.renameCertificate(certificate.number, name, { token }),
			);
			ref.current?.close();
		} catch (err) {
			setError(
				err instanceof ApiError && err.status === 400
					? "Ism va familiyani to'liq yozing: faqat harflar, hammasi bitta alifboda."
					: "Saqlab bo'lmadi. Qayta urinib ko'ring.",
			);
			setSaving(false);
		}
	};

	return (
		<dialog
			ref={ref}
			onClose={() => onClose(updated.current)}
			aria-labelledby="rename-certificate-title"
			className="m-auto w-[min(480px,calc(100vw-32px))] rounded-card border border-border-default bg-canvas p-5 text-fg shadow-xl backdrop:bg-black/50"
		>
			<form
				onSubmit={(event) => {
					event.preventDefault();
					void save();
				}}
			>
				<h2 id="rename-certificate-title" className="text-[16px] font-bold">
					Sertifikatdagi ismni tuzatish
				</h2>
				<p className="mt-1 font-mono text-[12.5px] text-fg-muted">{certificate.number}</p>
				<label className="mt-4 block text-sm font-semibold" htmlFor="certificate-full-name">
					Ism va familiya
				</label>
				<input
					id="certificate-full-name"
					value={name}
					maxLength={80}
					autoComplete="off"
					spellCheck={false}
					onChange={(event) => {
						setName(event.target.value);
						setError(null);
					}}
					aria-invalid={error !== null}
					className="mt-1.5 h-10 w-full rounded-control border border-border-strong bg-canvas px-3 outline-none focus:border-accent"
				/>
				{error !== null && (
					<p role="alert" className="mt-2 text-sm text-danger">
						{error}
					</p>
				)}
				<p className="mt-3 text-[13px] text-fg-muted">
					Raqam va QR kod o'zgarmaydi. Oldin yuklangan PDF'da eski ism qoladi, o'quvchi uni qaytadan
					yuklab olishi kerak.
				</p>
				<div className="mt-5 flex justify-end gap-2">
					<Button variant="outline" size="sm" disabled={saving} onClick={() => ref.current?.close()}>
						Bekor qilish
					</Button>
					<Button
						type="submit"
						size="sm"
						disabled={saving || name.trim() === "" || name.trim() === certificate.full_name}
					>
						{saving ? "Saqlanmoqda…" : "Saqlash"}
					</Button>
				</div>
			</form>
		</dialog>
	);
}
