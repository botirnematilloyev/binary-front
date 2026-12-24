"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
	ApiError,
	adminUsersApi,
	type AdminUserDetailDto,
	type AdminUserSummaryDto,
} from "@binary/api";
import { withFreshToken } from "@binary/session";
import { Badge, Button, cn } from "@binary/ui";
import { displayName, formatDate, formatDateTime, PROVIDER, ROLE } from "../model";

const RESULTS = 8;

/** Taqqoslash uchun bitta akkaunt: ikkalasi ham bir xil so'rovlardan yig'iladi. */
type Side = {
	user: AdminUserDetailDto;
	solved: Set<number>;
	total: number;
	lastAt: number | null;
};

type State =
	| { phase: "search" }
	| { phase: "loading" }
	| { phase: "compare"; sides: [Side, Side] }
	| { phase: "done"; keptId: number; moved: number };

/**
 * Bitta odamning ikki akkauntini birlashtirish.
 *
 * Kirish faqat Telegram ID bo'yicha: Telegram'i o'chgan o'quvchi yangisi
 * bilan kirsa, yangi bo'sh akkauntga tushadi. Bu oyna o'shani eskisiga
 * qo'shadi.
 *
 * `onClose` ga qolgan akkaunt ID'si keladi, birlashtirilmagan bo'lsa `null`.
 */
export function MergeUserDialog({
	user,
	onClose,
}: {
	user: AdminUserDetailDto;
	onClose: (keptId: number | null) => void;
}) {
	const ref = useRef<HTMLDialogElement>(null);
	const [state, setState] = useState<State>({ phase: "search" });
	const [keptId, setKeptId] = useState(user.id);
	const [confirmed, setConfirmed] = useState(false);
	const [pending, setPending] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		ref.current?.showModal();
		// `autoFocus` oyna ochilishidan OLDIN ishlaydi va yopish tugmasiga yutqazadi.
		ref.current?.querySelector("input")?.focus();
	}, []);

	const pick = async (otherId: number) => {
		setError(null);
		setConfirmed(false);
		setState({ phase: "loading" });
		try {
			// Ochiq sahifadagi son eskirgan bo'lishi mumkin — ikkalasi ham yangidan.
			const sides = await Promise.all([loadSide(user.id), loadSide(otherId)]);
			setKeptId(suggestKept(sides));
			setState({ phase: "compare", sides });
		} catch {
			setState({ phase: "search" });
			setError("Akkaunt ma'lumotini yuklab bo'lmadi. Qayta urinib ko'ring.");
		}
	};

	const merge = async (sourceId: number) => {
		setPending(true);
		setError(null);
		try {
			const result = await withFreshToken((token) => adminUsersApi.merge(keptId, sourceId, { token }));
			setState({ phase: "done", keptId: result.target_id, moved: result.moved_submissions });
		} catch (cause) {
			setError(describeMergeError(cause));
		} finally {
			setPending(false);
		}
	};

	const close = () => ref.current?.close();

	return (
		<dialog
			ref={ref}
			onClose={() => onClose(state.phase === "done" ? state.keptId : null)}
			// So'rov ketayotganda yopilsa, natija ko'rinmay qolardi.
			onCancel={(e) => pending && e.preventDefault()}
			aria-labelledby="merge-title"
			className="m-auto w-[min(820px,calc(100vw-32px))] rounded-card border border-border-default bg-canvas p-0 text-fg shadow-xl backdrop:bg-black/50"
		>
			<div className="flex items-center gap-3 border-b border-border-default px-5 py-4">
				<h2 id="merge-title" className="text-[16px] font-bold">
					Akkauntlarni birlashtirish
				</h2>
				<button
					type="button"
					onClick={close}
					disabled={pending}
					aria-label="Yopish"
					className="ml-auto cursor-pointer rounded-control px-2 py-1 text-lg leading-none text-fg-muted hover:bg-surface-hover hover:text-fg disabled:opacity-50"
				>
					×
				</button>
			</div>

			<div className="max-h-[75vh] overflow-auto p-5">
				{state.phase === "search" && <Search user={user} onPick={(id) => void pick(id)} />}

				{state.phase === "loading" && <div className="h-56 animate-pulse rounded-card bg-surface-muted" />}

				{state.phase === "compare" && (
					<Compare
						sides={state.sides}
						keptId={keptId}
						disabled={pending}
						onKeep={(id) => {
							setKeptId(id);
							// Tasdiq aynan ko'rilgan yo'nalishga tegishli.
							setConfirmed(false);
						}}
					>
						<label className="mt-4 flex cursor-pointer items-start gap-2.5 text-sm">
							<input
								type="checkbox"
								checked={confirmed}
								disabled={pending}
								onChange={(e) => setConfirmed(e.target.checked)}
								className="mt-0.5 size-4 accent-accent"
							/>
							Ikkala akkaunt bitta odamniki ekanini tekshirdim. Bu amalni ortga qaytarib bo'lmaydi.
						</label>
						<div className="mt-4 flex flex-wrap justify-end gap-2">
							<Button
								variant="outline"
								disabled={pending}
								onClick={() => {
									setError(null);
									setState({ phase: "search" });
								}}
							>
								Boshqasini tanlash
							</Button>
							<Button
								disabled={!confirmed || pending}
								onClick={() => {
									const source = state.sides.find((side) => side.user.id !== keptId);
									if (source) void merge(source.user.id);
								}}
							>
								{pending ? "Birlashtirilyapti…" : "Birlashtirish"}
							</Button>
						</div>
					</Compare>
				)}

				{state.phase === "done" && (
					<div role="status">
						<p className="font-semibold">Akkauntlar birlashtirildi</p>
						<p className="mt-1.5 text-sm text-fg-secondary">
							ID {state.keptId} qoldi, unga {state.moved} ta yozuv ko'chdi (sinov ishga tushirishlari
							bilan). O'quvchi yangi Telegram'i orqali saytga qayta kirsa, shu akkaunt ochiladi.
						</p>
						<Button className="mt-4" onClick={close}>
							Akkauntni ko'rish
						</Button>
					</div>
				)}

				{error && (
					<p role="alert" className="mt-4 text-sm text-danger">
						{error}
					</p>
				)}
			</div>
		</dialog>
	);
}

