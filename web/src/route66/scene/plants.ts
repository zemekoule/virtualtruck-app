import { type BufferGeometry, CanvasTexture, DoubleSide, Euler, Group, IcosahedronGeometry, InstancedMesh, type Material, Matrix4, MeshStandardMaterial, Quaternion, SphereGeometry, SRGBColorSpace, type Texture, Vector3 } from 'three';
import { Float32BufferAttribute, BufferGeometry as Geometry } from 'three';
import { type Draw, Kit, type Point } from './Kit';
import { heightAt, seaAt } from './landscape';
import { fbm, lerp, type Random, randomFrom, smoothstep } from './math';
import { COUNT, GAP, nearestStop, roadX, stopAt } from './road';
import { patchMaterial } from './surfaces';

function picture(width: number, height: number, draw: Draw) {
	const canvas = document.createElement('canvas');
	canvas.width = width;
	canvas.height = height;
	draw(canvas.getContext('2d')!, width, height);
	const map = new CanvasTexture(canvas);
	map.colorSpace = SRGBColorSpace;
	map.anisotropy = 4;
	return map;
}

const leaves = (random: Random, count: number, length: number, width: number, hue: number, saturation: number) => picture(256, 256, (c, w, h) => {
	for (let i = 0; i < count; i++) {
		const a = random() * 2 * Math.PI, r = Math.sqrt(random()) * w * 0.42;
		c.fillStyle = `hsl(${hue + random() * 22 - 11}, ${saturation + random() * 14 - 7}%, ${20 + random() * 26}%)`;
		c.beginPath();
		c.ellipse(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r, length * (0.6 + random() * 0.7), width * (0.7 + random() * 0.6), random() * 2 * Math.PI, 0, 2 * Math.PI);
		c.fill();
	}
});

type Blades = { count: number; hue: number; saturation: number; dark: number; light: number; thick: number; ears?: boolean };
const blades = (random: Random, { count, hue, saturation, dark, light, thick, ears }: Blades) => picture(256, 256, (c, w, h) => {
	c.lineCap = 'round';
	for (let i = 0; i < count; i++) {
		const x = w * (0.12 + 0.76 * random()), top = h * (0.05 + random() * 0.5), bend = (random() - 0.5) * w * 0.5, tone = hue + random() * 12 - 6, color = c.createLinearGradient(0, h, 0, top);
		color.addColorStop(0, `hsl(${tone}, ${saturation}%, ${dark}%)`);
		color.addColorStop(1, `hsl(${tone - 6}, ${saturation + 4}%, ${light + random() * 10}%)`);
		c.strokeStyle = color;
		c.lineWidth = thick * (0.6 + random() * 0.7);
		c.beginPath();
		c.moveTo(x, h);
		c.quadraticCurveTo(x + bend * 0.15, (h + top) / 2, x + bend, top);
		c.stroke();
		if (!ears) continue;
		c.lineWidth = thick * 2.6;
		c.strokeStyle = `hsl(${hue - 4}, ${saturation + 8}%, ${light + 6}%)`;
		c.beginPath();
		c.moveTo(x + bend * 0.8, top + h * 0.09);
		c.lineTo(x + bend, top);
		c.stroke();
	}
});

const palmLeaf = (random: Random) => picture(256, 512, (c, w, h) => {
	c.strokeStyle = 'hsl(70, 24%, 30%)';
	c.lineWidth = 7;
	c.beginPath();
	c.moveTo(w / 2, h);
	c.lineTo(w / 2, 4);
	c.stroke();
	c.lineWidth = 5;
	for (let i = 0; i < 64; i++) for (const side of [-1, 1]) {
		const y = h - i / 64 * h, length = w * 0.48 * Math.sin(Math.min(1, (i + 6) / 40) * Math.PI / 2) * (1 - Math.max(0, i - 44) / 26);
		c.strokeStyle = `hsl(${78 + random() * 14}, ${26 + random() * 10}%, ${20 + random() * 20}%)`;
		c.beginPath();
		c.moveTo(w / 2, y);
		c.quadraticCurveTo(w / 2 + side * length * 0.6, y - 14, w / 2 + side * length, y + 6);
		c.stroke();
	}
});

