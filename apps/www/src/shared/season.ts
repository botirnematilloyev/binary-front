"use client";

import { useEffect, useState } from "react";

/** Qish bezagi 1-dekabrdan 31-yanvargacha turadi. */
const WINTER_MONTHS = [11, 0];

/**
 * Hozir qish bezagi kerakmi? Aniqlanguncha — `null`.
 *
 * Sana faqat BRAUZERDA o'qiladi: sahifa statik va keshlanadi, serverda
 * hisoblangan javob esa eskirib, gidratsiyada nomuvofiqlik berardi.
 */
export function useIsWinter(): boolean | null {
	const [winter, setWinter] = useState<boolean | null>(null);
	useEffect(() => {
		setWinter(WINTER_MONTHS.includes(new Date().getMonth()));
	}, []);
	return winter;
}
