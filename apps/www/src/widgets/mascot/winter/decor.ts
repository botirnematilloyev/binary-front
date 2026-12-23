import * as THREE from "three";
import {
	add,
	ball,
	boxGeometry,
	digit,
	fluff,
	gift,
	goldPaint,
	group,
	lathe,
	mat,
	tube,
	type V3,
} from "./kit";
import type { Motion } from "./index";

/** Archa: shoxlarida 0/1 o'yinchoqlar, chiroqlari navbat bilan yonadi. */
export function tree(root: THREE.Object3D) {
	const gold = goldPaint();
	const red = mat("#e02b37", 0.3, { metalness: 0.2 });
	const blue = mat("#3f7ff0", 0.3, { metalness: 0.2 });
	const snow = mat("#f7faff", 0.95);
	const ink = mat("#15171c", 0.25);
	const white = mat("#ffffff", 0.35);
	const blush = mat("#ef8f86", 0.9);

	add(root, new THREE.CylinderGeometry(0.2, 0.25, 0.6, 28), mat("#7a4c2a"), [
		0, 0.25, 0,
	]);

	const crown = group(root);
	const tiers = [
		{ y: 0.42, r: 1.32, h: 1.25, color: "#14713f", lobes: 13 },
		{ y: 1.12, r: 1.06, h: 1.12, color: "#1a854b", lobes: 11 },
		{ y: 1.78, r: 0.78, h: 0.98, color: "#229a58", lobes: 9 },
		{ y: 2.38, r: 0.5, h: 0.8, color: "#2cae66", lobes: 7 },
	];

	for (const [index, tier] of tiers.entries()) {
		const mesh = lathe(
			crown,
			mat(tier.color, 0.85),
			[
				[0.02, 0.16],
				[tier.r * 0.7, 0.08],
				[tier.r * 0.97, 0.0],
				[tier.r * 0.98, 0.09],
				[tier.r * 0.62, tier.h * 0.42],
				[tier.r * 0.28, tier.h * 0.76],
				[0.0, tier.h],
			],
			[0, tier.y, 0],
		);
		// Etak to'lqinli: shoxlar uchi pastga va tashqariga chiqadi.
		const position = mesh.geometry.getAttribute("position");
		for (let i = 0; i < position.count; i++) {
			const x = position.getX(i);
			const z = position.getZ(i);
			const radius = Math.hypot(x, z);
			const edge = (radius / tier.r) ** 3;
			const wave = Math.cos(Math.atan2(x, z) * tier.lobes + index);
			const k = 1 + wave * 0.075 * edge;
			position.setXYZ(i, x * k, position.getY(i) - wave * 0.07 * edge, z * k);
		}
		mesh.geometry.computeVertexNormals();
		mesh.rotation.y = Math.PI;

		// Har shox uchida bir uyum qor.
		const spots: { at: V3; r: number }[] = [];
		for (let i = 0; i < tier.lobes; i++) {
			const a = ((i * Math.PI * 2 - index) / tier.lobes) + Math.PI;
			for (const [offset, size] of [
				[0, 0.1],
				[0.1, 0.07],
				[-0.1, 0.075],
			] as const) {
				const r = tier.r * (offset === 0 ? 1.0 : 0.95);
				spots.push({
					at: [
						Math.sin(a + offset) * r,
						tier.y + 0.075 + Math.abs(offset) * 0.35,
						Math.cos(a + offset) * r,
					],
					r: size,
				});
			}
		}
		fluff(crown, snow, spots);
	}

	/** Konus yuzasidagi joy: qavat, burchak, balandlik ulushi. */
	const hang = (tierIndex: number, angle: number, f: number, out: number) => {
		const tier = tiers[tierIndex] ?? { y: 0, r: 1, h: 1 };
		const holder = group(crown, [0, tier.y, 0]);
		holder.rotation.y = angle;
		return group(holder, [
			0,
			tier.h * f,
			tier.r * (0.98 - f * 0.92) + out,
		]);
	};

	const paints = [gold, red, blue];
	const toys: THREE.Group[] = [];
	const plan: [number, number[], number][] = [
		[0, [-1.3, -0.78, -0.26, 0.26, 0.78, 1.3, 2.4, 3.6], 0.36],
		[1, [-1.2, 1.2, 2.5, 3.7], 0.34],
		[2, [-1.0, -0.36, 0.36, 1.0, 2.6, 3.8], 0.38],
		[3, [-0.6, 0.6], 0.4],
	];
	let n = 0;
	for (const [tierIndex, angles, f] of plan) {
		for (const angle of angles) {
			const toy = hang(tierIndex, angle, f, tierIndex === 0 ? 0.31 : 0.2);
			const paint = paints[n % 3] ?? gold;
			add(toy, new THREE.TorusGeometry(0.035, 0.01, 8, 16), gold, [0, 0.03, 0]);
			digit(toy, paint, n % 2 === 0 ? 0 : 1, [0, -0.17, 0], 0.36);
			toys.push(toy);
			n++;
		}
	}

	// Yuz ikkinchi qavatda.
	const face = hang(1, 0, 0.24, 0.03);
	face.rotation.x = -0.35;
	const eyes: THREE.Group[] = [];
	for (const s of [-1, 1]) {
		const eye = group(face, [s * 0.25, 0.08, 0]);
		ball(eye, ink, [0, 0, 0], [0.1, 0.13, 0.07]);
		ball(eye, white, [0.03, 0.05, 0.062], 0.03);
		ball(eye, white, [-0.025, -0.045, 0.062], 0.014);
		eyes.push(eye);
		ball(face, blush, [s * 0.43, -0.06, -0.05], [0.09, 0.055, 0.04]);
	}
	tube(
		face,
		ink,
		[
			[-0.1, -0.03, 0.03],
			[0, -0.1, 0.05],
			[0.1, -0.03, 0.03],
		],
		[0.02, 0.024, 0.02],
	);

	// Chiroqlar: ranglari navbat bilan yonadi.
	const lamps: THREE.MeshStandardMaterial[] = [];
	const hues = ["#ffd75e", "#ff6b6b", "#7db8ff"];
	for (let i = 0; i < 3; i++) {
		const color = hues[i] ?? "#ffffff";
		lamps.push(mat(color, 0.3, { emissive: color, emissiveIntensity: 1 }));
	}
	for (let i = 0; i < 54; i++) {
		const tierIndex = i % 4;
		const spot = hang(tierIndex, i * 2.399, tierIndex === 1 ? 0.5 : 0.4, 0.045);
		// Yuzning ustiga chiroq tushmasin.
		const angle = Math.atan2(Math.sin(i * 2.399), Math.cos(i * 2.399));
		if (tierIndex === 1 && Math.abs(angle) < 0.75) continue;
		ball(spot, lamps[i % 3] ?? gold, [0, 0, 0], 0.045);
	}

	const star = group(crown, [0, 3.3, 0]);
	const shape = new THREE.Shape();
	for (let i = 0; i < 10; i++) {
		const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
		const r = i % 2 === 0 ? 0.3 : 0.14;
		if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
		else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
	}
	shape.closePath();
	const starGeometry = new THREE.ExtrudeGeometry(shape, {
		depth: 0.05,
		bevelEnabled: true,
		bevelSize: 0.05,
		bevelThickness: 0.07,
		bevelSegments: 4,
	});
	starGeometry.center();
	add(
		star,
		starGeometry,
		mat("#ffc93d", 0.25, {
			metalness: 0.4,
			emissive: "#ff9d00",
			emissiveIntensity: 0.35,
		}),
	);

	gift(root, red, white, [-0.98, 0, 0.98], [0.5, 0.42, 0.5], 0.35);
	gift(root, blue, gold, [1.0, 0, 1.0], [0.44, 0.54, 0.44], -0.4);
	gift(root, white, red, [0.5, 0, 1.28], [0.34, 0.26, 0.34], 0.15);

	return (t: number, motion: Motion) => {
		crown.rotation.z = Math.sin(t * 1.0) * 0.022;
		crown.rotation.y += (motion.lookX * 0.22 - crown.rotation.y) * 0.08;
		star.rotation.y = Math.sin(t * 0.9) * 0.6;
		toys.forEach((toy, i) => {
			toy.rotation.z = Math.sin(t * 1.7 + i) * 0.1;
		});
		lamps.forEach((lamp, i) => {
			lamp.emissiveIntensity =
				0.25 + 1.9 * Math.max(0, Math.sin(t * 2.2 + (i * Math.PI * 2) / 3));
		});
		const blink = t % 4.1;
		const open = blink < 0.16 ? Math.abs(blink - 0.08) / 0.08 : 1;
		for (const eye of eyes) eye.scale.y = Math.max(0.1, open);
	};
}

