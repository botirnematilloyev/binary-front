import * as THREE from "three";

/*
 * Qishki maskotlar uchun "plastilin" — kichik shakl yasovchi funksiyalar.
 *
 * Modellar GLB fayl emas, KOD: tayyor model ~1.4 MB edi, bu yerda esa
 * tarmoqdan hech narsa yuklanmaydi va qo'l, bosh, ko'z alohida
 * harakatlana oladi.
 */

export type V3 = [number, number, number];
type Parent = THREE.Object3D;

export function mat(
	color: string,
	roughness = 0.75,
	extra: THREE.MeshStandardMaterialParameters = {},
) {
	return new THREE.MeshStandardMaterial({ color, roughness, ...extra });
}

export function add(
	parent: Parent,
	geometry: THREE.BufferGeometry,
	material: THREE.Material,
	position: V3 = [0, 0, 0],
	rotation: V3 = [0, 0, 0],
) {
	const mesh = new THREE.Mesh(geometry, material);
	mesh.position.set(...position);
	mesh.rotation.set(...rotation);
	mesh.castShadow = true;
	mesh.receiveShadow = true;
	parent.add(mesh);
	return mesh;
}

export function group(parent: Parent, position: V3 = [0, 0, 0]) {
	const node = new THREE.Group();
	node.position.set(...position);
	parent.add(node);
	return node;
}

/**
 * Oltin. `metalness` past: chin metall atrofni aks ettiradi, sahnada esa
 * HDR muhit yo'q — yuqori qiymatda oltin jigarrang bo'lib ko'rinardi.
 */
export const goldPaint = () =>
	mat("#ffb81f", 0.3, {
		metalness: 0.12,
		emissive: "#ff9500",
		emissiveIntensity: 0.14,
	});

/** Cho'zilgan shar — deyarli hamma narsaning asosi. */
export function ball(
	parent: Parent,
	material: THREE.Material,
	position: V3,
	radius: V3 | number,
	rotation?: V3,
) {
	const mesh = add(
		parent,
		new THREE.SphereGeometry(1, 40, 28),
		material,
		position,
		rotation,
	);
	if (typeof radius === "number") mesh.scale.setScalar(radius);
	else mesh.scale.set(...radius);
	return mesh;
}

/** Yo'l bo'ylab yo'g'onligi o'zgaradigan nay: qo'l, qalpoq, soch, sharf. */
export function tube(
	parent: Parent,
	material: THREE.Material,
	points: V3[],
	radii: number[],
	caps = true,
) {
	const curve = new THREE.CatmullRomCurve3(
		points.map((p) => new THREE.Vector3(...p)),
	);
	const rings = 48;
	const sides = 28;
	const geometry = new THREE.TubeGeometry(curve, rings, 1, sides);
	const position = geometry.getAttribute("position");
	const center = new THREE.Vector3();
	const vertex = new THREE.Vector3();

	for (let i = 0; i <= rings; i++) {
		curve.getPointAt(i / rings, center);
		const at = (i / rings) * (radii.length - 1);
		const from = radii[Math.floor(at)] ?? 0;
		const to = radii[Math.min(radii.length - 1, Math.ceil(at))] ?? from;
		const radius = THREE.MathUtils.lerp(from, to, at % 1);

		for (let j = 0; j <= sides; j++) {
			const index = i * (sides + 1) + j;
			vertex.fromBufferAttribute(position, index);
			vertex.sub(center).multiplyScalar(radius).add(center);
			position.setXYZ(index, vertex.x, vertex.y, vertex.z);
		}
	}

	const mesh = add(parent, geometry, material);
	if (caps) {
		ball(mesh, material, points[0] ?? [0, 0, 0], radii[0] ?? 0);
		ball(
			mesh,
			material,
			points[points.length - 1] ?? [0, 0, 0],
			radii[radii.length - 1] ?? 0,
		);
	}
	return mesh;
}

/** Aylanma jism: [radius, balandlik] nuqtalari silliq ulanadi. */
export function lathe(
	parent: Parent,
	material: THREE.Material,
	profile: [number, number][],
	position: V3 = [0, 0, 0],
) {
	const curve = new THREE.SplineCurve(
		profile.map(([r, y]) => new THREE.Vector2(r, y)),
	);
	const points = curve.getPoints(48);
	for (const p of points) p.x = Math.max(0, p.x);
	return add(parent, new THREE.LatheGeometry(points, 64), material, position);
}

/** Takrorlanuvchan "tasodif": har ochilishda maskot bir xil chiqadi. */
export function seeded(seed: number) {
	let state = seed;
	return () => {
		state = (state * 16807) % 2147483647;
		return state / 2147483647;
	};
}

/** Mo'yna: ustma-ust tushgan mayda sharlar, bitta draw call bilan. */
export function fluff(
	parent: Parent,
	material: THREE.Material,
	spots: { at: V3; r: number }[],
) {
	const mesh = new THREE.InstancedMesh(
		new THREE.SphereGeometry(1, 16, 12),
		material,
		spots.length,
	);
	const dummy = new THREE.Object3D();
	spots.forEach(({ at, r }, i) => {
		dummy.position.set(...at);
		dummy.scale.setScalar(r);
		dummy.updateMatrix();
		mesh.setMatrixAt(i, dummy.matrix);
	});
	mesh.castShadow = true;
	mesh.receiveShadow = true;
	parent.add(mesh);
	return mesh;
}

