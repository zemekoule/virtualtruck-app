import { Link, Navigate } from 'react-router';
import { AcceptChallenge } from '../AcceptChallenge';
import { acceptedAt } from '../challenges';
import { dayId, plural, useGame, wallTime } from '../format';
import { BackIcon } from '../icons';
import { emblem, SEAL } from '../route66/emblems';
import { ROUTE_66, route66Progress, type Stop } from '../route66/progress';
import { Route66Map } from '../route66/Route66Map';
import { Shield } from '../route66/Shield';
import '../route66/route66.css';

function Postmark({ when }: { when: number }) {
	const [day, month, time] = wallTime(when, false).split(' ');
	return (
		<svg className="postmark" viewBox="0 0 96 60" role="img" aria-label={wallTime(when)}>
			<g fill="none" stroke="currentColor">
				<circle cx="30" cy="30" r="26" strokeWidth="2.2" />
				<circle cx="30" cy="30" r="20.5" />
				<path d="M58 18q6-5 12 0t12 0 12 0M59 26q6-5 12 0t12 0 12 0M59 34q6-5 12 0t12 0 12 0M58 42q6-5 12 0t12 0 12 0" strokeWidth="1.7" />
			</g>
			<text x="30" y="29">{day}{month}</text>
			<text x="30" y="41">{time}</text>
		</svg>
	);
}

function Postcard({ stop, number, next }: { stop: Stop; number: number; next: boolean }) {
	const { data, f } = useGame();
	const card = <>
		<img src={emblem(stop.id)} alt="" loading="lazy" width="400" height="316" />
		<Shield text={number} className={stop.done ? 'done' : next ? 'next' : ''} />
		<b>{stop.name}</b>
		<small>{stop.state}</small>
		{stop.done ? <small>{f.truck(stop.done.drive.truck)}</small> : next && <small className="accent">Další zastávka</small>}
		{stop.done && <Postmark when={stop.done.when} />}
	</>;
	return (
		<li>
			{stop.done
				? <Link to={`/${data.game}/osobni/road-trip/mapa?dny=${dayId(new Date(stop.done.drive.telemetry.start * 1000))}`} className="postcard done" title="Zobrazit den na mapě">{card}</Link>
				: <div className={next ? 'postcard next' : 'postcard'}>{card}</div>}
		</li>
	);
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
	if (data.game !== 'ats') return <Navigate to={`/${data.game}/vyzvy`} replace />;
	const accepted = data.challenges[ROUTE_66];
	const { stops, done, next } = route66Progress(data);
	return (
		<main className="page r66">
			<Link to={`/${data.game}/vyzvy`} className="back"><BackIcon />Výzvy</Link>
			<div className="r66-head">
				<div>
					<div className="r66-title"><Shield text="66" className="done" /><h1>Route 66</h1></div>
					<p className="muted lead">
						Projeď autem slavnou silnici z Chicaga do Santa Moniky a zastav u všech {stops.length} zastávek popořadě. Zastav do 150 metrů od místa a asi 5 sekund postůj, hru přitom nepauzuj.
						{' '}{accepted ? `Počítají se zastavení mimo zakázky od přijetí ${wallTime(acceptedAt(data, ROUTE_66))}.` : 'Počítají se zastavení po přijetí výzvy, mimo zakázky.'}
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
			<Route66Map stops={stops} next={accepted && next} />
			<ol className="postcards">
				{stops.map((s, i) => <Postcard key={s.id} stop={s} number={i + 1} next={!!accepted && s === next} />)}
			</ol>
		</main>
	);
}
