import { Navigate, NavLink, useLocation, useSearchParams } from 'react-router';
import { type Format, dayId, fmt, percent, plural, useGame } from '../format';
import { driveRunning, UNFINISHED, WEAR } from '../jobText';
import { inPeriod, limits, type Period, periodOf, periodSearch } from '../period';
import { PeriodPicker } from '../PeriodPicker';
import type { GameData, JobKind, TraceSummary } from '../types';
import './stats.css';

type Ride = { truck: string; plate: string | null; start: number; end: number; capacity: number | null; trace: TraceSummary | null; finished: boolean; job: boolean };
type Vehicle = { truck: string; plate: string | null; jobs: number; km: number; driveKm: number; fuelKm: number; litres: number; capacity: number | null; wear: Record<string, number> | null; wearAt: number };

const TABS: Record<GameData['game'], [string, JobKind, string][]> = {
	ats: [['', 'truck', 'Kamiony'], ['osobni', 'car', 'Osobní']],
	eut2: [['', 'truck', 'Kamiony'], ['autobusy', 'bus', 'Autobusy']],
};
const DRIVES: Partial<Record<JobKind, string>> = { car: 'road trip', bus: 'manipulační jízdy' };
const PARTS = ['wear_wheels', 'wear_engine', 'wear_transmission', 'wear_chassis', 'wear_cabin'];

const rideDay = (r: Ride) => dayId(new Date(r.start * 1000));

// Drives outside jobs are only by car in ATS and by bus in ETS2.
function ridesOf(data: GameData, kind: JobKind): Ride[] {
	const jobs = data.jobs.flatMap((j): Ride[] => j.kind === kind && j.telemetry && j.truck ? [{
		truck: j.truck, plate: j.telemetry.plate ?? null, start: j.telemetry.start, end: j.telemetry.end,
		capacity: j.telemetry.fuel_capacity ?? null, trace: j.telemetry.trace, finished: !UNFINISHED.includes(j.status), job: true,
	}] : []);
	const drives = kind === 'truck' ? [] : data.drives.flatMap((d): Ride[] => d.truck ? [{
		truck: d.truck, plate: d.telemetry.plate, start: d.telemetry.start, end: d.telemetry.end,
		capacity: d.telemetry.fuel_capacity ?? null, trace: d.telemetry.trace, finished: !driveRunning(d), job: false,
	}] : []);
	return [...jobs, ...drives].sort((a, b) => a.end - b.end);
}

// Vehicles of one model differ by the plate, the plugin records it since 1.9.0.
const vehicleKey = ({ truck, plate }: { truck: string; plate: string | null }) => JSON.stringify([truck, plate]);

function vehiclesOf(rides: Ride[], tanks: Map<string, number>): Vehicle[] {
	const vehicles = new Map<string, Vehicle>();
	for (const r of rides) {
		const key = vehicleKey(r);
		const v = vehicles.get(key) ?? { truck: r.truck, plate: r.plate, jobs: 0, km: 0, driveKm: 0, fuelKm: 0, litres: 0, capacity: tanks.get(key) ?? null, wear: null, wearAt: 0 };
		vehicles.set(key, v);
		if (r.trace?.wear_end) {
			v.wear = r.trace.wear_end;
			v.wearAt = r.end;
		}
		if (!r.finished || !r.trace) continue;
		v.km += r.trace.driven_km;
		// The API used to round to whole litres, a short drive could end up with none.
		if (r.trace.fuel_used > 0 && r.trace.driven_km > 0) {
			v.fuelKm += r.trace.driven_km;
			v.litres += r.trace.fuel_used;
		}
		if (r.job) v.jobs++;
		else v.driveKm += r.trace.driven_km;
	}
	return [...vehicles.values()].filter(v => v.km > 0).sort((a, b) => Number(!!b.plate) - Number(!!a.plate) || b.km - a.km);
}

function Fact({ label, value, unit }: { label: string; value: string; unit: string }) {
	return <div><dt>{label}</dt><dd>{value} <small>{unit}</small></dd></div>;
}

