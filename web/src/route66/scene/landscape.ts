import { BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, Group, InstancedMesh, LineBasicMaterial, LineSegments, type Material, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, Vector3 } from 'three';
import { Kit } from './Kit';
import { fbm, lerp, type Random, ridges, smoothstep } from './math';
import { between, COUNT, END, GAP, nearestStop, numberAt, roadAt, roadX, stopAt } from './road';
import { drawShield, weather } from './signs';
import { patchMaterial } from './surfaces';

const colors = (list: string[]) => list.map(c => new Color(c));
const GRASS = colors(['#5d6b3c', '#66733a', '#6a7338', '#4f6334', '#8a8046', '#93824e', '#93794a', '#7d6a45', '#876146', '#8f7650', '#93754f', '#a38b63', '#a08760', '#9c8d62']);
export const SOIL = colors(['#74664e', '#6d5a40', '#6e5a3f', '#6c573d', '#8f7449', '#a2784d', '#a5714a', '#93603f', '#9c4f33', '#a56b45', '#9d6c4a', '#b0906a', '#ab8b66', '#c2ab82']);
// Height of the hills in metres, how sharp they are and how much of the land is fields.
const HILLS = [2, 3, 4, 26, 7, 5, 7, 16, 22, 34, 44, 60, 64, 46];
const SHARP = [0, 0, 0, 0.1, 0, 0.1, 0.1, 0.3, 0.4, 0.5, 0.7, 1, 1, 0.8];
const FIELDS = [0.5, 1, 1, 0.3, 1, 0.5, 0.2, 0, 0, 0, 0, 0, 0, 0];

// d is the distance to the right of the road. The coast runs across the end of the road.
export const seaAt = (s: number, d: number) => smoothstep(8, 34, s - END + 0.85 * d - 3);

export function heightAt(x: number, z: number) {
	const s = -z, d = x - roadX(s), side = Math.abs(d), hills = d > 0 ? smoothstep(42, 210, d) : smoothstep(70, 300, -d) * 0.6;
	const bentX = x + fbm(x * 0.006, z * 0.006, 3) * 40, bentZ = z + fbm(x * 0.006 + 41, z * 0.006 - 17, 3) * 40;
	const soft = Math.pow(fbm(bentX * 0.009, bentZ * 0.009), 1.5) * 2.2, sharp = Math.pow(ridges(bentX * 0.0062, bentZ * 0.0062), 2.2) * 1.7;
	const bumps = smoothstep(6, 18, side) * (fbm(x * 0.11, z * 0.11, 3) - 0.42) * 0.7 * (d > 8 && d < 38 ? 0.25 : 1);
	return lerp(hills * numberAt(HILLS, s) * lerp(soft, sharp, numberAt(SHARP, s)) * (1 + smoothstep(120, 480, side) * 0.9) + bumps - 0.05, -7, seaAt(s, d));
}

function indexed(attributes: Record<string, [values: number[], size: number]>, index: number[]) {
	const geometry = new BufferGeometry();
	for (const [name, [values, size]] of Object.entries(attributes)) geometry.setAttribute(name, new Float32BufferAttribute(values, size));
	geometry.setIndex(index);
	geometry.computeVertexNormals();
	return geometry;
}

