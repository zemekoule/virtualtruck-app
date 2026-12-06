import { Link, Navigate } from 'react-router';
import { AcceptChallenge } from '../AcceptChallenge';
import { useAuth } from '../auth';
import { acceptedAt, CAPITAL_OF, capitalsProgress } from '../challenges';
import { useGame, wallTime } from '../format';
import { BackIcon } from '../icons';
import { ISO } from '../passport/countries';
import { COUNTRY_OF } from '../passport/stamps';
import type { Job } from '../types';
import './bus-stops.css';
import './capitals.css';

const ID = 'hlavni-mesta-autobus';
const day = (s: number) => wallTime(s, false).split(' ').slice(0, 2).join(' ');

export function Capitals() {
	const { data, f } = useGame();
	const { user } = useAuth();
	if (data.game !== 'eut2') return <Navigate to={`/${data.game}/zakazky`} replace />;
	const accepted = data.challenges[ID];
	const p = accepted ? capitalsProgress(data) : undefined;
	const home = p?.home ?? CAPITAL_OF[user.home_country ?? ''];
	const targets = Object.values(CAPITAL_OF).filter(c => c !== home).sort((a, b) => f.city(a).localeCompare(f.city(b), 'cs'));
	const got = p?.done.size ?? 0;
	const coupon = (from: string, to: string, job: Job | undefined, next = false) => (
		<li className={job ? 'coupon on' : next ? 'coupon next' : 'coupon'}>
			{job ? <Link to={`/${data.game}/autobusy/${job.id}`}>{f.city(from)} → {f.city(to)}</Link> : `${f.city(from)} → ${f.city(to)}`}
			{job ? <small>{day(job.telemetry!.end)}</small> : next && <small>čeká na zpáteční linku</small>}
		</li>
	);
	return (
		<main className="page">
			<Link to={`/${data.game}/vyzvy`} className="back"><BackIcon />Výzvy</Link>
			<h1>Hlavní města</h1>
			<p className="muted lead">
				Spoj autobusem hlavní město svého státu s každým dalším hlavním městem ve hře (mimo Spojené království). Nejdřív linka tam s konečnou v cílovém městě,
				hned po ní linka zpět domů. Mezi nimi nesmí být jiná linka ani zájezd a zrušená linka zpět pokus zruší. Mezizastávky jsou libovolné.
				{' '}{accepted ? `Počítají se linky převzaté od ${wallTime(acceptedAt(data, ID))}.` : 'Počítají se jen linky převzaté po přijetí výzvy.'}
			</p>
			{!accepted && <div className="lead"><AcceptChallenge id={ID} /></div>}
			{home && <>
				<div className="ticket-total">
					<div className="stub"><div>{got}<small>z {targets.length}</small></div></div>
					<div className="body">
						<span className="label">Dokončená hlavní města · {Math.floor(got / targets.length * 100)} %</span>
						<span className="bar"><span style={{ width: `${got / targets.length * 100}%` }} /></span>
						<span className="label">Domov: {f.city(home)}</span>
					</div>
				</div>
				{p?.waiting && (
					<div className="next-line">
						<div><span className="label">Další linka</span><b>{f.city(p.waiting.city)} → {f.city(home)}</b></div>
						<p>
							Linka tam {f.city(home)} → {f.city(p.waiting.city)} je dokončená ({day(p.waiting.there.telemetry!.end)}). Teď musí jako další autobusová zakázka přijít linka {f.city(p.waiting.city)} → {f.city(home)}.
							{' '}Když převezmeš jinou linku nebo zájezd, nebo zpáteční linku zrušíš, pokus propadne a linku tam musíš jet znovu.
						</p>
					</div>
				)}
				<div className="capitals">
					{targets.map(city => {
						const pair = p?.done.get(city);
						const waiting = p?.waiting?.city === city ? p.waiting.there : undefined;
						return (
							<article key={city} className={pair ? 'ticket full' : waiting ? 'ticket waiting' : 'ticket'}>
								<div className="stub"><div className="code">{ISO[COUNTRY_OF[city]] ?? COUNTRY_OF[city].slice(0, 2).toUpperCase()}</div></div>
								<div className="main">
									<h2>{f.city(city)}{pair && <span className="valid-stamp">Dokončeno</span>}</h2>
									<ul className="coupons">
										{coupon(home, city, pair?.there ?? waiting)}
										{coupon(city, home, pair?.back, !!waiting)}
									</ul>
								</div>
							</article>
						);
					})}
				</div>
			</>}
		</main>
	);
}
