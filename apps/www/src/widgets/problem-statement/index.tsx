import { getTranslations } from "next-intl/server";
import type { ProblemDetailDto } from "@binary/api";
import { Markdown, Panel } from "@binary/ui";

/** Masala sharti: matn, formatlar, namunalar va izoh. Server komponenti. */
export async function ProblemStatement({
	problem,
	showNotes = true,
}: {
	problem: ProblemDetailDto;
	/** Izohda yechim uchun maslahatlar bor — imtihonda ko'rsatilmaydi. */
	showNotes?: boolean;
}) {
	const t = await getTranslations("problem");
	const { statement } = problem;

	return (
		<>
			<Section title={t("statement")}>{statement.legend}</Section>
			{statement.input_format && (
				<Section title={t("inputFormat")}>{statement.input_format}</Section>
			)}
			{statement.output_format && (
				<Section title={t("outputFormat")}>{statement.output_format}</Section>
			)}

			{problem.samples.length > 0 && (
				<section className="mt-7">
					<h2 className="text-lg font-bold">{t("samples")}</h2>
					<div className="mt-3 flex flex-col gap-3">
						{problem.samples.map((sample) => (
							<Panel key={sample.ordinal} className="grid sm:grid-cols-2">
								<Sample label={t("sampleInput")} value={sample.input} />
								<Sample
									label={t("sampleOutput")}
									value={sample.expected_output}
									className="border-t border-border-default sm:border-t-0 sm:border-l"
								/>
							</Panel>
						))}
					</div>
				</section>
			)}

			{showNotes && statement.notes && <Section title={t("notes")}>{statement.notes}</Section>}
		</>
	);
}

function Section({ title, children }: { title: string; children: string }) {
	return (
		<section className="mt-7">
			<h2 className="text-lg font-bold">{title}</h2>
			{/*
			 * Markdown + LaTeX serverda render qilinadi, ya'ni brauzerga
			 * `react-markdown` ham, KaTeX ham yuborilmaydi — faqat tayyor
			 * HTML. Qidiruv tizimi ham shartni to'liq ko'radi.
			 */}
			<Markdown className="mt-1">{children}</Markdown>
		</section>
	);
}

function Sample({
	label,
	value,
	className,
}: {
	label: string;
	value: string;
	className?: string;
}) {
	return (
		<div className={className}>
			<p className="border-b border-border-default bg-surface-subtle px-4 py-2 text-[11px] font-bold tracking-wide text-fg-subtle">
				{label}
			</p>
			<pre className="overflow-x-auto px-4 py-3 font-mono text-[13px] leading-relaxed">
				{value}
			</pre>
		</div>
	);
}
