import * as THREE from "three";
import {
	add,
	ball,
	boxGeometry,
	digit,
	fluff,
	fluffRing,
	gift,
	goldPaint,
	group,
	lathe,
	mat,
	seeded,
	striped,
	tube,
	type V3,
} from "./kit";
import type { Motion } from "./index";

/** Uch kiyimdagi bitta gopher: Qorbobo, elf, Qorqiz. */

function palette() {
	return {
		fur: mat("#8d613c", 0.85),
		furDark: mat("#5a3a22", 0.85),
		cream: mat("#f6e4c6", 0.8),
		white: mat("#ffffff", 0.35),
		snow: mat("#f7faff", 0.95),
		ink: mat("#15171c", 0.25),
		blush: mat("#e98a78", 0.9),
		gold: goldPaint(),
		red: mat("#d8252f", 0.7),
	};
}
type Palette = ReturnType<typeof palette>;

function makeHead(parent: THREE.Object3D, p: Palette, y: number) {
	const head = group(parent, [0, y, 0]);

	ball(head, p.fur, [0, 0, 0], [0.84, 0.77, 0.74]);
	const eyes: THREE.Group[] = [];

	for (const s of [-1, 1]) {
		ball(head, p.fur, [s * 0.4, -0.24, 0.18], [0.44, 0.4, 0.44]);
		ball(head, p.cream, [s * 0.17, -0.22, 0.6], [0.26, 0.21, 0.22]);

		// Ko'z — alohida guruh: miltillash uni balandlik bo'yicha qisadi.
		const eye = group(head, [s * 0.29, 0.13, 0.58]);
		ball(eye, p.white, [0, 0, 0], [0.215, 0.25, 0.14]);
		ball(eye, p.ink, [-s * 0.035, -0.01, 0.075], [0.13, 0.165, 0.08]);
		ball(eye, p.white, [-s * 0.035 + 0.045, 0.065, 0.145], 0.036);
		ball(eye, p.white, [-s * 0.035 - 0.04, -0.06, 0.145], 0.017);
		eyes.push(eye);

		tube(
			head,
			p.furDark,
			[
				[s * 0.17, 0.42, 0.63],
				[s * 0.29, 0.46, 0.61],
				[s * 0.41, 0.41, 0.56],
			],
			[0.022, 0.034, 0.02],
		);
		ball(head, p.blush, [s * 0.56, -0.17, 0.5], [0.12, 0.075, 0.06], [
			0,
			s * 0.7,
			0,
		]);
		// Gopherning belgisi — ikki old tishi.
		add(
			head,
			boxGeometry(0.13, 0.2, 0.07, 0.028),
			p.white,
			[s * 0.069, -0.44, 0.7],
			[0.08, 0, 0],
		);
	}
	ball(head, p.ink, [0, -0.36, 0.62], [0.19, 0.1, 0.12]);
	ball(head, p.ink, [0, -0.07, 0.8], [0.14, 0.1, 0.09]);
	ball(head, p.white, [-0.04, -0.03, 0.876], [0.035, 0.018, 0.012]);

	return { head, eyes };
}

function roundEars(head: THREE.Object3D, p: Palette) {
	for (const s of [-1, 1]) {
		ball(head, p.fur, [s * 0.74, 0.32, -0.04], [0.21, 0.23, 0.12]);
		ball(head, p.blush, [s * 0.745, 0.32, 0.05], [0.12, 0.14, 0.05]);
	}
}

/**
 * Qo'l. `points` yelkaga nisbatan; panjaga yo'nalish oxirgi bo'g'indan
 * olinadi. Guruhning markazi yelkada — silkitish faqat bitta burilish.
 */
function makeArm(
	parent: THREE.Object3D,
	shoulder: V3,
	points: V3[],
	sleeve: THREE.Material,
	cuff: THREE.Material,
	hand: THREE.Material,
	side: number,
) {
	const arm = group(parent, shoulder);
	tube(arm, sleeve, points, [0.25, 0.21, 0.2]);

	const end = new THREE.Vector3(...(points[points.length - 1] ?? [0, 0, 0]));
	const previous = new THREE.Vector3(
		...(points[points.length - 2] ?? [0, 0, 0]),
	);
	const wrist = group(arm, end.toArray() as V3);
	wrist.quaternion.setFromUnitVectors(
		new THREE.Vector3(0, 1, 0),
		end.clone().sub(previous).normalize(),
	);
	fluffRing(wrist, cuff, [0, 0.05, 0], 0.17, 0.085);
	ball(wrist, hand, [0, 0.27, 0], [0.19, 0.22, 0.15]);
	ball(wrist, hand, [-side * 0.18, 0.22, 0.03], [0.075, 0.13, 0.08], [
		0,
		0,
		side * 0.75,
	]);
	return { arm, wrist };
}

