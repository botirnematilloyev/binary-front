import { z } from "zod";
import { query, request, type RequestOptions } from "../http";

/*
 * "Charxlash" — yechilgan masalalarni 1, 3, 7, 21 kunlik oraliq bilan
 * qayta yechish ro'yxati. Bosqichni server o'zi oshiradi: muddati kelgan
 * masalada yechim qabul qilinsa, mijoz hech narsa yubormaydi.
 */
export const reviewSchema = z.object({
	problem: z.object({
		id: z.number().int(),
		slug: z.string(),
		title: z.string(),
	}),
	/** Bajarilgan takrorlashlar soni, `total_stages` dan. */
	stage: z.number().int(),
	total_stages: z.number().int(),
	is_due: z.boolean(),
	/** Kunning boshlanishi (Toshkent). `null` — hamma bosqich tugagan. */
	due_at: z.number().int().nullable(),
	added_at: z.number().int(),
	last_reviewed_at: z.number().int().nullable(),
});

export type ReviewDto = z.infer<typeof reviewSchema>;

const summarySchema = z.object({
	due: z.array(z.object({ problem_id: z.number().int(), due_at: z.number().int() })),
	/** Ro'yxatda turgan, hali tugamagan masalalar. */
	problem_ids: z.array(z.number().int()),
});

export type ReviewSummaryDto = z.infer<typeof summarySchema>;

const statusSchema = z.object({ status: z.string() });

export function listReviews(lang: string, options: RequestOptions & { token: string }) {
	return request(`/reviews${query({ lang })}`, z.object({ reviews: z.array(reviewSchema) }), {
		cache: "no-store",
		...options,
	});
}

export function getReviewSummary(options: RequestOptions & { token: string }) {
	return request("/reviews/summary", summarySchema, { cache: "no-store", ...options });
}

/** Faqat yechilgan masala uchun; aks holda 422. Takrorlash xavfsiz. */
export function addReview(slug: string, options: RequestOptions & { token: string }) {
	return request(`/problems/${encodeURIComponent(slug)}/review`, statusSchema, {
		...options,
		method: "PUT",
	});
}

/** Bosqich ham o'chadi. */
export function removeReview(slug: string, options: RequestOptions & { token: string }) {
	return request(`/problems/${encodeURIComponent(slug)}/review`, statusSchema, {
		...options,
		method: "DELETE",
	});
}
