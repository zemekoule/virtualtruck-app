import { useState } from 'react';
import { Link } from 'react-router';
import { fmt, percent, wallTime, useGame } from '../format';
import { SearchIcon } from '../icons';
import { busJobRideType, busStops, driveRunning, fines, isExternal, market, passengers, stars, UNFINISHED } from '../jobText';
import { Stat } from '../Stat';
import type { BusRideType, Drive, GameData, JobKind, RecordedJob } from '../types';
import { hasVehicles, VehicleNav } from '../VehicleNav';

type Row = { job: RecordedJob; drive?: never } | { drive: Drive; job?: never };

const FILTERS = [
	['all', 'Vše', () => true],
	['delivered', 'Doručené', (r: Row) => r.job?.status === 'delivered'],
	['open', 'Probíhá', (r: Row) => r.job ? UNFINISHED.includes(r.job.status) : driveRunning(r.drive)],
	['cancelled', 'Zrušené', (r: Row) => r.job?.status === 'cancelled'],
] as const;

const BUS_TYPES = [['line', 'Linky'], ['tour', 'Zájezdy'], ['drive', 'Manipulační']] as const;
const busType = (r: Row): BusRideType => r.drive ? 'drive' : busJobRideType(r.job);

const STATUS: Record<string, [string, string]> = {
	running: ['Probíhá', 'accent'], suspended: ['Probíhá', 'accent'], cancelled: ['Zrušena', 'bad'],
};

const TITLES: Record<JobKind, [string, string, string]> = {
	truck: ['Nákladní zakázky', 'Zakázky kamionem zaznamenané pluginem virtualtruck.', 'Kamion'],
	car: ['Osobní doprava', 'Zakázky osobní dopravy zaznamenané pluginem virtualtruck (od verze 1.3.0). Hodnocení a spokojenost zákazníka doplní save po uložení hry.', 'Auto'],
	bus: ['Autobusy', 'Linky a zájezdy autobusem zaznamenané pluginem virtualtruck (od verze 1.7.0) a manipulační jízdy bez cestujících mimo ně (autobusem, který jel aspoň jednu linku nebo zájezd).', 'Autobus'],
};

const refueled = (data: GameData, d: Drive) => data.refuels
	.filter(r => r.truck === d.truck && Date.parse(r.wall) / 1000 >= d.telemetry.start && Date.parse(r.wall) / 1000 <= d.telemetry.end)
	.reduce((sum, r) => sum + r.litres, 0);

