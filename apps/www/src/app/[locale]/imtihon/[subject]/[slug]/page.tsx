import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ApiError, problemsApi, submissionsApi } from "@binary/api";
import { formatMemory, formatSeconds } from "@/shared/format";
import { apiLangOf, type Locale } from "@/shared/i18n/locales";
import { ExamWorkspace } from "@/widgets/exam-workspace";
import { ProblemStatement } from "@/widgets/problem-statement";

export const revalidate = 300;

interface PageProps {
	params: Promise<{ locale: Locale; subject: string; slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
	const { locale } = await params;
	const t = await getTranslations({ locale, namespace: "exam" });
	return { title: t("title"), robots: { index: false, follow: false } };
}

export default async function ExamProblemPage({ params }: PageProps) {
	const { locale, subject, slug } = await params;
	setRequestLocale(locale);
	const t = await getTranslations("problem");

	const [problem, { languages }] = await Promise.all([
		problemsApi.getProblem(slug, apiLangOf(locale), { revalidate }).catch((error: unknown) => {
			if (error instanceof ApiError && error.status === 404) notFound();
			throw error;
		}),
		submissionsApi.listLanguages({ revalidate: 3600 }),
	]);

	return (
		<ExamWorkspace
			key={slug}
			subject={subject}
			slug={slug}
			problemId={problem.id}
			languages={languages}
			samples={problem.samples}
			testCount={problem.test_count}
		>
			<article className="min-w-0">
				<h1 className="text-[28px] font-bold">{problem.statement.title}</h1>
				<p className="mt-2 font-mono text-[12.5px] text-fg-muted">
					{t("time")}: {formatSeconds(problem.time_limit_ms)} · {t("memory")}:{" "}
					{formatMemory(problem.memory_limit_kb)}
				</p>
				{/* Mavzu va izoh ko'rsatilmaydi: ular yechim usulini aytib qo'yadi. */}
				<ProblemStatement problem={problem} showNotes={false} />
			</article>
		</ExamWorkspace>
	);
}