const GROUND = /* glsl */`{
	float side = vPlace.x, lot = vPlace.y, fields = vPlace.z;
	vec2 w = vW.xz;
	float near = 1. - smoothstep(25., 110., length(vW - cameraPosition));
	float broad = fbm2(w * .035), mid = fbm2(w * .33 + broad * 3.), small = noise2(w * 3.1), grain = noise2(w * 13.);
	vec3 c = mix(diffuseColor.rgb * (.72 + .6 * mid), vSoil * (.8 + .4 * mid), smoothstep(.42, .62, mid + broad * .35 - .12));

	// Fields with rows
	vec2 cell = w / vec2(190., 130.) + .13, inCell = fract(cell);
	float kind = hash2(floor(cell));
	float row = .86 + .14 * sin(w.x * (kind > .5 ? 2.4 : .02) + w.y * (kind > .5 ? .02 : 2.4));
	float inside = smoothstep(.0, .02, min(min(inCell.x, 1. - inCell.x), min(inCell.y, 1. - inCell.y)));
	c = mix(c, mix(vec3(.20, .24, .075), vec3(.46, .37, .16), kind) * row * (.8 + .4 * broad), fields * inside * smoothstep(40., 75., abs(side)) * .85);

	// Rock on slopes
	float slope = 1. - normalize(vON).y, worn = fbm2(vec2(w.x + w.y, vW.y * 2.2) * .11), layer = noise2(vec2(vW.y * .5 + broad * 5., 2.));
	c = mix(c, mix(vSoil * vec3(.86, .78, .72), vSoil * vec3(1.2, 1.12, 1.02), layer) * (.55 + .8 * worn), smoothstep(.10, .3, slope + worn * .08 - .04));

	// Gravel along the road and at the stops, with tracks of tyres
	vec3 gravel = mix(vec3(.30, .265, .225), vSoil * .95, .45) * (.72 + .5 * small + .25 * (grain - .5));
	c = mix(c, gravel, max((1. - smoothstep(5.2, 8.6, abs(side) + mid * 2.2 - 1.)), lot * smoothstep(.2, .75, lot + mid * .6)));
	c *= 1. - .18 * smoothstep(.55, .75, fbm2(vec2(side * .7, w.y * .05))) * lot;
	c *= mix(1., .82 + .36 * grain, near);
	// Wet sand
	if (vW.y < -.7) c = mix(c * .55, c, smoothstep(-1.7, -.9, vW.y));
	sH = (grain * .018 + small * .05) * near + worn * .5 * smoothstep(.1, .3, slope);
	sR = .96;
	diffuseColor.rgb = c;
}`;

export function ground() {
	const across: number[] = [], along: number[] = [];
	// Denser at the road, 900 m to each side.
	for (let i = -52; i <= 52; i++) across.push(Math.sign(i) * (Math.abs(i) * 0.9 + Math.pow(Math.abs(i) / 52, 3.2) * 900));
	for (let s = -420; s <= END + 520; s += s < -150 || s > END + 120 ? 16 : 4.5) along.push(s);
	const width = across.length, position: number[] = [], color: number[] = [], soil: number[] = [], place: number[] = [], index: number[] = [], mixed = new Color();
	along.forEach((s, j) => {
		const stop = stopAt(nearestStop(s)), fields = numberAt(FIELDS, s);
		across.forEach((d, i) => {
			const x = roadX(s) + d;
			position.push(x, heightAt(x, -s), -s);
			for (const [perStop, into] of [[GRASS, color], [SOIL, soil]] as const) {
				const [a, b, t] = between(perStop, s);
				mixed.copy(a).lerp(b, t);
				into.push(mixed.r, mixed.g, mixed.b);
			}
			place.push(d, d > 0 ? (1 - smoothstep(19, 33, Math.abs(s - stop))) * (1 - smoothstep(24, 36, d)) : 0, fields);
			if (j < along.length - 1 && i < width - 1) {
				const p = j * width + i;
				index.push(p, p + 1, p + width, p + 1, p + width + 1, p + width);
			}
		});
	});
	const material = patchMaterial(new MeshStandardMaterial({ vertexColors: true, roughness: 1, side: DoubleSide }), 'ground', {
		attributes: 'attribute vec3 soil; attribute vec3 place;', varyings: 'varying vec3 vSoil; varying vec3 vPlace;', vertex: 'vSoil = soil; vPlace = place;', color: GROUND,
	});
	const mesh = new Mesh(indexed({ position: [position, 3], color: [color, 3], soil: [soil, 3], place: [place, 3] }, index), material);
	mesh.receiveShadow = true;
	return mesh;
}

const ASPHALT = /* glsl */`{
	vec2 r = vRoad;
	float side = abs(r.x), broad = fbm2(r * .42), grain = noise2(r * 31.), small = noise2(r * 9.), near = 1. - smoothstep(.02, .09, fwidth(r.y));
	vec3 c = vec3(.088, .084, .082) * (.75 + .55 * broad) * (.86 + .3 * mix(.5, grain, near));
	// Worn by tyres, stained by oil between them
	float tyres = exp(-pow(side - 1.05, 2.) * 7.) + exp(-pow(side - 3.1, 2.) * 7.);
	c *= 1. + .2 * tyres;
	c *= 1. - .32 * exp(-pow(side - 2.1, 2.) * 5.) * fbm2(vec2(r.x * 2., r.y * .12));
	float crack = (1. - smoothstep(.0, .035, abs(fbm2(r * vec2(.75, .45) + 7.) - .5))) * smoothstep(.5, .62, fbm2(r * .09));
	float tar = (1. - smoothstep(.0, .02, abs(fbm2(r * vec2(.4, .11) + 31.) - .48)));
	c = mix(c, vec3(.022), max(crack * .85, tar * .7));
	// Old paint: dashes in the middle, solid lines at the edges
	float paint = smoothstep(.36, .56, fbm2(r * 2.1 + 3.) + .16 * small);
	c = mix(c, vec3(.62, .37, .05) * (.7 + .4 * small), step(fract(r.y / 12.2), .27) * (1. - smoothstep(.06, .085, side)) * paint);
	c = mix(c, vec3(.55, .53, .48) * (.7 + .4 * small), (1. - smoothstep(.045, .065, abs(side - 3.72))) * paint);
	float edge = smoothstep(4.05, 4.35, side + fbm2(r * 1.3) * .5 - .25);
	c = mix(c, vec3(.27, .225, .17) * (.7 + .6 * small), edge);
	sH = (grain * .006 + (1. - crack) * .006) * near;
	sR = mix(.78, .97, edge) - .14 * tyres * broad;
	diffuseColor.rgb = c;
}`;

