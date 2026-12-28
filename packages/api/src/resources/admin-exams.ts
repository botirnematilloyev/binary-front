import { z } from "zod";
import { query, request, type RequestOptions } from "../http";
import { certificateSchema, examStatusSchema } from "./exams";

/*
 * Sertifikat imtihonlari natijasi — FAQAT admin (role 3), `admin-users`
 * bilan bir xil sababdan.
 */

const examSchema = z.object({
	id: z.number().int(),
	status: examStatusSchema,
	user: z.object({
		id: z.number().int(),
		username: z.string(),
		full_name: z.string().nullable(),
	}),
	subject: z.record(z.string(), z.string()),
	solved: z.number().int(),
	required: z.number().int(),
	problem_count: z.number().int(),
	started_at: z.number().int(),
	deadline_at: z.number().int(),
	/** Muddatidan oldin yakunlangan bo'lsa. */
	finished_at: z.number().int().nullable(),
	/** Tashqaridan matn qo'yishga urinishlar (qo'yilmagan). */
	paste_count: z.number().int(),
	/** Imtihon oynasidan chiqishlar. */
	leave_count: z.number().int(),
	certificate: certificateSchema.nullable(),
});

const examDetailSchema = examSchema.extend({
	problems: z.array(
		z.object({
			ordinal: z.number().int(),
			id: z.number().int(),
			slug: z.string(),
			title: z.string(),
			solved: z.boolean(),
			attempts: z.number().int(),
			/** Birinchi qabul qilingan yechim, bo'lmasa oxirgisi. */
			submission_id: z.number().int().nullable(),
			submitted_at: z.number().int().nullable(),
		}),
	),
});

export type AdminExamDto = z.infer<typeof examSchema>;
export type AdminExamDetailDto = z.infer<typeof examDetailSchema>;
export type ExamStatus = z.infer<typeof examStatusSchema>;

type AdminOptions = RequestOptions & { token: string };

export interface ListExamsParams {
	page?: number | undefined;
	perPage?: number | undefined;
	/** Username, ism yoki sertifikat raqami. */
	query?: string | undefined;
	status?: ExamStatus | undefined;
}

export function list(params: ListExamsParams, options: AdminOptions) {
	const search = query({
		page: params.page,
		per_page: params.perPage,
		q: params.query,
		status: params.status,
	});
	return request(
		`/admin/exams${search}`,
		z.object({
			exams: z.array(examSchema),
			total: z.number().int(),
			page: z.number().int(),
			per_page: z.number().int(),
		}),
		options,
	);
}

export function get(id: number, params: { lang?: string | undefined }, options: AdminOptions) {
	return request(`/admin/exams/${id}${query({ lang: params.lang })}`, examDetailSchema, options);
}

/** Ismdagi xatoni tuzatadi; raqam va QR o'zgarmaydi. */
export function renameCertificate(number: string, fullName: string, options: AdminOptions) {
	return request(`/admin/certificates/${encodeURIComponent(number)}`, certificateSchema, {
		...options,
		method: "PATCH",
		body: { full_name: fullName },
	});
}
