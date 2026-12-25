import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { AcceptChallenge } from '../AcceptChallenge';
import { capitalsProgress, PASSENGER_LEVELS, passengerProgress } from '../challenges';
import { DEPOTS_CHALLENGE, depotProgress, MIN_MILES } from '../depotChallenge';
import { fmt, useGame, wallTime } from '../format';
import { BusIcon, CarIcon, TruckIcon } from '../icons';
import { ROUTE_66, route66Progress } from '../route66/progress';
import type { GameId } from '../types';
import { BusDistanceChallenges } from './BusDistanceChallenges';

type Group = { title: string; icon: ReactNode; challenges: { id: string; title: string; text: string }[] };

const GROUPS: Record<GameId, Group[]> = {
	ats: [
		{ title: 'Kamiony', icon: <TruckIcon />, challenges: [{ id: DEPOTS_CHALLENGE, title: 'Všechny sklady', text: `Nalož nebo doruč náklad v každém skladu v Americe. Započítají se dosavadní zakázky, po přijetí jen dokončené od ${MIN_MILES} mil.` }] },
		{ title: 'Osobní', icon: <CarIcon />, challenges: [{ id: ROUTE_66, title: 'Route 66', text: 'Projeď slavnou silnici z Chicaga do Santa Moniky a zastav autem u 14 zastávek popořadě.' }] },
	],
	eut2: [
		{ title: 'Kamiony', icon: <TruckIcon />, challenges: [{ id: 'pas-kamion', title: 'Pas', text: 'Razítko za první naložení nebo doručení nákladu v každé zemi Evropy.' }] },
		{ title: 'Autobusy', icon: <BusIcon />, challenges: [
			{ id: 'pas-autobus', title: 'Pas', text: 'Razítko za první zastávku autobusu v každé zemi Evropy.' },
			{ id: 'zastavky-autobus', title: 'Všechny zastávky', text: 'Zastávka dokončené linky v každém městě, kde jezdí autobusy (mimo Spojené království).' },
			{ id: 'hlavni-mesta-autobus', title: 'Hlavní města', text: 'Spoj autobusem hlavní město svého státu s každým dalším hlavním městem ve hře (mimo Spojené království), tam i zpět.' },
			{ id: 'cestujici-autobus', title: 'Cestující', text: `Přepravuj cestující autobusem, úroveň po úrovni: ${PASSENGER_LEVELS.slice(0, 3).map(fmt).join(', ')} a dál.` },
		] },
	],
};

function PassengerStatus() {
	const { data } = useGame();
	const p = passengerProgress(data);
	return <>
		<span className="bar"><span className={p.done ? 'good' : ''} style={{ width: `${Math.min(p.total / p.target, 1) * 100}%` }} /></span>
		{!p.done ? <span className="pill">Úroveň {p.level} · {fmt(p.total)} / {fmt(p.target)}</span>
			: p.last ? <span className="accept-challenge"><span className="done-stamp">Dokončeno</span><span className="pill">{fmt(p.total)} cestujících</span></span>
			: <AcceptChallenge id="cestujici-autobus" level={p.level + 1} />}
	</>;
}

function CapitalsStatus() {
	const { data, f } = useGame();
	const p = capitalsProgress(data);
	const all = p.done.size === p.targets.length;
	return <>
		<span className="bar"><span className={all ? 'good' : ''} style={{ width: `${p.done.size / p.targets.length * 100}%` }} /></span>
		{p.waiting ? <span className="pill accent">Další linka: {f.city(p.waiting.city)} → {f.city(p.home)}</span>
			: <span className="accept-challenge">{all && <span className="done-stamp">Dokončeno</span>}<span className="pill">{f.city(p.home)} · {p.done.size} / {p.targets.length}</span></span>}
	</>;
}

function DepotsStatus() {
	const { data, f } = useGame();
	const { done, total } = depotProgress(data, f);
	const all = done === total;
	return <>
		<span className="bar"><span className={all ? 'good' : ''} style={{ width: `${done / total * 100}%` }} /></span>
		<span className="accept-challenge">{all && <span className="done-stamp">Dokončeno</span>}<span className="pill">{fmt(done)} / {fmt(total)} skladů</span></span>
	</>;
}

function Route66Status() {
	const { data } = useGame();
	const { done, stops, next } = route66Progress(data);
	return <>
		<span className="bar"><span className={next ? '' : 'good'} style={{ width: `${done / stops.length * 100}%` }} /></span>
		{next ? <span className="pill">{done} / {stops.length} zastávek</span> : <span className="done-stamp">Dokončeno</span>}
	</>;
}

export function Challenges() {
	const { data } = useGame();
	return (
		<main className="page">
			<h1>Výzvy</h1>
			{data.game === 'eut2' && <>
				<p className="muted lead">Výzva se plní zakázkami a jízdami zahájenými po jejím přijetí. Dřívější ani právě rozjeté se nepočítají.</p>
				<BusDistanceChallenges />
			</>}
			{GROUPS[data.game].map(g => (
				<section key={g.title} className="challenges">
					<h2>{g.title}</h2>
					<div className="cards">
						{g.challenges.map(c => {
							const accepted = data.challenges[c.id];
							return (
								<article key={c.id} className="card challenge">
									<span className="card-icon accent">{g.icon}</span>
									<span><b><Link to={c.id}>{c.title}</Link></b><span className="muted">{c.text}</span></span>
									<footer>
										{c.id === 'cestujici-autobus' && accepted ? <PassengerStatus />
											: c.id === 'hlavni-mesta-autobus' && accepted ? <CapitalsStatus />
											: c.id === DEPOTS_CHALLENGE && accepted ? <DepotsStatus />
											: c.id === ROUTE_66 && accepted ? <Route66Status />
											: accepted ? <span className="pill">Přijato {wallTime(Date.parse(accepted.accepted_at) / 1000)}</span> : <AcceptChallenge id={c.id} />}
										<Link to={c.id}>{accepted ? 'Otevřít' : 'Podrobnosti'} ›</Link>
									</footer>
								</article>
							);
						})}
					</div>
				</section>
			))}
		</main>
	);
}
