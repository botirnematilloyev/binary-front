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
import { reviewsApi } from "@binary/api";
import { useSession, withFreshToken } from "@binary/session";

/**
 * `unavailable` — xulosa olinmadi (tarmoq uzilgan yoki backend hali
 * yangilanmagan). Bunda tugmalar chizilmaydi va muharrir odatdagidek
 * ishlaydi: charxlash yo'qligi masala yechishga xalaqit bermasligi kerak.
 */
type Status = "loading" | "ready" | "unavailable";

interface ReviewState {
	status: Status;
	/** Ro'yxatda turgan, tugamagan masalalar. */
	active: ReadonlySet<number>;
	/** Muddati kelgan masala → muddat (Unix sekund). */
	due: ReadonlyMap<number, number>;
	/** Shu tashrifda yechilganlar — serverdagi "yechilgan" ro'yxati eskirgan bo'lishi mumkin. */
	justSolved: ReadonlySet<number>;
	add: (slug: string) => Promise<void>;
	remove: (slug: string) => Promise<void>;
	/** Yechim qabul qilingach: server bosqichni oshirgan bo'lishi mumkin. */
	recordAccepted: (problemId: number) => void;
}

const EMPTY = {
	active: new Set<number>() as ReadonlySet<number>,
	due: new Map<number, number>() as ReadonlyMap<number, number>,
};

const ReviewContext = createContext<ReviewState>({
	status: "unavailable",
	...EMPTY,
	justSolved: new Set(),
	add: async () => {},
	remove: async () => {},
	recordAccepted: () => {},
});

export function useReviews() {
	return useContext(ReviewContext);
}

/** Muharrir kod tiklash uchun shu javobni kutadi, ya'ni kutish cheklangan. */
const LOAD_TIMEOUT_MS = 3_000;
/** Ochiq qolgan tab: yarim tundan keyin yangi vazifalar ko'rinsin. */
const STALE_MS = 5 * 60_000;

/**
 * Ildiz layout'da turadi: sonni sarlavha, belgini katalog, muddatni esa
 * muharrir o'qiydi — bitta so'rov uchalasiga yetadi.
 */
export function ReviewProvider({ children }: { children: ReactNode }) {
	const { status: sessionStatus, user } = useSession();
	const userId = sessionStatus === "authenticated" ? (user?.id ?? null) : null;

	const [status, setStatus] = useState<Status>("loading");
	const [data, setData] = useState(EMPTY);
	const [justSolved, setJustSolved] = useState<ReadonlySet<number>>(new Set());

	// Akkaunt almashsa yoki yangiroq so'rov ketgan bo'lsa, kech kelgan
	// javob tashlab yuboriladi.
	const generation = useRef(0);
	const loadedAt = useRef(0);

	const refresh = useCallback(async () => {
		const mine = ++generation.current;
		try {
			const summary = await withFreshToken((token) => reviewsApi.getReviewSummary({ token }));
			if (mine !== generation.current) return;
			loadedAt.current = Date.now();
			setData({
				active: new Set(summary.problem_ids),
				due: new Map(summary.due.map((item) => [item.problem_id, item.due_at])),
			});
			setStatus("ready");
		} catch {
			if (mine !== generation.current) return;
			// Avval olingan ma'lumot bo'lsa, u bilan davom etamiz.
			setStatus((current) => (current === "ready" ? current : "unavailable"));
		}
	}, []);

	useEffect(() => {
		generation.current++;
		loadedAt.current = 0;
		setData(EMPTY);
		setJustSolved(new Set());
		setStatus("loading");
		if (userId === null) return;

		void refresh();
		const timer = setTimeout(
			() => setStatus((current) => (current === "loading" ? "unavailable" : current)),
			LOAD_TIMEOUT_MS,
		);

		const onVisible = () => {
			if (document.visibilityState !== "visible") return;
			if (Date.now() - loadedAt.current > STALE_MS) void refresh();
		};
		document.addEventListener("visibilitychange", onVisible);
		return () => {
			clearTimeout(timer);
			document.removeEventListener("visibilitychange", onVisible);
		};
	}, [refresh, userId]);

	const add = useCallback(
		async (slug: string) => {
			await withFreshToken((token) => reviewsApi.addReview(slug, { token }));
			await refresh();
		},
		[refresh],
	);

	const remove = useCallback(
		async (slug: string) => {
			await withFreshToken((token) => reviewsApi.removeReview(slug, { token }));
			await refresh();
		},
		[refresh],
	);

	const recordAccepted = useCallback(
		(problemId: number) => {
			setJustSolved((current) => new Set(current).add(problemId));
			void refresh();
		},
		[refresh],
	);

	const value = useMemo(
		() => ({ status, ...data, justSolved, add, remove, recordAccepted }),
		[status, data, justSolved, add, remove, recordAccepted],
	);

	return <ReviewContext.Provider value={value}>{children}</ReviewContext.Provider>;
}
