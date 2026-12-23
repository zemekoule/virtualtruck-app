import cityCountries from '../../../names/eut2/city_countries.json';
import countries from '../../../names/eut2/fuel_prices.json';
import type { Job } from '../types';
import { COUNTRY_DLCS, ISO, stampLook, type StampLook } from './countries';

export const COUNTRY_OF: Record<string, string> = cityCountries;

export type PassportKind = 'bus' | 'truck';
export type Visit = { city: string; job: Job; when: number };
export type Country = {
	id: string; name: string; code: string; dlcs: string[]; look: StampLook;
	first?: Visit; cities: string[]; jobs: number; stops: number;
};

// The game has no left-hand traffic for buses yet, lines only end in GB and none start there.
const SKIP: Record<PassportKind, string[]> = { bus: ['uk'], truck: [] };

// The acceptance is the server's time, the job start the clock of the player's PC; a PC slightly behind must not drop a job taken right after accepting.
export const CLOCK_SKEW = 60;

// Only jobs taken after the challenge was accepted, a job already running then does not count.
export function countedJobs(jobs: Job[], kind: PassportKind, since: number): Job[] {
	return jobs.filter(j => j.kind === kind && j.telemetry && j.telemetry.start >= since - CLOCK_SKEW).sort((a, b) => a.telemetry!.start - b.telemetry!.start);
}

function visits(jobs: Job[], kind: PassportKind, since: number): Visit[] {
	return countedJobs(jobs, kind, since).flatMap(job => kind === 'bus' ? busVisits(job) : truckVisits(job));
}

// A job without a trailer or loading event started at the cargo, but only a delivery proves it: until then the driver may be still on the way to it.
function truckVisits(job: Job): Visit[] {
	const { timeline } = job.telemetry!;
	const delivered = timeline.find(e => e.type === 'delivered');
	const loaded = timeline.find(e => e.type === 'loaded' || e.type === 'trailer') ?? (delivered && timeline.find(e => e.type === 'start'));
	return [
		...loaded && job.src_city ? [{ city: job.src_city, job, when: loaded.wall }] : [],
		...delivered && job.dst_city ? [{ city: job.dst_city, job, when: delivered.wall }] : [],
	];
}

export function busVisits(job: Job, withStart = true): Visit[] {
	const { timeline, start, bus } = job.telemetry!;
	// The stage times need not match a timeline entry exactly, the nearest one in game time says when it happened.
	const wallAt = (gameTime: number) => timeline.reduce<{ wall: number; diff: number }>((best, e) => {
		const diff = e.game_time == null ? Infinity : Math.abs(e.game_time - gameTime);
		return diff < best.diff ? { wall: e.wall, diff } : best;
	}, { wall: start, diff: Infinity }).wall;
	if (!bus) return [];
	// A stop between two stages is the arrival of one and the departure of the next, it counts once.
	const stops = bus.stages.map(s => ({ stop: s.to, done: s.arrival.actual }));
	if (withStart && bus.stages.length) stops.unshift({ stop: bus.stages[0].from, done: bus.stages[0].departure.actual });
	// Viewpoints have no country.
	return stops.filter(({ stop, done }) => stop.type === 'city' && stop.id && done)
		.map(({ stop, done }) => ({ city: stop.id!, job, when: wallAt(done!) }));
}

export function countryList(jobs: Job[], kind: PassportKind, since: number): Country[] {
	const byCountry = new Map<string, Visit[]>();
	for (const v of visits(jobs, kind, since)) {
		const country = COUNTRY_OF[v.city];
		if (country) byCountry.set(country, [...byCountry.get(country) ?? [], v]);
	}
	return countries.filter(c => !SKIP[kind].includes(c.id)).sort((a, b) => a.name.localeCompare(b.name, 'cs')).map((c, i) => {
		const seen = byCountry.get(c.id) ?? [];
		return {
			id: c.id, name: c.name, code: ISO[c.id] ?? c.id.slice(0, 2).toUpperCase(), dlcs: COUNTRY_DLCS[c.id] ?? [], look: stampLook(i),
			first: seen[0], cities: [...new Set(seen.map(v => v.city))], jobs: new Set(seen.map(v => v.job.id)).size, stops: seen.length,
		};
	});
}
