/**
 * Sahifa yopilayotganda yoki yashirilganda (refresh, tabni yopish, boshqa
 * ilovaga o'tish) chaqiradi.
 *
 * `beforeunload` emas, `pagehide` + `visibilitychange`: mobil brauzerlar
 * `beforeunload` ni ishonchli chaqirmaydi, fon tabini esa
 * ogohlantirmasdan o'ldiradi.
 */
export function onPageHide(listener: () => void): () => void {
	const onVisibility = () => {
		if (document.visibilityState === "hidden") listener();
	};
	window.addEventListener("pagehide", listener);
	document.addEventListener("visibilitychange", onVisibility);
	return () => {
		window.removeEventListener("pagehide", listener);
		document.removeEventListener("visibilitychange", onVisibility);
	};
}
