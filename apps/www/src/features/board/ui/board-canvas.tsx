"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { BoardView, type BoardEditor } from "@binary/board";
import { onThemeChange, readBoardTheme } from "../read-theme";
import { BoardActions } from "./board-actions";
import { BoardStructures } from "./board-structures";
import { BoardStylePanel } from "./board-style";
import { BoardToolbar } from "./board-toolbar";
import { BoardZoom } from "./board-zoom";

/** Ota elementning balandligini to'ldiradi. */
export function BoardCanvas({
	editor,
	visible,
	samples,
}: {
	editor: BoardEditor;
	visible: boolean;
	/** Masala namunalarining kirishi. */
	samples: readonly string[];
}) {
	const t = useTranslations("board");
	const hostRef = useRef<HTMLDivElement>(null);
	const [structuresOpen, setStructuresOpen] = useState(false);
	const closeStructures = () => {
		setStructuresOpen(false);
		hostRef.current?.focus({ preventScroll: true });
	};

	useEffect(() => {
		const host = hostRef.current;
		if (host === null) return;
		const view = new BoardView(host, editor, readBoardTheme());
		const stop = onThemeChange(() => view.setTheme(readBoardTheme()));
		// `capture`: yozilayotgan matn sessiya saqlashidan OLDIN sahnaga o'tsin.
		const commit = () => view.commitText();
		window.addEventListener("pagehide", commit, true);
		return () => {
			window.removeEventListener("pagehide", commit, true);
			stop();
			view.dispose();
		};
	}, [editor]);

	// Ochilgan zahoti tugmalar (R, P, T...) ishlasin.
	useEffect(() => {
		if (visible) hostRef.current?.focus({ preventScroll: true });
	}, [visible]);

	/*
	 * Sichqoncha bilan tugma bosilgach fokus doskaga qaytadi: aks holda
	 * keyingi Ctrl+Z yoki Space panel tugmasiga ketardi. Klaviatura bilan
	 * bosilganda (`detail === 0`) fokus joyida qoladi.
	 */
	const returnFocus = (event: React.MouseEvent) => {
		if (event.detail > 0) hostRef.current?.focus({ preventScroll: true });
	};

	return (
		<div className="relative h-full overflow-hidden rounded-card border border-border-strong bg-surface">
			<div
				ref={hostRef}
				tabIndex={0}
				role="application"
				aria-label={t("label")}
				// `touch-none`: usiz barmoq bilan chizish sahifani aylantiradi.
				className="absolute inset-0 touch-none select-none outline-none focus-visible:ring-1 focus-visible:ring-accent/50 focus-visible:ring-inset"
			/>
			<div
				onClick={returnFocus}
				className="pointer-events-none absolute inset-x-2 top-3 flex flex-col items-center gap-2 *:pointer-events-auto sm:inset-x-3"
			>
				<BoardToolbar
					editor={editor}
					structuresOpen={structuresOpen}
					onToggleStructures={() => setStructuresOpen((open) => !open)}
				/>
				{!structuresOpen && <BoardStylePanel editor={editor} />}
			</div>
			{/* Yuqoridagi qatorlardan tashqarida: u yerdagi bosish fokusni doskaga qaytaradi. */}
			{structuresOpen && (
				<BoardStructures editor={editor} samples={samples} onClose={closeStructures} />
			)}
			<div
				onClick={returnFocus}
				className="pointer-events-none absolute inset-x-2 bottom-3 flex justify-between *:pointer-events-auto sm:inset-x-3"
			>
				<BoardZoom editor={editor} />
				<BoardActions editor={editor} />
			</div>
		</div>
	);
}
