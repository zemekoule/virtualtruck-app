import { BufferAttribute, BufferGeometry, CatmullRomCurve3, CylinderGeometry, LatheGeometry, Matrix4, Shape, ExtrudeGeometry, TorusGeometry, Vector2, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Kit, type Point } from './Kit';
import { lerp } from './math';
import type { Surface } from './surfaces';

type Row = [x: number, ...values: number[]];
type Shapes = {
	length: number;
	wheel: number;
	axles: [rear: number, front: number];
	track: number;
	// x, half width, rocker, shoulder and deck height.
	body: Row[];
	// x, height and half width of the top.
	roof: Row[];
	// From where to where along the car the glass goes.
	sideGlass: [number, number];
	windshield: [number, number];
	rearGlass: [number, number];
	tail: 'three lamps' | 'bar';
	fins?: boolean;
	bed?: boolean;
};

// Metres, x runs from the tail to the nose.
const CARS = {
	mustang: {
		length: 4.66, wheel: 0.335, axles: [-1.32, 1.42], track: 0.755, sideGlass: [-0.72, 0.4], windshield: [0.1, 0.7], rearGlass: [-1.85, -0.85], tail: 'three lamps',
		body: [[-2.33, 0.8, 0.46, 0.84, 0.92], [-2.2, 0.86, 0.36, 0.87, 0.97], [-1.7, 0.895, 0.27, 0.9, 1], [-1.1, 0.9, 0.24, 0.885, 0.99], [-0.3, 0.882, 0.22, 0.845, 0.95], [0.6, 0.88, 0.22, 0.835, 0.955], [1.2, 0.885, 0.25, 0.84, 0.945], [1.9, 0.875, 0.3, 0.825, 0.9], [2.22, 0.85, 0.38, 0.8, 0.86], [2.33, 0.81, 0.46, 0.76, 0.815]],
		roof: [[-2.02, 0.99, 0.62], [-1.6, 1.1, 0.6], [-1.1, 1.22, 0.575], [-0.62, 1.295, 0.565], [-0.2, 1.312, 0.565], [0.08, 1.285, 0.57], [0.36, 1.15, 0.6], [0.74, 0.955, 0.66]],
	},
	charger: {
		length: 5.28, wheel: 0.35, axles: [-1.45, 1.52], track: 0.8, sideGlass: [-0.85, 0.45], windshield: [0.12, 0.8], rearGlass: [-1.7, -0.98], tail: 'bar',
		body: [[-2.64, 0.86, 0.46, 0.86, 0.93], [-2.5, 0.92, 0.36, 0.89, 0.97], [-1.9, 0.965, 0.27, 0.93, 1.01], [-1.3, 0.97, 0.25, 0.925, 1], [-0.4, 0.925, 0.23, 0.865, 0.955], [0.7, 0.93, 0.23, 0.855, 0.965], [1.4, 0.965, 0.26, 0.87, 0.95], [2.2, 0.95, 0.3, 0.85, 0.9], [2.52, 0.92, 0.4, 0.82, 0.86], [2.64, 0.88, 0.48, 0.78, 0.82]],
		roof: [[-2.1, 1, 0.62], [-1.6, 1.13, 0.6], [-1.1, 1.26, 0.59], [-0.7, 1.325, 0.59], [-0.25, 1.345, 0.59], [0.1, 1.31, 0.595], [0.42, 1.15, 0.63], [0.85, 0.96, 0.69]],
	},
	cadillac: {
		length: 5.7, wheel: 0.36, axles: [-1.6, 1.7], track: 0.82, sideGlass: [-1.05, 0.5], windshield: [0.34, 0.9], rearGlass: [-1.7, -1.35], tail: 'bar', fins: true,
		body: [[-2.85, 0.9, 0.5, 0.98, 0.92], [-2.6, 0.97, 0.38, 1.02, 0.95], [-1.9, 1, 0.3, 0.98, 0.98], [-0.4, 0.98, 0.26, 0.92, 0.98], [0.8, 0.98, 0.26, 0.92, 1], [1.8, 0.99, 0.3, 0.93, 0.98], [2.6, 0.96, 0.38, 0.9, 0.93], [2.85, 0.9, 0.5, 0.85, 0.88]],
		roof: [[-1.75, 0.98, 0.7], [-1.35, 1.3, 0.66], [-0.9, 1.42, 0.66], [-0.1, 1.45, 0.66], [0.3, 1.4, 0.67], [0.95, 1, 0.74]],
	},
	pickup: {
		length: 5, wheel: 0.37, axles: [-1.5, 1.4], track: 0.78, sideGlass: [-0.48, 0.42], windshield: [0.4, 0.85], rearGlass: [-0.74, -0.56], tail: 'bar', bed: true,
		body: [[-2.5, 0.84, 0.55, 1, 1.02], [-2.3, 0.86, 0.42, 1.02, 1.04], [-0.6, 0.86, 0.38, 1.02, 1.04], [0.6, 0.87, 0.38, 1.02, 1.12], [1.3, 0.88, 0.4, 1, 1.13], [2.1, 0.86, 0.44, 0.97, 1.08], [2.5, 0.8, 0.5, 0.92, 1]],
		roof: [[-0.72, 1.05, 0.74], [-0.6, 1.66, 0.66], [-0.3, 1.76, 0.64], [0.25, 1.74, 0.65], [0.5, 1.6, 0.67], [0.85, 1.1, 0.74]],
	},
} satisfies Record<string, Shapes>;
export type CarModel = keyof typeof CARS;

