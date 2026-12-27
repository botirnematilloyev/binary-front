import { useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import type { BoardEditor } from "@binary/board";
import { IconButton } from "./icon-button";
import { FitIcon } from "./icons";

const STEP = 1.2;

export function BoardZoom({ editor }: { editor: BoardEditor }) {
	const t = useTranslations("board");
	const { zoom } = useSyncExternalStore(editor.subscribe, editor.getState, editor.getState);

	return (
		<div className="flex items-center rounded-card border border-border-default bg-surface p-1 shadow-popover sm:gap-1">
			<IconButton label={t("zoomOut")} onClick={() => editor.zoomBy(1 / STEP)}>
				−
			</IconButton>
			<IconButton
				label={t("zoomReset")}
				className="min-w-14 font-mono text-[12.5px]"
				onClick={() => editor.resetZoom()}
			>
				{Math.round(zoom * 100)}%
			</IconButton>
			<IconButton label={t("zoomIn")} onClick={() => editor.zoomBy(STEP)}>
				+
			</IconButton>
			<IconButton label={t("zoomFit")} className="max-sm:hidden" onClick={() => editor.zoomToFit()}>
				<FitIcon />
			</IconButton>
		</div>
	);
}