export function road(random: Random) {
	const position: number[] = [], place: number[] = [], index: number[] = [], across = [-6.2, -4.3, 0, 4.3, 6.2];
	let rows = 0;
	for (let s = -420; s <= END + 14; s += 2.5, rows++) {
		const at = roadAt(s);
		for (const d of across) {
			position.push(at.position.x + at.right.x * d, Math.abs(d) > 5 ? -0.09 : 0.045 - Math.abs(d) * 0.004, at.position.z + at.right.z * d);
			place.push(d, s);
		}
		if (rows) for (let i = 0; i < 4; i++) {
			const p = (rows - 1) * 5 + i;
			index.push(p, p + 1, p + 5, p + 1, p + 6, p + 5);
		}
	}
	const asphalt = new Mesh(indexed({ position: [position, 3], road: [place, 2] }, index), patchMaterial(new MeshStandardMaterial({ side: DoubleSide }), 'road', {
		attributes: 'attribute vec2 road;', varyings: 'varying vec2 vRoad;', vertex: 'vRoad = road;', color: ASPHALT,
	}));
	asphalt.receiveShadow = true;
	return new Group().add(asphalt, ...paintedShields(random));
}

// The road shield painted on the lane at each stop.
function paintedShields(random: Random) {
	const canvas = document.createElement('canvas');
	canvas.width = 512;
	canvas.height = 560;
	const c = canvas.getContext('2d')!;
	drawShield(c, 10, 6, 20.5, '#cfcabd', '#2a2826');
	weather(c, canvas.width, canvas.height, random, 2600);
	const map = new CanvasTexture(canvas);
	map.colorSpace = SRGBColorSpace;
	const material = patchMaterial(new MeshStandardMaterial({ map, transparent: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -4 }), 'road paint', {});
	const geometry = new PlaneGeometry(2.5, 5.4).rotateX(-Math.PI / 2);
	return Array.from({ length: COUNT }, (_, i) => {
		const at = roadAt(stopAt(i) + 9.5), mesh = new Mesh(geometry, material);
		mesh.position.copy(at.position).addScaledVector(at.right, 2.1).setY(0.062);
		mesh.rotation.y = Math.atan2(-at.forward.x, -at.forward.z);
		mesh.receiveShadow = true;
		return mesh;
	});
}

function mesa(shape: number) {
	const around = 150, levels = 46, position: number[] = [], index: number[] = [];
	for (let j = 0; j <= levels; j++) for (let i = 0; i <= around; i++) {
		const a = i / around * 2 * Math.PI, x = Math.cos(a), z = Math.sin(a), t = j / levels;
		const radius = 26 * (0.72 + 0.6 * fbm(x * 1.2 + shape, z * 1.2 + shape, 3)), folds = (ridges(x * 7 + shape * 3, z * 7) - 0.5) * 5 + (fbm(x * 22 + shape, z * 22, 2) - 0.4) * 1.8;
		let r, y;
		if (t < 0.42) { // the slope of fallen stones
			const q = t / 0.42;
			r = radius * lerp(2.15, 1.05, Math.pow(q, 0.7)) + folds * 0.5 * q;
			y = Math.pow(q, 1.25) * 15;
		} else if (t < 0.9) { // the cliff with ledges
			const q = (t - 0.42) / 0.48;
			r = radius * (1.03 - 0.05 * q) + folds * (1 - 0.25 * q) - 0.9 * Math.floor(q * 3.1);
			y = 15 + q * 21;
		} else { // the flat top
			const q = (t - 0.9) / 0.1;
			r = (radius * 0.97 + folds * 0.6 - 1.8) * (1 - q);
			y = 36 + Math.sqrt(q) * 1.2;
		}
		position.push(x * r, y, z * r);
		if (j < levels && i < around) {
			const p = j * (around + 1) + i;
			index.push(p, p + around + 1, p + 1, p + 1, p + around + 1, p + around + 2);
		}
	}
	return new Kit().add(indexed({ position: [position, 3] }, index), '#8d5439', [0, 0, 0], { surface: 'rock', smooth: true }).geometry();
}

