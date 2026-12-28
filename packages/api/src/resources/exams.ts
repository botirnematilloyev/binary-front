import { z } from "zod";
import { query, request, type RequestOptions } from "../http";

/*
 * Sertifikat imtihoni: har mavzudan bittadan masala, cheklangan vaqtda.
 * Yechim yuborish va qoralamalar — `submissionsApi` da, `examId` bilan.
 */
export const examStatusSchema = z.enum(["active", "judging", "passed", "failed"]);

export const examSchema = z.object({
	id: z.number().int(),
	/** Fan slug'i. */
	subject: z.string(),
	status: examStatusSchema,
	/** O'tish uchun kerakli masalalar soni. */
	required: z.number().int(),
	solved: z.number().int(),
	started_at: z.number().int(),
	deadline_at: z.number().int(),
	finished_at: z.number().int().nullable(),
	/** Javob paytidagi server soati: taymer qurilma soatiga tayanmasin. */
	server_now: z.number().int(),
	problems: z.array(
		z.object({
			ordinal: z.number().int(),
			id: z.number().int(),
			slug: z.string(),
			title: z.string(),
			solved: z.boolean(),
			attempts: z.number().int(),
		}),
	),
});

export type ExamDto = z.infer<typeof examSchema>;

export const certificateSchema = z.object({
	/** `FD-K7QX-9M2T-4HWP` — tasodifiy, o'zgarmaydi. */
	number: z.string(),
	full_name: z.string(),
	/** Fan nomi: til → matn. */
	subject: z.record(z.string(), z.string()),
	issued_at: z.number().int(),
});

export type CertificateDto = z.infer<typeof certificateSchema>;

const overviewSchema = z.object({
	state: z.enum(["locked", "available", "cooldown", "active", "judging", "passed"]),
	/** Fandagi masalalar: hammasi yechilgandagina imtihon ochiladi. */
	solved: z.number().int(),
	total: z.number().int(),
	problem_count: z.number().int(),
	required: z.number().int(),
	duration_sec: z.number().int(),
	/** Yiqilgandan keyin kutish; eski server bu maydonni yubormaydi. */
	retry_sec: z.number().int().optional(),
	/** Faqat `cooldown` da. */
	retry_at: z.number().int().nullable(),
	last_exam: z
		.object({
			id: z.number().int(),
			status: examStatusSchema,
			solved: z.number().int(),
			required: z.number().int(),
			started_at: z.number().int(),
		})
		.nullable(),
	/** O'tgan, lekin hali olinmagan bo'lsa — `null`. */
	certificate: certificateSchema.nullable(),
});

export type ExamOverviewDto = z.infer<typeof overviewSchema>;

type Authorized = RequestOptions & { token: string };

/** Fan uchun imtihon yo'q bo'lsa — 404. */
export function getOverview(subject: string, options: Authorized) {
	return request(`/subjects/${encodeURIComponent(subject)}/exam`, overviewSchema, {
		cache: "no-store",
		...options,
	});
}

export function startExam(subject: string, lang: string, options: Authorized) {
	return request(`/subjects/${encodeURIComponent(subject)}/exam${query({ lang })}`, examSchema, {
		...options,
		method: "POST",
	});
}

/** Ketayotgan imtihon; `null` — yo'q. */
export function getCurrentExam(lang: string, options: Authorized) {
	return request(`/exams/current${query({ lang })}`, z.object({ exam: examSchema.nullable() }), {
		cache: "no-store",
		...options,
	});
}

/** O'zining istalgan imtihoni, tugagani ham. */
export function getExam(id: number, lang: string, options: Authorized) {
	return request(`/exams/${id}${query({ lang })}`, examSchema, { cache: "no-store", ...options });
}

/** Yetarli masala yechilmagan bo'lsa — 409: imtihonni to'xtatib bo'lmaydi. */
export function finishExam(id: number, lang: string, options: Authorized) {
	return request(`/exams/${id}/finish${query({ lang })}`, examSchema, { ...options, method: "POST" });
}

export function addExamEvent(id: number, type: "paste" | "leave", options: Authorized) {
	return request(`/exams/${id}/events`, z.object({ status: z.string() }), {
		...options,
		method: "POST",
		body: { type },
	});
}

/** Bir marta: ism keyin o'zgarmaydi. Olib bo'lingan bo'lsa — 409. */
export function issueCertificate(subject: string, fullName: string, options: Authorized) {
	return request(`/subjects/${encodeURIComponent(subject)}/certificate`, certificateSchema, {
		...options,
		method: "POST",
		body: { full_name: fullName },
	});
}

/** Ochiq tekshiruv — tokensiz. */
export function getCertificate(number: string, options?: RequestOptions) {
	return request(`/certificates/${encodeURIComponent(number)}`, certificateSchema, {
		cache: "no-store",
		...options,
	});
}