function rowAt(rows: Row[], x: number) {
	let i = 0;
	while (i < rows.length - 2 && x > rows[i + 1][0]) i++;
	const a = rows[i], b = rows[i + 1], t = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0]))), eased = (t * t * (3 - 2 * t) + t) / 2;
	return a.map((v, k) => lerp(v, b[k], eased));
}

type Loft = { geometry: BufferGeometry; triangles: number[][] };

// A skin over cross sections of the same number of points.
function loft(sections: Point[][]): Loft {
	const ring = sections[0].length, triangles: number[][] = [];
	for (let i = 0; i < sections.length - 1; i++) for (let j = 0; j < ring - 1; j++) {
		const a = i * ring + j, b = a + 1, c = a + ring, d = c + 1;
		triangles.push([a, c, b], [b, c, d]);
	}
	const geometry = new BufferGeometry();
	geometry.setAttribute('position', new BufferAttribute(new Float32Array(sections.flat(2)), 3));
	geometry.setIndex(triangles.flat());
	geometry.computeVertexNormals();
	return { geometry, triangles };
}

// Only the triangles whose middle passes, with the normals of the whole skin.
function part({ geometry, triangles }: Loft, keep: (middle: Point) => boolean) {
	const p = geometry.attributes.position.array;
	const kept = triangles.filter(t => keep([0, 1, 2].map(k => (p[t[0] * 3 + k] + p[t[1] * 3 + k] + p[t[2] * 3 + k]) / 3) as Point));
	return geometry.clone().setIndex(kept.flat()).toNonIndexed();
}

const curve = (points: [z: number, y: number][]) => new CatmullRomCurve3(points.map(([z, y]) => new Vector3(0, y, z)), false, 'centripetal');
const mirrored = (x: number, side: [y: number, z: number][]): Point[] => [...side.map(([y, z]): Point => [x, y, -z]), ...side.slice(0, -1).reverse().map(([y, z]): Point => [x, y, z])];

function body({ length, body, axles, wheel }: Shapes, detail: number) {
	const count = Math.round(150 * detail), arch = wheel + 0.075;
	return loft(Array.from({ length: count + 1 }, (_, i) => {
		const x = lerp(-length / 2, length / 2, i / count), [, width, rocker, shoulder, deck] = rowAt(body, x), height = shoulder - rocker;
		const side = curve([[0.9 * width, rocker], [0.985 * width, rocker + 0.22 * height], [width, rocker + 0.6 * height], [0.985 * width, rocker + 0.84 * height], [0.945 * width, shoulder], [0.8 * width, lerp(shoulder, deck, 0.85)], [0.45 * width, deck + 0.012], [0, deck + 0.022]]).getPoints(16);
		return mirrored(x, side.map(({ y, z }) => {
			// The lower edge of the side goes up around the wheels.
			for (const axle of axles) {
				const dx = Math.abs(x - axle), top = wheel + Math.sqrt(Math.max(0, arch * arch - dx * dx));
				if (dx < arch && z > 0.55 * width && y < top) return [Math.min(top, shoulder - 0.03), Math.max(z, 0.97 * width) + 0.012];
			}
			return [y, z];
		}));
	}));
}

