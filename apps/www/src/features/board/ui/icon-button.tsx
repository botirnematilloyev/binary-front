import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@binary/ui";

export function IconButton({
	label,
	hint,
	active,
	className,
	children,
	...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "title" | "aria-label"> & {
	label: string;
	/** Klaviatura tugmasi. */
	hint?: string;
	/** Berilsa — yoqib-o'chiriladigan tugma. */
	active?: boolean;
	children: ReactNode;
}) {
	return (
		<button
			type="button"
			aria-label={label}
			aria-pressed={active}
			title={hint === undefined ? label : `${label} — ${hint}`}
			className={cn(
				"flex h-9 min-w-9 cursor-pointer items-center justify-center rounded-control text-fg-secondary transition-colors",
				"hover:bg-surface-hover hover:text-fg disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent",
				"focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent",
				active && "bg-accent-tint text-accent hover:bg-accent-tint hover:text-accent",
				className,
			)}
			{...rest}
		>
			{children}
		</button>
	);
}
