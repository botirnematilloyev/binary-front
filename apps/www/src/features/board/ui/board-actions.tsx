import { useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import type { BoardEditor } from "@binary/board";
import { IconButton } from "./icon-button";
import { DuplicateIcon, RedoIcon, TrashIcon, UndoIcon } from "./icons";

export function BoardActions({ editor }: { editor: BoardEditor }) {
	const t = useTranslations("board");
	const state = useSyncExternalStore(editor.subscribe, editor.getState, editor.getState);
	const nothing = state.selectedCount === 0;

	return (
		<div className="flex items-center rounded-card border border-border-default bg-surface p-1 shadow-popover sm:gap-1">
			<IconButton label={t("undo")} disabled={!state.canUndo} onClick={() => editor.undo()}>
				<UndoIcon />
			</IconButton>
			<IconButton label={t("redo")} disabled={!state.canRedo} onClick={() => editor.redo()}>
				<RedoIcon />
			</IconButton>
			<IconButton label={t("duplicate")} disabled={nothing} onClick={() => editor.duplicateSelected()}>
				<DuplicateIcon />
			</IconButton>
			<IconButton
				label={t("delete")}
				hint="Delete"
				disabled={nothing}
				onClick={() => editor.removeSelected()}
			>
				<TrashIcon />
			</IconButton>
		</div>
	);
}
