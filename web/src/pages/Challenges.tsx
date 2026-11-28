import { Link, Navigate } from 'react-router';
import { useGame, wallTime } from '../format';
import { BusIcon, TruckIcon } from '../icons';

const GROUPS = [
	{ title: 'Kamiony', icon: <TruckIcon />, challenges: [{ id: 'pas-kamion', title: 'Pas', text: 'Razítko za první naložení nebo doručení nákladu v každé zemi Evropy.' }] },
	{ title: 'Autobusy', icon: <BusIcon />, challenges: [{ id: 'pas-autobus', title: 'Pas', text: 'Razítko za první zastávku autobusu v každé zemi Evropy.' }] },
];

export function Challenges() {
	const { data } = useGame();
	if (data.game !== 'eut2') return <Navigate to={`/${data.game}/zakazky`} replace />;
	return (
		<main className="page">
			<h1>Výzvy</h1>
			<p className="muted lead">Výzva se začne plnit, až ji přijmeš. Co jsi odjel předtím, se nepočítá.</p>
			{GROUPS.map(g => (
				<section key={g.title} className="challenges">
					<h2>{g.title}</h2>
					<div className="cards">
						{g.challenges.map(c => {
							const accepted = data.challenges[c.id];
							return (
								<Link key={c.id} to={c.id} className="card">
									<span className="card-icon accent">{g.icon}</span>
									<span><b>{c.title}</b><span className="muted">{c.text}</span></span>
									<span className={accepted ? 'pill' : 'muted'}>{accepted ? `Přijato ${wallTime(Date.parse(accepted) / 1000)}` : 'Nepřijato'}</span>
								</Link>
							);
						})}
					</div>
				</section>
			))}
		</main>
	);
}
