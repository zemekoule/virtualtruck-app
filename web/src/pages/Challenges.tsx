import { Link, Navigate } from 'react-router';
import { AcceptChallenge } from '../AcceptChallenge';
import { PASSENGER_LEVELS, passengerProgress } from '../challenges';
import { fmt, useGame, wallTime } from '../format';
import { BusIcon, TruckIcon } from '../icons';

const GROUPS = [
	{ title: 'Kamiony', icon: <TruckIcon />, challenges: [{ id: 'pas-kamion', title: 'Pas', text: 'Razítko za první naložení nebo doručení nákladu v každé zemi Evropy.' }] },
	{ title: 'Autobusy', icon: <BusIcon />, challenges: [
		{ id: 'pas-autobus', title: 'Pas', text: 'Razítko za první zastávku autobusu v každé zemi Evropy.' },
		{ id: 'zastavky-autobus', title: 'Všechny zastávky', text: 'Zastávka dokončené linky v každém městě, kde jezdí autobusy (mimo Británii).' },
		{ id: 'cestujici-autobus', title: 'Cestující', text: `Přepravuj cestující autobusem, úroveň po úrovni: ${PASSENGER_LEVELS.slice(0, 3).map(fmt).join(', ')} a dál.` },
	] },
];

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

export function Challenges() {
	const { data } = useGame();
	if (data.game !== 'eut2') return <Navigate to={`/${data.game}/zakazky`} replace />;
	return (
		<main className="page">
			<h1>Výzvy</h1>
			<p className="muted lead">Výzva se plní zakázkami, které převezmeš po jejím přijetí. Dřívější ani právě rozjetá zakázka se nepočítá.</p>
			{GROUPS.map(g => (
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
