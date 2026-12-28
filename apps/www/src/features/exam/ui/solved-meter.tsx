import { useTranslations } from "next-intl";
import { cn } from "@binary/ui";

/** Har masalaga bitta bo'lak va o'tish chegarasi: qancha qolgani bir qarashda. */
export function SolvedMeter({
	solved,
	total,
	required,
}: {
	solved: number;
	total: number;
	required: number;
}) {
	const t = useTranslations("exam");
	const enough = solved >= required;
	return (
		<div>
			<div role="img" aria-label={t("solvedOf", { solved, required })} className="flex gap-1">
				{Array.from({ length: total }, (_, index) => (
					<span
						key={index}
						className={cn(
							"h-2.5 flex-1 rounded-[3px]",
							index < solved ? (enough ? "bg-success" : "bg-accent") : "bg-surface-muted",
						)}
					/>
				))}
			</div>
			<div
				aria-hidden
				className="mt-1 flex justify-end border-r-2 border-fg-subtle pr-2 text-xs text-fg-muted"
				style={{ width: `${(required / total) * 100}%` }}
			>
				{t("passMark", { required })}
			</div>
		</div>
	);
}