export function Jobs({ kind }: { kind: JobKind }) {
	const { data, f } = useGame();
	const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>('all');
	const [types, setTypes] = useState<BusRideType[]>(['line', 'tour', 'drive']);
	const [query, setQuery] = useState('');
	const jobs = data.jobs.filter((j): j is RecordedJob => !!j.telemetry && j.kind === kind);
	const drives = kind === 'bus' && data.game === 'eut2' ? data.drives : [];
	const delivered = jobs.filter(j => j.status === 'delivered');
	const fined = jobs.filter(j => fines(j));
	const jobKm = delivered.reduce((s, j) => s + (j.km ?? 0), 0);
	const driveKm = drives.filter(d => !driveRunning(d)).reduce((s, d) => s + d.km, 0);
	const jobFines = jobs.reduce((s, j) => s + fines(j), 0);
	const driveFines = drives.reduce((s, d) => s + fines(d), 0);

	const q = query.trim().toLowerCase();
	const stopName = (s: { id: string | null; name: string | null }) => s.name ?? f.city(s.id);
	const texts = (r: Row) => r.drive
		? [f.city(r.drive.telemetry.src_city), f.city(r.drive.telemetry.dst_city)]
		: [f.city(r.job.src_city), f.city(r.job.dst_city), f.company(r.job.src_company), f.company(r.job.dst_company), f.cargo(r.job.cargo), ...busStops(r.job).map(stopName)];
	const matches = (r: Row) => !q || texts(r).some(s => s.toLowerCase().includes(q));
	const [title, lead, vehicle] = TITLES[kind];
	const done = kind === 'bus' ? 'Dokončeno' : 'Doručeno';
	const test = FILTERS.find(([id]) => id === filter)![2];
	const rows = [...jobs.map((job): Row => ({ job })), ...drives.map((drive): Row => ({ drive }))]
		.filter(r => kind !== 'bus' || types.includes(busType(r)));
	if (kind === 'bus') rows.sort((a, b) => (b.job ?? b.drive).telemetry.end - (a.job ?? a.drive).telemetry.end);
	const shown = rows.filter(r => test(r) && matches(r));
	const toggle = (type: BusRideType) => setTypes(types.includes(type) ? types.filter(t => t !== type) : [...types, type]);

	return (
		<main className="page">
			{hasVehicles(data.game, kind) && <VehicleNav kind={kind} />}
			<h1>{title}</h1>
			<p className="muted lead">{lead} Kliknutím na trasu otevřeš mapu.</p>
			<div className="stats">
				<Stat label={done} value={fmt(delivered.length)} note={`${jobs.filter(j => UNFINISHED.includes(j.status)).length} probíhá, ${jobs.filter(j => j.status === 'cancelled').length} zrušeno`} />
				<Stat label="Ujeto" value={f.dist(jobKm + driveKm)} unit={f.units.distance} note={kind === 'bus' ? `z toho linky a zájezdy ${f.dist(jobKm)} ${f.units.distance}` : undefined} />
				<Stat label="Výdělek" value={f.money(delivered.reduce((s, j) => s + (j.revenue ?? 0), 0))} tone="accent" />
				<Stat label="Pokuty" value={f.money(jobFines + driveFines)} tone={jobFines + driveFines ? 'bad' : undefined} note={[
					fined.length ? `u ${fined.length} ${fined.length === 1 ? 'zakázky' : 'zakázek'}` : '',
					driveFines ? `manipulační jízdy ${f.money(driveFines)}` : '',
				].filter(Boolean).join(', ') || undefined} />
			</div>

			<div className="toolbar">
				{kind === 'bus' && <>
					{BUS_TYPES.map(([id, label]) => (
						<button key={id} className={`chip${types.includes(id) ? ' active' : ''}`} aria-pressed={types.includes(id)} onClick={() => toggle(id)}>{label}</button>
					))}
					<span className="toolbar-divider" />
				</>}
				{FILTERS.map(([id, label, t]) => (
					<button key={id} className={`chip${filter === id ? ' active' : ''}`} onClick={() => setFilter(id)}>{id === 'delivered' && kind === 'bus' ? 'Dokončené' : label} {rows.filter(t).length}</button>
				))}
				<label className="search">
					<SearchIcon />
					<span className="sr-only">Hledat</span>
					<input value={query} onChange={e => setQuery(e.target.value)} placeholder={kind === 'bus' ? 'Zastávka' : 'Město, firma, náklad'} />
				</label>
			</div>

			<div className="table-wrap">
				<table className="jobs">
					<thead>
						<tr>
							<th>{done}</th><th>Trasa</th><th className={kind === 'bus' ? 'num' : ''}>{kind === 'bus' ? 'Cestující' : 'Náklad'}</th><th>Typ</th><th>{vehicle}</th>
							<th className="num">{f.units.distance}</th><th className="num">Výdělek</th><th className={kind === 'car' ? '' : 'num'}>{{ car: 'Hodnocení', bus: 'Spokojenost', truck: 'XP' }[kind]}</th>
							<th className="num">Pokuty</th><th>Stav</th>
						</tr>
					</thead>
					<tbody>
						{shown.map(({ job: j, drive: d }) => {
							if (d) {
								const litres = refueled(data, d);
								const running = driveRunning(d);
								return (
									<tr key={`drive-${d.id}`}>
										<td className="nowrap muted-strong">{running ? '—' : wallTime(d.telemetry.end, false)}</td>
										<td>
											<Link to={`jizda/${d.id}`} className="route">{f.city(d.telemetry.src_city)} → {f.city(d.telemetry.dst_city)}</Link>
											{litres > 0 && <div className="sub">tankování {f.volume(litres)} {f.units.volume}</div>}
										</td>
										<td className="num muted">—</td>
										<td><span className="pill">manipulační</span></td>
										<td className="muted-strong">{f.truck(d.truck)}</td>
										<td className="num">{f.dist(d.km)}</td>
										<td className="num muted">—</td>
										<td className="num muted">—</td>
										<td className="num bad">{fines(d) ? f.money(fines(d)) : ''}</td>
										<td className="nowrap"><span className="status"><span className={`dot ${running ? 'accent' : 'good'}`} />{running ? 'Probíhá' : 'Dojeto'}</span></td>
									</tr>
								);
							}
							const [statusText, tone] = j.status === 'delivered' ? [done, 'good'] : STATUS[j.status];
							return (
								<tr key={j.id}>
									<td className="nowrap muted-strong">{UNFINISHED.includes(j.status) ? '—' : wallTime(j.telemetry.end, false)}</td>
									<td>
										{kind === 'bus'
											? <Link to={j.id} className="route">{busStops(j).map(stopName).join(' → ')}</Link>
											: <>
												<Link to={j.id} className="route">{f.city(j.src_city)} → {f.city(j.dst_city)}</Link>
												<div className="sub">{f.company(j.src_company)} → {f.company(j.dst_company)}</div>
											</>}
									</td>
									{kind === 'bus' ? <td className="num">{fmt(passengers(j))}</td> : <td>{f.cargo(j.cargo)}</td>}
									<td><span className={`pill ${isExternal(j) ? 'blue' : ''}`}>{market(j)[kind === 'truck' ? 0 : 1]}</span></td>
									<td className="muted-strong">{f.truck(j.truck)}</td>
									<td className="num">{j.km != null ? f.dist(j.km) : ''}</td>
									<td className="num strong">{j.revenue != null ? f.money(j.revenue) : ''}</td>
									{kind === 'car'
										? <td className="nowrap">{j.car ? stars(j.car.rating) : ''}</td>
										: kind === 'bus'
										? <td className="num muted-strong">{j.telemetry.bus?.satisfaction != null ? percent(j.telemetry.bus.satisfaction) : ''}</td>
										: <td className="num muted-strong">{j.xp != null ? fmt(j.xp) : ''}</td>}
									<td className="num bad">{fines(j) ? f.money(fines(j)) : ''}</td>
									<td className="nowrap"><span className="status"><span className={`dot ${tone}`} />{statusText}</span></td>
								</tr>
							);
						})}
						{!shown.length && <tr><td colSpan={10} className="muted">{jobs.length + drives.length ? 'Filtru nic neodpovídá.' : 'Zatím žádná jízda zaznamenaná pluginem.'}</td></tr>}
					</tbody>
				</table>
			</div>
		</main>
	);
}
