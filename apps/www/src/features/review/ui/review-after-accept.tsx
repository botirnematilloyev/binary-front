"use client";

import { useTranslations } from "next-intl";
import { Panel } from "@binary/ui";
import { Link } from "@/i18n/navigation";
import { useReviews } from "../review-provider";
import { BoltIcon } from "./bolt-icon";
import { ReviewToggle } from "./review-toggle";
import { ReviewTrack } from "./review-track";

/** Qabul qilingan yechim ostida: qo'shish taklifi yoki takror hisoblangani. */
export function ReviewAfterAccept({
	problemId,
	slug,
	wasDue,
}: {
	problemId: number;
	slug: string;
	/** Masala shu yechimdan oldin takrorlash navbatida turganmi. */
	wasDue: boolean;
}) {
	const t = useTranslations("review");
	const { status, active } = useReviews();
	if (status !== "ready") return null;

	if (wasDue) {
		return (
			<Link href="/charxlash" className="flex items-center gap-2 text-sm font-semibold text-success">
				<BoltIcon filled className="text-gold" />
				{t("counted")}
			</Link>
		);
	}
	// Ro'yxatda turgan masala uchun aytadigan yangi gap yo'q: holati tepada.
	if (active.has(problemId)) return null;

	return (
		<Panel className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
			<ReviewTrack stage={0} />
			<ReviewToggle problemId={problemId} slug={slug} solved withLabel />
		</Panel>
	);
}
