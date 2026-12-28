"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { adminExamsApi, type AdminExamDto, type ExamStatus } from "@binary/api";
import { withFreshToken } from "@binary/session";
import { Badge, Button, cn, Panel } from "@binary/ui";
import { displayName, formatDateTime } from "@/features/user-admin";
import { EXAM_STATUS, formatDuration, spentSeconds } from "../model";

const PER_PAGE = 50;

const FILTERS: { value: ExamStatus | undefined; label: string }[] = [
	{ value: undefined, label: "Hammasi" },
	{ value: "passed", label: "O'tgan" },
	{ value: "failed", label: "O'tmagan" },
	{ value: "active", label: "Ketayotgan" },
];

type State =
	| { phase: "loading" }
	| { phase: "ready"; items: AdminExamDto[]; total: number }
	| { phase: "error" };

export function ExamList() {
	const [input, setInput] = useState("");
	const [search, setSearch] = useState("");
	const [status, setStatus] = useState<ExamStatus | undefined>(undefined);
	const [page, setPage] = useState(1);
	const [state, setState] = useState<State>({ phase: "loading" });
	const [attempt, setAttempt] = useState(0);

	// Har harfda so'rov yubormaslik uchun: 300 ms jimlikdan keyin qidiradi.
	useEffect(() => {
		const timer = setTimeout(() => {
			setSearch(input.trim());
			setPage(1);
		}, 300);
		return () => clearTimeout(timer);
	}, [input]);

	useEffect(() => {
		// Filtr tez almashsa, kechikkan eski javob yangisini bosib ketmasin.
		let cancelled = false;
		setState({ phase: "loading" });
		withFreshToken((token) =>
			adminExamsApi.list({ page, perPage: PER_PAGE, query: search || undefined, status }, { token }),
		)
			.then((result) => {
				if (!cancelled) setState({ phase: "ready", items: result.exams, total: result.total });
			})
			.catch(() => {
				if (!cancelled) setState({ phase: "error" });
			});
		return () => {
			cancelled = true;
		};
	}, [page, search, status, attempt]);

	const retry = useCallback(() => setAttempt((n) => n + 1), []);
	const pages = state.phase === "ready" ? Math.max(1, Math.ceil(state.total / PER_PAGE)) : 1;

	return (
		<section>
			<div className="flex flex-wrap items-center gap-3">
				<h1 className="text-[22px] font-bold">Imtihonlar</h1>
				{state.phase === "ready" && (
					<span className="font-mono text-sm text-fg-muted">{state.total}</span>
				)}
				<input
					type="search"
					value={input}
					onChange={(e) => setInput(e.target.value)}
					placeholder="Ism, username yoki sertifikat raqami"
					aria-label="Imtihonni qidirish"
					className="ml-auto h-9 w-full max-w-[340px] rounded-control border border-border-default bg-canvas px-3 text-sm outline-none transition-colors placeholder:text-fg-subtle focus:border-accent"
				/>
			</div>

			<div role="group" aria-label="Holat bo'yicha" className="mt-4 flex flex-wrap gap-1">
				{FILTERS.map((filter) => (
					<button
						key={filter.label}
						type="button"
						aria-pressed={status === filter.value}
						onClick={() => {
							setStatus(filter.value);
							setPage(1);
						}}
						className={cn(
							"cursor-pointer rounded-control px-3 py-1.5 text-sm font-semibold transition-colors",
							status === filter.value
								? "bg-surface-muted text-fg"
								: "text-fg-secondary hover:bg-surface-hover",
						)}
					>
						{filter.label}
					</button>
				))}
			</div>

			{state.phase === "loading" && <Panel className="mt-4 h-40 animate-pulse bg-surface-subtle" />}

			{state.phase === "error" && (
				<Panel className="mt-4 px-5 py-6">
					<p className="text-fg-secondary">Ro'yxatni yuklab bo'lmadi.</p>
					<Button variant="outline" size="sm" className="mt-3" onClick={retry}>
						Qayta urinish
					</Button>
				</Panel>
			)}

			{state.phase === "ready" && state.items.length === 0 && (
				<Panel className="mt-4 px-5 py-10 text-center">
					<p className="font-semibold">
						{search || status ? "Hech narsa topilmadi" : "Hali hech kim imtihon topshirmagan"}
					</p>
				</Panel>
			)}

			{state.phase === "ready" && state.items.length > 0 && (
				<Panel className="mt-4">
					<div className="overflow-x-auto">
						<table className="w-full min-w-[960px] border-collapse text-sm">
							<thead>
								<tr className="border-b border-border-default bg-surface-subtle text-left">
									<Th>O'QUVCHI</Th>
									<Th className="w-36">HOLAT</Th>
									<Th className="w-24 text-right">YECHGAN</Th>
									<Th className="w-32 text-right">SARFLAGAN</Th>
									<Th className="w-24 text-right">QO'YISH</Th>
									<Th className="w-24 text-right">CHIQISH</Th>
									<Th className="w-44">SERTIFIKAT</Th>
									<Th className="w-40">BOSHLAGAN</Th>
								</tr>
							</thead>
							<tbody>
								{state.items.map((exam) => (
									<ExamRow key={exam.id} exam={exam} />
								))}
							</tbody>
						</table>
					</div>
				</Panel>
			)}

			{state.phase === "ready" && state.items.length > 0 && (
				<p className="mt-3 text-[13px] text-fg-muted">
					"Qo'yish" — tashqaridan matn qo'yishga urinish, "Chiqish" — imtihon oynasidan chiqish.
					Bular faqat belgi, natijaga ta'sir qilmaydi.
				</p>
			)}

			{state.phase === "ready" && pages > 1 && (
				<div className="mt-4 flex items-center justify-end gap-3 text-sm">
					<Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
						Oldingi
					</Button>
					<span className="font-mono text-fg-muted">
						{page} / {pages}
					</span>
					<Button
						variant="outline"
						size="sm"
						disabled={page >= pages}
						onClick={() => setPage(page + 1)}
					>
						Keyingi
					</Button>
				</div>
			)}
		</section>
	);
}

