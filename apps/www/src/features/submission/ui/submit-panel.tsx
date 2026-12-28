"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { submissionsApi, type LanguageDto } from "@binary/api";
import { Button, Panel } from "@binary/ui";
import { useSession, withFreshToken } from "@binary/session";
import { ActiveExamNotice, useExam } from "@/features/exam";
import { ReviewAfterAccept, useReviews } from "@/features/review";
import { markLocalDraftSynced, readLocalDrafts } from "../local-drafts";
import { readPreferredLanguage, savePreferredLanguage } from "../preferred-language";
import {
	chooseRestore,
	resolveDraft,
	useDraftAutosave,
	type ResolvedDraft,
	type RestoreChoice,
} from "../use-draft-autosave";
import { useSubmission } from "../use-submission";
import { AcceptedBurst } from "./accepted-burst";
import { CodeEditor } from "./code-editor";
import { CustomCases } from "./custom-cases";
import { SubmissionHistory } from "./submission-history";
import { TestProgress } from "./test-progress";
import { VerdictCard } from "./verdict-card";

/** Backenddagi `MaxCustomInputBytes` bilan bir xil — UMUMIY hajm. */
const MAX_CUSTOM_INPUT = 16 * 1024;

/*
 * Muharrir ostidagi uchta bo'lim.
 *
 * Ilgari ular uchta xil boshqaruv edi: "O'z kirishim bilan" belgisi,
 * verdikt kartasi (o'z-o'zidan paydo bo'ladigan) va "Yuborishlaringiz"
 * ochiluvchi bloki. Uchtasi uch xil ishlar, ekranda esa bir-birining
 * ostiga tushib, panelni cho'zib yuborardi.
 *
 * Bitta tab qatori ularni tenglashtiradi va panel balandligini
 * BARQAROR qiladi — bu `sticky` ustun uchun muhim: ichkarida nima
 * bo'lishidan qat'i nazar, panel ekrandan baland bo'lib qolmaydi.
 */
type Tab = "tests" | "result" | "history";

/**
 * Yechim yozish paneli — masala sahifasining o'ng ustuni.
 *
 * Shart chapda qoladi va o'z holicha aylanadi, panel esa yopishib turadi.
 * Shu tufayli shartga qarab turib kod yozish mumkin.
 *
 * Ikkita amal bor va ular ATAYLAB ajratilgan:
 *   — "Sinab ko'rish" natijani tarixga yozmaydi va faqat namunalarda
 *     (yoki foydalanuvchi kirishida) ishlaydi;
 *   — "Yuborish" esa yakuniy urinish, hamma testlar bo'yicha.
 */
