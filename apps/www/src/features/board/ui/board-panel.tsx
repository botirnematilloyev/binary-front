"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Button } from "@binary/ui";
import type { BoardSession, BoardSessionState, Version } from "../session/board-session";
import { useBoardSession } from "../use-board-session";
import { BoardCanvas } from "./board-canvas";

const LOADING: BoardSessionState = { phase: { name: "loading" }, status: "idle" };
const noSubscription = () => () => {};

const STATUS_TEXT = {
	saved: "statusSaved",
	localOnly: "statusLocalOnly",
	failed: "statusFailed",
	tooLarge: "statusTooLarge",
} as const;

/** Masaladagi doska: chizma, saqlanish holati va undan chiqish. */
export function BoardPanel({
	visible,
	samples,
	onClose,
	...target
}: {
	userId: number;
	problemId: number;
	slug: string;
	visible: boolean;
	samples: readonly string[];
	onClose: () => void;
}) {
	const t = useTranslations("board");
	const session = useBoardSession(target);
	const read = () => session?.getState() ?? LOADING;
	const { phase, status } = useSyncExternalStore(session?.subscribe ?? noSubscription, read, read);

	return (
		<section className="flex h-full flex-col gap-3">
			<div className="flex items-center gap-3">
				<h2 className="text-lg font-bold">{t("title")}</h2>
				<p
					aria-live="polite"
					className={`min-w-0 flex-1 text-right text-[12.5px] ${
						status === "failed" || status === "tooLarge" ? "text-danger" : "text-fg-muted"
					}`}
				>
					{phase.name === "open" && status !== "idle" && t(STATUS_TEXT[status])}
				</p>
				<Button type="button" variant="outline" size="sm" onClick={onClose}>
					{t("close")}
				</Button>
			</div>
			<div className="min-h-0 flex-1">
				{phase.name === "loading" && (
					<div className="h-full animate-pulse rounded-card bg-surface-subtle" />
				)}
				{phase.name === "open" && (
					<BoardCanvas editor={phase.editor} visible={visible} samples={samples} />
				)}
				{phase.name === "loadError" && (
					<Notice text={t("loadError")}>
						<Button type="button" size="sm" onClick={() => void session?.start()}>
							{t("retry")}
						</Button>
					</Notice>
				)}
				{phase.name === "unreadable" && (
					<Notice text={t("unreadable")}>
						<Button type="button" size="sm" onClick={() => window.location.reload()}>
							{t("reload")}
						</Button>
					</Notice>
				)}
				{phase.name === "old" && <OldBoard session={session} at={phase.at} />}
				{phase.name === "conflict" && (
					<Conflict session={session} mine={phase.mine} server={phase.server} />
				)}
			</div>
		</section>
	);
}

function Notice({ title, text, children }: { title?: string; text: string; children: ReactNode }) {
	return (
		<div className="flex h-full flex-col items-center justify-center gap-4 rounded-card border border-border-strong bg-surface p-6 text-center">
			{title !== undefined && <h3 className="text-lg font-bold">{title}</h3>}
			<p className="max-w-md text-sm text-fg-secondary">{text}</p>
			<div className="flex flex-wrap justify-center gap-3">{children}</div>
		</div>
	);
}

function useDateLabel() {
	const format = useFormatter();
	return (at: number) =>
		format.dateTime(new Date(at), { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

/** Charxlash: eski chizma takrorlashni "ko'chirib olish"ga aylantirmasin. */
function OldBoard({ session, at }: { session: BoardSession | null; at: number }) {
	const t = useTranslations("board");
	const date = useDateLabel();
	return (
		<Notice title={t("oldTitle")} text={t("oldText", { date: date(at) })}>
			<Button
				type="button"
				size="sm"
				onClick={() => {
					if (window.confirm(t("clearConfirm"))) session?.resolveOld("clear");
				}}
			>
				{t("startClean")}
			</Button>
			<Button type="button" variant="outline" size="sm" onClick={() => session?.resolveOld("open")}>
				{t("openOld")}
			</Button>
		</Notice>
	);
}

function Conflict({
	session,
	mine,
	server,
}: {
	session: BoardSession | null;
	mine: Version;
	server: Version;
}) {
	const t = useTranslations("board");
	const date = useDateLabel();
	const options = [
		{ choice: "mine", label: t("conflictMine"), version: mine },
		{ choice: "server", label: t("conflictServer"), version: server },
	] as const;
	return (
		<Notice title={t("conflictTitle")} text={t("conflictText")}>
			{options.map(({ choice, label, version }) => (
				<button
					key={choice}
					type="button"
					onClick={() => session?.resolveConflict(choice)}
					className="flex min-w-44 cursor-pointer flex-col gap-1 rounded-control border border-border-strong px-4 py-3 transition-colors hover:border-accent hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
				>
					<span className="text-sm font-semibold">{label}</span>
					<span className="text-[12.5px] text-fg-muted">
						{t("version", { date: date(version.at), count: version.elements })}
					</span>
				</button>
			))}
		</Notice>
	);
}
