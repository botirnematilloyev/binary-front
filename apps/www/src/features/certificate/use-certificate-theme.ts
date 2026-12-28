import { useSyncExternalStore } from "react";
import { toCertificateTheme, type CertificateTheme } from "./design";

function subscribe(listener: () => void) {
	const observer = new MutationObserver(listener);
	observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
	return () => observer.disconnect();
}

/** Sertifikat rangi saytning hozirgi mavzusiga ergashadi. */
export function useCertificateTheme(): CertificateTheme {
	return useSyncExternalStore(
		subscribe,
		() => toCertificateTheme(document.documentElement.dataset.theme),
		() => "light",
	);
}