// Between which stops they stand (in stops from the first one), how far from the road and their size.
const MESAS = [[7.2, 260, 1.5], [7.6, -240, 1.4], [7.9, 330, 2], [8.35, 130, 1.25], [8.75, 205, 1.7], [8.05, 165, 1.1], [9.1, 300, 2.1], [8.6, -210, 1.5], [9.4, 260, 1.4], [9.6, -260, 1.8], [10.05, 340, 2], [10.6, 310, 1.5], [7, 420, 1.8], [6.5, 520, 1.5]];

export function mesas(material: Material, random: Random) {
	const shapes = [1, 2, 3, 4].map(i => mesa(i * 3.7));
	return MESAS.map(([stop, d, size], i) => {
		const s = stop * GAP, x = roadX(s) + d, mesh = new Mesh(shapes[i % shapes.length], material);
		mesh.position.set(x, Math.min(heightAt(x, -s), 12) - 5, -s);
		mesh.scale.set(size, size * (0.9 + random() * 0.3), size);
		mesh.rotation.y = i * 1.3;
		mesh.castShadow = d > 0 && d < 170;
		mesh.receiveShadow = true;
		return mesh;
	});
}

// Telegraph poles behind the stops with wires between them.
export function telegraph(material: Material) {
	const kit = new Kit().cylinder(0.13, 0.17, 9.5, '#574636', 0, -0.5, 0, 'wood', { sides: 10 }).box(0.14, 0.16, 2.6, '#574636', 0, 8.1, 0, 'wood'), wires = [-1.15, -0.45, 0.45, 1.15];
	for (const z of wires) kit.cylinder(0.05, 0.05, 0.16, '#778899', 0, 8.27, z, 'glass', { sides: 8 });
	const poles: { foot: Vector3; right: Vector3; matrix: Matrix4 }[] = [], points: number[] = [];
	for (let s = -300; s < END - 60; s += 36) {
		const at = roadAt(s), foot = at.position.addScaledVector(at.right, 37);
		foot.y = heightAt(foot.x, foot.z);
		poles.push({ foot, right: at.right, matrix: new Matrix4().makeRotationY(Math.atan2(-at.forward.z, at.forward.x)).setPosition(foot) });
	}
	poles.slice(1).forEach(({ foot, right }, i) => wires.forEach(w => {
		const from = poles[i].foot.clone().addScaledVector(poles[i].right, w), to = foot.clone().addScaledVector(right, w);
		for (let j = 0; j < 8; j++) for (const t of [j / 8, (j + 1) / 8]) {
			const p = from.clone().lerp(to, t);
			points.push(p.x, p.y + 8.42 - 3.6 * t * (1 - t), p.z);
		}
	}));
	const mesh = new InstancedMesh(kit.geometry(), material, poles.length);
	poles.forEach(({ matrix }, i) => mesh.setMatrixAt(i, matrix));
	mesh.castShadow = true;
	const wire = new LineSegments(new BufferGeometry().setAttribute('position', new Float32BufferAttribute(points, 3)), new LineBasicMaterial({ color: '#1d1b1a', transparent: true, opacity: 0.4 }));
	return new Group().add(mesh, wire);
}

export function sea() {
	const mesh = new Mesh(new PlaneGeometry(6000, 3400).rotateX(-Math.PI / 2), patchMaterial(new MeshStandardMaterial({ color: '#0b2730', roughness: 0.1, envMapIntensity: 1.2 }), 'sea', {
		color: `{
			vec2 w = vW.xz;
			float near = 1. - smoothstep(40., 900., length(vW - cameraPosition));
			float waves = fbm2(w * .13 + vec2(uTime * .12, -uTime * .2)) + .5 * fbm2(w * .42 - vec2(uTime * .3, uTime * .16));
			sH = waves * (.22 + 1.6 * (1. - near));
			sR = mix(.22, .07, near);
		}`,
	}));
	mesh.position.set(400, -1.7, -END - 1420);
	return mesh;
}
