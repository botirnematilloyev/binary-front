import { useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { COLOR_NAMES, LEVELS, type BoardEditor, type ColorName, type Level } from "@binary/board";
import { cn } from "@binary/ui";
import { IconButton } from "./icon-button";

const SWATCHES: Record<ColorName, string> = {
	fg: "bg-fg",
	accent: "bg-accent",
	success: "bg-success",
	danger: "bg-danger",
	warning: "bg-warning",
};

const LEVEL_BARS: Record<Level, string> = { thin: "h-0.5", medium: "h-1", thick: "h-[7px]" };

/** Rang va qalinlik. Chizmaydigan asbobda, tanlov ham bo'lmasa — ko'rinmaydi. */
export function BoardStylePanel({ editor }: { editor: BoardEditor }) {
	const t = useTranslations("board");
	const state = useSyncExternalStore(editor.subscribe, editor.getState, editor.getState);

	const idle = state.tool === "select" || state.tool === "hand" || state.tool === "eraser";
	// Matn yozilayotganda ham turadi: bosilsa matn saqlanadi va tanlangan
	// bo'lib qoladi, rang esa unga qo'llanadi.
	if (idle && state.selectedCount === 0 && !state.editingText) return null;

	return (
		<div
			role="group"
			aria-label={t("style")}
			className="flex items-center gap-0.5 rounded-card border border-border-default bg-surface p-1 shadow-popover"
		>
			{COLOR_NAMES.map((color) => (
				<IconButton
					key={color}
					label={t(`colors.${color}`)}
					active={state.color === color}
					className="h-8 min-w-8"
					onClick={() => editor.setStyle({ color })}
				>
					<span className={cn("size-4 rounded-full", SWATCHES[color])} />
				</IconButton>
			))}
			<span aria-hidden className="mx-1 h-5 w-px bg-border-default" />
			{LEVELS.map((level) => (
				<IconButton
					key={level}
					label={t(`levels.${level}`)}
					active={state.level === level}
					className="h-8 min-w-8"
					onClick={() => editor.setStyle({ level })}
				>
					<span className={cn("w-4 rounded-full bg-current", LEVEL_BARS[level])} />
				</IconButton>
			))}
		</div>
	);
}
