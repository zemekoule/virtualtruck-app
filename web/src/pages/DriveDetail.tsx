import type { ReactNode } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { minutes, useGame, wallTime } from '../format';
import { GameMap } from '../GameMap';
import { BackIcon } from '../icons';
import { costs, driveRunning, speedingText, wearText } from '../jobText';
import { TimelineChart } from '../TimelineChart';
import { Progress } from './JobDetail';

export function DriveDetail() {
	const { data, f } = useGame();
	const { id } = useParams();
	if (data.game !== 'eut2') return <Navigate to={`/${data.game}/zakazky`} replace />;
	const d = data.drives.find(d => d.id === id);
	if (!d) return <main className="page"><p>Jízdu {id} neznám. <Link to={`/${data.game}/autobusy`}>Zpět na autobusy</Link></p></main>;

	const t = d.telemetry, trace = t.trace;
	const hasMap = trace.path.length > 1;
	const cityLink = (c: string | null) => <Link to={`/${data.game}/mesta?city=${encodeURIComponent(c ?? '')}`}>{f.city(c)}</Link>;
	const refuels = data.refuels.filter(r => r.truck === d.truck && Date.parse(r.wall) / 1000 >= t.start && Date.parse(r.wall) / 1000 <= t.end);
	const c = costs(d);
	const [first, last] = [t.timeline[0], t.timeline[t.timeline.length - 1]];
	const rows: [string, ReactNode][] = [
		['Doba jízdy', [
			first.game_time != null && last.game_time != null ? `${minutes(last.game_time - first.game_time)} herního času` : '',
			`skutečně ${minutes(Math.round((t.end - t.start) / 60))}`,
		].filter(Boolean).join(', ')],
		['Tankování', refuels.length ? refuels.map(r => `${f.volume(r.litres)} ${f.units.volume} za ${f.money(r.price)}/${f.units.volume}${r.garage ? ' (vlastní garáž)' : ''}`).join(', ') : 'žádné'],
		['Spotřebované palivo', `${f.volume(trace.fuel_used)} ${f.units.volume}`],
		['Nad limitem', speedingText(trace.speeding_pct, trace.max_over_kmh, f)],
	];
	if (trace.wear) rows.push(['Opotřebení autobusu', wearText(trace.wear, false)]);
	rows.push(['Náklady', [
		`palivo ${c.fuel != null ? f.money(c.fuel) : '—'}`,
		...([['pokuty', c.fines], ['mýtné', c.tolls], ['trajekt a vlak', c.transport]] as const).filter(([, v]) => v).map(([k, v]) => `${k} ${f.money(v)}`),
	].join(', ') + ' (bez oprav, ty SDK nezná)']);

	return (
		<div className={`map-page${hasMap ? '' : ' no-map'}`}>
			{hasMap && <GameMap game={data.game} routes={[{ path: trace.path, splitIndex: trace.path.length - 1 }]} fitTo={trace.path} padding={{ top: 60, right: 80, bottom: 190, left: 460 }} />}
			<aside className="panel">
				<Link to={`/${data.game}/autobusy`} className="back"><BackIcon />Autobusy</Link>
				<div className="pills">
					{driveRunning(d) ? <span className="pill accent">Probíhá</span> : <span className="pill good">Dojeto {wallTime(t.end, false)}</span>}
					<span className="pill">manipulační jízda</span>
				</div>
				<h1>{cityLink(t.src_city)} → {cityLink(t.dst_city)}</h1>
				<div className="muted">nejbližší města na mapě na začátku a na konci jízdy</div>
				<div className="cargo-line">{['bez cestujících', f.vehicle(d.truck, t.plate)].join(' · ')}</div>

				<div className="grid-stats">
					<div><span>Ujeto</span><b>{f.dist(d.km)} <small>{f.units.distance}</small></b></div>
					<div><span>Doba</span><b>{minutes(Math.round((t.end - t.start) / 60))}</b></div>
					<div><span>Pokuty</span><b className={c.fines ? 'bad' : ''}>{f.money(c.fines)}</b></div>
					<div><span>Max</span><b>{f.speed(trace.max_kmh)} <small>{f.units.speed}</small></b></div>
					<div><span>Průměr v jízdě</span><b>{f.speed(trace.avg_kmh)} <small>{f.units.speed}</small></b></div>
					<div><span>Spotřeba</span><b>{trace.fuel_used > 0 && d.km > 0 ? <>{f.consumption(trace.fuel_used, d.km)} <small>{f.units.consumption}</small></> : '—'}</b></div>
				</div>

				<h2>Průběh</h2>
				<Progress entries={t.timeline} bus />
				<h2>Podrobnosti</h2>
				<dl className="details">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
			</aside>
			<div className="timeline-card">
				<TimelineChart entries={t.timeline} f={f} bus />
			</div>
		</div>
	);
}
