import { dayId } from './format';

// No limits mean everything; the last days are counted from today.
export type Period = { last?: number; from?: string; to?: string };

export const LAST_DAYS = [3, 7, 30];

const isDay = (s: string) => dayId(new Date(`${s}T12:00`)) === s;

export function periodOf(search: URLSearchParams): Period {
	const last = Number(search.get('poslednich'));
	if (LAST_DAYS.includes(last)) return { last };
	const [from, to] = [search.get('od') ?? '', search.get('do') ?? ''];
	return isDay(from) && isDay(to) ? { from, to } : {};
}

export const periodSearch = ({ last, from, to }: Period): Record<string, string> => last ? { poslednich: String(last) } : from && to ? { od: from, do: to } : {};

export function limits({ last, from, to }: Period): Period {
	if (!last) return { from, to };
	const today = new Date();
	return { from: dayId(new Date(today.getFullYear(), today.getMonth(), today.getDate() - last + 1)), to: dayId(today) };
}

export const inPeriod = (day: string, { from, to }: Period) => (!from || day >= from) && (!to || day <= to);