// sway is how much the wind moves the top of a plant one metre high.
const foliage = (map: Texture, sway: number) => patchMaterial(new MeshStandardMaterial({ map, side: DoubleSide, alphaTest: 0.42, vertexColors: true, envMapIntensity: 0.8 }), `foliage ${sway}`, {
	vertex: `
		float phase = 0.;
		#ifdef USE_INSTANCING
			phase = instanceMatrix[3].x * .13 + instanceMatrix[3].z * .11;
		#endif
		transformed.x += sin(uTime * 1.5 + phase + position.x) * ${sway.toFixed(3)} * position.y;
		transformed.z += cos(uTime * 1.1 + phase) * ${(sway * 0.7).toFixed(3)} * position.y;`,
	// A leaf is lit by the place it has in the crown, not by the side it shows.
	normal: 'normal = normalize(vNormal);',
	color: `{
		diffuseColor.rgb *= .82 + .4 * noise2(floor(vW.xz * .25));
		sE = diffuseColor.rgb * uSunColor * pow(max(dot(normalize(vW - cameraPosition), uSun), 0.), 2.5) * .22;
		sR = .9;
	}`,
});

// Rectangles with a picture of leaves or grass.
class Cards {
	private readonly positions: number[] = [];
	private readonly normals: number[] = [];
	private readonly uvs: number[] = [];
	private readonly colors: number[] = [];

	// Corners from the bottom left counter-clockwise, light of the bottom and of the top.
	add(corners: [Vector3, Vector3, Vector3, Vector3], normal: Vector3, lower = 1, upper = lower, [from, to] = [0, 1]) {
		for (const i of [0, 1, 2, 0, 2, 3]) {
			const top = i > 1, light = top ? upper : lower;
			this.positions.push(...corners[i].toArray());
			this.normals.push(...normal.toArray());
			this.uvs.push(i === 1 || i === 2 ? 1 : 0, top ? to : from);
			this.colors.push(light, light, light);
		}
	}

	geometry() {
		const g = new Geometry();
		g.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
		g.setAttribute('normal', new Float32BufferAttribute(this.normals, 3));
		g.setAttribute('uv', new Float32BufferAttribute(this.uvs, 2));
		g.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
		return g;
	}
}

type Ball = [x: number, y: number, z: number, radius: number];

function crown(random: Random, balls: Ball[], perBall: number, size: number, flat = 1) {
	const cards = new Cards();
	for (const [x, y, z, radius] of balls) for (let i = 0; i < perBall; i++) {
		const out = new Vector3(random() * 2 - 1, random() * 2 - 1, random() * 2 - 1).normalize(), side = size * (0.7 + random() * 0.6), turn = new Euler(random() * 6, random() * 6, random() * 6);
		const middle = new Vector3(x, y, z).add(out.clone().multiply(new Vector3(1, flat, 1)).multiplyScalar(radius * (0.55 + 0.45 * random())));
		const a = new Vector3(side / 2, 0, 0).applyEuler(turn), b = new Vector3(0, side / 2, 0).applyEuler(turn), corner = (u: number, v: number) => middle.clone().addScaledVector(a, u).addScaledVector(b, v);
		cards.add([corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], out.clone().multiplyScalar(0.8).setY(out.y * 0.8 + 0.45).normalize(), 0.5 + 0.5 * smoothstep(-1, 0.7, out.y));
	}
	return cards.geometry();
}

function tuft(random: Random, width: number, height: number, spread = 0.2) {
	const cards = new Cards(), count = 3;
	for (let i = 0; i < count; i++) {
		const a = i / count * Math.PI + 0.3, half = new Vector3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(width / 2), foot = new Vector3(random() - 0.5, 0, random() - 0.5).multiplyScalar(spread), up = new Vector3(0, height, 0);
		const left = foot.clone().sub(half), right = foot.clone().add(half);
		cards.add([left, right, right.clone().add(up), left.clone().add(up)], new Vector3(half.x * 0.4 / width, 1, half.z * 0.4 / width).normalize(), 0.45, 1);
	}
	return cards.geometry();
}

