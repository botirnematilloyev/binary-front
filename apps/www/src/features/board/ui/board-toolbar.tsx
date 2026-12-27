import { useSyncExternalStore, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { TOOL_IDS, TOOL_KEYS, type BoardEditor, type ToolId } from "@binary/board";
import { IconButton } from "./icon-button";
import {
	ArrowIcon,
	DiamondIcon,
	EllipseIcon,
	EraserIcon,
	HandIcon,
	LineIcon,
	PenIcon,
	RectIcon,
	SelectIcon,
	TextIcon,
} from "./icons";

const TOOL_ICONS: Record<ToolId, ReactNode> = {
	select: <SelectIcon />,
	hand: <HandIcon />,
	rect: <RectIcon />,
	diamond: <DiamondIcon />,
	ellipse: <EllipseIcon />,
	arrow: <ArrowIcon />,
	line: <LineIcon />,
	pen: <PenIcon />,
	text: <TextIcon />,
	eraser: <EraserIcon />,
};

export function BoardToolbar({ editor }: { editor: BoardEditor }) {
	const t = useTranslations("board");
	const { tool } = useSyncExternalStore(editor.subscribe, editor.getState, editor.getState);

	return (
		<div
			role="toolbar"
			aria-label={t("tools")}
			// Telefonda tugmalar torayadi: o'ntasi bir qatorga sig'ishi kerak.
			className="flex max-w-full items-center rounded-card border border-border-default bg-surface p-1 shadow-popover max-sm:w-full sm:gap-1"
		>
			{TOOL_IDS.map((id) => (
				<IconButton
					key={id}
					label={t(id)}
					hint={TOOL_KEYS[id].replace("Key", "")}
					active={tool === id}
					className="max-sm:min-w-0 max-sm:flex-1"
					onClick={() => editor.setTool(id)}
				>
					{TOOL_ICONS[id]}
				</IconButton>
			))}
		</div>
	);
}
