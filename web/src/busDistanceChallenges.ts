import { busJobRideType, driveRunning } from './jobText';
import type { BusDistanceChallenge, BusRideType, GameData } from './types';

export const BUS_RIDE_LABELS: Record<BusRideType, string> = { line: 'Linka', tour: 'Zájezd', drive: 'Volná jízda' };
export const BUS_RIDE_TYPES: BusRideType[] = ['line', 'tour', 'drive'];
export const MAX_BUS_DISTANCE_KM = 2_147_483_647;
export const MAX_BUS_CHALLENGE_NAME_LENGTH = 80;
export const MAX_BUS_CHALLENGE_LEVELS = 10;

type CountedRide = {
	type: BusRideType;
	id: string;
	end: number;
	from: string | null;
	to: string | null;
	km: number;
};

export function busDistanceProgress(data: GameData, challenge: BusDistanceChallenge) {
	const rides: CountedRide[] = [];
	const { level_targets: targets, level } = challenge;
	const target = targets[level - 1];
	const last = level === targets.length;
	if (challenge.accepted_at === null) return { rides, km: 0, level, target, targets, done: false, last };
	const since = Date.parse(challenge.accepted_at) / 1000;
	const matchesBus = (model: string | null) => challenge.bus === null || model === challenge.bus;

	for (const job of data.jobs) {
		const telemetry = job.telemetry;
		if (job.kind !== 'bus' || !matchesBus(job.truck) || job.status !== 'delivered' || !telemetry || telemetry.start <= since) continue;
		const type = busJobRideType(job);
		const km = telemetry.trace?.driven_km ?? 0;
		if (challenge.ride_types.includes(type) && km > 0) {
			rides.push({ type, id: job.id, end: telemetry.end, from: job.src_city, to: job.dst_city, km });
		}
	}

	if (challenge.ride_types.includes('drive')) {
		for (const drive of data.drives) {
			const { start, end, src_city, dst_city } = drive.telemetry;
			if (matchesBus(drive.truck) && start > since && !driveRunning(drive) && drive.km > 0) {
				rides.push({ type: 'drive', id: drive.id, end, from: src_city, to: dst_city, km: drive.km });
			}
		}
	}

	const km = rides.reduce((sum, ride) => sum + ride.km, 0);
	return { rides, km, level, target, targets, done: km >= target, last };
}
