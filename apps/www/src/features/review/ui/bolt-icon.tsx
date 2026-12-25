import { cn } from "@binary/ui";

/** Charxlash belgisi — hamma joyda shu bitta shakl. To'la: yoqilgan. */
export function BoltIcon({ filled = false, className }: { filled?: boolean; className?: string }) {
	return (
		<svg
			aria-hidden
			viewBox="0 0 24 24"
			fill={filled ? "currentColor" : "none"}
			stroke="currentColor"
			strokeWidth={2}
			strokeLinecap="round"
			strokeLinejoin="round"
			className={cn("size-[17px] shrink-0", className)}
		>
			<path d="M13.5 2.5 4.5 13.5H11L10 21.5 19.5 10H12.8z" />
		</svg>
	);
}
