"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@binary/ui";
import { useSnow } from "@/features/winter/settings";
import { useIsWinter } from "@/shared/season";

interface Flake {
	x: number;
	y: number;
	/** 0 — uzoqda (mayda, xira, sekin), 1 — yaqinda. */
	depth: number;
	digit: "0" | "1";
	phase: number;
}

/** Bitta dona uchun ekran yuzasi: katta monitorda ham zichlik bir xil. */
const AREA_PER_FLAKE = 15_000;
const MAX_FLAKES = 130;
/** O'chirilganda qor shu vaqt ichida ohista yo'qoladi (CSS bilan mos). */
const FADE_MS = 500;
/** "Harakatni kamaytirish" yoqilganda tushish tezligi shuncha marta kam. */
const CALM_SPEED = 0.5;

/**
 * Qor yog'ishi — parchalar o'rnida 0 va 1.
 *
 * Kontent ORQASIDA turadi (`-z-10`) va bosishlarni o'tkazib yuboradi:
 * bezak matnni o'qishga ham, tugmalarga ham xalaqit bermasligi kerak.
 * Yuzta DOM element o'rniga bitta 2D tuval — layout umuman qayta
 * hisoblanmaydi.
 *
 * `prefers-reduced-motion` da qor TO'XTAMAYDI, faqat tinchlanadi: sekin
 * tushadi, tebranmaydi. Ko'p telefonlarda bu rejim batareya tejash bilan
 * birga yoqiladi va qotgan qor xatodek ko'rinardi. Butunlay o'chirish
 * uchun sarlavhada tugma bor.
 */
export function BinarySnow() {
	const winter = useIsWinter();
	const enabled = useSnow();
	const [running, setRunning] = useState(true);

	// Halqa xiralashish tugagach to'xtaydi — o'chiq qor protsessorni yemaydi.
	useEffect(() => {
		if (enabled) {
			setRunning(true);
			return;
		}
		const timer = window.setTimeout(() => setRunning(false), FADE_MS);
		return () => window.clearTimeout(timer);
	}, [enabled]);

	const ref = useRef<HTMLCanvasElement>(null);

	useEffect(() => {
		const canvas = ref.current;
		const ctx = canvas?.getContext("2d");
		if (!winter || !canvas || !ctx) return;

		const media = window.matchMedia("(prefers-reduced-motion: reduce)");
		let width = 0;
		let height = 0;
		let color = "";
		let family = "monospace";
		let flakes: Flake[] = [];
		let frame = 0;
		let last = 0;

		const draw = (time: number) => {
			ctx.clearRect(0, 0, width, height);
			ctx.fillStyle = color;
			for (const flake of flakes) {
				const size = 10 + flake.depth * 13;
				const x = flake.x + Math.sin(time * 0.7 + flake.phase) * 14;
				ctx.save();
				ctx.translate(x, flake.y);
				ctx.rotate(Math.sin(time * 0.9 + flake.phase) * 0.35);
				ctx.globalAlpha = 0.18 + flake.depth * 0.34;
				ctx.font = `600 ${size}px ${family}`;
				ctx.fillText(flake.digit, 0, 0);
				ctx.restore();
			}
		};

		const step = (now: number) => {
			// Varaq fonda turib qaytganda donalar "sakrab" ketmasin. Chegara
			// keng: sekin telefonda (5+ kadr/s) ham qor o'z tezligida tushadi.
			const delta = Math.min(0.2, (now - last) / 1000);
			last = now;
			const calm = media.matches;
			const speed = calm ? CALM_SPEED : 1;
			for (const flake of flakes) {
				flake.y += (16 + flake.depth * 42) * speed * delta;
				if (flake.y > height + 24) {
					flake.y = -24;
					flake.x = Math.random() * width;
				}
			}
			// Vaqt 0 da turadi — tebranish va og'ish yo'q, faqat tushish.
			draw(calm ? 0 : now / 1000);
			frame = requestAnimationFrame(step);
		};

		const readTheme = () => {
			const style = getComputedStyle(canvas);
			color = style.color;
			family = style.fontFamily;
		};

		const resize = () => {
			const ratio = Math.min(2, window.devicePixelRatio || 1);
			const nextWidth = window.innerWidth;
			const nextHeight = window.innerHeight;
			// Mavjud donalar yangi o'lchamga cho'ziladi, qaytadan sochilmaydi.
			for (const flake of flakes) {
				flake.x *= nextWidth / (width || nextWidth);
				flake.y *= nextHeight / (height || nextHeight);
			}
			width = nextWidth;
			height = nextHeight;
			canvas.width = Math.round(width * ratio);
			canvas.height = Math.round(height * ratio);
			ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

			const count = Math.min(
				MAX_FLAKES,
				Math.round((width * height) / AREA_PER_FLAKE),
			);
			flakes = flakes.slice(0, count);
			while (flakes.length < count) {
				flakes.push({
					x: Math.random() * width,
					y: Math.random() * height,
					// Kvadrat: uzoqdagilar ko'proq, yaqindagilar kam.
					depth: Math.random() ** 2,
					digit: Math.random() < 0.5 ? "0" : "1",
					phase: Math.random() * Math.PI * 2,
				});
			}
		};

		readTheme();
		resize();
		last = performance.now();
		frame = requestAnimationFrame(step);

		// Tema `<html data-theme>` orqali almashadi — rang ham ergashadi.
		const themes = new MutationObserver(readTheme);
		themes.observe(document.documentElement, {
			attributes: true,
			attributeFilter: ["data-theme", "class"],
		});
		window.addEventListener("resize", resize);

		return () => {
			cancelAnimationFrame(frame);
			themes.disconnect();
			window.removeEventListener("resize", resize);
		};
	}, [winter, running]);

	if (!winter || !running) return null;
	return (
		<canvas
			ref={ref}
			aria-hidden
			className={cn(
				"pointer-events-none fixed inset-0 -z-10 h-full w-full font-mono text-accent transition-opacity duration-500",
				!enabled && "opacity-0",
			)}
		/>
	);
}