/** Qor odam — do'ppida, qo'llarida "1" va "0". */
export function snowman(root: THREE.Object3D) {
	const snow = mat("#eef4ff", 0.9);
	const ink = mat("#15171c", 0.3);
	const white = mat("#ffffff", 0.4);
	const wood = mat("#6b4427", 0.95);
	const red = mat("#d8252f", 0.8);
	const lime = mat("#a6dc3c", 0.7);
	const gold = goldPaint();
	const blush = mat("#f3a59b", 0.9);

	ball(root, snow, [0, 0.72, 0], [0.98, 0.86, 0.94]);
	const upper = group(root, [0, 1.62, 0]);
	ball(upper, snow, [0, 0, 0], [0.7, 0.64, 0.67]);

	// Tugmalar: 1, 0, 1.
	digit(upper, ink, 1, [0, -0.06, 0.67], 0.24, [0.06, 0, 0], 0.08);
	digit(root, ink, 0, [0, 1.12, 0.83], 0.24, [-0.45, 0, 0], 0.08);
	digit(root, ink, 1, [0, 0.72, 0.945], 0.24, [0, 0, 0], 0.08);

	const head = group(upper, [0, 0.86, 0]);
	ball(head, snow, [0, 0, 0], [0.64, 0.58, 0.6]);
	const eyes: THREE.Group[] = [];
	for (const s of [-1, 1]) {
		const eye = group(head, [s * 0.23, 0.1, 0.53]);
		ball(eye, ink, [0, 0, 0], [0.085, 0.11, 0.06]);
		ball(eye, white, [0.025, 0.04, 0.052], 0.026);
		eyes.push(eye);
		ball(head, blush, [s * 0.39, -0.1, 0.44], [0.095, 0.06, 0.04], [
			0,
			s * 0.7,
			0,
		]);
	}
	add(
		head,
		new THREE.ConeGeometry(0.085, 0.46, 24),
		mat("#ff8a1f", 0.7),
		[0, -0.02, 0.77],
		[Math.PI / 2 + 0.06, 0, 0],
	);
	for (let i = -2; i <= 2; i++) {
		const a = i * 0.27;
		ball(
			head,
			ink,
			[Math.sin(a) * 0.42, -0.02 - Math.cos(a) * 0.28 + (1 - Math.cos(a)) * 0.35, 0.55 - Math.abs(a) * 0.09],
			0.032,
		);
	}

	// Do'ppi: to'rt qirrali qora qalpoq, oq qalampir naqsh.
	const cap = group(head, [0, 0.4, -0.03]);
	cap.rotation.set(-0.06, 0.3, 0.07);
	const cloth = lathe(cap, mat("#14181f", 0.8), [
		[0.54, 0],
		[0.55, 0.06],
		[0.51, 0.27],
		[0.43, 0.36],
		[0.2, 0.42],
		[0, 0.45],
	]);
	const position = cloth.geometry.getAttribute("position");
	/** Doirani yumaloq kvadratga keltiruvchi ko'paytma. */
	const square = (angle: number) =>
		0.92 /
		(Math.abs(Math.cos(angle)) ** 4 + Math.abs(Math.sin(angle)) ** 4) ** 0.25;
	for (let i = 0; i < position.count; i++) {
		const x = position.getX(i);
		const z = position.getZ(i);
		const k = square(Math.atan2(x, z));
		position.setXYZ(i, x * k, position.getY(i), z * k);
	}
	cloth.geometry.computeVertexNormals();
	for (let side = 0; side < 4; side++) {
		const wall = group(cap);
		wall.rotation.y = (side * Math.PI) / 2;
		for (let i = -3; i <= 3; i++) {
			ball(wall, white, [i * 0.135, 0.055, 0.51], [0.03, 0.02, 0.008]);
		}
		// Qalampir: yumaloq tanasi va egilgan dumi.
		for (const s of [-1, 1]) {
			tube(
				wall,
				white,
				[
					[s * 0.2, 0.13, 0.5],
					[s * 0.24, 0.2, 0.488],
					[s * 0.16, 0.26, 0.475],
					[s * 0.09, 0.24, 0.48],
				],
				[0.05, 0.045, 0.024, 0.01],
			);
		}
		ball(wall, white, [0, 0.15, 0.5], [0.035, 0.035, 0.014]);
		const seam = group(cap);
		seam.rotation.y = Math.PI / 4 + (side * Math.PI) / 2;
		tube(
			seam,
			white,
			[
				[0, 0.45, 0],
				[0, 0.42, 0.24],
				[0, 0.35, 0.46],
			],
			[0.012, 0.012, 0.012],
		);
	}

	// Sharf.
	const scarf = group(upper, [0, 0.46, 0]);
	const wrap = add(
		scarf,
		new THREE.TorusGeometry(0.46, 0.15, 20, 64),
		red,
		[0, 0, 0],
		[Math.PI / 2, 0, 0],
	);
	wrap.scale.z = 0.85;
	const tail = group(scarf, [0.3, -0.06, 0.47]);
	tail.rotation.set(-0.12, 0.35, 0.12);
	add(tail, boxGeometry(0.27, 0.68, 0.1, 0.045), red, [0, -0.3, 0.05]);
	for (const y of [-0.24, -0.42]) {
		add(tail, boxGeometry(0.285, 0.075, 0.115, 0.02), lime, [0, y, 0.05]);
	}
	for (let i = -2; i <= 2; i++) {
		add(tail, boxGeometry(0.035, 0.14, 0.05, 0.014), lime, [i * 0.053, -0.68, 0.05]);
	}

	const makeTwig = (s: number, value: 0 | 1) => {
		const arm = group(upper, [s * 0.58, 0.12, 0.05]);
		tube(
			arm,
			wood,
			[
				[0, 0, 0],
				[s * 0.4, 0.1, 0.1],
				[s * 0.72, 0.42, 0.18],
			],
			[0.055, 0.045, 0.035],
		);
		for (const [dx, dy] of [
			[0.18, 0.1],
			[0.02, 0.22],
		] as const) {
			tube(
				arm,
				wood,
				[
					[s * 0.68, 0.36, 0.17],
					[s * (0.7 + dx * 0.6), 0.4 + dy * 0.6, 0.2],
					[s * (0.72 + dx), 0.42 + dy, 0.22],
				],
				[0.032, 0.026, 0.016],
			);
		}
		digit(arm, gold, value, [s * 0.8, 0.86, 0.2], 0.74, [0, -s * 0.2, -s * 0.12]);
		return arm;
	};
	const left = makeTwig(-1, 0);
	const right = makeTwig(1, 1);

	return (t: number, motion: Motion) => {
		upper.rotation.z = Math.sin(t * 1.1) * 0.03;
		head.rotation.y +=
			(motion.lookX * 0.45 + Math.sin(t * 0.7) * 0.08 - head.rotation.y) * 0.1;
		head.rotation.x += (-motion.lookY * 0.2 - head.rotation.x) * 0.1;
		// 0 va 1 navbat bilan ko'tariladi — ikkilik signal kabi.
		left.rotation.z = -Math.max(0, Math.sin(t * 1.8)) * 0.22;
		right.rotation.z = Math.max(0, -Math.sin(t * 1.8)) * 0.22;
		const blink = t % 3.9;
		const open = blink < 0.16 ? Math.abs(blink - 0.08) / 0.08 : 1;
		for (const eye of eyes) eye.scale.y = Math.max(0.1, open);
	};
}
