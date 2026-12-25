import { Vector3 } from 'three';
import { clamp, lerp } from './math';

// The road runs towards -z, one unit is a metre, s is the way driven from the first stop.
export const COUNT = 14;
export const GAP = 140;
export const END = (COUNT - 1) * GAP;

export const stopAt = (i: number) => i * GAP;
export const nearestStop = (s: number) => clamp(Math.round(s / GAP), 0, COUNT - 1);

export const roadX = (s: number) => 26 * Math.sin(s / 210) + 8 * Math.sin(s / 83 + 1);

export function roadAt(s: number) {
	const dx = 26 / 210 * Math.cos(s / 210) + 8 / 83 * Math.cos(s / 83 + 1);
	const forward = new Vector3(dx, 0, -1).normalize();
	return { position: new Vector3(roadX(s), 0, -s), forward, right: new Vector3(-forward.z, 0, forward.x) };
}

// Values given for each stop, blended on the way between them.
export function between<T>(perStop: readonly T[], s: number): [T, T, number] {
	const k = clamp(s / GAP, 0, COUNT - 1), i = Math.min(COUNT - 2, Math.floor(k));
	return [perStop[i], perStop[i + 1], k - i];
}

export function numberAt(perStop: readonly number[], s: number) {
	const [a, b, t] = between(perStop, s);
	return lerp(a, b, t);
}
