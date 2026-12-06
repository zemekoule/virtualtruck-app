import { Link, Navigate } from 'react-router';
import countries from '../../../names/eut2/fuel_prices.json';
import { AcceptChallenge } from '../AcceptChallenge';
import { acceptedAt, BUS_STOP_CITIES, stopVisits } from '../challenges';
import { useGame, wallTime } from '../format';
import { BackIcon } from '../icons';
import { ISO } from '../passport/countries';
import { COUNTRY_OF } from '../passport/stamps';
import './bus-stops.css';

export function BusStops() {
	const { data, f } = useGame();
	if (data.game !== 'eut2') return <Navigate to={`/${data.game}/zakazky`} replace />;
	const accepted = data.challenges['zastavky-autobus'];
	const visited = accepted ? stopVisits(data, acceptedAt(data, 'zastavky-autobus')) : new Map();
	const got = BUS_STOP_CITIES.filter(c => visited.has(c)).length;
	const byName = (a: string, b: string) => a.localeCompare(b, 'cs');
	const tickets = countries
		.map(c => ({ ...c, cities: BUS_STOP_CITIES.filter(id => COUNTRY_OF[id] === c.id).sort((a, b) => byName(f.city(a), f.city(b))) }))
		.filter(c => c.cities.length)
		.sort((a, b) => byName(a.name, b.name));
	return (
		<main className="page">
			<Link to={`/${data.game}/vyzvy`} className="back"><BackIcon />Výzvy</Link>
			<h1>Všechny zastávky</h1>
			<p className="muted lead">
				Dojeď s autobusem na zastávku v každém městě, kde jezdí linky (mimo Spojené království). Počítá se jen dokončená linka a zastávka, kde linka začíná, se nepočítá.
				{' '}{accepted ? `Počítají se zakázky převzaté od ${wallTime(Date.parse(accepted.accepted_at) / 1000)}.` : 'Počítají se jen zakázky převzaté po přijetí výzvy.'}
			</p>
			{!accepted && <div className="lead"><AcceptChallenge id="zastavky-autobus" /></div>}
			<div className="ticket-total">
				<div className="stub"><div>{got}<small>z {BUS_STOP_CITIES.length}</small></div></div>
				<div className="body">
					<span className="label">Dojeté zastávky · {Math.floor(got / BUS_STOP_CITIES.length * 100)} %</span>
					<span className="bar"><span style={{ width: `${got / BUS_STOP_CITIES.length * 100}%` }} /></span>
				</div>
			</div>
			<div className="tickets">
				{tickets.map(c => {
					const done = c.cities.filter(id => visited.has(id)).length;
					const full = done === c.cities.length;
					return (
						<article key={c.id} className={full ? 'ticket full' : 'ticket'}>
							<div className="stub"><div className="code">{ISO[c.id] ?? c.id.slice(0, 2).toUpperCase()}</div><div className="count">{done}/{c.cities.length}</div></div>
							<div className="main">
								<h2>{c.name}<span>Linková jízdenka</span></h2>
								<ul className="coupons">
									{c.cities.map(id => {
										const v = visited.get(id);
										return (
											<li key={id} className={v ? 'coupon on' : 'coupon'}>
												{v ? <Link to={`/${data.game}/autobusy/${v.job.id}`} title={wallTime(v.when)}>{f.city(id)}</Link> : f.city(id)}
											</li>
										);
									})}
								</ul>
								{full && <span className="valid-stamp">Dokončeno</span>}
							</div>
						</article>
					);
				})}
			</div>
		</main>
	);
}
