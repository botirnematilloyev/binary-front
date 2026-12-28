"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ApiError, adminExamsApi, type AdminExamDetailDto, type CertificateDto } from "@binary/api";
import { withFreshToken } from "@binary/session";
import { Badge, Button, cn, Panel } from "@binary/ui";
import { displayName, formatDateTime, SubmissionCodeDialog } from "@/features/user-admin";
import { EXAM_STATUS, formatDuration, spentSeconds, subjectName } from "../model";
import { RenameCertificateDialog } from "./rename-certificate-dialog";

type State =
	| { phase: "loading" }
	| { phase: "ready"; exam: AdminExamDetailDto }
	| { phase: "error"; notFound: boolean };

export function ExamDetail({ id }: { id: number }) {
	const [state, setState] = useState<State>({ phase: "loading" });
	const [submissionId, setSubmissionId] = useState<number | null>(null);
	const [renaming, setRenaming] = useState(false);

	const load = useCallback(async () => {
		setState({ phase: "loading" });
		try {
			const exam = await withFreshToken((token) => adminExamsApi.get(id, { lang: "uz" }, { token }));
			setState({ phase: "ready", exam });
		} catch (err) {
			setState({ phase: "error", notFound: err instanceof ApiError && err.status === 404 });
		}
	}, [id]);

	useEffect(() => {
		void load();
	}, [load]);

	if (state.phase === "loading") {
		return <div className="h-64 animate-pulse rounded-card bg-surface-muted" />;
	}

	if (state.phase === "error") {
		return (
			<Panel className="px-5 py-6">
				<p className="font-semibold">
					{state.notFound ? "Imtihon topilmadi" : "Ma'lumotni yuklab bo'lmadi"}
				</p>
				<div className="mt-3 flex items-center gap-3">
					<BackLink />
					{!state.notFound && (
						<Button variant="outline" size="sm" onClick={() => void load()}>
							Qayta urinish
						</Button>
					)}
				</div>
			</Panel>
		);
	}

	const { exam } = state;
	const status = EXAM_STATUS[exam.status];
	const spent = spentSeconds(exam);

	return (
		<div className="space-y-6">
			<div>
				<BackLink />
				<div className="mt-3 flex flex-wrap items-center gap-3">
					<h1 className="text-[22px] leading-tight font-bold">
						<Link
							href={{ pathname: "/foydalanuvchilar/korish", query: { id: exam.user.id } }}
							className="hover:text-accent hover:underline"
						>
							{displayName(exam.user)}
						</Link>
					</h1>
					<Badge tone={status.tone}>{status.label}</Badge>
				</div>
				<p className="mt-1 text-sm text-fg-muted">
					@{exam.user.username} · {subjectName(exam.subject)} · {formatDateTime(exam.started_at)}
				</p>
			</div>

			<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
				<Stat
					label={`Yechgan, o'tish uchun ${exam.required} ta kerak`}
					value={`${exam.solved}/${exam.problem_count}`}
				/>
				<Stat label="Sarflagan vaqti" value={spent === null ? "Ketyapti" : formatDuration(spent)} />
				<Stat label="Matn qo'yishga urinish" value={exam.paste_count} marked={exam.paste_count > 0} />
				<Stat label="Oynadan chiqish" value={exam.leave_count} marked={exam.leave_count > 0} />
			</div>

			{exam.status === "passed" && (
				<Panel className="flex flex-wrap items-center gap-x-6 gap-y-3 p-5">
					{exam.certificate === null ? (
						<p className="text-sm text-fg-secondary">
							O'quvchi hali ismini yozib, sertifikatini olmagan.
						</p>
					) : (
						<>
							<div className="min-w-0">
								<p className="font-mono text-[12.5px] text-fg-muted">{exam.certificate.number}</p>
								<p className="text-lg font-bold break-words">{exam.certificate.full_name}</p>
								<p className="text-[13px] text-fg-muted">
									{formatDateTime(exam.certificate.issued_at)} da berilgan
								</p>
							</div>
							<Button variant="outline" size="sm" className="ml-auto" onClick={() => setRenaming(true)}>
								Ismni tuzatish
							</Button>
						</>
					)}
				</Panel>
			)}

			<Panel>
				<div className="overflow-x-auto">
					<table className="w-full min-w-[680px] border-collapse text-sm">
						<thead>
							<tr className="border-b border-border-default bg-surface-subtle text-left">
								<Th className="w-12">№</Th>
								<Th>MASALA</Th>
								<Th className="w-32">NATIJA</Th>
								<Th className="w-24 text-right">URINISH</Th>
								<Th className="w-48">BOSHIDAN BERI</Th>
								<Th className="w-36">YECHIM</Th>
							</tr>
						</thead>
						<tbody>
							{exam.problems.map((problem) => {
								const submission = problem.submission_id;
								return (
									<tr key={problem.id} className="border-b border-border-default last:border-0">
										<td className="px-4 py-2.5 font-mono text-fg-subtle">{problem.ordinal}</td>
										<td className="px-4 py-2.5 font-semibold">{problem.title || `#${problem.id}`}</td>
										<td className="px-4 py-2.5">
											{problem.solved ? (
												<Badge tone="success" size="sm">
													Yechdi
												</Badge>
											) : problem.attempts > 0 ? (
												<Badge tone="danger" size="sm">
													Yecholmadi
												</Badge>
											) : (
												<span className="text-fg-subtle">Yubormagan</span>
											)}
										</td>
										<td className="px-4 py-2.5 text-right font-mono">{problem.attempts}</td>
										<td className="px-4 py-2.5 text-fg-secondary">
											{problem.submitted_at === null ? (
												<span className="text-fg-subtle">—</span>
											) : (
												<span title={formatDateTime(problem.submitted_at)}>
													{formatDuration(problem.submitted_at - exam.started_at)}
												</span>
											)}
										</td>
										<td className="px-4 py-2.5">
											{submission !== null && (
												<button
													type="button"
													onClick={() => setSubmissionId(submission)}
													aria-label={`${problem.title}: kodni ko'rish`}
													className="cursor-pointer font-semibold whitespace-nowrap text-accent hover:underline"
												>
													Kodni ko'rish
												</button>
											)}
										</td>
									</tr>
								);
							})}
						</tbody>
					</table>
				</div>
			</Panel>

			{submissionId !== null && (
				<SubmissionCodeDialog id={submissionId} onClose={() => setSubmissionId(null)} />
			)}
			{renaming && exam.certificate !== null && (
				<RenameCertificateDialog
					certificate={exam.certificate}
					onClose={(updated: CertificateDto | null) => {
						setRenaming(false);
						if (updated !== null) {
							setState({ phase: "ready", exam: { ...exam, certificate: updated } });
						}
					}}
				/>
			)}
		</div>
	);
}

function BackLink() {
	return (
		<Link href="/imtihonlar" className="text-sm text-fg-muted hover:text-fg">
			← Imtihonlar
		</Link>
	);
}

function Stat({
	label,
	value,
	marked = false,
}: {
	label: string;
	value: string | number;
	marked?: boolean;
}) {
	return (
		<Panel className="px-4 py-3">
			<p className={cn("text-xl font-bold", marked && "text-warning")}>{value}</p>
			<p className="mt-0.5 text-[12.5px] text-fg-muted">{label}</p>
		</Panel>
	);
}

function Th({ children, className }: { children: string; className?: string }) {
	return (
		<th className={cn("px-4 py-2.5 text-[11px] font-bold tracking-wide text-fg-subtle", className)}>
			{children}
		</th>
	);
}
