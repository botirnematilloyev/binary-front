"use client";

import { useSyncExternalStore } from "react";

/*
 * Qor holati React'dan TASHQARIDA: tugma sarlavhada, qor
 * layout'da, maskot esa sahifada — ularning umumiy otasi server
 * komponenti, ya'ni Context uchun yana bir o'ram kerak bo'lardi.
 */
const SNOW_KEY = "binary:snow";

const listeners = new Set<() => void>();
const emit = () => {
	for (const listener of listeners) listener();
};

/** `null` — hali o'qilmagan. */
let snow: boolean | null = null;

function readSnow() {
	if (snow === null) {
		try {
			snow = localStorage.getItem(SNOW_KEY) !== "off";
		} catch {
			snow = true;
		}
	}
	return snow;
}

function subscribe(onChange: () => void) {
	// Boshqa varaqda o'chirilgan qor shu yerda ham to'xtaydi.
	const onStorage = (event: StorageEvent) => {
		if (event.key !== SNOW_KEY) return;
		snow = event.newValue !== "off";
		emit();
	};
	listeners.add(onChange);
	window.addEventListener("storage", onStorage);
	return () => {
		listeners.delete(onChange);
		window.removeEventListener("storage", onStorage);
	};
}

export const useSnow = () => useSyncExternalStore(subscribe, readSnow, () => true);

export function toggleSnow() {
	snow = !readSnow();
	try {
		localStorage.setItem(SNOW_KEY, snow ? "on" : "off");
	} catch {
		// Maxfiy rejim: tanlov shu tashrif uchun baribir ishlaydi.
	}
	emit();
}