/** Mo'yna halqa (etak, yeng, qalpoq cheti). */
export function fluffRing(
	parent: Parent,
	material: THREE.Material,
	position: V3,
	radius: number,
	thickness: number,
	rotation: V3 = [0, 0, 0],
	squash = 1,
) {
	const random = seeded(Math.round(radius * 1000) + 7);
	const node = group(parent, position);
	node.rotation.set(...rotation);
	const count = Math.max(9, Math.round((radius * 6.283) / (thickness * 0.62)));
	const spots = Array.from({ length: count * 2 }, (_, i) => {
		const angle = (i / count) * Math.PI * 2 + (i >= count ? 0.13 : 0);
		const r = radius + (random() - 0.5) * thickness * 0.35;
		return {
			at: [
				Math.sin(angle) * r,
				(random() - 0.5) * thickness * 0.8,
				Math.cos(angle) * r * squash,
			] as V3,
			r: thickness * (0.82 + random() * 0.3),
		};
	});
	fluff(node, material, spots);
	return node;
}

/** Burchaklari yumaloq quti. */
export function boxGeometry(w: number, h: number, d: number, r: number) {
	const x = w / 2 - r;
	const y = h / 2 - r;
	const shape = new THREE.Shape();
	shape.moveTo(-x, -y - r * 0.02);
	shape.lineTo(x, -y);
	shape.lineTo(x, y);
	shape.lineTo(-x, y);
	shape.closePath();
	const geometry = new THREE.ExtrudeGeometry(shape, {
		depth: Math.max(0.001, d - r * 2),
		bevelEnabled: true,
		bevelSize: r,
		bevelThickness: r,
		bevelSegments: 5,
	});
	geometry.center();
	return geometry;
}

/** Hajmli "0" yoki "1", balandligi 1 birlik, markazi nolda. */
export function digitGeometry(digit: 0 | 1, depth = 0.2) {
	const shape = new THREE.Shape();
	if (digit === 0) {
		shape.absellipse(0, 0, 0.29, 0.45, 0, Math.PI * 2);
		const hole = new THREE.Path();
		hole.absellipse(0, 0, 0.13, 0.27, 0, Math.PI * 2, true);
		shape.holes.push(hole);
	} else {
		const outline: [number, number][] = [
			[-0.23, -0.45],
			[0.25, -0.45],
			[0.25, -0.3],
			[0.1, -0.3],
			[0.1, 0.45],
			[-0.05, 0.45],
			[-0.25, 0.3],
			[-0.25, 0.14],
			[-0.08, 0.24],
			[-0.08, -0.3],
			[-0.23, -0.3],
		];
		shape.setFromPoints(outline.map(([x, y]) => new THREE.Vector2(x, y)));
		shape.closePath();
	}
	const geometry = new THREE.ExtrudeGeometry(shape, {
		depth,
		bevelEnabled: true,
		bevelSize: 0.045,
		bevelThickness: 0.045,
		bevelSegments: 4,
		curveSegments: 28,
	});
	geometry.center();
	return geometry;
}

export function digit(
	parent: Parent,
	material: THREE.Material,
	value: 0 | 1,
	position: V3,
	size: number,
	rotation?: V3,
	depth?: number,
) {
	const mesh = add(
		parent,
		digitGeometry(value, depth),
		material,
		position,
		rotation,
	);
	mesh.scale.setScalar(size);
	return mesh;
}

/** Konfet yo'l-yo'li: qiya (`slant`) yoki ko'ndalang chiziqlar. */
export function striped(
	a: string,
	b: string,
	repeat: number,
	slant: boolean,
) {
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = 128;
	const ctx = canvas.getContext("2d");
	if (ctx !== null) {
		ctx.fillStyle = a;
		ctx.fillRect(0, 0, 128, 128);
		ctx.fillStyle = b;
		for (let x = slant ? -128 : 0; x < 128; x += 128) {
			ctx.beginPath();
			ctx.moveTo(x, 0);
			ctx.lineTo(x + 64, 0);
			ctx.lineTo(x + 64 + (slant ? 128 : 0), 128);
			ctx.lineTo(x + (slant ? 128 : 0), 128);
			ctx.fill();
		}
	}
	const map = new THREE.CanvasTexture(canvas);
	map.colorSpace = THREE.SRGBColorSpace;
	map.wrapS = map.wrapT = THREE.RepeatWrapping;
	map.repeat.set(repeat, 1);
	map.anisotropy = 4;
	return new THREE.MeshStandardMaterial({ map, roughness: 0.4 });
}

/** Lentali sovg'a qutisi; pastki yuzi `position` da turadi. */
export function gift(
	parent: Parent,
	paper: THREE.Material,
	ribbon: THREE.Material,
	position: V3,
	size: V3,
	turn = 0,
) {
	const [w, h, d] = size;
	const node = group(parent, position);
	node.rotation.y = turn;
	add(node, boxGeometry(w, h, d, 0.035), paper, [0, h / 2, 0]);
	add(node, boxGeometry(w * 1.08, h * 0.24, d * 1.08, 0.03), paper, [
		0,
		h * 0.9,
		0,
	]);
	const band = w * 0.18;
	add(node, boxGeometry(band, h * 1.05, d * 1.1, 0.012), ribbon, [
		0,
		h * 0.52,
		0,
	]);
	add(node, boxGeometry(w * 1.1, h * 1.05, band, 0.012), ribbon, [
		0,
		h * 0.52,
		0,
	]);
	for (const side of [-1, 1]) {
		const loop = add(
			node,
			new THREE.TorusGeometry(w * 0.15, w * 0.055, 12, 28),
			ribbon,
			[side * w * 0.15, h * 1.02 + w * 0.12, 0],
			[0, 0.3 * side, side * -0.6],
		);
		loop.scale.x = 1.35;
	}
	ball(node, ribbon, [0, h * 1.02 + w * 0.06, 0], w * 0.085);
	return node;
}
