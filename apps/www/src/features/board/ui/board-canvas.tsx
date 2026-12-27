"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { BoardEditor, BoardView } from "@binary/board";
import { onThemeChange, readBoardTheme } from "../read-theme";
import { BoardActions } from "./board-actions";
import { BoardStylePanel } from "./board-style";
import { BoardToolbar } from "./board-toolbar";
import { BoardZoom } from "./board-zoom";

/** Ota elementning balandligini to'ldiradi. */
export function BoardCanvas() {
	const t = useTranslations("board");
	const hostRef = useRef<HTMLDivElement>(null);
	const [editor] = useState(() => new BoardEditor());

	useEffect(() => {
		const host = hostRef.current;
		if (host === null) return;
		const view = new BoardView(host, editor, readBoardTheme());
		const stop = onThemeChange(() => view.setTheme(readBoardTheme()));
		return () => {
			stop();
			view.dispose();
		};
	}, [editor]);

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
				<BoardToolbar editor={editor} />
				<BoardStylePanel editor={editor} />
			</div>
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