function VehicleCard({ v, kind, f }: { v: Vehicle; kind: JobKind; f: Format }) {
	const source = [
		v.jobs ? `${fmt(v.jobs)} ${plural(v.jobs, 'zakázka', 'zakázky', 'zakázek')}` : '',
		v.driveKm ? `${DRIVES[kind]} ${f.dist(v.driveKm)} ${f.units.distance}` : '',
		v.plate && v.capacity ? `nádrž ${f.volume(v.capacity)} ${f.units.volume}` : '',
	].filter(Boolean).join(' · ');
	return (
		<section className="vehicle-card">
			<header>
				<h2>{f.truck(v.truck)}</h2>
				<span className={`plate${v.plate ? '' : ' none'}`}>{v.plate ?? 'bez SPZ'}</span>
			</header>
			<dl>
				<Fact label="Najeto" value={f.dist(v.km)} unit={f.units.distance} />
				{v.litres > 0 && <Fact label="Spotřeba" value={f.consumption(v.litres, v.fuelKm)} unit={f.units.consumption} />}
				{v.plate && v.litres > 0 && (v.capacity
					? <Fact label="Dojezd na nádrž" value={f.dist(v.capacity * v.fuelKm / v.litres)} unit={f.units.distance} />
					: <Fact label="Dojezd na nádrž" value="" unit="nádrž neznámá" />)}
			</dl>
			<p className="muted">{source}</p>
			{!v.plate && <p className="muted">Jízdy bez zaznamenané SPZ. Může v nich být i víc vozů stejného modelu, proto tu není dojezd ani opotřebení.</p>}
			{v.plate && v.wear && (
				<>
					<h3>Opotřebení <span className="muted">{new Date(v.wearAt * 1000).toLocaleDateString('cs-CZ')}</span></h3>
					<ul>
						{PARTS.filter(p => v.wear![p] != null).map(p => (
							<li key={p}>
								<span>{WEAR[p][0].toUpperCase() + WEAR[p].slice(1)}</span>
								<span className="wear-track"><span style={{ width: `${Math.min(v.wear![p], 1) * 100}%` }} /></span>
								<b>{percent(v.wear![p])}</b>
							</li>
						))}
					</ul>
				</>
			)}
		</section>
	);
}

export function Stats({ tab = '' }: { tab?: string }) {
	const { data, f } = useGame();
	const { search } = useLocation();
	const [params, setParams] = useSearchParams();
	const kind = TABS[data.game].find(([path]) => path === tab)?.[1];
	if (!kind) return <Navigate to={`/${data.game}/statistiky${search}`} replace />;
	const period = periodOf(params);
	const rides = ridesOf(data, kind);
	const limit = limits(period);
	// The newest known tank, from outside the period too: older drives have none stored.
	const tanks = new Map(rides.flatMap(r => r.capacity ? [[vehicleKey(r), r.capacity]] : []));
	const vehicles = vehiclesOf(rides.filter(r => inPeriod(rideDay(r), limit)), tanks);

	return (
		<main className="page">
			<nav className="sub-nav" aria-label="Statistiky">
				{TABS[data.game].map(([path, , label]) => <NavLink key={path} to={`/${data.game}/statistiky${path && `/${path}`}${search}`} end>{label}</NavLink>)}
			</nav>
			<h1>Statistiky</h1>
			<p className="muted lead">Jízdy zaznamenané pluginem{DRIVES[kind] ? `, zakázky i ${DRIVES[kind]}` : ''}. Opotřebení je stav po poslední z nich.</p>
			<PeriodPicker period={period} rides={new Set(rides.map(rideDay))} onChange={(p: Period) => setParams(periodSearch(p), { replace: true })} />
			{vehicles.length > 0
				? <div className="vehicle-cards">{vehicles.map(v => <VehicleCard key={vehicleKey(v)} v={v} kind={kind} f={f} />)}</div>
				: <p className="muted">{rides.length ? 'V tomhle období není žádná dokončená jízda.' : 'Zatím žádná jízda zaznamenaná pluginem.'}</p>}
		</main>
	);
}
