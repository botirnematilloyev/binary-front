import type { ReactNode } from "react";

function Icon({ children }: { children: ReactNode }) {
	return (
		<svg
			viewBox="0 0 24 24"
			className="size-[18px]"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.8"
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden
		>
			{children}
		</svg>
	);
}

export const SelectIcon = () => (
	<Icon>
		<path d="M5 3l14 8-6.5 1.8L9 19z" />
	</Icon>
);

export const HandIcon = () => (
	<Icon>
		<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11m0-6.5v-1a1.5 1.5 0 0 1 3 0V11m0-5.5a1.5 1.5 0 0 1 3 0V13m0-4.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1.5a6 6 0 0 1-4.8-2.4L4.3 14.4a1.5 1.5 0 0 1 2.3-1.9L8 14" />
	</Icon>
);

export const RectIcon = () => (
	<Icon>
		<rect x="4" y="5" width="16" height="14" rx="2.5" />
	</Icon>
);

export const DiamondIcon = () => (
	<Icon>
		<path d="M12 3l9 9-9 9-9-9z" />
	</Icon>
);

export const EllipseIcon = () => (
	<Icon>
		<ellipse cx="12" cy="12" rx="9" ry="7.5" />
	</Icon>
);

export const NodeIcon = () => (
	<Icon>
		<circle cx="12" cy="12" r="8.5" />
		<path d="M10.5 9.5L12.5 8v8" />
	</Icon>
);

export const StructureIcon = () => (
	<Icon>
		<path d="M3 4h18v6H3zM9 4v6M15 4v6M6 14v6M3 17h6M14 17h7M17.5 13.5v7" />
	</Icon>
);

export const ArrowIcon = () => (
	<Icon>
		<path d="M4 12h16M14 6l6 6-6 6" />
	</Icon>
);

export const LineIcon = () => (
	<Icon>
		<path d="M4 12h16" />
	</Icon>
);

export const TextIcon = () => (
	<Icon>
		<path d="M5 7V4h14v3M12 4v16M9 20h6" />
	</Icon>
);

export const EraserIcon = () => (
	<Icon>
		<path d="M9 20l-5-5a2 2 0 0 1 0-2.8L12.2 4a2 2 0 0 1 2.8 0L20 9a2 2 0 0 1 0 2.8L11.8 20zM8 8.2l7.8 7.8M9 20h11" />
	</Icon>
);

export const DuplicateIcon = () => (
	<Icon>
		<rect x="9" y="9" width="11" height="11" rx="2" />
		<path d="M5 15H4V6a2 2 0 0 1 2-2h9v1" />
	</Icon>
);

export const PenIcon = () => (
	<Icon>
		<path d="M4 20l1-4.5L16.5 4a2 2 0 0 1 2.8 0l.7.7a2 2 0 0 1 0 2.8L8.5 19z" />
	</Icon>
);

export const UndoIcon = () => (
	<Icon>
		<path d="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />
	</Icon>
);

export const RedoIcon = () => (
	<Icon>
		<path d="M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3" />
	</Icon>
);

export const TrashIcon = () => (
	<Icon>
		<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />
	</Icon>
);

export const FitIcon = () => (
	<Icon>
		<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
	</Icon>
);
