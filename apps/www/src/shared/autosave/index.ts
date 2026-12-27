import { ApiError } from "@binary/api";

export { onPageHide } from "./on-page-hide";
export { SaveQueue, type SaveQueueOptions } from "./save-queue";

export type AutosaveStatus = "idle" | "saved" | "localOnly" | "failed";

/**
 * Ikki qatlamning umumiy holati. `null` — bu qatlam hali yozilmagan.
 * Brauzerga yozilib, server navbati kutilayotgani ham "saqlandi".
 */
export function autosaveStatus(local: boolean | null, server: boolean | null): AutosaveStatus {
	if (local === null && server === null) return "idle";
	if (server === true || (local === true && server === null)) return "saved";
	return local === true ? "localOnly" : "failed";
}

/**
 * Tarmoq yoki server xatosi o'tkinchi bo'lishi mumkin — keyingi oynada
 * qayta uriniladi. 4xx esa takrorlanganda ham o'zgarmaydi.
 */
export function isTransient(error: unknown): boolean {
	return !(error instanceof ApiError) || !error.isClientFault;
}
