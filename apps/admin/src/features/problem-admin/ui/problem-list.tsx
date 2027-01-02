"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
	adminProblemsApi,
	taxonomyApi,
	type AdminProblemSummaryDto,
	type ProblemStatus,
	type SubjectDto,
	type TopicDto,
} from "@binary/api";
import { withFreshToken } from "@binary/session";
import { Badge, Button, Panel } from "@binary/ui";
import { IconLink, PencilIcon } from "@/shared/ui/icon-button";
import { DIFFICULTIES } from "../model";

const DEFAULT_PER_PAGE = 20;
// Backend 100 dan kattasini baribir 100 ga tushiradi.
const PER_PAGE_OPTIONS = [DEFAULT_PER_PAGE, 50, 100];

type Filter = ProblemStatus | "all";

type State =
	| { phase: "loading" }
	| { phase: "ready"; items: AdminProblemSummaryDto[]; total: number }
	| { phase: "error" };

const FILTERS: { value: Filter; label: string }[] = [
	{ value: "all", label: "Barchasi" },
	{ value: "draft", label: "Qoralama" },
	{ value: "published", label: "Nashr qilingan" },
	{ value: "archived", label: "Arxiv" },
];

/*
 * Holat → rang. To'liq `Record`: backend to'rtinchi holat qo'shsa
 * kompilyatsiyada ko'rinadi.
 *
 * Qoralama KULRANG, nashr qilingan YASHIL: setter bir qarashda qaysi
 * masala hali ko'rinmasligini bilishi kerak — bu paneldagi eng ko'p
 * beriladigan savol.
 */
const STATUS: Record<ProblemStatus, { label: string; tone: "neutral" | "success" | "warning" }> = {
	draft: { label: "Qoralama", tone: "neutral" },
	published: { label: "Nashrda", tone: "success" },
	archived: { label: "Arxiv", tone: "warning" },
};

const DIFFICULTY: Record<"easy" | "medium" | "hard", string> = {
	easy: "Oson",
	medium: "O'rta",
	hard: "Qiyin",
};

const selectClass =
	"h-9 cursor-pointer rounded-control border border-border-default bg-canvas px-2.5 text-sm outline-none transition-colors focus:border-accent";

function localName(name: Record<string, string>): string {
	return name["uz"] ?? Object.values(name)[0] ?? "";
}

type ParamKey = "status" | "subject" | "topic" | "difficulty" | "q" | "page" | "per_page";

/** URL'dagi qiymat qo'lda buzilgan bo'lishi mumkin — musbat butun son bo'lmasa `undefined`. */
function positiveInt(raw: string | null): number | undefined {
	const value = Number(raw);
	return Number.isInteger(value) && value > 0 ? value : undefined;
}

/**
 * Filtrlar URL'da yashaydi, `useState` da emas: tahrirlashdan brauzerning
 * "orqaga" tugmasi bilan qaytganda sahifa va filtr joyida qoladi.
 *
 * `history.replaceState` — Next uni `useSearchParams` bilan sinxronlaydi,
 * `router.replace` dan farqli ravishda ortiqcha RSC so'rovi ketmaydi.
 * Joriy qiymat `location` dan o'qiladi: kechiktirilgan qidiruv boshqa
 * filtrning yangiroq qiymatini bosib ketmasin.
 */
function updateParams(patch: Partial<Record<ParamKey, string | number | undefined>>) {
	const params = new URLSearchParams(window.location.search);
	// Har qanday filtr o'zgarishi birinchi sahifaga qaytaradi.
	params.delete("page");
	for (const [key, value] of Object.entries(patch)) {
		if (value === undefined || value === "") params.delete(key);
		else params.set(key, String(value));
	}
	const search = params.toString();
	window.history.replaceState(null, "", search ? `?${search}` : window.location.pathname);
}

const goToPage = (page: number) => updateParams({ page: page > 1 ? page : undefined });

