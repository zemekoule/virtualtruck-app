import { Link, Navigate } from 'react-router';
import { AcceptChallenge } from '../AcceptChallenge';
import { PASSENGER_LEVELS, passengerProgress } from '../challenges';
import { fmt, useGame, wallTime } from '../format';
import { BackIcon } from '../icons';
import './bus-stops.css';
import './passengers.css';

const ID = 'cestujici-autobus';
const day = (s: number) => wallTime(s, false).split(' ').slice(0, 2).join(' ');

export function Passengers() {
	const { data, f } = useGame();
	if (data.game !== 'eut2') return <Navigate to={`/${data.game}/zakazky`} replace />;
	const accepted = data.challenges[ID];
	const p = accepted ? passengerProgress(data) : undefined;
	const level = p?.level ?? 1;
	const total = p?.total ?? 0;
	const target = PASSENGER_LEVELS[level - 1];
	const finishedAt = p?.done ? p.reached(target) : undefined;
	return (
		<main className="page">
			<Link to={`/${data.game}/vyzvy`} className="back"><BackIcon />Výzvy</Link>
			<h1>Cestující</h1>
			<p className="muted lead">
				Přepravuj cestující autobusem. Počítají se nastoupivší cestující dokončených linek a zájezdů
				{accepted ? ` převzatých od prvního přijetí výzvy (${wallTime(Date.parse(accepted.accepted_at) / 1000)}).` : ' převzatých po přijetí výzvy.'}
				{' '}Po dokončení úrovně můžeš přijmout další s vyšším cílem.
			</p>
			{!accepted && <div className="lead"><AcceptChallenge id={ID} /></div>}
			<div className="ticket-total">
				<div className="stub"><div><small>ÚROVEŇ</small><div>{level}</div><small>Z {PASSENGER_LEVELS.length}</small></div></div>
				<div className="body">
					<span className="total">{fmt(total)}<span>přepravených cestujících celkem</span></span>
					<span className="bar">
						<span style={{ width: `${Math.min(total / target, 1) * 100}%` }} />
						{level > 1 && <i style={{ left: `${PASSENGER_LEVELS[level - 2] / target * 100}%` }} />}
					</span>
					<span className="label meta">
						<span>{finishedAt ? `100 % · dokončeno ${day(finishedAt)}` : `${Math.floor(total / target * 100)} % · zbývá ${fmt(target - total)}`}</span>
						<span>cíl {fmt(target)}</span>
					</span>
				</div>
			</div>
			{p?.done && !p.last && (
				<div className="next-level">
					<AcceptChallenge id={ID} level={level + 1} />
					<span className="muted">Další cíl: {fmt(PASSENGER_LEVELS[level])} cestujících.</span>
				</div>
			)}
			<div className="levels">
				{PASSENGER_LEVELS.map((t, i) => {
					const n = i + 1;
					const state = p && (n < level || (n === level && p.done)) ? 'done' : p && n === level ? 'current' : 'future';
					const at = state === 'done' ? p?.reached(t) : undefined;
					return (
						<div key={t} className={`level ${state}`}>
							<div className="n">Úroveň {n}</div>
							<div className="t">{fmt(t)}</div>
							<div className="d">{state === 'done' ? (at ? `splněno ${day(at)}` : 'splněno') : state === 'current' ? `zbývá ${fmt(t - total)}` : 'cestujících'}</div>
							{state !== 'future' && <span className="valid-stamp">{state === 'done' ? 'Dokončeno' : 'Probíhá'}</span>}
						</div>
					);
				})}
			</div>
			{p && <>
				<h2>Započítané linky</h2>
				{p.lines.length ? (
					<div className="table-wrap">
						<table>
							<thead><tr><th>Den</th><th>Linka</th><th className="num">Zastávky</th><th className="num">Cestujících</th></tr></thead>
							<tbody>{p.lines.slice().reverse().map(l => (
								<tr key={l.job.id}>
									<td className="nowrap">{day(l.job.telemetry!.end)}</td>
									<td>
										<Link to={`/${data.game}/autobusy/${l.job.id}`}>{f.city(l.job.src_city)} → {f.city(l.job.dst_city)}</Link>
										{l.job.telemetry!.market === 'tourist_job' && <span className="sub"> zájezd</span>}
									</td>
									<td className="num">{l.job.telemetry!.bus?.stages.length ?? 0}</td>
									<td className="num"><b>{fmt(l.passengers)}</b></td>
								</tr>
							))}</tbody>
						</table>
					</div>
				) : <p className="muted">Zatím žádná dokončená linka.</p>}
			</>}
		</main>
	);
}
