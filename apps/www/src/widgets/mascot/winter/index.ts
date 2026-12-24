import * as THREE from "three";
import { ball, digitGeometry, group, mat, seeded } from "./kit";
import { elf, santa, snowMaiden } from "./gopher";
import { snowman, tree } from "./decor";

export const WINTER_MASCOTS = [
	"santa",
	"elf",
	"maiden",
	"tree",
	"snowman",
] as const;
export type WinterMascot = (typeof WINTER_MASCOTS)[number];

/** Sichqonchaning normalangan ([-1, 1]) holati: maskot unga qaraydi. */
export interface Motion {
	lookX: number;
	lookY: number;
}

const BUILDERS: Record<
	WinterMascot,
	(root: THREE.Object3D) => (t: number, motion: Motion) => void
> = { santa, elf, maiden: snowMaiden, tree, snowman };

/** Maskot atrofida uchayotgan 3D qor: 0 va 1 lar. */
function makeSnow(root: THREE.Object3D, count = 34) {
	const random = seeded(29);
	const material = mat("#dcebff", 0.35, {
		emissive: "#8fb8ff",
		emissiveIntensity: 0.35,
	});
	const meshes = ([0, 1] as const).map((value) => {
		const mesh = new THREE.InstancedMesh(
			digitGeometry(value),
			material,
			count / 2,
		);
		// Donalar har kadrda siljiydi, hisoblangan chegara esa eskiradi.
		mesh.frustumCulled = false;
		root.add(mesh);
		return mesh;
	});
	const flakes = Array.from({ length: count }, () => ({
		x: (random() - 0.5) * 3.7,
		z: random() < 0.7 ? -0.9 - random() * 1.4 : 1.5 + random() * 0.5,
		start: random() * 4.6,
		speed: 0.28 + random() * 0.3,
		size: 0.09 + random() * 0.11,
		spin: 0.4 + random(),
	}));
	const dummy = new THREE.Object3D();

	return (t: number, visible: boolean) => {
		for (const mesh of meshes) mesh.visible = visible;
		if (!visible) return;
		flakes.forEach((flake, i) => {
			const y = 4.3 - ((flake.start + t * flake.speed) % 4.6);
			dummy.position.set(
				flake.x + Math.sin(t * flake.spin + i) * 0.16,
				y,
				flake.z,
			);
			dummy.rotation.set(0, t * flake.spin + i, Math.sin(t + i) * 0.4);
			// Chekkalarda kichrayib yo'qoladi — "lip" etib paydo bo'lmaydi.
			const fade = Math.min(1, (4.3 - y) * 2.5, Math.max(0, y) * 2.5);
			dummy.scale.setScalar(Math.max(0.0001, flake.size * fade));
			dummy.updateMatrix();
			meshes[i % 2]?.setMatrixAt(Math.floor(i / 2), dummy.matrix);
		});
		for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
	};
}

export function createWinterMascot(kind: WinterMascot) {
	const root = new THREE.Group();
	const figure = group(root);

	const update = BUILDERS[kind](figure);
	// Qor uyumi: maskot havoda emas, YERDA turadi.
	const ground = mat("#e6effc", 0.95);
	ball(root, ground, [0, -0.11, 0.1], [2.0, 0.15, 1.45]);
	ball(root, ground, [0, -0.07, 0.05], [1.55, 0.13, 1.1]);
	const snow = makeSnow(root);

	return {
		root,
		figure,
		/** `snowTime` alohida: maskot qotib turganda ham qor yog'averadi. */
		update(t: number, motion: Motion, snowing = true, snowTime = t) {
			update(t, motion);
			snow(snowTime, snowing);
		},
		dispose() {
			root.traverse((node) => {
				if (!(node instanceof THREE.Mesh)) return;
				node.geometry.dispose();
				for (const material of [node.material].flat()) {
					if (material instanceof THREE.MeshStandardMaterial) {
						material.map?.dispose();
					}
					material.dispose();
				}
			});
		},
	};
}

/** Yorug'lik: iliq asosiy, ko'k kontur — tun qo'ynidagi chiroq kabi. */
export function createWinterLights() {
	const lights = new THREE.Group();
	lights.add(new THREE.HemisphereLight("#eaf2ff", "#8b93a8", 1.5));

	const key = new THREE.DirectionalLight("#fff1dc", 2.5);
	key.position.set(3, 6, 5.5);
	key.castShadow = true;
	key.shadow.mapSize.set(1024, 1024);
	key.shadow.camera.left = key.shadow.camera.bottom = -3.2;
	key.shadow.camera.right = key.shadow.camera.top = 3.2;
	key.shadow.radius = 5;
	key.shadow.normalBias = 0.03;
	key.shadow.bias = -0.0004;
	lights.add(key);

	for (const x of [-4, 4]) {
		const rim = new THREE.DirectionalLight("#8db8ff", 1.8);
		rim.position.set(x, 3, -4);
		lights.add(rim);
	}
	return lights;
}

/** Kadr: kamera markazi va masofasi (fov 30° uchun). */
export const WINTER_CAMERA = { fov: 30, y: 1.68, distance: 8.3 };
