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
	NodeIcon,
	PenIcon,
	RectIcon,
	SelectIcon,
	StructureIcon,
	TextIcon,
} from "./icons";

const TOOL_ICONS: Record<ToolId, ReactNode> = {
	select: <SelectIcon />,
	hand: <HandIcon />,
	rect: <RectIcon />,
	diamond: <DiamondIcon />,
	ellipse: <EllipseIcon />,
	node: <NodeIcon />,
	arrow: <ArrowIcon />,
	line: <LineIcon />,
	pen: <PenIcon />,
	text: <TextIcon />,
	eraser: <EraserIcon />,
};

export function BoardToolbar({
	editor,
	structuresOpen,
	onToggleStructures,
}: {
	editor: BoardEditor;
	structuresOpen: boolean;
	onToggleStructures: () => void;
}) {
	const t = useTranslations("board");
	const { tool } = useSyncExternalStore(editor.subscribe, editor.getState, editor.getState);

	return (
		<div
			role="toolbar"
			aria-label={t("tools")}
			// Telefonda ikki qator: o'n ikkita tugma bir qatorda barmoqqa tor.
			className="flex max-w-full items-center rounded-card border border-border-default bg-surface p-1 shadow-popover max-sm:grid max-sm:w-full max-sm:grid-cols-6 sm:gap-1"
		>
			{TOOL_IDS.map((id) => (
				<IconButton
					key={id}
					label={t(id)}
					hint={TOOL_KEYS[id].replace("Key", "")}
					active={tool === id}
					onClick={() => editor.setTool(id)}
				>
					{TOOL_ICONS[id]}
				</IconButton>
			))}
			<IconButton
				label={t("structures.title")}
				aria-expanded={structuresOpen}
				className={structuresOpen ? "bg-surface-hover text-fg" : ""}
				onClick={onToggleStructures}
			>
				<StructureIcon />
			</IconButton>
		</div>
	);
}
