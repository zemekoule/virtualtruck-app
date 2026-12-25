import busStopCities from '../../names/eut2/bus_stop_cities.json';
import capitals from '../../names/eut2/capitals.json';
import { passengers } from './jobText';
import { busVisits, countedJobs, countryList, type Visit } from './passport/stamps';
import type { GameData, Job } from './types';

// Cities whose bus stop offers lines, from the profile's save (2026-12-04); GB stops offer none.
export const BUS_STOP_CITIES: string[] = busStopCities;

export const CHALLENGE_TITLES: Record<string, string> = {
	'pas-kamion': 'Pas – kamiony',
	'pas-autobus': 'Pas – autobusy',
	'zastavky-autobus': 'Všechny zastávky',
	'cestujici-autobus': 'Cestující',
	'hlavni-mesta-autobus': 'Hlavní města',
	'sklady-kamion': 'Všechny sklady',
	'route66-auto': 'Route 66',
};

// Country → its capital, only countries whose capital is in the game (not the United Kingdom).
export const CAPITAL_OF: Record<string, string> = Object.fromEntries(capitals.map(c => [c.id, c.city]));

// Targets of the levels of the passenger challenge, the API knows only their count.
export const PASSENGER_LEVELS = [1000, 5000, 10000, 25000, 50000, 100000];

// Both are about bus stops, only one of them can run at a time.
export const EXCLUSIVE: Record<string, string> = { 'pas-autobus': 'zastavky-autobus', 'zastavky-autobus': 'pas-autobus' };

export const acceptedAt = (data: GameData, id: string) => Date.parse(data.challenges[id].accepted_at) / 1000;

type PassengerLine = { job: Job; passengers: number; total: number };

// Delivered bus jobs in the order they ended, with the running total since the first acceptance.
export function passengerProgress(data: GameData) {
	let total = 0;
	const lines: PassengerLine[] = countedJobs(data.jobs, 'bus', acceptedAt(data, 'cestujici-autobus'))
		.filter(job => job.status === 'delivered')
		.sort((a, b) => a.telemetry!.end - b.telemetry!.end)
		.map(job => ({ job, passengers: passengers(job), total: total += passengers(job) }));
	const level = data.challenges['cestujici-autobus'].level;
	const target = PASSENGER_LEVELS[level - 1];
	// When the line that reached the target ended.
	const reached = (t: number) => lines.find(l => l.total >= t)?.job.telemetry!.end;
	return { lines, total, level, target, done: total >= target, last: level === PASSENGER_LEVELS.length, reached };
}

const isLine = (job: Job, from: string, to: string) => job.telemetry?.market === 'company_job' && job.src_city === from && job.dst_city === to;

// A line from home to a capital and, as the very next bus job, a delivered line back home.
export function capitalsProgress(data: GameData) {
	const home = data.challenges['hlavni-mesta-autobus'].home!;
	const targets = Object.values(CAPITAL_OF).filter(c => c !== home);
	const done = new Map<string, { there: Job; back: Job }>();
	let waiting: { city: string; there: Job } | undefined;
	for (const job of countedJobs(data.jobs, 'bus', acceptedAt(data, 'hlavni-mesta-autobus'))) {
		if (waiting) {
			if (isLine(job, waiting.city, home)) {
				if (job.status === 'delivered') {
					done.set(waiting.city, { there: waiting.there, back: job });
					waiting = undefined;
					continue;
				}
				// The line back is still on its way.
				if (job.status === 'running' || job.status === 'suspended') continue;
			}
			waiting = undefined;
		}
		if (job.status === 'delivered' && job.dst_city && targets.includes(job.dst_city) && !done.has(job.dst_city) && isLine(job, home, job.dst_city)) waiting = { city: job.dst_city, there: job };
	}
	return { home, targets, done, waiting };
}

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