function animate(
	head: THREE.Group,
	eyes: THREE.Group[],
	wave: THREE.Object3D,
	more?: (t: number) => void,
) {
	return (t: number, motion: Motion) => {
		head.rotation.z = Math.sin(t * 1.1) * 0.045;
		head.rotation.y +=
			(motion.lookX * 0.38 + Math.sin(t * 0.6) * 0.07 - head.rotation.y) * 0.1;
		head.rotation.x += (-motion.lookY * 0.2 - head.rotation.x) * 0.1;

		// Qo'l doim emas, to'lqin-to'lqin silkinadi: o'rtada dam oladi.
		const burst = Math.max(0, Math.sin(t * 0.9)) ** 0.6;
		wave.rotation.z = Math.sin(t * 7) * 0.16 * burst;

		const blink = t % 3.7;
		const open = blink < 0.16 ? Math.abs(blink - 0.08) / 0.08 : 1;
		for (const eye of eyes) eye.scale.y = Math.max(0.08, open);
		more?.(t);
	};
}

function belt(body: THREE.Object3D, p: Palette, y: number, radius: number) {
	lathe(
		body,
		p.ink,
		[
			[radius - 0.06, y - 0.1],
			[radius + 0.025, y - 0.08],
			[radius + 0.03, y],
			[radius + 0.02, y + 0.08],
			[radius - 0.06, y + 0.1],
		],
	);
	// To'qa: "0" ramka, "1" — uning tili.
	digit(body, p.gold, 0, [0, y, radius + 0.06], 0.36, [0, 0, 0], 0.1);
	digit(body, p.gold, 1, [0, y, radius + 0.06], 0.17, [0, 0, 0], 0.2);
}

export function santa(root: THREE.Object3D) {
	const p = palette();
	const body = group(root);

	for (const s of [-1, 1]) {
		tube(
			body,
			p.red,
			[
				[s * 0.34, 0.6, 0],
				[s * 0.35, 0.4, 0.02],
				[s * 0.36, 0.25, 0.04],
			],
			[0.3, 0.29, 0.26],
		);
		ball(body, p.ink, [s * 0.38, 0.13, 0.14], [0.28, 0.2, 0.4], [0, s * 0.25, 0]);
		fluffRing(body, p.snow, [s * 0.36, 0.33, 0.04], 0.26, 0.075);
	}

	lathe(body, p.red, [
		[0.02, 0.44],
		[0.72, 0.46],
		[0.88, 0.72],
		[0.82, 1.05],
		[0.6, 1.42],
		[0.36, 1.7],
	]);
	fluffRing(body, p.snow, [0, 0.5, 0], 0.79, 0.12);
	belt(body, p, 0.86, 0.87);

	const { head, eyes } = makeHead(body, p, 2.02);
	roundEars(head, p);

	// Soqol: quloqdan quloqqa yoy, pastga qarab qalinlashadi.
	const random = seeded(11);
	const beard: { at: V3; r: number }[] = [];
	for (let row = 0; row < 4; row++) {
		for (let i = -7; i <= 7; i++) {
			const a = (i / 7) * 1.45;
			const spread = 0.76 - row * 0.1;
			beard.push({
				at: [
					Math.sin(a) * spread,
					-0.3 - Math.cos(a) * (0.26 + row * 0.13) + 0.06,
					0.3 + Math.cos(a) * 0.32 - row * 0.02 + random() * 0.03,
				],
				r: 0.135 + random() * 0.05,
			});
		}
	}
	fluff(head, p.snow, beard);
	for (const s of [-1, 1]) {
		tube(
			head,
			p.snow,
			[
				[s * 0.07, -0.2, 0.82],
				[s * 0.28, -0.29, 0.79],
				[s * 0.5, -0.2, 0.68],
			],
			[0.07, 0.105, 0.03],
		);
	}

	fluffRing(head, p.snow, [0, 0.5, -0.04], 0.62, 0.135, [-0.16, 0, 0]);
	const hat = group(head, [0, 0.5, -0.05]);
	tube(
		hat,
		p.red,
		[
			[0, 0, 0],
			[-0.04, 0.42, -0.08],
			[-0.3, 0.72, -0.08],
			[-0.68, 0.56, 0.02],
			[-0.84, 0.2, 0.08],
		],
		[0.62, 0.48, 0.3, 0.17, 0.08],
	);
	ball(hat, p.snow, [-0.85, 0.12, 0.09], 0.17);

	const right = makeArm(
		body,
		[0.55, 1.32, 0.08],
		[
			[0, 0, 0],
			[0.36, 0.0, 0.12],
			[0.62, 0.36, 0.2],
		],
		p.red,
		p.snow,
		mat("#1f7a4a", 0.8),
		1,
	);
	makeArm(
		body,
		[-0.55, 1.3, 0.08],
		[
			[0, 0, 0],
			[-0.26, -0.26, 0.24],
			[-0.5, -0.36, 0.44],
		],
		p.red,
		p.snow,
		mat("#1f7a4a", 0.8),
		-1,
	);

	// Qop: ichida sovg'a va oltin 0/1 lar.
	const cloth = mat("#a9713c", 0.95);
	const sack = group(root, [-1.3, 0, 0.12]);
	lathe(sack, cloth, [
		[0.02, 0.02],
		[0.42, 0.04],
		[0.56, 0.34],
		[0.5, 0.72],
		[0.36, 0.94],
		[0.44, 1.08],
		[0.34, 1.05],
		[0.1, 0.95],
	]);
	add(
		sack,
		new THREE.TorusGeometry(0.385, 0.035, 12, 48),
		p.gold,
		[0, 0.92, 0],
		[Math.PI / 2, 0, 0],
	);
	digit(sack, p.cream, 0, [-0.15, 0.46, 0.545], 0.36, [0, -0.25, 0], 0.03);
	digit(sack, p.cream, 1, [0.17, 0.46, 0.54], 0.36, [0, 0.3, 0], 0.03);
	digit(sack, p.gold, 1, [-0.2, 1.3, -0.08], 0.56, [0, 0.15, 0.2]);
	digit(sack, p.gold, 0, [0.16, 1.24, -0.16], 0.5, [0, -0.1, -0.2]);
	gift(root, mat("#2c6fe0", 0.5), p.white, [1.18, 0, 0.42], [0.46, 0.4, 0.46], 0.4);

	return animate(head, eyes, right.arm, (t) => {
		hat.rotation.z = Math.sin(t * 1.1 - 0.7) * 0.05;
	});
}