function ExamRow({ exam }: { exam: AdminExamDto }) {
	const status = EXAM_STATUS[exam.status];
	const spent = spentSeconds(exam);

	return (
		<tr className="border-b border-border-default last:border-0 hover:bg-surface-subtle">
			<td className="px-4 py-2.5">
				<Link
					href={{ pathname: "/imtihonlar/korish", query: { id: exam.id } }}
					className="font-semibold hover:text-accent hover:underline"
				>
					{displayName(exam.user)}
				</Link>
				<div className="mt-0.5 font-mono text-[12px] text-fg-muted">@{exam.user.username}</div>
			</td>
			<td className="px-4 py-2.5">
				<Badge tone={status.tone} size="sm">
					{status.label}
				</Badge>
			</td>
			<td className="px-4 py-2.5 text-right font-mono">
				<span className="font-semibold">{exam.solved}</span>
				<span className="text-fg-muted">/{exam.problem_count}</span>
			</td>
			<td className="px-4 py-2.5 text-right text-fg-secondary">
				{spent === null ? "—" : formatDuration(spent)}
			</td>
			<Mark value={exam.paste_count} />
			<Mark value={exam.leave_count} />
			<td className="px-4 py-2.5 font-mono text-[12.5px] whitespace-nowrap">
				{exam.certificate?.number ?? <span className="text-fg-subtle">—</span>}
			</td>
			<td className="px-4 py-2.5 text-fg-muted">{formatDateTime(exam.started_at)}</td>
		</tr>
	);
}

function Mark({ value }: { value: number }) {
	return (
		<td
			className={cn(
				"px-4 py-2.5 text-right font-mono",
				value > 0 ? "font-semibold text-warning" : "text-fg-subtle",
			)}
		>
			{value}
		</td>
	);
}

function Th({ children, className }: { children: string; className?: string }) {
	return (
		<th className={cn("px-4 py-2.5 text-[11px] font-bold tracking-wide text-fg-subtle", className)}>
			{children}
		</th>
	);
}