export function ProblemList() {
	const params = useSearchParams();
	const filter: Filter =
		FILTERS.find((item) => item.value === params.get("status"))?.value ?? "all";
	const subjectId = positiveInt(params.get("subject"));
	const topicId = positiveInt(params.get("topic"));
	const difficulty = DIFFICULTIES.find(
		(item) => item.value === params.get("difficulty"),
	)?.value;
	const search = params.get("q") ?? "";
	const page = positiveInt(params.get("page")) ?? 1;
	const requestedPerPage = positiveInt(params.get("per_page"));
	const perPage =
		PER_PAGE_OPTIONS.find((option) => option === requestedPerPage) ?? DEFAULT_PER_PAGE;
	const filtered =
		filter !== "all" ||
		subjectId !== undefined ||
		topicId !== undefined ||
		difficulty !== undefined ||
		search !== "";

	const [input, setInput] = useState(search);
	const [subjects, setSubjects] = useState<SubjectDto[]>([]);
	const [topics, setTopics] = useState<TopicDto[]>([]);
	const [state, setState] = useState<State>({ phase: "loading" });
	const [attempt, setAttempt] = useState(0);
	const searchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

	// Qidiruv tashqaridan o'zgarsa (menyudagi "Masalalar", "Tozalash")
	// maydon ham ergashadi; yozilayotgan bo'sh joy esa saqlanadi.
	useEffect(() => {
		setInput((current) => (current.trim() === search ? current : search));
	}, [search]);

	useEffect(() => () => clearTimeout(searchTimer.current), []);

	// Har harfda so'rov yubormaslik uchun: 300 ms jimlikdan keyin qidiradi.
	function changeSearch(value: string) {
		setInput(value);
		clearTimeout(searchTimer.current);
		searchTimer.current = setTimeout(() => updateParams({ q: value.trim() }), 300);
	}

	function clearFilters() {
		clearTimeout(searchTimer.current);
		setInput("");
		updateParams({
			status: undefined,
			subject: undefined,
			topic: undefined,
			difficulty: undefined,
			q: undefined,
		});
	}

	// `no-store`: mavzular `/mavzular` da hozirgina tahrirlangan bo'lishi mumkin.
	useEffect(() => {
		let cancelled = false;
		Promise.all([
			taxonomyApi.listSubjects({ cache: "no-store" }),
			taxonomyApi.listTopics(undefined, { cache: "no-store" }),
		])
			.then(([subjectList, topicList]) => {
				if (cancelled) return;
				setSubjects(subjectList.subjects);
				setTopics(topicList.topics);
			})
			.catch(() => {
				/* Ro'yxatning o'zi ishlayveradi, faqat bu ikki filtr bo'sh qoladi. */
			});
		return () => {
			cancelled = true;
		};
	}, []);

	useEffect(() => {
		// Filtr tez almashsa, kechikkan eski javob yangisini bosib ketmasin.
		let cancelled = false;
		setState({ phase: "loading" });
		withFreshToken((token) =>
			adminProblemsApi.list(
				{
					page,
					perPage,
					subjectId,
					topicId,
					difficulty,
					query: search || undefined,
					// `all` — bu backend tushunadigan qiymat EMAS, shuning uchun
					// parametr umuman yuborilmaydi. Backendda admin ro'yxati
					// sukut bo'yicha holat bo'yicha filtrlamaydi.
					status: filter === "all" ? undefined : filter,
				},
				{ token },
			),
		)
			.then((result) => {
				if (cancelled) return;
				const lastPage = Math.max(1, Math.ceil(result.total / perPage));
				// Masala o'chirilgach yoki eski havolada sahifa mavjud bo'lmasligi mumkin.
				if (page > lastPage) goToPage(lastPage);
				else setState({ phase: "ready", items: result.problems, total: result.total });
			})
			.catch(() => {
				if (!cancelled) setState({ phase: "error" });
			});
		return () => {
			cancelled = true;
		};
	}, [page, perPage, subjectId, topicId, difficulty, search, filter, attempt]);

	const retry = useCallback(() => setAttempt((n) => n + 1), []);
	const pages = state.phase === "ready" ? Math.max(1, Math.ceil(state.total / perPage)) : 1;
	const topicGroups = subjects
		.filter((subject) => subjectId === undefined || subject.id === subjectId)
		.map((subject) => ({
			subject,
			topics: topics.filter((topic) => topic.subject_id === subject.id),
		}))
		.filter((group) => group.topics.length > 0);

	return (
		<section>
			<div className="flex flex-wrap items-center gap-2">
				<h1 className="text-[22px] font-bold">Masalalar</h1>
				{state.phase === "ready" && (
					<span className="font-mono text-sm text-fg-muted">{state.total}</span>
				)}

				<Link
					href="/masalalar/yangi"
					className="ml-3 rounded-control bg-fg px-3.5 py-1.5 text-[13px] font-semibold text-fg-inverted transition-colors hover:bg-accent"
				>
					Yangi masala
				</Link>

				<div className="-mx-1 flex w-full gap-1.5 overflow-x-auto px-1 [scrollbar-width:none] sm:mx-0 sm:ml-auto sm:w-auto sm:px-0">
					{FILTERS.map((item) => (
						<button
							key={item.value}
							type="button"
							onClick={() =>
								updateParams({ status: item.value === "all" ? undefined : item.value })
							}
							aria-pressed={filter === item.value}
							className={`shrink-0 cursor-pointer rounded-pill px-3 py-1.5 text-[13px] font-semibold whitespace-nowrap transition-colors ${
								filter === item.value
									? "bg-fg text-fg-inverted"
									: "border border-border-default text-fg-secondary hover:border-border-hover"
							}`}
						>
							{item.label}
						</button>
					))}
				</div>
			</div>

			<div className="mt-4 flex flex-wrap items-center gap-2">
				<input
					type="search"
					value={input}
					onChange={(e) => changeSearch(e.target.value)}
					placeholder="Sarlavha yoki slug"
					aria-label="Masalani qidirish"
					className="h-9 w-full rounded-control border border-border-default bg-canvas px-3 text-sm outline-none transition-colors placeholder:text-fg-subtle focus:border-accent sm:w-[280px]"
				/>
				<select
					value={subjectId ?? ""}
					// Mavzu fanga tegishli: fan almashsa eski mavzu bilan natija doim bo'sh bo'lardi.
					onChange={(e) => updateParams({ subject: e.target.value, topic: undefined })}
					aria-label="Fan bo'yicha"
					className={selectClass}
				>
					<option value="">Barcha fanlar</option>
					{subjects.map((subject) => (
						<option key={subject.id} value={subject.id}>
							{localName(subject.name)}
						</option>
					))}
				</select>
				<select
					value={topicId ?? ""}
					onChange={(e) => updateParams({ topic: e.target.value })}
					aria-label="Mavzu bo'yicha"
					className={`${selectClass} max-w-[260px]`}
				>
					<option value="">Barcha mavzular</option>
					{topicGroups.map((group) => (
						<optgroup key={group.subject.id} label={localName(group.subject.name)}>
							{group.topics.map((topic) => (
								<option key={topic.id} value={topic.id}>
									{localName(topic.name)}
								</option>
							))}
						</optgroup>
					))}
				</select>
				<select
					value={difficulty ?? ""}
					onChange={(e) => updateParams({ difficulty: e.target.value })}
					aria-label="Qiyinlik bo'yicha"
					className={selectClass}
				>
					<option value="">Barcha qiyinliklar</option>
					{DIFFICULTIES.map((item) => (
						<option key={item.value} value={item.value}>
							{item.label}
						</option>
					))}
				</select>
				{filtered && (
					<Button variant="outline" size="sm" onClick={clearFilters}>
						Tozalash
					</Button>
				)}
			</div>

			{state.phase === "loading" && (
				<Panel className="mt-5 h-40 animate-pulse bg-surface-subtle" />
			)}

			{state.phase === "error" && (
				<Panel className="mt-5 px-5 py-6">
					<p className="text-fg-secondary">Ro'yxatni yuklab bo'lmadi.</p>
					<Button variant="outline" size="sm" className="mt-3" onClick={retry}>
						Qayta urinish
					</Button>
				</Panel>
			)}

			{state.phase === "ready" && state.items.length === 0 && (
				<Panel className="mt-5 px-5 py-10 text-center">
					<p className="font-semibold">Masala yo'q</p>
					<p className="mt-1 text-sm text-fg-muted">
						{filtered ? "Bu filtr bo'yicha hech narsa topilmadi." : "Hali masala qo'shilmagan."}
					</p>
				</Panel>
			)}

			{state.phase === "ready" && state.items.length > 0 && (
				<Panel className="mt-5">
					{/* Tor ekranda jadval o'z ichida suriladi — ustunlar bir so'zdan
					    qatorlarga ezilib ketmasligi uchun `min-w`. */}
					<div className="overflow-x-auto">
						<table className="w-full min-w-[720px] border-collapse text-sm">
							<thead>
								<tr className="border-b border-border-default bg-surface-subtle text-left">
									<Th className="w-14">ID</Th>
									<Th>SARLAVHA</Th>
									<Th className="w-40">SLUG</Th>
									<Th className="w-24">QIYINLIK</Th>
									<Th className="w-28">HOLAT</Th>
									<Th className="w-20"> </Th>
								</tr>
							</thead>
							<tbody>
								{state.items.map((problem) => (
									<tr
										key={problem.id}
										className="border-b border-border-default last:border-0 hover:bg-surface-subtle"
									>
										<td className="px-4 py-2.5 font-mono text-[12.5px] text-fg-subtle">
											{problem.id}
										</td>
										<td className="px-4 py-2.5 font-semibold">{problem.title}</td>
										<td className="px-4 py-2.5 font-mono text-[12px] text-fg-muted">
											{problem.slug}
										</td>
										<td className="px-4 py-2.5">{DIFFICULTY[problem.difficulty]}</td>
										<td className="px-4 py-2.5">
											<Badge tone={STATUS[problem.status].tone} size="sm">
												{STATUS[problem.status].label}
											</Badge>
										</td>
										<td className="px-4 py-2.5">
											{/*
											 * BITTA havola. Oldin "Shart" va "Testlar" alohida
											 * edi va setter qaysi birini bosishni o'ylab
											 * turardi — ikkalasi ham bir masalaning ichi.
											 *
											 * Obyekt shakli, satr emas: `typedRoutes` bilan
											 * `pathname` mavjud marshrutlarga tekshiriladi,
											 * query esa erkin qoladi.
											 */}
											<div className="flex justify-end">
												<IconLink
													href={{ pathname: "/masalalar/tahrir", query: { id: problem.id } }}
													label="Tahrirlash"
													icon={<PencilIcon />}
												/>
											</div>
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				</Panel>
			)}

			{state.phase === "ready" && state.items.length > 0 && (
				<div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
					<label className="flex items-center gap-2 text-fg-muted">
						Sahifada
						<select
							value={perPage}
							onChange={(e) => {
								const next = Number(e.target.value);
								updateParams({ per_page: next === DEFAULT_PER_PAGE ? undefined : next });
							}}
							className={selectClass}
						>
							{PER_PAGE_OPTIONS.map((option) => (
								<option key={option} value={option}>
									{option}
								</option>
							))}
						</select>
					</label>

					{pages > 1 && (
						<div className="ml-auto flex items-center gap-3">
							<Button
								variant="outline"
								size="sm"
								disabled={page <= 1}
								onClick={() => goToPage(page - 1)}
							>
								Oldingi
							</Button>
							<span className="font-mono text-fg-muted">
								{page} / {pages}
							</span>
							<Button
								variant="outline"
								size="sm"
								disabled={page >= pages}
								onClick={() => goToPage(page + 1)}
							>
								Keyingi
							</Button>
						</div>
					)}
				</div>
			)}
		</section>
	);
}

function Th({ children, className }: { children: string; className?: string }) {
	return (
		<th
			className={`px-4 py-2.5 text-[11px] font-bold tracking-wide text-fg-subtle ${className ?? ""}`}
		>
			{children}
		</th>
	);
}