function bell(parent: THREE.Object3D, p: Palette, at: V3, r: number) {
	ball(parent, p.gold, at, r);
	ball(parent, p.ink, [at[0], at[1] - r * 0.55, at[2] + r * 0.62], r * 0.24);
}

export function elf(root: THREE.Object3D) {
	const p = palette();
	const green = mat("#1f9d55", 0.7);
	const lime = mat("#a6dc3c", 0.65);
	const tights = striped("#ffffff", "#d8252f", 4, false);
	root.scale.setScalar(0.92);
	const body = group(root, [0, 0.16, 0]);

	for (const s of [-1, 1]) {
		tube(
			body,
			tights,
			[
				[s * 0.29, 0.75, 0],
				[s * 0.31, 0.4, 0.02],
				[s * 0.33, 0.02, 0.03],
			],
			[0.19, 0.18, 0.16],
			false,
		);
		// Uchi gajak tufli.
		ball(body, green, [s * 0.35, -0.02, 0.12], [0.22, 0.15, 0.34], [0, s * 0.3, 0]);
		tube(
			body,
			green,
			[
				[s * 0.4, 0.0, 0.32],
				[s * 0.47, 0.02, 0.56],
				[s * 0.5, 0.2, 0.68],
				[s * 0.48, 0.32, 0.56],
			],
			[0.14, 0.1, 0.06, 0.03],
		);
		bell(body, p, [s * 0.48, 0.34, 0.5], 0.07);
	}

	lathe(body, green, [
		[0.02, 0.5],
		[0.7, 0.44],
		[0.76, 0.62],
		[0.7, 0.95],
		[0.55, 1.32],
		[0.34, 1.6],
	]);
	// Arra tishli etak va yoqa.
	const petal = (count: number, y: number, r: number, size: number, tilt: number) => {
		for (let i = 0; i < count; i++) {
			const holder = group(body, [0, y, 0]);
			holder.rotation.y = (i / count) * Math.PI * 2;
			const tooth = add(
				holder,
				new THREE.ConeGeometry(size, size * 1.9, 20),
				lime,
				[0, 0, r],
				[Math.PI - tilt, 0, 0],
			);
			tooth.scale.z = 0.38;
		}
	};
	petal(14, 0.46, 0.7, 0.19, 0.25);
	petal(9, 1.27, 0.62, 0.23, 0.85);
	belt(body, p, 0.82, 0.74);

	const { head, eyes } = makeHead(body, p, 1.94);
	for (const s of [-1, 1]) {
		tube(
			head,
			p.fur,
			[
				[s * 0.7, 0.1, -0.02],
				[s * 1.0, 0.24, -0.06],
				[s * 1.32, 0.5, -0.1],
			],
			[0.2, 0.15, 0.025],
		);
		tube(
			head,
			p.blush,
			[
				[s * 0.8, 0.13, 0.12],
				[s * 0.98, 0.23, 0.05],
				[s * 1.18, 0.38, -0.03],
			],
			[0.09, 0.07, 0.015],
		);
	}

	const hat = group(head, [0, 0.48, -0.05]);
	hat.rotation.x = -0.12;
	lathe(hat, p.red, [
		[0.6, -0.1],
		[0.7, -0.06],
		[0.7, 0.1],
		[0.6, 0.16],
	]);
	tube(
		hat,
		green,
		[
			[0, 0.05, 0],
			[0.02, 0.5, -0.05],
			[0.2, 0.95, -0.08],
			[0.58, 1.1, -0.02],
			[0.82, 0.86, 0.05],
		],
		[0.62, 0.42, 0.24, 0.12, 0.05],
	);
	bell(hat, p, [0.84, 0.76, 0.06], 0.12);

	const mitten = p.red;
	const right = makeArm(
		body,
		[0.48, 1.26, 0.08],
		[
			[0, 0, 0],
			[0.38, 0.0, 0.14],
			[0.66, 0.34, 0.24],
		],
		green,
		p.snow,
		mitten,
		1,
	);
	// Ko'tarilgan qo'lda — "0" o'yinchog'i.
	const toy = group(right.wrist, [0, 0.62, 0]);
	toy.quaternion.copy(right.wrist.quaternion).invert();
	digit(toy, p.gold, 0, [0.02, 0.1, 0.02], 0.66, [0, -0.15, 0]);

	makeArm(
		body,
		[-0.48, 1.22, 0.08],
		[
			[0, 0, 0],
			[-0.34, -0.16, 0.18],
			[-0.62, -0.12, 0.36],
		],
		green,
		p.snow,
		mitten,
		-1,
	);
	// Tayoqcha konfet — "1" o'rnida.
	const cane = striped("#ffffff", "#d8252f", 9, true);
	tube(
		root,
		cane,
		[
			[-1.36, 0.04, 0.5],
			[-1.34, 0.8, 0.5],
			[-1.32, 1.6, 0.5],
			[-1.38, 2.0, 0.5],
			[-1.6, 2.12, 0.5],
			[-1.8, 1.96, 0.5],
			[-1.82, 1.74, 0.5],
		],
		[0.105, 0.105, 0.105],
	);

	return animate(head, eyes, right.arm, (t) => {
		hat.rotation.z = Math.sin(t * 1.3) * 0.06;
	});
}