function palmCrown(random: Random, count: number, length: number, height: number) {
	const cards = new Cards();
	for (let i = 0; i < count; i++) {
		const a = i / count * 2 * Math.PI + random() * 0.3, out = new Vector3(Math.cos(a), 0, Math.sin(a)), side = new Vector3(-out.z, 0, out.x).multiplyScalar(0.62).setY(-0.12), other = side.clone().multiplyScalar(-1).setY(-0.12);
		const part = length * (0.85 + random() * 0.3) / 6;
		let angle = 0.9 - random() * 1.4, at = new Vector3(0, height, 0);
		for (let j = 0; j < 6; j++) {
			const next = at.clone().addScaledVector(out, Math.cos(angle) * part).setY(at.y + Math.sin(angle) * part);
			cards.add([at.clone().add(other), at.clone().add(side), next.clone().add(side), next.clone().add(other)], new Vector3(out.x * 0.3, 1, out.z * 0.3).normalize(), 1, 1, [j / 6, (j + 1) / 6]);
			at = next;
			angle -= 0.34;
		}
	}
	return cards.geometry();
}

function trunk(height: number, radius: number, branches = 4) {
	const kit = new Kit().tube([[0, -0.2, 0], [0.05, height * 0.4, 0.04], [-0.08, height * 0.8, 0.06], [0, height, 0]], radius, '#5c4a3a', 'wood', 0, 10);
	for (let i = 0; i < branches; i++) {
		const a = i / branches * 2 * Math.PI + 0.4, x = Math.cos(a) * height, z = Math.sin(a) * height;
		kit.tube([[0, height * 0.55, 0], [x * 0.18, height * 0.8, z * 0.18], [x * 0.32, height * 1.05, z * 0.32]], radius * 0.45, '#5c4a3a', 'wood', 0, 6);
	}
	return kit.geometry();
}

function joshuaTree(random: Random) {
	const wood = new Kit(), tips: Ball[] = [];
	const arm = ([x, y, z]: Point, a: number, rise: number, length: number, radius: number, more: number) => {
		const end: Point = [x + Math.cos(a) * length * (1 - rise), y + length * rise, z + Math.sin(a) * length * (1 - rise)];
		wood.tube([[x, y, z], [(x + end[0]) / 2 + 0.08, (y + end[1]) / 2, (z + end[2]) / 2], end], radius, '#6a5846', 'wood', 0, 5);
		if (!more) {
			tips.push([...end, 0.42]);
			return;
		}
		for (let i = 0; i < (random() > 0.5 ? 3 : 2); i++) arm(end, a + (i - 0.7) * 1.7 + random(), 0.62 + random() * 0.2, length * 0.72, radius * 0.78, more - 1);
	};
	arm([0, -0.2, 0], 0.3, 0.97, 1.9, 0.2, 3);
	return { wood: wood.geometry(), tips };
}

function boulder() {
	const geometry = new IcosahedronGeometry(1, 5), { position } = geometry.attributes, v = new Vector3();
	for (let i = 0; i < position.count; i++) {
		v.fromBufferAttribute(position, i);
		v.multiplyScalar(0.75 + 0.5 * fbm(v.x * 1.6 + 4 + v.z, v.y * 1.6 + 9, 4));
		position.setXYZ(i, v.x * 1.2, v.y * 0.7, v.z);
	}
	geometry.computeVertexNormals();
	return new Kit().add(geometry, '#8a6a50', [0, 0.2, 0], { surface: 'rock', smooth: true }).geometry();
}

type Free = (s: number, d: number) => boolean;
type Species = {
	parts: { geometry: BufferGeometry; material: Material; shadow?: boolean }[];
	// How many of them grow around each stop.
	counts: number[];
	size: [number, number];
	free: Free;
	// How far from the road, more of them near it with a higher power.
	from: number;
	to: number;
	power: number;
};

