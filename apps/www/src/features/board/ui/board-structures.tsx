import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import {
	buildStructure,
	measureText,
	STRUCTURE_KINDS,
	type BoardEditor,
	type StructureError,
	type StructureKind,
} from "@binary/board";
import { Button, cn } from "@binary/ui";
import { readBoardTheme } from "../read-theme";

const CHIP =
	"h-8 cursor-pointer rounded-control border px-2.5 text-[12.5px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent";
const chip = (active: boolean) =>
	cn(CHIP, active ? "border-accent bg-accent-tint text-accent" : "border-border-default text-fg-secondary hover:text-fg");

/**
 * Matndan massiv, jadval, daraxt yoki graf yasash. Birinchi namuna
 * oldindan turadi: ko'p hollarda bitta tugmani bosish kifoya.
 */
export function BoardStructures({
	editor,
	samples,
	onClose,
}: {
	editor: BoardEditor;
	samples: readonly string[];
	onClose: () => void;
}) {
	const t = useTranslations("board.structures");
	const id = useId();
	const [kind, setKind] = useState<StructureKind>(samples.length > 0 ? "auto" : "array");
	const [text, setText] = useState(samples[0] ?? "");
	const [directed, setDirected] = useState(false);
	const [error, setError] = useState<StructureError | null>(null);

	const insert = () => {
		const { font } = readBoardTheme();
		const result = buildStructure(kind, text, {
			style: editor.style,
			directed,
			measure: (value, size) => measureText(value, size, font),
		});
		if (typeof result === "string") {
			setError(result);
			return;
		}
		editor.place(result);
		onClose();
	};

	return (
		<form
			aria-label={t("title")}
			onSubmit={(event) => {
				event.preventDefault();
				insert();
			}}
			onKeyDown={(event) => {
				if (event.key === "Escape") onClose();
				if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
					event.preventDefault();
					insert();
				}
			}}
			className="absolute inset-x-2 top-26 z-10 mx-auto flex max-h-[calc(100%-7rem)] max-w-md flex-col gap-3 overflow-y-auto rounded-card border border-border-strong bg-surface p-4 shadow-popover sm:top-17"
		>
			<div role="group" aria-label={t("kind")} className="flex flex-wrap gap-1.5">
				{STRUCTURE_KINDS.map((item) => (
					<button
						key={item}
						type="button"
						aria-pressed={kind === item}
						className={chip(kind === item)}
						onClick={() => {
							setKind(item);
							setError(null);
						}}
					>
						{t(`kinds.${item}`)}
					</button>
				))}
			</div>

			<div className="flex flex-wrap items-center gap-1.5">
				<label htmlFor={id} className="mr-auto text-[13px] font-semibold">
					{t("input")}
				</label>
				{samples.map((sample, i) => (
					<button
						key={i}
						type="button"
						aria-pressed={text === sample}
						className={chip(text === sample)}
						onClick={() => {
							setText(sample);
							setError(null);
						}}
					>
						{t("sample", { number: i + 1 })}
					</button>
				))}
			</div>
			<textarea
				id={id}
				autoFocus
				value={text}
				rows={5}
				spellCheck={false}
				aria-invalid={error !== null}
				aria-describedby={`${id}-hint`}
				onChange={(event) => {
					setText(event.target.value);
					setError(null);
				}}
				// 16px dan kichik bo'lsa, iPhone maydonga tegilganda sahifani kattalashtiradi.
				className="w-full resize-y rounded-control border border-border-strong bg-canvas px-3 py-2 font-mono text-base outline-none focus:border-accent sm:text-[13px]"
			/>
			<p
				id={`${id}-hint`}
				aria-live="polite"
				className={cn("text-[12.5px]", error === null ? "text-fg-muted" : "text-danger")}
			>
				{error === null ? t(`hints.${kind}`) : t(`errors.${error}`)}
			</p>

			{kind === "graph" && (
				<label className="flex cursor-pointer items-center gap-2 text-[13px]">
					<input
						type="checkbox"
						checked={directed}
						onChange={(event) => setDirected(event.target.checked)}
						className="size-4 accent-accent"
					/>
					{t("directed")}
				</label>
			)}

			<div className="flex justify-end gap-2">
				<Button type="button" variant="outline" size="sm" onClick={onClose}>
					{t("close")}
				</Button>
				<Button type="submit" size="sm">
					{t("insert")}
				</Button>
			</div>
		</form>
	);
}
