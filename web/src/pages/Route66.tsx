import { type ReactNode, useCallback, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router';
import { AcceptChallenge } from '../AcceptChallenge';
import { acceptedAt } from '../challenges';
import { dayId, plural, useGame, wallTime } from '../format';
import { BackIcon } from '../icons';
import { emblem, SEAL } from '../route66/emblems';
import { Postmark } from '../route66/Postmark';
import { ROUTE_66, route66Progress, type Stop } from '../route66/progress';
import { Route66Map } from '../route66/Route66Map';
import { Route66Ride } from '../route66/Route66Ride';
import { Shield } from '../route66/Shield';
import '../route66/route66.css';

// A click on a done one rides there, without the ride it opens the day on the map.
function Postcard({ stop, number, next, onRide }: { stop: Stop; number: number; next: boolean; onRide?: () => void }) {
	const { data, f } = useGame();
	const card = <>
		<img src={emblem(stop.id)} alt="" loading="lazy" width="400" height="316" />
		<Shield text={number} className={stop.done ? 'done' : next ? 'next' : ''} />
		<b>{stop.name}</b>
		<small>{stop.state}</small>
		{stop.done ? <small>{f.truck(stop.done.drive.truck)}</small> : next && <small className="accent">Další zastávka</small>}
		{stop.done && <Postmark when={stop.done.when} />}
	</>;
	const wrapped = (): ReactNode => {
		if (!stop.done) return <div className={next ? 'postcard next' : 'postcard'}>{card}</div>;
		if (onRide) return <button type="button" className="postcard done" onClick={onRide}>{card}</button>;
		return <Link to={`/${data.game}/osobni/road-trip/mapa?dny=${dayId(new Date(stop.done.drive.telemetry.start * 1000))}`} className="postcard done" title="Zobrazit den na mapě">{card}</Link>;
	};
	return <li>{wrapped()}</li>;
}

function Greeting({ stops }: { stops: Stop[] }) {
	const { f } = useGame();
	const cars = [...new Set(stops.map(s => f.truck(s.done!.drive.truck)))];
	return (
		<section className="greeting" aria-label="Pohlednice za dokončení">
			<img src={SEAL} alt="Route 66" width="400" height="316" />
			<div>
				<span className="done-stamp">Dokončeno</span>
				<dl>
					<div><dt>Chicago</dt><dd>{wallTime(stops[0].done!.when)}</dd></div>
					<div><dt>Santa Monica</dt><dd>{wallTime(stops[stops.length - 1].done!.when)}</dd></div>
					<div><dt>{plural(cars.length, 'Auto na cestě', 'Auta na cestě', 'Auta na cestě')}</dt><dd>{cars.join(', ')}</dd></div>
				</dl>
			</div>
		</section>
	);
}

export function Route66() {
	const { data } = useGame();
	const top = useRef<HTMLDivElement>(null);
	const [flat, setFlat] = useState(false);
	const [target, setTarget] = useState<{ stop: number }>();
	const onFailed = useCallback(() => setFlat(true), []);
	if (data.game !== 'ats') return <Navigate to={`/${data.game}/vyzvy`} replace />;
	const accepted = data.challenges[ROUTE_66];
	const { stops, done, next } = route66Progress(data), riding = done > 0 && !flat;
	const rideTo = (stop: number) => {
		top.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
		setTarget({ stop });
	};
	return (
		<main className="page r66">
			<Link to={`/${data.game}/vyzvy`} className="back"><BackIcon />Výzvy</Link>
			<div className="r66-head">
				<div>
					<div className="r66-title"><Shield text="66" className="done" /><h1>Route 66</h1></div>
					<p className="muted lead">
						Projeď autem slavnou silnici z Chicaga do Santa Moniky přes všech {stops.length} zastávek popořadě. Nové místo se započítá, jakmile ho objevíš v atlasu. U dřív objeveného zastav do 150 metrů a asi 5 sekund postůj, hru přitom nepauzuj.
						{' '}{accepted ? `Počítají se zastávky mimo zakázky od přijetí ${wallTime(acceptedAt(data, ROUTE_66))}.` : 'Počítají se zastávky po přijetí výzvy, mimo zakázky.'}
						{' '}Na kolik dnů si cestu rozdělíš, je na tobě.
					</p>
					{!accepted && <div className="lead"><AcceptChallenge id={ROUTE_66} /></div>}
				</div>
				<div className="challenge-progress">
					<p><span className="muted">Zastávky</span><b>{done} / {stops.length}</b></p>
					<span className="bar"><span className={next ? '' : 'good'} style={{ width: `${done / stops.length * 100}%` }} /></span>
					<span className="muted">{!next ? 'Celá cesta je za tebou.' : done ? `Další: ${next.name}, ${next.state}` : 'Start v Chicagu, cíl v Santa Monice'}</span>
				</div>
			</div>
			{!next && <Greeting stops={stops} />}
			<div ref={top}>{riding ? <Route66Ride stops={stops} done={done} next={next} target={target} onFailed={onFailed} /> : <Route66Map stops={stops} next={accepted && next} />}</div>
			<ol className="postcards">
				{stops.map((s, i) => <Postcard key={s.id} stop={s} number={i + 1} next={!!accepted && s === next} onRide={riding ? () => rideTo(i) : undefined} />)}
			</ol>
		</main>
	);
}