// Distance from the nearest stop along the road.
const past = (s: number) => s - stopAt(nearestStop(s));

export function plants(built: Material, detail: 'full' | 'reduced') {
	const random = randomFrom(31), half = detail === 'reduced', cards = (full: number, reduced: number) => half ? reduced : full;
	// Nothing stands between the camera and a stop, higher plants keep further away.
	const low: Free = (s, d) => Math.abs(d) > 6.8 + random() * 2 && !(d > 0 && d < 36 && Math.abs(past(s)) < 27) && !(d < 0 && d > -21 && past(s) > -26 && past(s) < 8);
	const high: Free = (s, d) => Math.abs(d) > 13 && !(d > 0 && d < 46 && Math.abs(past(s)) < 40) && !(d < 0 && d > -44 && past(s) > -52 && past(s) < 26);
	const field: Free = (s, d) => high(s, d) && Math.abs(d) > 15 && Math.abs(past(s)) > 30;
	const palms: Free = (s, d) => Math.abs(d) > 9 && !(d < 0 && d > -46 && past(s) > -50 && past(s) < 20) && !(d > 0 && d < 52 && Math.abs(past(s)) < 15);

	const green = foliage(leaves(random, 420, 9, 5, 86, 34), 0.012), dry = foliage(leaves(random, 420, 8, 4, 62, 26), 0.012), dark = foliage(leaves(random, 520, 9, 2.6, 96, 20), 0.006), grey = foliage(leaves(random, 330, 11, 2.6, 76, 14), 0.02);
	const treeCrown = (): Ball[] => Array.from({ length: 7 }, (_, i) => [i ? Math.cos(i * 2.4) * 1.9 : 0, 5.4 + random() * 2.2 + (i ? 0 : 1.4), i ? Math.sin(i * 2.4) * 1.9 : 0, 1.7 + random() * 0.7]);
	const grass = foliage(blades(random, { count: 46, hue: 78, saturation: 32, dark: 13, light: 34, thick: 3.4 }), 0.16), dryGrass = foliage(blades(random, { count: 44, hue: 44, saturation: 38, dark: 22, light: 52, thick: 2.6, ears: true }), 0.16);
	const corn = foliage(blades(random, { count: 26, hue: 64, saturation: 34, dark: 16, light: 42, thick: 8 }), 0.035), wheat = foliage(blades(random, { count: 60, hue: 42, saturation: 46, dark: 26, light: 56, thick: 3, ears: true }), 0.07);
	const palmTrunk = new Kit().tube([[0, -0.3, 0], [0.25, 4, 0], [0.1, 9, 0.15], [0, 13, 0]], 0.2, '#6d5a48', 'wood', 0, 16).add(new SphereGeometry(0.55, 12, 8).scale(1, 1.5, 1), '#6b5637', [0, 12.6, 0], { surface: 'wood', smooth: true }).geometry();
	const joshua = joshuaTree(random);

	const species: Species[] = [
		...[green, dry].map((material): Species => ({
			parts: [{ geometry: trunk(4.6, 0.22), material: built }, { geometry: crown(random, treeCrown(), cards(42, 22), 1.5), material }],
			counts: [26, 18, 26, 120, 14, 5, 0, 0, 0, 0, 0, 0, 0, 0], size: [0.8, 1.6], free: high, from: 14, to: 260, power: 1.7,
		})),
		{ // junipers
			parts: [{ geometry: trunk(1.2, 0.16, 3), material: built }, { geometry: crown(random, [[0, 1.5, 0, 1.3], [0.5, 2.4, 0.2, 1], [-0.4, 2.3, -0.3, 0.95], [0, 3.2, 0, 0.7]], cards(34, 18), 0.95), material: dark }],
			counts: [0, 0, 0, 40, 0, 4, 5, 34, 64, 66, 60, 3, 2, 8], size: [0.6, 1.35], free: high, from: 14, to: 260, power: 1.6,
		},
		{ // sagebrush
			parts: [{ geometry: crown(random, [[0, 0.35, 0, 0.5], [0.35, 0.3, 0.2, 0.38], [-0.3, 0.28, -0.25, 0.36]], cards(14, 9), 0.5, 0.8), material: grey }],
			counts: [0, 0, 0, 10, 30, 120, 180, 230, 250, 260, 260, 300, 280, 60], size: [0.6, 1.8], free: low, from: 7, to: 120, power: 1.7,
		},
		{ parts: [{ geometry: tuft(random, 0.85, 0.55), material: grass, shadow: false }], counts: [1500, 1700, 1700, 1900, 500, 200, 60, 0, 0, 0, 0, 0, 0, 0], size: [0.7, 1.6], free: low, from: 7, to: 62, power: 1.9 },
		{ parts: [{ geometry: tuft(random, 0.8, 0.6), material: dryGrass, shadow: false }], counts: [300, 500, 600, 500, 1700, 1900, 1800, 1000, 700, 900, 900, 460, 460, 700], size: [0.6, 1.5], free: low, from: 7, to: 62, power: 1.9 },
		{ parts: [{ geometry: tuft(random, 1.3, 2.3, 0.5), material: corn }], counts: [500, 1900, 2000, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], size: [0.85, 1.15], free: field, from: 15, to: 58, power: 1.2 },
		{ parts: [{ geometry: tuft(random, 1.2, 1.05, 0.5), material: wheat, shadow: false }], counts: [0, 0, 0, 0, 2600, 500, 0, 0, 0, 0, 0, 0, 0, 0], size: [0.85, 1.2], free: field, from: 13, to: 58, power: 1.2 },
		{ parts: [{ geometry: palmTrunk, material: built }, { geometry: palmCrown(random, 26, 3.4, 13), material: foliage(palmLeaf(random), 0.012) }], counts: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 34], size: [0.75, 1.25], free: palms, from: 10, to: 120, power: 1.7 },
		{ parts: [{ geometry: joshua.wood, material: built }, { geometry: crown(random, joshua.tips, cards(14, 8), 0.62), material: dark }], counts: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 34, 30, 0], size: [0.8, 1.5], free: high, from: 12, to: 170, power: 1.5 },
		{ parts: [{ geometry: boulder(), material: built }], counts: [0, 0, 0, 8, 0, 2, 4, 16, 34, 40, 50, 34, 30, 10], size: [0.25, 1.9], free: low, from: 9, to: 150, power: 1.4 },
	];

	// One piece for each gap between stops, and before the first and after the last one, so that only the near ones are drawn.
	const pieces = Array.from({ length: COUNT + 2 }, (_, i) => ({ group: new Group(), s: (i - 0.5) * GAP }));
	for (const { parts, counts, size, free, from, to, power } of species) for (const { group, s: middle } of pieces) {
		const stop = middle / GAP, count = Math.round((counts[Math.max(0, Math.floor(stop))] + counts[Math.min(COUNT - 1, Math.ceil(stop))]) / 2 * (half ? 0.5 : 1)) || 0;
		const places: Matrix4[] = [];
		for (let attempt = 0; places.length < count && attempt < count * 6; attempt++) {
			const s = middle + (random() - 0.5) * GAP, d = lerp(from, to, Math.pow(random(), power)) * (random() > 0.5 ? 1 : -1);
			if (!free(s, d) || seaAt(s, d) > 0.03) continue;
			const x = roadX(s) + d, scale = lerp(...size, random());
			places.push(new Matrix4().compose(new Vector3(x, heightAt(x, -s) - 0.06, -s), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), random() * 2 * Math.PI), new Vector3(scale, scale * (0.85 + random() * 0.3), scale)));
		}
		if (places.length) for (const { geometry, material, shadow = true } of parts) {
			const mesh = new InstancedMesh(geometry, material, places.length);
			places.forEach((m, i) => mesh.setMatrixAt(i, m));
			mesh.castShadow = shadow;
			mesh.receiveShadow = true;
			group.add(mesh);
		}
	}
	return pieces;
}