export function snowMaiden(root: THREE.Object3D) {
	const p = palette();
	const blue = mat("#4f9df0", 0.6);
	const deep = mat("#2456b8", 0.55);
	const ice = mat("#dff1ff", 0.2, { metalness: 0.15 });
	const hair = mat("#f2c86b", 0.6);
	const body = group(root);

	lathe(body, blue, [
		[0.02, 0.04],
		[0.92, 0.06],
		[0.9, 0.4],
		[0.72, 0.9],
		[0.56, 1.36],
		[0.36, 1.66],
	]);
	fluffRing(body, p.snow, [0, 0.13, 0], 0.93, 0.13);
	fluff(
		body,
		p.snow,
		Array.from({ length: 13 }, (_, i) => {
			const y = 0.2 + i * 0.085;
			return {
				at: [0, y, 0.95 - Math.max(0, y - 0.35) * 0.44] as V3,
				r: 0.095 + (i % 2) * 0.012,
			};
		}),
	);
	// Etakdagi naqsh: 0 va 1 navbat bilan.
	for (let i = 0; i < 12; i++) {
		const holder = group(body, [0, 0.46, 0]);
		holder.rotation.y = ((i + 0.5) / 12) * Math.PI * 2;
		digit(
			holder,
			ice,
			i % 2 === 0 ? 0 : 1,
			[0, 0, 0.885],
			0.27,
			[-0.3, 0, 0],
			0.05,
		);
	}
	fluffRing(body, p.snow, [0, 1.4, 0.04], 0.5, 0.14);

	const { head, eyes } = makeHead(body, p, 2.02);
	for (const [i, eye] of eyes.entries()) {
		const s = i === 0 ? -1 : 1;
		for (const k of [0, 1, 2]) {
			tube(
				eye,
				p.ink,
				[
					[s * (0.1 + k * 0.045), 0.2 - k * 0.055, 0.08],
					[s * (0.15 + k * 0.05), 0.26 - k * 0.055, 0.1],
					[s * (0.2 + k * 0.05), 0.29 - k * 0.055, 0.1],
				],
				[0.016, 0.012, 0.004],
			);
		}
	}
	roundEars(head, p);

	// Soch: peshonada ikki tutam va yelkadan tushgan o'rim.
	for (const s of [-1, 1]) {
		tube(
			head,
			hair,
			[
				[0, 0.6, 0.5],
				[s * 0.36, 0.52, 0.52],
				[s * 0.68, 0.28, 0.36],
				[s * 0.8, 0.02, 0.2],
			],
			[0.09, 0.13, 0.12, 0.05],
		);
	}
	const braid = group(head, [-0.72, -0.12, 0.3]);
	for (let i = 0; i < 9; i++) {
		ball(
			braid,
			hair,
			[(i % 2 ? 0.045 : -0.045) + i * 0.012, -i * 0.125, 0.02 + i * 0.032],
			[0.14 - i * 0.004, 0.105, 0.125],
			[0, 0, i % 2 ? 0.5 : -0.5],
		);
	}
	ball(braid, deep, [0.11, -1.1, 0.31], [0.1, 0.06, 0.1]);
	ball(braid, hair, [0.12, -1.22, 0.33], [0.085, 0.13, 0.085]);

	// Kokoshnik: ko'k toj, cheti marvarid.
	const crown = group(head, [0, 0.42, 0.12]);
	crown.rotation.x = -0.14;
	const shape = new THREE.Shape();
	shape.moveTo(-0.78, 0);
	shape.bezierCurveTo(-0.82, 0.5, -0.34, 0.56, 0, 0.98);
	shape.bezierCurveTo(0.34, 0.56, 0.82, 0.5, 0.78, 0);
	shape.bezierCurveTo(0.4, 0.26, -0.4, 0.26, -0.78, 0);
	const plate = new THREE.ExtrudeGeometry(shape, {
		depth: 0.07,
		bevelEnabled: true,
		bevelSize: 0.035,
		bevelThickness: 0.035,
		bevelSegments: 4,
		curveSegments: 32,
	});
	add(crown, plate, deep, [0, 0, 0]);
	const pearls = shape
		.getSpacedPoints(44)
		.map((v) => ({ at: [v.x, v.y, 0.09] as V3, r: 0.043 }));
	fluff(crown, p.white, pearls);
	digit(crown, ice, 0, [0, 0.55, 0.13], 0.36, [0, 0, 0], 0.06);
	digit(crown, ice, 1, [-0.36, 0.36, 0.13], 0.24, [0, 0, 0.25], 0.06);
	digit(crown, ice, 1, [0.36, 0.36, 0.13], 0.24, [0, 0, -0.25], 0.06);

	const right = makeArm(
		body,
		[0.48, 1.3, 0.08],
		[
			[0, 0, 0],
			[0.38, 0, 0.14],
			[0.64, 0.36, 0.22],
		],
		blue,
		p.snow,
		p.white,
		1,
	);
	makeArm(
		body,
		[-0.5, 1.26, 0.08],
		[
			[0, 0, 0],
			[-0.3, -0.3, 0.2],
			[-0.2, -0.5, 0.5],
		],
		blue,
		p.snow,
		p.white,
		-1,
	);
	// Qor parchasi: nurlari "1", uchlari "0".
	const flake = group(right.wrist, [-0.1, 0.72, 0]);
	flake.scale.setScalar(0.9);
	flake.quaternion.copy(right.wrist.quaternion).invert();
	const spin = group(flake);
	for (let i = 0; i < 6; i++) {
		const ray = group(spin);
		ray.rotation.z = (i / 6) * Math.PI * 2;
		add(ray, boxGeometry(0.055, 0.34, 0.055, 0.018), ice, [0, 0.17, 0]);
		digit(ray, ice, 0, [0, 0.42, 0], 0.2, [0, 0, 0], 0.16);
	}
	ball(spin, ice, [0, 0, 0], 0.075);

	return animate(head, eyes, right.arm, (t) => {
		spin.rotation.z = t * 0.5;
		braid.rotation.z = Math.sin(t * 1.1 - 0.6) * 0.05;
	});
}
