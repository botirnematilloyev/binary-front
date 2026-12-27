import { useEffect, useRef, useState } from "react";
import { boardsApi, type BoardDto } from "@binary/api";
import { getFreshAccessTokenSync, SessionExpiredError, withFreshToken } from "@binary/session";
import { useReviews } from "@/features/review";
import { onPageHide } from "@/shared/autosave";
import { BoardSession, type BoardApi } from "./session/board-session";
import { createLocalBoardStore } from "./session/local-boards";

/**
 * Brauzer `keepalive` so'rovlar tanasini jami ~64 KB bilan cheklaydi.
 * Kattaroq chizma oddiy so'rov bo'lib ketadi; yetib bormasa, brauzerda
 * turadi va keyingi ochilishda yuboriladi.
 */
const KEEPALIVE_BYTES = 48 * 1024;

function createBoardApi(slug: string): BoardApi {
	return {
		load: async (signal) => {
			const { board } = await withFreshToken((token) =>
				boardsApi.getBoard(slug, { token, ...(signal ? { signal } : {}) }),
			);
			return board === null ? null : toServerBoard(board);
		},
		save: ({ text, baseRevision, leaving }) => {
			const input = { scene: JSON.parse(text) as unknown, baseRevision };
			if (!leaving) return withFreshToken((token) => boardsApi.saveBoard(slug, input, { token }));

			const token = getFreshAccessTokenSync();
			if (token === null) return Promise.reject(new SessionExpiredError());
			const keepalive = new TextEncoder().encode(text).length <= KEEPALIVE_BYTES;
			return boardsApi.saveBoard(slug, input, { token, keepalive });
		},
		canSaveNow: () => getFreshAccessTokenSync() !== null,
	};
}

function toServerBoard(board: BoardDto) {
	return { text: JSON.stringify(board.scene), revision: board.revision, at: board.updated_at * 1000 };
}

/** Komponent turguncha bitta sessiya. `null` — hali boshlanmagan. */
export function useBoardSession(target: { userId: number; problemId: number; slug: string }) {
	const { userId, problemId, slug } = target;
	const [session, setSession] = useState<BoardSession | null>(null);

	const reviews = useReviews();
	const reviewsLoaded = reviews.status !== "loading";
	// Muddat faqat ochilish paytida kerak: keyin o'zgarsa, ochiq doska
	// qayta yuklanmasin.
	const due = useRef(reviews.due);
	due.current = reviews.due;

	useEffect(() => {
		if (!reviewsLoaded) return;
		const dueAt = due.current.get(problemId);
		const next = new BoardSession(
			createBoardApi(slug),
			createLocalBoardStore(userId, problemId),
			dueAt === undefined ? null : dueAt * 1000,
		);
		setSession(next);
		void next.start();
		const stop = onPageHide(() => next.hide());
		return () => {
			stop();
			next.dispose();
		};
	}, [problemId, reviewsLoaded, slug, userId]);

	return session;
}
