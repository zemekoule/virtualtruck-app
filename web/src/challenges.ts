import busStopCities from '../../names/eut2/bus_stop_cities.json';
import { busVisits, countedJobs, countryList, type Visit } from './passport/stamps';
import type { GameData } from './types';

// Cities whose bus stop offers lines, from the profile's save (2026-12-04); GB stops offer none.
export const BUS_STOP_CITIES: string[] = busStopCities;

export const CHALLENGE_TITLES: Record<string, string> = {
	'pas-kamion': 'Pas – kamiony',
	'pas-autobus': 'Pas – autobusy',
	'zastavky-autobus': 'Všechny zastávky',
};

// Both are about bus stops, only one of them can run at a time.
export const EXCLUSIVE: Record<string, string> = { 'pas-autobus': 'zastavky-autobus', 'zastavky-autobus': 'pas-autobus' };

export const acceptedAt = (data: GameData, id: string) => Date.parse(data.challenges[id]) / 1000;

// The stop a line starts at does not count.
export function stopVisits(data: GameData, since: number): Map<string, Visit> {
	const first = new Map<string, Visit>();
	for (const job of countedJobs(data.jobs, 'bus', since)) {
		if (job.status !== 'delivered') continue;
		for (const v of busVisits(job, false)) if (!first.has(v.city)) first.set(v.city, v);
	}
	return first;
}

function isComplete(data: GameData, id: string) {
	const since = acceptedAt(data, id);
	if (id === 'pas-autobus') return countryList(data.jobs, 'bus', since).every(c => c.first);
	if (id === 'zastavky-autobus') {
		const visited = stopVisits(data, since);
		return BUS_STOP_CITIES.every(c => visited.has(c));
	}
	return false;
}

export function blockedBy(data: GameData, id: string): string | undefined {
	const other = EXCLUSIVE[id];
	return other && data.challenges[other] && !isComplete(data, other) ? other : undefined;
}