function cabin({ body, roof }: Shapes, detail: number) {
	const count = Math.round(110 * detail);
	return loft(Array.from({ length: count + 1 }, (_, i) => {
		const x = lerp(roof[0][0], roof[roof.length - 1][0], i / count), [, top, topWidth] = rowAt(roof, x), [, width, , shoulder, deck] = rowAt(body, x);
		const base = lerp(shoulder, deck, 0.7) - 0.03, foot = 0.83 * width, height = Math.max(0.001, top - base), upper = lerp(foot * 0.92, topWidth, Math.min(1, height / 0.18));
		return mirrored(x, curve([[foot, base], [lerp(foot, upper, 0.45), base + height * 0.45], [lerp(foot, upper, 0.86), base + height * 0.84], [upper * 0.9, base + height * 0.965], [upper * 0.5, top], [0, top + 0.012]]).getPoints(16).map(({ y, z }) => [y, z]));
	}));
}

const isGlass = ({ body, roof, sideGlass, windshield, rearGlass }: Shapes) => ([x, y, z]: Point) => {
	const [, top, topWidth] = rowAt(roof, x), [, , , shoulder, deck] = rowAt(body, x), base = lerp(shoulder, deck, 0.7), height = (y - base) / Math.max(0.05, top - base), side = Math.abs(z);
	if (x > sideGlass[0] && x < sideGlass[1] && height > 0.1 && height < 0.84 && side > topWidth * 0.9) return Math.abs(x - lerp(...sideGlass, 0.36)) > 0.018;
	if (x > windshield[0] && x < windshield[1] && side < topWidth * 0.93 + (windshield[1] - x) * 0.02) return height > 0.82;
	return x > rearGlass[0] && x < rearGlass[1] && side < topWidth * 0.82 && height > 0.84;
};

const chrome = { surface: 'chrome', smooth: true } as const;
const lamp = { surface: 'neon', smooth: true, glow: 0.5 } as const;
const rounded = (width: number, height: number, depth: number, radius: number) => new RoundedBoxGeometry(width, height, depth, 2, radius);

function fittings(car: Shapes, color: string, paint: Kit) {
	const kit = new Kit(), nose = car.length / 2, [, noseWidth, noseLow, noseHigh] = rowAt(car.body, nose), [, tailWidth, tailLow, tailHigh] = rowAt(car.body, -nose), middle = rowAt(car.body, 0)[1];
	kit.box(car.length * 0.93, 0.5, middle * 1.72, '#050505', 0, 0.26, 0, 'rubber');
	kit.box(0.03, noseHigh - noseLow + 0.06, noseWidth * 1.84, '#070707', nose - 0.005, noseLow, 0, 'rubber').box(0.03, tailHigh - tailLow + 0.08, tailWidth * 1.84, '#0b0b0b', -nose + 0.005, tailLow, 0, 'rubber');
	kit.add(rounded(0.09, 0.1, noseWidth * 2.06, 0.04), '#ccc', [nose + 0.05, 0.47, 0], chrome).add(rounded(0.09, 0.1, tailWidth * 2.06, 0.04), '#ccc', [-nose - 0.05, 0.5, 0], chrome);
	for (let i = 0; i < 4; i++) kit.box(0.015, 0.008, noseWidth * 1.1, '#aaa', nose + 0.012, noseLow + 0.1 + i * 0.06, 0, 'chrome');
	for (const side of [-1, 1]) {
		kit.add(new CylinderGeometry(0.088, 0.088, 0.03, 24), '#fff6df', [nose + 0.015, 0.67, side * noseWidth * 0.8], { ...lamp, rotation: [0, 0, Math.PI / 2] });
		kit.add(new TorusGeometry(0.092, 0.013, 8, 28), '#ccc', [nose + 0.025, 0.67, side * noseWidth * 0.8], { ...chrome, rotation: [0, Math.PI / 2, 0] });
		if (car.tail === 'bar') kit.add(rounded(0.03, 0.1, tailWidth * 0.7, 0.02), '#c5140b', [-nose - 0.01, 0.76, side * tailWidth * 0.5], lamp);
		else for (let i = 0; i < 3; i++) kit.add(rounded(0.03, 0.17, 0.062, 0.012), '#d3150b', [-nose - 0.01, 0.755, side * (tailWidth * 0.84 - i * 0.088)], lamp);
		for (const x of [0.5, -0.68]) kit.box(0.006, 0.5, 0.012, '#0a0a0a', x, 0.36, side * (middle + 0.002), 'rubber');
		kit.add(rounded(0.14, 0.022, 0.03, 0.01), '#ccc', [-0.5, 0.74, side * (middle + 0.015)], chrome).add(rounded(0.1, 0.08, 0.14, 0.03), color, [0.42, 0.98, side * (middle + 0.03)], chrome);
		kit.box(car.axles[1] - car.axles[0] - 0.9, 0.03, 0.015, '#ccc', 0.05, 0.235, side * (middle - 0.035), 'chrome');
		if (car.fins) paint.add(new ExtrudeGeometry(new Shape([new Vector2(-nose, 0.95), new Vector2(1.7 - nose, 0.98), new Vector2(-nose - 0.05, 1.24)]), { depth: 0.05, bevelEnabled: false }), color, [0, 0, side * 0.93 - 0.025]);
	}
	if (car.bed) kit.box(1.72, 0.45, 1.44, '#1a1715', -1.55, 0.62, 0, 'rubber').box(1.7, 0.02, 1.46, '#3a2c20', -1.55, 1.045, 0, 'wood');
	return kit.box(0.01, 0.11, 0.3, '#e8e2cc', -nose - 0.1, 0.5, 0);
}

