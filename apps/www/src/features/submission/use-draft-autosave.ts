"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, submissionsApi, type DraftDto } from "@binary/api";
import { getFreshAccessTokenSync, withFreshToken } from "@binary/session";
import {
	markLocalDraftSynced,
	readLocalDraft,
	writeLocalDraft,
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
 * Nega server so'rovi throttle qilinadi, debounce EMAS: debounce faqat
 * odam to'xtaganda yuboradi, ya'ni yarim soat to'xtovsiz yozgan odamning
 * kodi serverga umuman yetmasdi. Throttle esa yozish davomida ham
 * yuboradi va yukni foydalanuvchiga ~6 so'rov/daqiqa bilan chegaralaydi
 * (100k foydalanuvchidan 10k i bir paytda yozsa ham ~1k so'rov/s,
 * har biri asosiy kalit bo'yicha bitta upsert).
 *
 * So'rovlar KETMA-KET: oldingisi tugamaguncha keyingisi ketmaydi. Aks
 * holda eski kod yangisidan keyin yetib borib, uni bosib ketishi mumkin.
 */

const LOCAL_DELAY_MS = 300;
const SERVER_INTERVAL_MS = 10_000;
/** Birinchi o'zgarishdan keyin ham bir oz kutamiz: har tugma bosilishiga so'rov ketmasin. */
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

export type AutosaveStatus = "idle" | "saved" | "localOnly" | "failed";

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
	slug,
	problemId,
	userId,
}: {
	slug: string;
	problemId: number;
	userId: number | null;
}) {
	const [status, setStatus] = useState<AutosaveStatus>("idle");

	const localPending = useRef<Pending | null>(null);
	const localTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

	const serverPending = useRef<Pending | null>(null);
	const serverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
	const inFlight = useRef(false);
	const lastSentAt = useRef(0);

	/** Til → serverda turgan kod va uning vaqti (sekund). */
	const serverState = useRef(new Map<string, ServerDraft>());
	const localOk = useRef<boolean | null>(null);
	const serverOk = useRef<boolean | null>(null);

	const refreshStatus = useCallback(() => {
		const local = localOk.current;
		const server = serverOk.current;
		if (local === null && server === null) return;
		if (server === true || (local === true && server === null)) setStatus("saved");
		else if (local === true) setStatus("localOnly");
		else setStatus("failed");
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
		localOk.current = writeLocalDraft(userId, problemId, pending.language, draft);
		refreshStatus();
	}, [problemId, refreshStatus, userId]);

	const sendServer = useCallback(async () => {
		serverTimer.current = null;
		const pending = serverPending.current;
		serverPending.current = null;
		if (pending === null || userId === null) return;
		if (serverState.current.get(pending.language)?.code === pending.code) return;

		inFlight.current = true;
		lastSentAt.current = Date.now();
		try {
			const saved = await withFreshToken((token) =>
				submissionsApi.saveDraft(slug, { language: pending.language, sourceCode: pending.code }, { token }),
			);
			serverState.current.set(pending.language, { code: pending.code, at: saved.updated_at });
			markLocalDraftSynced(userId, problemId, pending.language, pending.code, saved.updated_at);
			serverOk.current = true;
		} catch (error) {
			serverOk.current = false;
			// Tarmoq yoki server xatosi o'tkinchi bo'lishi mumkin — keyingi
			// oynada qayta uriniladi. 4xx (katta kod, noma'lum til) esa
			// takrorlanganda ham o'zgarmaydi.
			const transient = !(error instanceof ApiError) || !error.isClientFault;
			if (transient && serverPending.current === null) serverPending.current = pending;
		} finally {
			inFlight.current = false;
			refreshStatus();
			if (serverPending.current !== null) scheduleServerRef.current();
		}
	}, [problemId, refreshStatus, slug, userId]);

	const scheduleServer = useCallback(() => {
		if (serverTimer.current !== null || inFlight.current) return;
		const wait = Math.max(SERVER_MIN_DELAY_MS, lastSentAt.current + SERVER_INTERVAL_MS - Date.now());
		serverTimer.current = setTimeout(() => void sendServer(), wait);
	}, [sendServer]);

	// `sendServer` va `scheduleServer` bir-birini chaqiradi; ref aylanma
	// bog'liqlikni useCallback ro'yxatidan chiqaradi.
	const scheduleServerRef = useRef(scheduleServer);
	scheduleServerRef.current = scheduleServer;

	/** Muharrirdagi har o'zgarish shu yerga keladi. */
	const schedule = useCallback(
		(language: string, code: string) => {
			if (userId === null) return;
			localPending.current = { language, code };
			if (localTimer.current !== null) clearTimeout(localTimer.current);
			localTimer.current = setTimeout(writeLocal, LOCAL_DELAY_MS);

			serverPending.current = { language, code };
			scheduleServer();
		},
		[scheduleServer, userId, writeLocal],
	);

	/** Brauzerda bor, serverda yo'q qoralamani yuborish (tiklashdan keyin). */
	const push = useCallback(
		(language: string, code: string) => {
			if (userId === null) return;
			serverPending.current = { language, code };
			scheduleServer();
		},
		[scheduleServer, userId],
	);

	/**
	 * Hozir saqlash: til almashtirishdan, yuborishdan oldin. Server
	 * so'rovi navbatni kutmaydi — yuborilgan kod qoralamada ham bo'lsin.
	 */
	const flush = useCallback(() => {
		writeLocal();
		if (serverPending.current !== null && !inFlight.current) {
			if (serverTimer.current !== null) clearTimeout(serverTimer.current);
			void sendServer();
		}
	}, [sendServer, writeLocal]);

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
			return resolveDraft(readLocalDraft(userId, problemId, language), serverState.current.get(language));
		},
		[problemId, userId],
	);

	/*
	 * Sahifa yopilayotganda (refresh, tabni yopish, boshqa sahifaga o'tish)
	 * kutilayotgan hamma narsa DARHOL yoziladi. `beforeunload` emas,
	 * `pagehide` + `visibilitychange`: mobil brauzerlar `beforeunload` ni
	 * ishonchli chaqirmaydi, fon tabini esa ogohlantirmasdan o'ldiradi.
	 *
	 * Server so'rovi `keepalive` bilan va SINXRON token bilan: bu lahzada
	 * tokenni yangilashni kutib bo'lmaydi. Oldingi so'rov hali ketayotgan
	 * bo'lsa yuborilmaydi — ikkovi teskari tartibda yetib borishi mumkin.
	 * Yetib bormasa ham kod yo'qolmaydi: brauzerda `synced: false` bilan
	 * turadi va keyingi ochilishda yuboriladi.
	 */
	useEffect(() => {
		if (userId === null) return;

		const onHide = () => {
			writeLocal();
			const pending = serverPending.current;
			if (pending === null || inFlight.current) return;
			if (serverState.current.get(pending.language)?.code === pending.code) return;

			const token = getFreshAccessTokenSync();
			if (token === null) return;

			if (serverTimer.current !== null) {
				clearTimeout(serverTimer.current);
				serverTimer.current = null;
			}
			serverPending.current = null;
			submissionsApi
				.saveDraft(slug, { language: pending.language, sourceCode: pending.code }, { token, keepalive: true })
				.then((saved) => {
					// Sahifa bfcache'dan qaytsa holat to'g'ri bo'lsin.
					serverState.current.set(pending.language, { code: pending.code, at: saved.updated_at });
					markLocalDraftSynced(userId, problemId, pending.language, pending.code, saved.updated_at);
				})
				.catch(() => {
					// Brauzerda turibdi, keyingi safar yuboriladi.
				});
		};

		const onVisibility = () => {
			if (document.visibilityState === "hidden") onHide();
		};

		window.addEventListener("pagehide", onHide);
		document.addEventListener("visibilitychange", onVisibility);
		return () => {
			window.removeEventListener("pagehide", onHide);
			document.removeEventListener("visibilitychange", onVisibility);
			// Komponent ketayotganda (boshqa masalaga o'tish) ham saqlaymiz.
			onHide();
		};
	}, [problemId, slug, userId, writeLocal]);

	useEffect(
		() => () => {
			if (localTimer.current !== null) clearTimeout(localTimer.current);
			if (serverTimer.current !== null) clearTimeout(serverTimer.current);
		},
		[],
	);

	return { status, schedule, push, flush, rememberServer, draftFor };
}
