export const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (from: number, to: number, v: number) => {
	const t = clamp((v - from) / (to - from));
	return t * t * (3 - 2 * t);
};

const hash = (x: number, y: number) => {
	const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
	return h - Math.floor(h);
};

function noise(x: number, y: number) {
	const i = Math.floor(x), j = Math.floor(y), u = smoothstep(0, 1, x - i), v = smoothstep(0, 1, y - j);
	return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}

function octaves(x: number, y: number, count: number, wave: (n: number) => number) {
	let sum = 0, weight = 0.5;
	for (let o = 0; o < count; o++) {
		sum += weight * wave(noise(x, y));
		x = x * 2.03 + 11;
		y = y * 2.03 + 7;
		weight *= 0.5;
	}
	return sum;
}

export const fbm = (x: number, y: number, count = 5) => octaves(x, y, count, n => n);
// Sharp crests of mountains.
export const ridges = (x: number, y: number) => octaves(x, y, 5, n => 1 - Math.abs(2 * n - 1));

// The same scene on every visit, unlike Math.random().
export function randomFrom(seed: number) {
	let state = seed;
	return () => (state = (state * 16807) % 2147483647) / 2147483647;
}
export type Random = ReturnType<typeof randomFrom>;