function wheel(radius: number, detail: number) {
	const kit = new Kit(), half = 0.11, flat = [Math.PI / 2, 0, 0] as Point;
	const tyre = [[0.62, -1], [0.9, -1], [0.975, -0.8], [1, -0.45], [1, 0.45], [0.975, 0.8], [0.9, 1], [0.62, 1]].map(([r, z]) => new Vector2(r * radius, z * half));
	kit.add(new LatheGeometry(tyre, Math.round(44 * detail) + 8), '#131211', [0, 0, 0], { surface: 'rubber', rotation: flat, smooth: true });
	kit.add(new CylinderGeometry(radius * 0.64, radius * 0.64, 0.05, 28), '#0b0b0b', [0, 0, 0], { surface: 'rubber', rotation: flat, smooth: true });
	for (const side of [-1, 1]) {
		kit.add(new TorusGeometry(radius * 0.63, 0.016, 8, 32), '#ccc', [0, 0, side * (half - 0.01)], chrome).add(new CylinderGeometry(0.05, 0.06, 0.05, 16), '#ccc', [0, 0, side * (half - 0.025)], { ...chrome, rotation: flat });
		for (let i = 0; i < 5; i++) {
			const a = i / 5 * 2 * Math.PI;
			kit.add(rounded(0.055, radius * 0.58, 0.03, 0.012), '#bbb', [Math.cos(a) * radius * 0.34, Math.sin(a) * radius * 0.34, side * (half - 0.035)], { ...chrome, rotation: [0, 0, a - Math.PI / 2] });
		}
	}
	return kit;
}

export function carKits(model: CarModel, color: string, detail = 1) {
	const car: Shapes = CARS[model], top = cabin(car, detail), glass = isGlass(car);
	const paint = new Kit().add(part(body(car, detail), () => true), color, [0, 0, 0], { smooth: true }).add(part(top, p => !glass(p)), color, [0, 0, 0], { smooth: true });
	const parts = fittings(car, color, paint).add(part(top, glass), '#0c1114', [0, 0, 0], { surface: 'glass', smooth: true });
	const wheels = car.axles.flatMap(x => [-1, 1].map(side => new Vector3(x, car.wheel, side * car.track)));
	return { paint, parts, wheel: wheel(car.wheel, detail), wheels, radius: car.wheel };
}

// Parked cars are a part of the model they stand at; the skins of the same ones are made once per scene.
export function parkingLot() {
	const made = new Map<string, ReturnType<typeof carKits>>();
	return (kit: Kit, model: CarModel, color: string, place: Matrix4, paint?: Surface) => {
		const key = `${model} ${color}`, car = made.get(key) ?? carKits(model, color, 0.42);
		made.set(key, car);
		kit.join(car.paint, place, paint).join(car.parts, place);
		for (const w of car.wheels) kit.join(car.wheel, place.clone().multiply(new Matrix4().makeTranslation(w)));
	};
}
export type Park = ReturnType<typeof parkingLot>;