type Results =
	| { phase: "loading" }
	| { phase: "ready"; items: AdminUserSummaryDto[] }
	| { phase: "error" };

function Search({ user, onPick }: { user: AdminUserDetailDto; onPick: (id: number) => void }) {
	const [input, setInput] = useState("");
	const [results, setResults] = useState<Results>({ phase: "loading" });

	// Bo'sh qidiruv eng yangi akkauntlarni beradi — kerakli yangi akkaunt
	// odatda aynan o'shalar orasida bo'ladi.
	useEffect(() => {
		let cancelled = false;
		const timer = setTimeout(() => {
			withFreshToken((token) =>
				// +1: ochiq turgan akkauntning o'zi ro'yxatdan chiqarib tashlanadi.
				adminUsersApi.list({ perPage: RESULTS + 1, query: input.trim() || undefined }, { token }),
			)
				.then(({ users }) => {
					if (cancelled) return;
					setResults({
						phase: "ready",
						items: users.filter((item) => item.id !== user.id).slice(0, RESULTS),
					});
				})
				.catch(() => !cancelled && setResults({ phase: "error" }));
		}, 300);
		return () => {
			cancelled = true;
			clearTimeout(timer);
		};
	}, [input, user.id]);

	return (
		<>
			<p className="text-sm text-fg-secondary">
				<span className="font-semibold text-fg">{displayName(user)}</span> (ID {user.id}) bilan bitta
				odamga tegishli ikkinchi akkauntni tanlang. Qaysi biri qolishini keyingi qadamda belgilaysiz.
			</p>
			<input
				type="search"
				autoFocus
				value={input}
				onChange={(e) => setInput(e.target.value)}
				placeholder="Username, ism yoki Telegram ID"
				aria-label="Ikkinchi akkauntni qidirish"
				className="mt-3 h-9 w-full rounded-control border border-border-default bg-canvas px-3 text-sm outline-none transition-colors placeholder:text-fg-subtle focus:border-accent"
			/>

			{results.phase === "loading" && <div className="mt-3 h-40 animate-pulse rounded-card bg-surface-muted" />}
			{results.phase === "error" && (
				<p className="mt-4 text-sm text-fg-secondary">Ro'yxatni yuklab bo'lmadi. Qidiruvni o'zgartirib ko'ring.</p>
			)}
			{results.phase === "ready" && results.items.length === 0 && (
				<p className="mt-4 text-sm text-fg-muted">Hech kim topilmadi.</p>
			)}
			{results.phase === "ready" && results.items.length > 0 && (
				<ul className="mt-3 divide-y divide-border-default overflow-hidden rounded-card border border-border-default">
					{results.items.map((item) => (
						<li key={item.id}>
							<button
								type="button"
								disabled={item.role !== "user"}
								onClick={() => onPick(item.id)}
								className="flex w-full cursor-pointer flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5 text-left text-sm hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-55"
							>
								<span className="w-8 font-mono text-[12.5px] text-fg-subtle">{item.id}</span>
								<span className="min-w-0 flex-1">
									<span className="block truncate font-semibold">{displayName(item)}</span>
									<span className="block truncate font-mono text-[12px] text-fg-muted">
										{item.accounts.map((a) => a.identifier).join(", ") || `@${item.username}`}
									</span>
								</span>
								{item.role !== "user" ? (
									<Badge tone={ROLE[item.role].tone} size="sm">
										{ROLE[item.role].label}
									</Badge>
								) : (
									<span className="text-[12.5px] text-fg-muted">
										{item.solved} yechgan · {formatDate(item.created_at)}
									</span>
								)}
							</button>
						</li>
					))}
				</ul>
			)}
		</>
	);
}

