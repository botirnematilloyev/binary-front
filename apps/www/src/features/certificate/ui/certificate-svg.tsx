"use client";

import { useEffect, useMemo, useState } from "react";
import {
	drawCertificate,
	PAGE,
	type CertificateContent,
	type CertificateTheme,
	type FontWeight,
	type Measure,
} from "../design";

const FAMILY = "Certificate";

/** Matn kengligi PDF dagi shriftning o'zi bilan o'lchanadi. */
function useMeasure(): Measure | null {
	const [measure, setMeasure] = useState<Measure | null>(null);
	useEffect(() => {
		let cancelled = false;
		const weights: FontWeight[] = [400, 600, 700, 800];
		void Promise.all(weights.map((weight) => document.fonts.load(`${weight} 16px ${FAMILY}`)))
			// Shrift kelmasa ham ko'rinish chiqsin — zaxira shrift bilan.
			.catch(() => {})
			.then(() => {
				const context = document.createElement("canvas").getContext("2d");
				if (cancelled || context === null) return;
				context.fontKerning = "none";
				setMeasure(() => (text: string, weight: FontWeight) => {
					context.font = `${weight} 100px ${FAMILY}, sans-serif`;
					return context.measureText(text).width / 100;
				});
			});
		return () => {
			cancelled = true;
		};
	}, []);
	return measure;
}

export function CertificateSvg({
	content,
	theme,
	label,
}: {
	content: CertificateContent;
	theme: CertificateTheme;
	label: string;
}) {
	const measure = useMeasure();
	const items = useMemo(
		() => (measure === null ? [] : drawCertificate(content, theme, measure)),
		[content, measure, theme],
	);

	return (
		<svg
			role="img"
			aria-label={label}
			viewBox={`0 0 ${PAGE.width} ${PAGE.height}`}
			className="block h-auto w-full rounded-control border border-border-default bg-white"
			style={{ fontFamily: `${FAMILY}, sans-serif`, fontKerning: "none", fontVariantLigatures: "none" }}
		>
			{items.map((item, index) => {
				switch (item.kind) {
					case "rect":
						return <rect key={index} x={item.x} y={item.y} width={item.width} height={item.height} fill={item.fill} />;
					case "path":
						return (
							<path
								key={index}
								d={item.d}
								fill={item.fill}
								transform={`translate(${item.x} ${item.y}) scale(${item.scale})`}
							/>
						);
					case "logo":
						return (
							<image
								key={index}
								href="/certificate/logo.png"
								x={item.x}
								y={item.y}
								width={item.width}
								height={item.height}
							/>
						);
					case "text":
						return (
							<text
								key={index}
								x={item.x}
								y={item.y}
								fontSize={item.size}
								fontWeight={item.weight}
								fill={item.fill}
								letterSpacing={item.spacing ?? 0}
								textAnchor={item.align === "right" ? "end" : "start"}
							>
								{item.text}
							</text>
						);
				}
			})}
		</svg>
	);
}
