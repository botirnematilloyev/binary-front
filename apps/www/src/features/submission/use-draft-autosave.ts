"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { submissionsApi, type DraftDto, type ProblemTarget } from "@binary/api";
import { getFreshAccessTokenSync, withFreshToken } from "@binary/session";
import { autosaveStatus, isTransient, onPageHide, SaveQueue, type AutosaveStatus } from "@/shared/autosave";
import {
	markLocalDraftSynced,
	readLocalDraft,
	writeLocalDraft,
	type DraftScope,
	type LocalDraft,
} from "./local-drafts";

/*
 * Autosave — ikki qatlam.
 *
 *   1. `localStorage` — har o'zgarishdan ~300 ms keyin. Refresh va
 *      yopilgan tabdan himoya; tarmoq kerak emas.
 *   2. Server — ko'pi bilan har 10 s da bitta so'rov, bittadan ketma-ket.
 *      Boshqa qurilma va tozalangan brauzer uchun.
 *
 * Navbat qoidalari — `SaveQueue` da. Yuk foydalanuvchiga ~6 so'rov/daqiqa
 * bilan chegaralangan: 100k foydalanuvchidan 10k i bir paytda yozsa ham
 * ~1k so'rov/s, har biri asosiy kalit bo'yicha bitta upsert.
 */

const LOCAL_DELAY_MS = 300;
const SERVER_INTERVAL_MS = 10_000;
const SERVER_MIN_DELAY_MS = 2_000;

/**
 * Oxirgi yechim qoralamadan shuncha yangi bo'lsagina ustun keladi.
 *
 * Har yuborishdan oldin qoralama saqlanadi, ya'ni oddiy holatda eng
 * yangi qoralama yuborilgan koddan eski emas. Yechim faqat qoralama
 * saqlanmagan holatda (eski mijoz, saqlash ishlamagan) ustun bo'lishi
 * kerak — chegara esa mijoz va server soatlari farqini yutadi.
 */
const SUBMISSION_MARGIN_MS = 60_000;

interface Pending {
	language: string;
	code: string;
}

/** Bitta tildagi qoralama — qaysi qatlamdan kelgani bilan. */
export interface ResolvedDraft {
	code: string;
	/** Unix millisekund. */
	at: number;
	/** Brauzerda bor, serverda yo'q — serverga yuborish kerak. */
	needsPush: boolean;
}

/** Serverdagi qoralama: kod va vaqti (Unix sekund). */
export interface ServerDraft {
	code: string;
	at: number;
}

/**
 * Bitta til uchun brauzer va server qoralamalaridan qaysi biri to'g'ri.
 *
 * Asosiy holat — soatlarga ISHONMASLIK: brauzerdagi qoralama
 * yuborilmagan bo'lsa va server qoralamasi biz oxirgi ko'rgandan beri
 * o'zgarmagan bo'lsa (`base`), demak boshqa qurilma yozmagan va brauzer
 * yangiroq — mijoz soati qancha orqada bo'lishidan qat'i nazar. Faqat
 * ikkala tomon ham mustaqil o'zgargan bo'lsa vaqt solishtiriladi.
 */
export function resolveDraft(local: LocalDraft | null, server: ServerDraft | undefined): ResolvedDraft | null {
	if (server === undefined) {
		return local === null ? null : { code: local.code, at: local.updatedAt, needsPush: !local.synced };
	}

	const fromServer = { code: server.code, at: server.at * 1000, needsPush: false };
	if (local === null || local.code === server.code) return fromServer;

	if (!local.synced && server.at <= (local.base ?? 0)) {
		return { code: local.code, at: Math.max(local.updatedAt, fromServer.at), needsPush: true };
	}
	return local.updatedAt > fromServer.at
		? { code: local.code, at: local.updatedAt, needsPush: !local.synced }
		: fromServer;
}

export interface RestoreChoice {
	language: string;
	code: string;
	at: number;
	source: "draft" | "submission";
	needsPush: boolean;
}

/** Sahifa ochilganda muharrirga nima tushadi: eng yangi qoralama yoki oxirgi yechim. */
export function chooseRestore(
	drafts: Map<string, ResolvedDraft>,
	last: { language: string; code: string; createdAt: number } | null,
): RestoreChoice | null {
	let best: RestoreChoice | null = null;
	for (const [language, draft] of drafts) {
		if (best === null || draft.at > best.at) {
			best = { language, code: draft.code, at: draft.at, source: "draft", needsPush: draft.needsPush };
		}
	}

	if (last !== null && last.code !== "") {
		const lastAt = last.createdAt * 1000;
		if (best === null || lastAt > best.at + SUBMISSION_MARGIN_MS) {
			return { language: last.language, code: last.code, at: lastAt, source: "submission", needsPush: false };
		}
	}
	return best;
}

