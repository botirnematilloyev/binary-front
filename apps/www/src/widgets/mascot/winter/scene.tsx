"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { type Group, MathUtils } from "three";
import { useSnow } from "@/features/winter/settings";
import {
	createWinterLights,
	createWinterMascot,
	WINTER_CAMERA,
	type WinterMascot,
} from "./index";

/** Y bo'yicha burilish ±11°: yuz doim odamga qarab turadi. */
const SWING_Y = 0.2;
/** Harakat kamaytirilganda maskot shu kadrda qotadi (soniya). */
const STILL_AT = 1.4;
/** O'sha rejimda qor to'xtamaydi, faqat sekinlashadi. */
const CALM_SPEED = 0.5;
const JUMP_SECONDS = 0.6;

function Figure({ kind, reduced }: { kind: WinterMascot; reduced: boolean }) {
	const mascot = useMemo(() => createWinterMascot(kind), [kind]);
	const lights = useMemo(() => createWinterLights(), []);
	const snowing = useSnow();
	const invalidate = useThree((state) => state.invalidate);
	const holder = useRef<Group>(null);
	const look = useRef({ lookX: 0, lookY: 0 });
	const jump = useRef(0);

	useEffect(() => () => mascot.dispose(), [mascot]);

	// `demand` rejimida kadr o'zi yangilanmaydi.
	useEffect(() => invalidate(), [snowing, invalidate]);

	/*
	 * Butun OYNA tinglanadi, faqat tuval emas: maskot sahifadagi
	 * sichqonchaga — sarlavha yoki tugma ustida bo'lsa ham — qaraydi.
	 */
	useEffect(() => {
		if (reduced) return;
		const onMove = (event: PointerEvent) => {
			look.current.lookX = (event.clientX / window.innerWidth - 0.7) * 1.8;
			look.current.lookY = 0.8 - (event.clientY / window.innerHeight) * 1.8;
		};
		window.addEventListener("pointermove", onMove, { passive: true });
		return () => window.removeEventListener("pointermove", onMove);
	}, [reduced]);

	useFrame((state, delta) => {
		if (reduced) {
			mascot.update(
				STILL_AT,
				{ lookX: 0, lookY: 0 },
				snowing,
				state.clock.elapsedTime * CALM_SPEED,
			);
			return;
		}
		const t = state.clock.elapsedTime;
		mascot.update(t, look.current, snowing);
		if (holder.current !== null) {
			holder.current.rotation.y = Math.sin(t * 0.45) * SWING_Y;
		}

		// Bosilganda sakraydi: parabola, yerga qaytganda to'xtaydi.
		jump.current = Math.max(0, jump.current - delta / JUMP_SECONDS);
		const p = jump.current;
		mascot.figure.position.y = 4 * p * (1 - p) * 0.35;
	});

	return (
		<>
			<primitive object={lights} />
			<group
				ref={holder}
				onClick={(event) => {
					event.stopPropagation();
					if (!reduced && jump.current === 0) jump.current = 1;
				}}
			>
				<primitive object={mascot.root} />
			</group>
		</>
	);
}

/** Tor ekranda kamera uzoqlashadi — qop va qo'llar kesilib qolmasin. */
function FitCamera() {
	useFrame(({ camera, size }) => {
		const aspect = size.width / Math.max(1, size.height);
		camera.position.z = WINTER_CAMERA.distance * MathUtils.clamp(0.95 / aspect, 1, 2);
	});
	return null;
}

export default function WinterScene({
	kind,
	reduced,
	paused,
}: {
	kind: WinterMascot;
	reduced: boolean;
	/** Ekrandan chiqib ketgan: render halqasi to'xtaydi. */
	paused: boolean;
}) {
	const [hovered, setHovered] = useState(false);
	const snowing = useSnow();
	// Maskot ham, qor ham qimirlamasa, halqa bekorga aylanmaydi.
	const still = reduced && !snowing;

	return (
		<div
			className="h-full w-full"
			style={{ cursor: hovered && !reduced ? "pointer" : "default" }}
			onPointerEnter={() => setHovered(true)}
			onPointerLeave={() => setHovered(false)}
		>
			<Canvas
				dpr={[1, 2]}
				shadows="percentage"
				camera={{
					position: [0, WINTER_CAMERA.y, WINTER_CAMERA.distance],
					rotation: [0, 0, 0],
					fov: WINTER_CAMERA.fov,
				}}
				frameloop={still || paused ? "demand" : "always"}
			>
				<FitCamera />
				<Figure kind={kind} reduced={reduced} />
			</Canvas>
		</div>
	);
}
