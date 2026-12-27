import type { BoardTheme } from "@binary/board";

/** Canvas CSS o'zgaruvchisini tushunmaydi — unga tayyor rang kerak. */
export function readBoardTheme(): BoardTheme {
	const style = getComputedStyle(document.documentElement);
	const read = (name: string) => style.getPropertyValue(`--binary-${name}`).trim();
	return {
		fg: read("fg"),
		accent: read("accent"),
		success: read("success"),
		danger: read("danger"),
		warning: read("warning"),
		handle: read("surface"),
		// `next/font` yasagan nomlar bilan, zaxira shriftlari ham ichida.
		font: getComputedStyle(document.body).fontFamily,
	};
}

/** Mavzu `<html data-theme>` da yashaydi — uni kim almashtirgani muhim emas. */
export function onThemeChange(listener: () => void): () => void {
	const observer = new MutationObserver(listener);
	observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
	return () => observer.disconnect();
}