export function SubmitPanel({
	slug,
	problemId,
	languages,
	samples,
	testCount,
	exam,
}: {
	slug: string;
	problemId: number;
	languages: LanguageDto[];
	/**
	 * Namunali testlar — "Testlar" tab'ida ko'rsatiladi.
	 *
	 * Ular sahifada allaqachon bor (shart ostida), lekin bu yerda ham
	 * kerak: foydalanuvchi kod yozayotganda qaysi kirish bilan
	 * ishlatayotganini KO'RIB turishi kerak, tepaga aylantirmasdan.
	 */
	samples: { input: string; expected_output: string }[];
	/** Jami testlar soni — tekshiruv holatini ko'rsatish uchun. */
	testCount: number;
	/**
	 * Imtihon rejimi: kod shu imtihonga yuboriladi, eski yechim va
	 * qoralamalar tiklanmaydi, tashqaridan nusxa qo'yib bo'lmaydi.
	 */
	exam?: { id: number; startedAt: number; onBlockedPaste: () => void; onJudged: () => void };
}) {
	const t = useTranslations("submission");
	const tReview = useTranslations("review");
	const format = useFormatter();
	const { status: sessionStatus, user } = useSession();
	const examId = exam?.id;
	const target = useMemo(
		() => (examId === undefined ? slug : { slug, examId }),
		[examId, slug],
	);
	const scope = examId === undefined ? problemId : (`exam${examId}-${problemId}` as const);
	const { state, submit, run } = useSubmission(target);
	const autosave = useDraftAutosave({ target, scope, userId: user?.id ?? null });

	// Imtihon ketayotganda oddiy masala sahifasida muharrir o'rniga eslatma
	// chiqadi: brauzerda saqlangan eski kod ko'rinib qolmasin.
	const currentExam = useExam();
	const { refresh: refreshExam } = currentExam;
	const examReady = examId !== undefined || currentExam.status !== "loading";
	const lockedByExam = examId === undefined && currentExam.exam !== null;

	const [language, setLanguage] = useState(languages[0]?.code ?? "");
	const [code, setCode] = useState("");
	const [useCustom, setUseCustom] = useState(false);
	const [tab, setTab] = useState<Tab>("tests");
	// Kamida bitta holat har doim bor — bo'sh ro'yxatni backend rad etadi
	// va foydalanuvchiga "avval holat qo'shing" deyish ortiqcha qadam.
	const [cases, setCases] = useState<string[]>([""]);
	const [activeCase, setActiveCase] = useState(0);
	const [localError, setLocalError] = useState<string | null>(null);

	/*
	 * Foydalanuvchi muharrirga tekkanmi.
	 *
	 * Oxirgi yechim tarmoqdan keladi, ya'ni u sahifa ochilgandan bir
	 * lahza KEYIN yetib boradi. Shu oraliqda odam yozishni boshlagan
	 * bo'lishi mumkin — o'shanda yozganini eski kod bilan bosib o'tish
	 * eng yomon xato bo'lardi. `state` emas, `ref`: uni o'qiydigan
	 * joyning qayta render bo'lishi shart emas.
	 */
	const touched = useRef(false);
	const [restored, setRestored] = useState<{ at: number; source: "draft" | "submission" } | null>(
		null,
	);

	/*
	 * Charxlash: muddati kelgan masalada eski kod muharrirga TUSHMAYDI —
	 * aks holda takrorlash "Yuborish" ni bosishga aylanib qolardi.
	 *
	 * Muddat sahifa ochilganda bir marta eslab qolinadi (Unix ms): yechim
	 * qabul qilingach masala navbatdan chiqadi, lekin ochiq turgan
	 * muharrirning holati o'zgarmasligi kerak. Shu vaqtdan KEYIN yozilgan
	 * kod esa odatdagidek tiklanadi — u shu takrorning o'zi.
	 */
	const reviews = useReviews();
	const { recordAccepted } = reviews;
	const reviewsLoaded = reviews.status !== "loading";
	const reviewSince = useRef<number | null>(null);
	const [oldCode, setOldCode] = useState<RestoreChoice | null>(null);

	// Yakuniy verdikt kelganda tarixni qayta yuklash uchun hisoblagich.
	const [historyKey, setHistoryKey] = useState(0);
	// Bir xil yechim uchun ikki marta ortmasligi kerak: `state` obyekti
	// polling davomida bir necha marta yangilanadi.
	const lastFinalId = useRef<number | null>(null);
	const onJudged = useRef(exam?.onJudged);
	useEffect(() => {
		onJudged.current = exam?.onJudged;
	}, [exam?.onJudged]);
	const lastCelebratedId = useRef<number | null>(null);
	const [acceptedBurstId, setAcceptedBurstId] = useState<number | null>(null);

	/*
	 * Oldingi masalada tanlangan til.
	 *
	 * `useState` boshlang'ich qiymatida emas, effektda o'qiladi: sahifa
	 * serverda chiziladi va `localStorage` u yerda yo'q — boshlang'ich
	 * qiymat farq qilsa, hydration xatosi bo'lardi.
	 *
	 * Shu masaladagi oxirgi yechim tiklansa (pastdagi effekt), uning tili
	 * ustun bo'ladi: kod aynan o'sha tilda yozilgan. U tarmoqdan keladi,
	 * ya'ni bu effektdan KEYIN ishlaydi va tanlovni o'zi almashtiradi.
	 */
	const preferenceApplied = useRef(false);
	useEffect(() => {
		// Bir marta: keyingi renderlarda tiklangan yechim tilini bosib ketmasin.
		if (preferenceApplied.current) return;
		preferenceApplied.current = true;
		const saved = readPreferredLanguage();
		if (saved !== null && languages.some((item) => item.code === saved)) {
			setLanguage(saved);
		}
	}, [languages]);

	useEffect(() => {
		// FAQAT haqiqiy yuborish tarixni o'zgartiradi — sinovlar u yerda
		// ko'rinmaydi, ya'ni qayta yuklash ham keraksiz so'rov bo'lardi.
		if (state.phase !== "final" || state.kind !== "submit") return;
		if (lastFinalId.current === state.submission.id) return;
		lastFinalId.current = state.submission.id;
		setHistoryKey((n) => n + 1);
		onJudged.current?.();
	}, [state]);

	// Imtihon boshqa tabda boshlangan yoki vaqti tugagan: holat yangilansin.
	useEffect(() => {
		if (state.phase !== "error") return;
		if (state.code === "examInProgress" || state.code === "examOver") void refreshExam();
	}, [refreshExam, state]);

	useEffect(() => {
		if (state.phase !== "final" || state.kind !== "submit") return;
		if (state.submission.verdict !== "accepted") return;
		if (lastCelebratedId.current === state.submission.id) return;
		lastCelebratedId.current = state.submission.id;
		setAcceptedBurstId(state.submission.id);
		recordAccepted(problemId);
	}, [problemId, recordAccepted, state]);

	/*
	 * Natija kelganda kerakli tab O'ZI ochiladi.
	 *
	 * O'z kirishi bilan ishlangan run "Testlar" da qoladi: chiqish har
	 * holatning yonida ko'rsatiladi va ularni ko'z bilan moslashtirish
	 * shart emas. Qolgan hamma narsa "Natija" ga o'tadi — aks holda
	 * foydalanuvchi tugmani bosib, hech narsa o'zgarmaganini ko'rardi.
	 */
	useEffect(() => {
		if (state.phase !== "watching" && state.phase !== "final" && state.phase !== "timeout") {
			return;
		}
		setTab(state.kind === "runCustom" ? "tests" : "result");
	}, [state]);

	/*
	 * Sahifa ochilganda muharrirga eng yangi kod tiklanadi.
	 *
	 * Uch manba: brauzerdagi qoralama (refresh'dan keyin darhol bor),
	 * serverdagi qoralama (boshqa qurilma) va oxirgi yuborilgan yechim
	 * (autosave'dan oldingi tarix). Qaysi biri g'olib — `chooseRestore`.
	 *
	 * Brauzerdagi qoralama tarmoqni KUTMASDAN qo'yiladi: refresh'dan
	 * keyin kod bir lahza ham yo'qolib qolmasin. Server javobi kelgach,
	 * u yangiroq narsa topsa almashtiradi — agar odam hali yozishni
	 * boshlamagan bo'lsa.
	 *
	 * Til ham tiklanadi: Python kodini C++ muharririda ochish uni
	 * darrov "ishlamaydigan" qilib ko'rsatardi.
	 */
	const userId = user?.id ?? null;
	useEffect(() => {
		if (sessionStatus !== "authenticated" || userId === null || !reviewsLoaded) return;
		if (!examReady || lockedByExam) return;

		const dueAt = reviews.due.get(problemId);
		if (examId === undefined && dueAt !== undefined) reviewSince.current ??= dueAt * 1000;

		let cancelled = false;

		const local = readLocalDrafts(userId, scope);
		const localOnly = new Map<string, ResolvedDraft>();
		for (const [code, draft] of local) {
			if (!languages.some((item) => item.code === code)) continue;
			const resolved = resolveDraft(draft, undefined);
			if (resolved !== null) localOnly.set(code, resolved);
		}

		let shown: string | null = null;
		const apply = (choice: ReturnType<typeof chooseRestore>) => {
			if (choice === null || touched.current) return;
			if (shown === choice.code) return;
			shown = choice.code;
			setLanguage(choice.language);
			if (reviewSince.current !== null && choice.at < reviewSince.current) {
				setOldCode(choice);
				return;
			}
			setOldCode(null);
			setCode(choice.code);
			setRestored({ at: choice.at, source: choice.source });
		};
		apply(chooseRestore(localOnly, null));

		/*
		 * Ikkala so'rov parallel; biri yiqilsa ikkinchisi baribir
		 * ishlatiladi. Qoralama endpointi yo'q bo'lsa (backend hali
		 * yangilanmagan) ham sahifa avvalgidek oxirgi yechimni tiklaydi.
		 */
		const draftsRequest = withFreshToken((token) => submissionsApi.listDrafts(target, { token }));
		// Imtihonda oxirgi yechim so'ralmaydi: ro'yxatning boshida eskisi turadi.
		const lastRequest = examId !== undefined ? Promise.resolve(null) : withFreshToken(async (token) => {
			const list = await submissionsApi.listSubmissions({ problemId, perPage: 1 }, { token });
			const last = list.submissions[0];
			if (last === undefined) return null;
			return submissionsApi.getSubmission(last.id, { token });
		});

		void Promise.allSettled([draftsRequest, lastRequest]).then(([draftsResult, lastResult]) => {
			if (cancelled) return;

			const server = draftsResult.status === "fulfilled" ? draftsResult.value.drafts : [];
			autosave.rememberServer(server);

			const resolved = new Map<string, ResolvedDraft>();
			const codes = new Set([...local.keys(), ...server.map((draft) => draft.language.code)]);
			for (const code of codes) {
				if (!languages.some((item) => item.code === code)) continue;
				const remote = server.find((draft) => draft.language.code === code);
				const stored = local.get(code);
				// Yopilishda `keepalive` bilan yetib borgan, lekin javobini
				// sahifa ko'rmay qolgan kod: serverda bor, belgisi yo'q.
				if (stored && !stored.synced && remote?.source_code === stored.code) {
					markLocalDraftSynced(userId, scope, code, stored.code, remote.updated_at);
				}
				const draft = resolveDraft(
					local.get(code) ?? null,
					remote ? { code: remote.source_code, at: remote.updated_at } : undefined,
				);
				if (draft === null) continue;
				resolved.set(code, draft);
				// Brauzerda qolib ketgan (yopilishda yetib bormagan) kod serverga.
				if (draft.needsPush && draftsResult.status === "fulfilled") autosave.push(code, draft.code);
			}

			const detail = lastResult.status === "fulfilled" ? lastResult.value : null;
			apply(
				chooseRestore(
					resolved,
					detail?.source_code
						? {
								language: detail.language.code,
								code: detail.source_code,
								createdAt: detail.created_at,
							}
						: null,
				),
			);
		});

		return () => {
			cancelled = true;
		};
		// `autosave` metodlari barqaror; `languages` server props'dan keladi.
		// `reviews.due` ataylab yo'q: u yechimdan keyin yangilanadi, kod esa
		// faqat sahifa ochilganda tiklanadi.
	}, [examId, examReady, lockedByExam, problemId, reviewsLoaded, scope, sessionStatus, target, userId]);

	const busy = state.phase === "submitting" || state.phase === "watching";

	const errorMessage = localError ?? (state.phase === "error" ? t(state.code) : null);

	function validate(): boolean {
		if (code.trim() === "") {
			setLocalError(t("emptyCode"));
			return false;
		}
		// Kirish hajmi mijoz tomonda tekshiriladi: server ham tekshiradi,
		// lekin u kod va kirish uchun BIR XIL 413 qaytaradi va ularni
		// ajratib bo'lmaydi. Bu yerda tekshirsak xabar aniq bo'ladi.
		// Chegara UMUMIY hajmga — backenddagi qoida bilan bir xil.
		if (useCustom) {
			const total = cases.reduce((sum, item) => sum + item.length, 0);
			if (total > MAX_CUSTOM_INPUT) {
				setLocalError(t("inputTooLarge"));
				return false;
			}
		}
		setLocalError(null);
		return true;
	}

	const customInputPlaceholder = samples[0]?.input?.trim()
		? samples[0].input
		: undefined;

	if (sessionStatus === "anonymous") {
		return (
			<Panel className="px-5 py-6">
				<p className="text-fg-secondary">{t("loginRequired")}</p>
				<a
					href={`/kirish?next=${encodeURIComponent(`/masalalar/${slug}`)}`}
					className="mt-3 inline-flex rounded-control bg-fg px-4 py-2 text-sm font-semibold text-fg-inverted transition-colors hover:bg-accent"
				>
					{t("loginCta")}
				</a>
			</Panel>
		);
	}

	if (lockedByExam && currentExam.exam !== null) return <ActiveExamNotice exam={currentExam.exam} />;

	return (
		<section className="flex flex-col gap-3">
			{acceptedBurstId !== null && (
				<AcceptedBurst onDone={() => setAcceptedBurstId(null)} />
			)}

			<div className="flex items-center gap-3">
				<h2 className="text-lg font-bold">{t("title")}</h2>
				<select
					value={language}
					onChange={(event) => {
						const next = event.target.value;
						/*
						 * Har til o'z qoralamasiga ega: avvalgi tildagi kod
						 * darhol saqlanadi, yangi tilda qoralama bo'lsa u
						 * ochiladi. Bo'lmasa muharrirdagi kod qoladi — odam
						 * uni boshqa tilga ko'chirmoqchi bo'lishi mumkin.
						 */
						autosave.flush();
						const draft = autosave.draftFor(next);
						const isOld =
							draft !== null && reviewSince.current !== null && draft.at < reviewSince.current;
						if (draft !== null && draft.code !== "" && !isOld) setCode(draft.code);
						setLanguage(next);
						// Faqat qo'lda tanlov eslab qolinadi: tarixdan tiklangan
						// yechimning tili — bu bir martalik holat, odamning tanlovi emas.
						savePreferredLanguage(event.target.value);
					}}
					aria-label={t("language")}
					className="ml-auto rounded-control border border-border-strong bg-surface px-2.5 py-1.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
				>
					{languages.map((item) => (
						<option key={item.code} value={item.code}>
							{item.name} {item.version}
						</option>
					))}
				</select>
			</div>

			{/* Balandlik qat'iy: panel yopishib turadi, ya'ni u ekrandan
			    balandroq bo'lsa `sticky` ishlamay qoladi. */}
			<div className="h-[420px]">
				<CodeEditor
					value={code}
					onChange={(next) => {
						touched.current = true;
						setCode(next);
						autosave.schedule(language, next);
					}}
					language={language}
					disabled={busy}
					{...(exam ? { onBlockedPaste: exam.onBlockedPaste } : {})}
				/>
			</div>

			{/*
			 * Kod qayerdan kelganini aytadigan qator.
			 *
			 * Usiz foydalanuvchi bo'sh kutgan joyda kod ko'rib, uni kim
			 * yozganini o'ylab qolardi. Yozishni boshlagach yo'qoladi —
			 * o'shanda bu ma'lumot eskiradi.
			 */}
			<div className="flex min-h-[18px] items-center gap-3 text-[12.5px] text-fg-muted">
				{oldCode !== null && (
					<p>
						<button
							type="button"
							onClick={() => {
								if (touched.current && code.trim() !== "" && !window.confirm(t("overwriteCode"))) {
									return;
								}
								setCode(oldCode.code);
								setLanguage(oldCode.language);
								setOldCode(null);
							}}
							className="cursor-pointer font-semibold text-accent hover:text-accent-hover"
						>
							{tReview("showOld")}
						</button>
					</p>
				)}
				{restored !== null && !touched.current && (
					<p>
						{t(restored.source === "draft" ? "restoredDraft" : "restoredFrom", {
							date: format.dateTime(new Date(restored.at), {
								day: "2-digit",
								month: "2-digit",
								hour: "2-digit",
								minute: "2-digit",
							}),
						})}
					</p>
				)}
				{/*
				 * Saqlanganini ko'rsatish — faqat odam yozgandan keyin:
				 * tiklangan kod allaqachon saqlangan, va "Saqlandi" uni
				 * hech narsa qilmasdan ko'rsatsa chalg'itardi.
				 */}
				{autosave.status !== "idle" && (
					<p
						className={`ml-auto ${autosave.status === "failed" ? "text-danger" : ""}`}
						aria-live="polite"
					>
						{t(
							autosave.status === "saved"
								? "autosaveSaved"
								: autosave.status === "localOnly"
									? "autosaveLocalOnly"
									: "autosaveFailed",
						)}
					</p>
				)}
			</div>

			{errorMessage && (
				<p role="alert" className="text-sm text-danger">
					{errorMessage}
				</p>
			)}

			{/* ── Tab qatori: chapda bo'limlar, o'ngda amallar ── */}
			<div className="flex flex-wrap items-center gap-2 border-b border-border-default">
				<div className="flex">
					<TabButton active={tab === "tests"} onClick={() => setTab("tests")}>
						{t("tabTests")}
					</TabButton>
					<TabButton active={tab === "result"} onClick={() => setTab("result")}>
						{t("tabResult")}
					</TabButton>
					<TabButton active={tab === "history"} onClick={() => setTab("history")}>
						{t("tabHistory")}
					</TabButton>
				</div>

				<div className="ml-auto flex items-center gap-2 pb-2">
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={() => {
							// `undefined` va bo'sh SATR farqli: birinchisi
							// "namunalar bo'yicha", ikkinchisi "kirishsiz ishga tushir".
							if (!validate()) return;
							autosave.flush();
							void run(language, code, useCustom ? cases : undefined);
						}}
						disabled={busy}
					>
						{busy && state.phase !== "submitting" ? t("running") : t("run")}
					</Button>

					<Button
						type="button"
						size="sm"
						onClick={() => {
							if (!validate()) return;
							autosave.flush();
							void submit(language, code);
						}}
						disabled={busy}
					>
						{state.phase === "submitting" && state.kind === "submit"
							? t("submitting")
							: t("submit")}
					</Button>
				</div>
			</div>

			{tab === "tests" && (
				<div className="flex flex-col gap-3">
					{/*
					 * Rejim tanlagichi — belgi (checkbox) emas.
					 *
					 * Belgi "yoqilgan/o'chirilgan" deb o'qiladi, bu yerda
					 * esa ikki TENG variant bor: namunalar bo'yicha yoki
					 * o'z kirishi bilan. Segment tugmalari ikkalasini ham
					 * ko'rsatadi, ya'ni foydalanuvchi ikkinchi variant
					 * borligini bilish uchun belgini bosib ko'rishi
					 * shart emas.
					 */}
					<div className="flex gap-1.5">
						<ModeButton active={!useCustom} onClick={() => setUseCustom(false)}>
							{t("modeSamples")}
						</ModeButton>
						<ModeButton active={useCustom} onClick={() => setUseCustom(true)}>
							{t("modeCustom")}
						</ModeButton>
					</div>

					{useCustom ? (
						<CustomCases
							cases={cases}
							onChange={setCases}
							active={activeCase}
							onActiveChange={setActiveCase}
							disabled={busy}
							placeholder={customInputPlaceholder}
							outputs={
								state.phase === "final" && state.kind === "runCustom"
									? state.submission.run_outputs
									: undefined
							}
							failedIndex={
								state.phase === "final" &&
								state.kind === "runCustom" &&
								state.submission.failed_test !== null
									? state.submission.failed_test - 1
									: null
							}
							verdict={
								state.phase === "final" && state.kind === "runCustom"
									? state.submission.verdict
									: null
							}
						/>
					) : samples.length === 0 ? (
						<p className="text-sm text-fg-muted">{t("noSamples")}</p>
					) : (
						/*
						 * Namunalar faqat O'QISH uchun: ular masalaning bir
						 * qismi va tahrirlansa, run natijasi masalaga
						 * aloqasiz bo'lib qolardi. Tahrirlash kerak bo'lsa —
						 * "O'z kirishim" rejimi bor.
						 */
						<ul className="flex flex-col gap-2">
							{samples.map((sample, index) => (
								<li key={index} className="rounded-control border border-border-default p-3">
									<p className="text-[11px] font-bold tracking-wide text-fg-subtle">
										{t("sampleNumber", { number: index + 1 })}
									</p>
									<div className="mt-2 grid gap-2 sm:grid-cols-2">
										<pre className="overflow-x-auto rounded-control bg-surface-subtle p-2 font-mono text-[12.5px]">
											{sample.input}
										</pre>
										<pre className="overflow-x-auto rounded-control bg-surface-subtle p-2 font-mono text-[12.5px]">
											{sample.expected_output}
										</pre>
									</div>
								</li>
							))}
						</ul>
					)}
				</div>
			)}

			{tab === "result" &&
				((state.phase === "watching" ||
					state.phase === "final" ||
					state.phase === "timeout") &&
				state.kind !== "runCustom" ? (
					<div className="flex flex-col gap-4">
						{/*
						 * Testlar holati verdikt kartasidan TEPADA: odam
						 * avval "qayerda to'xtadi" ni ko'radi, keyin
						 * tafsilotni. Teskarisi bo'lsa, ko'z avval raqamlarga
						 * tushib, keyin yuqoriga qaytishga majbur bo'lardi.
						 *
						 * O'z kirishi bilan ishlangan run bu yerga umuman
						 * tushmaydi: u yerda masalaning testlari ishlamaydi.
						 */}
						<TestProgress
							total={state.kind === "runSamples" ? samples.length : testCount}
							submission={state.submission}
							running={state.phase === "watching"}
						/>
						<VerdictCard
							submission={state.submission}
							stillJudging={state.phase === "timeout"}
							scopeLabel={
								state.kind === "runSamples"
									? t("sampleRunScope")
									: t("submitRunScope")
							}
						/>
						{exam === undefined &&
							state.phase === "final" &&
							state.kind === "submit" &&
							state.submission.verdict === "accepted" && (
								<ReviewAfterAccept
									problemId={problemId}
									slug={slug}
									wasDue={reviewSince.current !== null}
								/>
							)}
					</div>
				) : (
					// Bo'sh tab ham xabar berishi kerak: "hech narsa yo'q"
					// bilan "yuklanmadi" ni foydalanuvchi farqlay olsin.
					<p className="text-sm text-fg-muted">{t("noResult")}</p>
				))}

			{tab === "history" && (
				<SubmissionHistory
					problemId={problemId}
					reloadKey={historyKey}
					{...(exam ? { since: exam.startedAt } : {})}
					onLoadCode={(next, languageCode) => {
						/*
						 * Yozib turgan kodni SO'RAMASDAN bosib o'tmaymiz.
						 * Tiklangan kod (`touched === false`) boshqa gap:
						 * uni foydalanuvchi yozmagan, ya'ni yo'qotadigan
						 * narsa yo'q.
						 */
						if (touched.current && code.trim() !== "" && !window.confirm(t("overwriteCode"))) {
							return;
						}

						touched.current = true;
						setCode(next);
						setLanguage(languageCode);
						setRestored(null);
						autosave.schedule(languageCode, next);
					}}
				/>
			)}

		</section>
	);
}

function TabButton({
	active,
	onClick,
	children,
}: {
	active: boolean;
	onClick: () => void;
	children: string;
}) {
	return (
		<button
			type="button"
			onClick={onClick}
			aria-pressed={active}
			className={`-mb-px cursor-pointer border-b-2 px-3.5 py-2 text-sm font-semibold transition-colors ${
				active ? "border-fg text-fg" : "border-transparent text-fg-muted hover:text-fg"
			}`}
		>
			{children}
		</button>
	);
}

function ModeButton({
	active,
	onClick,
	children,
}: {
	active: boolean;
	onClick: () => void;
	children: string;
}) {
	return (
		<button
			type="button"
			onClick={onClick}
			aria-pressed={active}
			className={`cursor-pointer rounded-pill px-3 py-1.5 text-[13px] font-semibold transition-colors ${
				active
					? "bg-fg text-fg-inverted"
					: "border border-border-default text-fg-secondary hover:border-border-hover"
			}`}
		>
			{children}
		</button>
	);
}