export function useDraftAutosave({
	target,
	scope,
	userId,
}: {
	target: ProblemTarget;
	scope: DraftScope;
	userId: number | null;
}) {
	const [status, setStatus] = useState<AutosaveStatus>("idle");

	const localPending = useRef<Pending | null>(null);
	const localTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

	/** Til → serverda turgan kod va uning vaqti (sekund). */
	const serverState = useRef(new Map<string, ServerDraft>());
	const localOk = useRef<boolean | null>(null);
	const serverOk = useRef<boolean | null>(null);

	const refreshStatus = useCallback(() => {
		setStatus(autosaveStatus(localOk.current, serverOk.current));
	}, []);

	const writeLocal = useCallback(() => {
		if (localTimer.current !== null) {
			clearTimeout(localTimer.current);
			localTimer.current = null;
		}
		const pending = localPending.current;
		localPending.current = null;
		if (pending === null || userId === null) return;

		const known = serverState.current.get(pending.language);
		const draft: LocalDraft = {
			code: pending.code,
			updatedAt: Date.now(),
			synced: known?.code === pending.code,
			...(known ? { base: known.at } : {}),
		};
		localOk.current = writeLocalDraft(userId, scope, pending.language, draft);
		refreshStatus();
	}, [scope, refreshStatus, userId]);

	/** Serverga yetib borgan kodni ikkala tomonda belgilash. */
	const recordSaved = useCallback(
		(sent: Pending, at: number) => {
			if (userId === null) return;
			serverState.current.set(sent.language, { code: sent.code, at });
			markLocalDraftSynced(userId, scope, sent.language, sent.code, at);
		},
		[scope, userId],
	);

	// Navbat masalaga bog'langan: kutib qolgan kod boshqa masalaga ketmasin.
	const queue = useMemo(
		() =>
			new SaveQueue<Pending>({
				minDelayMs: SERVER_MIN_DELAY_MS,
				intervalMs: SERVER_INTERVAL_MS,
				isSaved: ({ language, code }) => serverState.current.get(language)?.code === code,
				shouldRetry: isTransient,
				send: async (pending) => {
					try {
						const saved = await withFreshToken((token) =>
							submissionsApi.saveDraft(
								target,
								{ language: pending.language, sourceCode: pending.code },
								{ token },
							),
						);
						recordSaved(pending, saved.updated_at);
						serverOk.current = true;
					} catch (error) {
						serverOk.current = false;
						throw error;
					} finally {
						refreshStatus();
					}
				},
			}),
		[recordSaved, refreshStatus, target],
	);

	/** Muharrirdagi har o'zgarish shu yerga keladi. */
	const schedule = useCallback(
		(language: string, code: string) => {
			if (userId === null) return;
			localPending.current = { language, code };
			if (localTimer.current !== null) clearTimeout(localTimer.current);
			localTimer.current = setTimeout(writeLocal, LOCAL_DELAY_MS);

			queue.schedule({ language, code });
		},
		[queue, userId, writeLocal],
	);

	/** Brauzerda bor, serverda yo'q qoralamani yuborish (tiklashdan keyin). */
	const push = useCallback(
		(language: string, code: string) => {
			if (userId === null) return;
			queue.schedule({ language, code });
		},
		[queue, userId],
	);

	/**
	 * Hozir saqlash: til almashtirishdan, yuborishdan oldin. Server
	 * so'rovi navbatni kutmaydi — yuborilgan kod qoralamada ham bo'lsin.
	 */
	const flush = useCallback(() => {
		writeLocal();
		queue.flush();
	}, [queue, writeLocal]);

	/** Serverdan kelgan qoralamalarni eslab qolish — keyin keraksiz yuborishni oldini oladi. */
	const rememberServer = useCallback((drafts: DraftDto[]) => {
		for (const draft of drafts) {
			serverState.current.set(draft.language.code, { code: draft.source_code, at: draft.updated_at });
		}
	}, []);

	/** Bitta til uchun eng to'g'ri qoralama — til almashtirilganda. */
	const draftFor = useCallback(
		(language: string): ResolvedDraft | null => {
			if (userId === null) return null;
			return resolveDraft(readLocalDraft(userId, scope, language), serverState.current.get(language));
		},
		[scope, userId],
	);

	/*
	 * Yopilayotganda kutilayotgan hamma narsa DARHOL yoziladi.
	 *
	 * Server so'rovi `keepalive` bilan va SINXRON token bilan: bu lahzada
	 * tokenni yangilashni kutib bo'lmaydi. Yetib bormasa ham kod
	 * yo'qolmaydi: brauzerda `synced: false` bilan turadi va keyingi
	 * ochilishda yuboriladi.
	 */
	useEffect(() => {
		if (userId === null) return;

		const onHide = () => {
			writeLocal();
			const token = getFreshAccessTokenSync();
			const pending = token === null ? null : queue.take();
			if (token === null || pending === null) return;

			submissionsApi
				.saveDraft(target, { language: pending.language, sourceCode: pending.code }, { token, keepalive: true })
				// Sahifa bfcache'dan qaytsa holat to'g'ri bo'lsin.
				.then((saved) => recordSaved(pending, saved.updated_at))
				.catch(() => {
					// Brauzerda turibdi, keyingi safar yuboriladi.
				});
		};

		const stop = onPageHide(onHide);
		return () => {
			stop();
			// Komponent ketayotganda (boshqa masalaga o'tish) ham saqlaymiz.
			onHide();
			queue.stopTimer();
		};
	}, [queue, recordSaved, target, userId, writeLocal]);

	return { status, schedule, push, flush, rememberServer, draftFor };
}
