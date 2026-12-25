"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { reviewsApi, type ReviewDto } from "@binary/api";
import { useSession, withFreshToken } from "@binary/session";
import { Button, buttonClass, cn, Panel } from "@binary/ui";
import { Link } from "@/i18n/navigation";
import { daysUntil, groupReviews } from "../model";
import { useReviews } from "../review-provider";
import { ReviewTrack } from "./review-track";

type State =
	| { phase: "loading" }
	| { phase: "ready"; reviews: ReviewDto[]; now: number }
	| { phase: "error" };

/** To-do ro'yxati. Butunlay mijozda: hammasi tokenga bog'liq. */
export function ReviewList({ apiLang }: { apiLang: string }) {
	const t = useTranslations("review");
	const { status: sessionStatus } = useSession();
	const { add, remove } = useReviews();
	const [state, setState] = useState<State>({ phase: "loading" });
	const [busySlug, setBusySlug] = useState<string | null>(null);
	const [actionFailed, setActionFailed] = useState(false);

	const load = useCallback(async () => {
		try {
			const { reviews } = await withFreshToken((token) => reviewsApi.listReviews(apiLang, { token }));
			setState({ phase: "ready", reviews, now: Date.now() / 1000 });
		} catch {
			setState({ phase: "error" });
		}
	}, [apiLang]);

	useEffect(() => {
		if (sessionStatus === "authenticated") void load();
	}, [load, sessionStatus]);

	async function act(slug: string, action: (slug: string) => Promise<void>) {
		setBusySlug(slug);
		setActionFailed(false);
		try {
			await action(slug);
			await load();
		} catch {
			setActionFailed(true);
		} finally {
			setBusySlug(null);
		}
	}

	if (sessionStatus === "anonymous") {
		return (
			<Intro>
				<a href="/kirish?next=%2Fcharxlash" className={buttonClass({ size: "md" })}>
					{t("login")}
				</a>
			</Intro>
		);
	}
	if (state.phase === "loading") {
		return <Panel className="h-48 animate-pulse bg-surface-subtle" />;
	}
	if (state.phase === "error") {
		return (
			<Panel className="px-5 py-6">
				<p className="text-fg-secondary">{t("loadError")}</p>
				<Button size="sm" variant="outline" className="mt-3" onClick={() => void load()}>
					{t("retry")}
				</Button>
			</Panel>
		);
	}
	if (state.reviews.length === 0) {
		return (
			<Intro>
				<Link href="/masalalar" className={buttonClass({ size: "md" })}>
					{t("toProblems")}
				</Link>
			</Intro>
		);
	}

	const { due, upcoming, done } = groupReviews(state.reviews);
	const row = (item: ReviewDto) => (
		<Row
			key={item.problem.id}
			item={item}
			now={state.now}
			busy={busySlug === item.problem.slug}
			onRemove={() => {
				if (window.confirm(t("removeConfirm"))) void act(item.problem.slug, remove);
			}}
			onRestart={() => void act(item.problem.slug, add)}
		/>
	);

	return (
		<div className="flex flex-col gap-8">
			{actionFailed && (
				<p role="alert" className="text-sm text-danger">
					{t("actionError")}
				</p>
			)}

			{due.length > 0 && (
				<Section title={t("today")} count={due.length}>
					<ul>{due.map(row)}</ul>
				</Section>
			)}
			{upcoming.length > 0 && (
				<Section title={t("upcoming")} count={upcoming.length}>
					<ul>{upcoming.map(row)}</ul>
				</Section>
			)}
			{done.length > 0 && (
				<Section title={t("done")} count={done.length}>
					<ul>{done.map(row)}</ul>
				</Section>
			)}
		</div>
	);
}

/** Bo'sh ro'yxat va anonim holat: yo'lning o'zi va bitta tugma. */
function Intro({ children }: { children: React.ReactNode }) {
	return (
		<Panel className="flex flex-col items-center gap-9 px-4 py-16">
			<ReviewTrack stage={0} large />
			{children}
		</Panel>
	);
}

function Section({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
	return (
		<section>
			<h2 className="mb-3 flex items-baseline gap-2 text-lg font-bold">
				{title}
				<span className="font-mono text-[13px] font-semibold text-fg-subtle">{count}</span>
			</h2>
			<Panel>{children}</Panel>
		</section>
	);
}

function Row({
	item,
	now,
	busy,
	onRemove,
	onRestart,
}: {
	item: ReviewDto;
	now: number;
	busy: boolean;
	onRemove: () => void;
	onRestart: () => void;
}) {
	const t = useTranslations("review");
	const days = item.due_at === null ? null : daysUntil(item.due_at, now);
	const when =
		days === null
			? t("allDone")
			: days > 0
				? t("inDays", { count: days })
				: days === 0
					? t("dueToday")
					: t("overdue", { count: -days });
	const href = { pathname: "/masalalar/[slug]", params: { slug: item.problem.slug } } as const;

	return (
		<li className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border-default px-4 py-3 last:border-0 sm:px-5">
			<div className="min-w-0 flex-1 basis-[200px]">
				<Link href={href} className="font-semibold hover:text-accent">
					{item.problem.title}
				</Link>
				<div className="mt-1 flex items-center gap-2 text-[12.5px]">
					{/* Nechanchi takror: yo'ldagi sonlar — kun oralig'i, tartib raqami
					    emas. Skrin riderga buni yo'lning yorlig'i aytadi. */}
					<span
						aria-hidden
						className={cn(
							"rounded-pill px-2 py-0.5 font-mono text-[11.5px] leading-none font-bold",
							item.is_due
								? "bg-gold text-black"
								: item.due_at === null
									? "bg-success-tint text-success"
									: "bg-surface-muted text-fg-secondary",
						)}
					>
						{Math.min(item.stage + 1, item.total_stages)}/{item.total_stages}
					</span>
					<span className={days !== null && days < 0 ? "text-warning" : "text-fg-muted"}>{when}</span>
				</div>
			</div>

			<ReviewTrack stage={item.stage} due={item.is_due} />

			<div className="flex items-center gap-1">
				{item.is_due && (
					<Link href={href} className={buttonClass({ size: "sm" })}>
						{t("solve")}
					</Link>
				)}
				{item.due_at === null && (
					<Button size="sm" variant="outline" disabled={busy} onClick={onRestart}>
						{t("restart")}
					</Button>
				)}
				<Button
					size="sm"
					variant="ghost"
					disabled={busy}
					onClick={onRemove}
					aria-label={`${t("remove")}: ${item.problem.title}`}
					title={t("remove")}
				>
					✕
				</Button>
			</div>
		</li>
	);
}
