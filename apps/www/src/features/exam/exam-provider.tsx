"use client";

import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useRef,
	useState,
	type ReactNode,
} from "react";
import { useLocale } from "next-intl";
import { examsApi, type ExamDto } from "@binary/api";
import { useSession, withFreshToken } from "@binary/session";
import { apiLangOf, type Locale } from "@/shared/i18n/locales";
import type { SyncedExam } from "./clock";

/**
 * `unavailable` — holat olinmadi (tarmoq uzilgan yoki backend hali
 * yangilanmagan). Oddiy sahifalar odatdagidek ishlaydi: server imtihon
 * paytida ularni baribir o'zi yopadi.
 */
type Status = "loading" | "ready" | "unavailable";

interface ExamState {
	status: Status;
	/** Ketayotgan imtihon; vaqti tugasa `null`. */
	exam: ExamDto | null;
	synced: SyncedExam | null;
	refresh: () => Promise<void>;
	/** Boshlash va yakunlash javobi — qayta so'ramaslik uchun. */
	accept: (exam: ExamDto) => void;
}

const ExamContext = createContext<ExamState>({
	status: "unavailable",
	exam: null,
	synced: null,
	refresh: async () => {},
	accept: () => {},
});

export function useExam() {
	return useContext(ExamContext);
}

/** Muharrir shu javobni kutadi, ya'ni kutish cheklangan. */
const LOAD_TIMEOUT_MS = 3_000;
/** Boshqa tablar shu kalit o'zgarganini eshitib, holatni yangilaydi. */
const CHANGED_KEY = "binary.exam.changed";

function announce() {
	try {
		window.localStorage.setItem(CHANGED_KEY, String(Date.now()));
	} catch {
		// Xususiy rejim: boshqa tab ochilganda o'zi yangilanadi.
	}
}

export function ExamProvider({ children }: { children: ReactNode }) {
	const { status: sessionStatus, user } = useSession();
	const userId = sessionStatus === "authenticated" ? (user?.id ?? null) : null;
	const lang = apiLangOf(useLocale() as Locale);

	const [status, setStatus] = useState<Status>("loading");
	const [synced, setSynced] = useState<SyncedExam | null>(null);
	const generation = useRef(0);

	const apply = useCallback((exam: ExamDto | null) => {
		setSynced(exam?.status === "active" ? { exam, at: performance.now() } : null);
		setStatus("ready");
	}, []);

	const refresh = useCallback(async () => {
		const mine = ++generation.current;
		try {
			const { exam } = await withFreshToken((token) => examsApi.getCurrentExam(lang, { token }));
			if (mine === generation.current) apply(exam);
		} catch {
			if (mine !== generation.current) return;
			setStatus((current) => (current === "ready" ? current : "unavailable"));
		}
	}, [apply, lang]);

	const accept = useCallback(
		(exam: ExamDto) => {
			generation.current++;
			apply(exam);
			announce();
		},
		[apply],
	);

	useEffect(() => {
		generation.current++;
		setSynced(null);
		if (userId === null) {
			setStatus(sessionStatus === "anonymous" ? "ready" : "loading");
			return;
		}
		setStatus("loading");
		void refresh();

		const timer = setTimeout(
			() => setStatus((current) => (current === "loading" ? "unavailable" : current)),
			LOAD_TIMEOUT_MS,
		);
		const onStorage = (event: StorageEvent) => {
			if (event.key === CHANGED_KEY) void refresh();
		};
		window.addEventListener("storage", onStorage);
		return () => {
			clearTimeout(timer);
			window.removeEventListener("storage", onStorage);
		};
	}, [refresh, sessionStatus, userId]);

	const examId = synced?.exam.id ?? null;

	// Tabdan chiqishlar sanaladi. Faqat belgi: hech qanday jazo yo'q.
	// Qaytganda yuboriladi — sahifani yangilash chiqish emas.
	useEffect(() => {
		if (examId === null) return;
		let left = false;
		const onVisibility = () => {
			if (document.visibilityState === "hidden") {
				left = true;
				return;
			}
			if (left) {
				left = false;
				withFreshToken((token) => examsApi.addExamEvent(examId, "leave", { token })).catch(() => {});
			}
			// Kompyuter uyquda bo'lgan bo'lishi mumkin — soat serverdan olinadi.
			void refresh();
		};
		document.addEventListener("visibilitychange", onVisibility);
		return () => document.removeEventListener("visibilitychange", onVisibility);
	}, [examId, refresh]);

	// Vaqt tugaganda imtihon hamma joyda birdaniga yopiladi.
	useEffect(() => {
		if (synced === null) return;
		const { exam } = synced;
		const timer = setTimeout(
			() => setSynced((current) => (current?.exam.id === exam.id ? null : current)),
			(exam.deadline_at - exam.server_now) * 1000 - (performance.now() - synced.at),
		);
		return () => clearTimeout(timer);
	}, [synced]);

	const value = useMemo(
		() => ({ status, exam: synced?.exam ?? null, synced, refresh, accept }),
		[accept, refresh, status, synced],
	);
	return <ExamContext.Provider value={value}>{children}</ExamContext.Provider>;
}
