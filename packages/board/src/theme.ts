/**
 * Elementda rangning O'ZI emas, nomi saqlanadi: qorong'i mavzuda
 * chizilgan doska yorug'ida ham o'qiladi.
 */
export const COLOR_NAMES = ["fg", "accent", "success", "danger", "warning"] as const;
export type ColorName = (typeof COLOR_NAMES)[number];

/** Joriy mavzudagi CSS qiymatlar. Ularni ilova beradi. */
export type BoardTheme = Record<ColorName, string> & {
	/** `font-family` ro'yxati. */
	font: string;
	/** Tutqichlar ichi — doska foni. */
	handle: string;
};