function Compare({
	sides,
	keptId,
	disabled,
	onKeep,
	children,
}: {
	sides: [Side, Side];
	keptId: number;
	disabled: boolean;
	onKeep: (id: number) => void;
	children: ReactNode;
}) {
	const [a, b] = sides;
	const union = new Set([...a.solved, ...b.solved]).size;
	const shared = a.solved.size + b.solved.size - union;

	return (
		<>
			<fieldset disabled={disabled}>
				<legend className="text-sm text-fg-secondary">Qaysi akkaunt qolsin?</legend>
				<div className="mt-3 grid gap-3 sm:grid-cols-2">
					{sides.map((side) => (
						<SideCard
							key={side.user.id}
							side={side}
							kept={side.user.id === keptId}
							onKeep={() => onKeep(side.user.id)}
						/>
					))}
				</div>
			</fieldset>

			<div className="mt-4 rounded-control bg-surface-subtle px-4 py-3 text-sm">
				<p className="font-semibold">
					Birlashgandan keyin: {union} ta yechilgan masala, {a.total + b.total} ta urinish
				</p>
				<p className="mt-1 text-fg-secondary">
					{shared > 0 && `${shared} ta masala ikkalasida ham yechilgan, ular bir marta sanaladi. `}
					Ikkala akkauntning Telegram'i ham qolgan akkauntga kiradi. Qo'shilgan akkaunt o'chadi va barcha
					qurilmalardan chiqariladi.
				</p>
			</div>
			{children}
		</>
	);
}

function SideCard({ side, kept, onKeep }: { side: Side; kept: boolean; onKeep: () => void }) {
	const { user } = side;
	return (
		<label
			className={cn(
				"block cursor-pointer rounded-card border p-4 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent",
				kept ? "border-accent bg-surface" : "border-border-default hover:border-border-hover",
			)}
		>
			<span className="flex items-center gap-2.5">
				<input type="radio" name="kept" checked={kept} onChange={onKeep} className="size-4 accent-accent" />
				<Badge tone={kept ? "success" : "danger"} size="sm">
					{kept ? "Qoladi" : "Qo'shiladi va o'chadi"}
				</Badge>
				<span className="ml-auto font-mono text-[12.5px] text-fg-subtle">ID {user.id}</span>
			</span>

			<span className="mt-3 block font-semibold break-words">{displayName(user)}</span>
			<span className="block font-mono text-[12.5px] break-all text-fg-muted">@{user.username}</span>

			<dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
				{user.accounts.length === 0 && <Row label="Aloqa">—</Row>}
				{user.accounts.map((account) => (
					<Row key={account.id} label={account.provider === "telegram" ? "Telegram ID" : PROVIDER[account.provider]}>
						<span className="font-mono break-all">{account.identifier}</span>
					</Row>
				))}
				<Row label="Yechgan">
					<span className="font-mono font-semibold">{side.solved.size}</span>
				</Row>
				<Row label="Urinish">
					<span className="font-mono">{side.total}</span>
				</Row>
				<Row label="Oxirgi yechim">{side.lastAt ? formatDateTime(side.lastAt) : "—"}</Row>
				<Row label="Ro'yxatdan o'tgan">{formatDateTime(user.created_at)}</Row>
			</dl>
		</label>
	);
}

function Row({ label, children }: { label: string; children: ReactNode }) {
	return (
		<>
			<dt className="text-fg-muted">{label}</dt>
			<dd className="min-w-0 text-right">{children}</dd>
		</>
	);
}

async function loadSide(id: number): Promise<Side> {
	const [user, stats, solved] = await withFreshToken((token) =>
		Promise.all([
			adminUsersApi.get(id, { token }),
			adminUsersApi.stats(id, { token }),
			adminUsersApi.solved(id, { lang: "uz" }, { token }),
		]),
	);
	return {
		user,
		solved: new Set(solved.problems.map((p) => p.problem_id)),
		total: stats.total,
		lastAt: stats.last_at,
	};
}

/** Taklif: tarixi kattarog'i qoladi, teng bo'lsa — eskirog'i. */
function suggestKept([a, b]: [Side, Side]): number {
	if (a.total !== b.total) return a.total > b.total ? a.user.id : b.user.id;
	return Math.min(a.user.id, b.user.id);
}

function describeMergeError(cause: unknown): string {
	// 502/504 ni proxy beradi: backend ishni tugatgan-tugatmagani noma'lum.
	if (cause instanceof ApiError && cause.status !== 502 && cause.status !== 504) {
		switch (cause.status) {
			case 401:
				return "Sessiya tugagan. Qayta kirib, yana urinib ko'ring.";
			case 403:
				return "Bu amal faqat admin uchun.";
			case 404:
				return "Akkauntlardan biri topilmadi — ehtimol allaqachon birlashtirilgan. Ro'yxatni yangilang.";
			case 409:
				return "Admin yoki setter akkauntini birlashtirib bo'lmaydi.";
			default:
				return "Birlashtirib bo'lmadi, hech narsa o'zgarmadi. Birozdan keyin qayta urinib ko'ring.";
		}
	}
	// Javob kelmadi: server amalni bajarib ulgurgan bo'lishi ham mumkin.
	return "Server javobi kelmadi. Qayta urinishdan oldin ro'yxatni yangilab, birlashgan-birlashmaganini tekshiring.";
}
