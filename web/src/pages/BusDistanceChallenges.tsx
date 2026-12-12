import { type FormEvent, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { acceptBusDistanceChallenge, advanceBusDistanceChallenge, saveBusDistanceChallenge } from '../api';
import { BUS_RIDE_LABELS, BUS_RIDE_TYPES, busDistanceProgress, MAX_BUS_CHALLENGE_LEVELS, MAX_BUS_CHALLENGE_NAME_LENGTH, MAX_BUS_DISTANCE_KM } from '../busDistanceChallenges';
import { fmt, useGame, wallTime } from '../format';
import { BackIcon, BusIcon } from '../icons';
import type { BusDistanceChallenge, BusRideType } from '../types';
import './passengers.css';

const rideLabels = (challenge: BusDistanceChallenge) => challenge.ride_types.map(type => BUS_RIDE_LABELS[type]).join(' · ');
const distance = (km: number, target: number) => `${fmt(Math.floor(km))} / ${fmt(target)} km`;

function BusDistanceChallengeForm({ draft }: { draft?: BusDistanceChallenge }) {
	const { data, f, reload } = useGame();
	const dialog = useRef<HTMLDialogElement>(null);
	const id = useRef('');
	const submitting = useRef(false);
	const [name, setName] = useState('');
	const [bus, setBus] = useState('');
	const [levelCount, setLevelCount] = useState(1);
	const [targets, setTargets] = useState<string[]>(['']);
	const [types, setTypes] = useState<BusRideType[]>(BUS_RIDE_TYPES);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');
	const levelTargets = Array.from({ length: levelCount }, (_, index) => Number(targets[index] ?? ''));
	const validDistances = levelTargets.every(km => Number.isInteger(km) && km >= 1 && km <= MAX_BUS_DISTANCE_KM);
	const increasing = levelTargets.every((km, index) => index === 0 || km > levelTargets[index - 1]);
	const valid = name.trim().length > 0 && validDistances && increasing && types.length > 0;
	const busIds = new Set(data.jobs.flatMap(job => job.kind === 'bus' && job.truck ? [job.truck] : []));
	const buses = [...busIds].map(truck => ({ id: truck, name: f.truck(truck) })).sort((a, b) => a.name.localeCompare(b.name, 'cs'));
	const title = draft ? 'Upravit výzvu' : 'Vytvořit výzvu';

	const open = () => {
		const savedTargets = draft?.level_targets ?? [];
		id.current = draft?.id ?? crypto.randomUUID();
		setName(draft?.name ?? '');
		setBus(draft?.bus ?? '');
		setLevelCount(savedTargets.length || 1);
		setTargets(savedTargets.map(String));
		setTypes(draft?.ride_types ?? BUS_RIDE_TYPES);
		setError('');
		dialog.current?.showModal();
	};

	const submit = async (e: FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		if (!valid || submitting.current) return;
		submitting.current = true;
		setBusy(true);
		setError('');
		try {
			const rules = { name: name.trim(), bus: bus || null, level_targets: levelTargets, ride_types: BUS_RIDE_TYPES.filter(type => types.includes(type)) };
			await saveBusDistanceChallenge(id.current, rules);
			dialog.current?.close();
			reload();
		} catch (e) {
			setError(e instanceof Error ? e.message : 'Výzvu se nepodařilo uložit.');
		} finally {
			submitting.current = false;
			setBusy(false);
		}
	};

	return <>
		<button className={draft ? 'secondary-button' : 'primary-button'} type="button" onClick={open}>{title}</button>
		<dialog ref={dialog} className="dialog bus-challenge-dialog" aria-labelledby="bus-challenge-form-title" onCancel={e => { if (busy) e.preventDefault(); }}>
			<h2 id="bus-challenge-form-title">{title}</h2>
			<form className="form" onSubmit={submit}>
				<label>Název výzvy
					<input type="text" maxLength={MAX_BUS_CHALLENGE_NAME_LENGTH} value={name} onChange={e => setName(e.target.value)} required disabled={busy} />
				</label>
				<label>Model autobusu
					<select value={bus} onChange={e => setBus(e.target.value)} disabled={busy} aria-describedby="bus-model-hint">
						<option value="">Všechny autobusy</option>
						{buses.map(b => <option value={b.id} key={b.id}>{b.name}</option>)}
					</select>
				</label>
				<p id="bus-model-hint" className="muted">Další modely přibudou po zaznamenání jejich linky nebo zájezdu.</p>
				<label>Počet úrovní
					<select value={levelCount} onChange={e => setLevelCount(Number(e.target.value))} disabled={busy}>
						{Array.from({ length: MAX_BUS_CHALLENGE_LEVELS }, (_, index) => <option key={index + 1}>{index + 1}</option>)}
					</select>
				</label>
				{levelCount > 1 && <p className="muted">Kilometry se sčítají od začátku výzvy. Každý další cíl musí být vyšší.</p>}
				{levelTargets.map((_, index) => (
					<label key={index}>
						{levelCount === 1 ? 'Cíl v kilometrech' : `Cíl úrovně ${index + 1} v kilometrech`}
						<input type="number" min="1" max={MAX_BUS_DISTANCE_KM} step="1" value={targets[index] ?? ''} required disabled={busy}
							onChange={e => {
								const value = e.target.value;
								setTargets(previous => {
									const next = [...previous];
									next[index] = value;
									return next;
								});
							}} />
					</label>
				))}
				{validDistances && !increasing && <p className="bad">Každá další úroveň musí mít vyšší cíl než předchozí.</p>}
				<fieldset disabled={busy}>
					<legend>Typy jízd</legend>
					{BUS_RIDE_TYPES.map(type => (
						<label key={type}>
							<input type="checkbox" checked={types.includes(type)} onChange={e => setTypes(e.target.checked ? [...types, type] : types.filter(t => t !== type))} />
							{BUS_RIDE_LABELS[type]}
						</label>
					))}
				</fieldset>
				{!types.length && <p className="bad">Vyber alespoň jeden typ jízdy.</p>}
				<p>Pravidla můžeš upravovat do přijetí výzvy. Počítají se jízdy zahájené po přijetí.</p>
				{error && <p className="bad" role="alert">{error}</p>}
				<footer>
					<button type="button" className="secondary-button" disabled={busy} onClick={() => dialog.current?.close()}>Zrušit</button>
					<button type="submit" className="primary-button" disabled={busy || !valid}>{busy ? 'Ukládám…' : draft ? 'Uložit změny' : 'Uložit koncept'}</button>
				</footer>
			</form>
		</dialog>
	</>;
}

export function BusDistanceChallenges() {
	const { data, f } = useGame();

	return (
		<section className="challenges">
			<h2>Moje výzvy</h2>
			<div className="toolbar"><BusDistanceChallengeForm /></div>
			<div className="cards">
				{data.busDistanceChallenges.map(challenge => {
					const { km, level, target, targets, done, last } = busDistanceProgress(data, challenge);
					const to = `vlastni/${challenge.id}`;
					const model = challenge.bus ? f.truck(challenge.bus) : 'Všechny autobusy';
					return (
						<article key={challenge.id} className="card challenge">
							<span className="card-icon accent"><BusIcon /></span>
							<span><b><Link to={to}>{challenge.name}</Link></b><span className="muted">{model} · {rideLabels(challenge)}</span></span>
							<footer>
								{challenge.accepted_at === null ? <>
									<span className="pill">Koncept</span>
									<AcceptBusDistanceChallenge id={challenge.id} />
								</> : <>
									<span className="bar" aria-hidden="true"><span className={done ? 'good' : ''} style={{ width: `${Math.min(km / target, 1) * 100}%` }} /></span>
									<span className="accept-challenge">
										{done && last && <span className="done-stamp">Dokončeno</span>}
										<span className="pill">{targets.length > 1 && `Úroveň ${level} / ${targets.length} · `}{distance(km, target)}</span>
									</span>
								</>}
								<Link to={to}>Otevřít ›</Link>
							</footer>
						</article>
					);
				})}
			</div>
		</section>
	);
}

function AcceptBusDistanceChallenge({ id, next }: { id: string; next?: { level: number; target: number } }) {
	const { reload } = useGame();
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');

	const accept = async () => {
		setBusy(true);
		setError('');
		try {
			if (next) await advanceBusDistanceChallenge(id, next.level);
			else await acceptBusDistanceChallenge(id);
			reload();
		} catch (e) {
			setError(e instanceof Error ? e.message : 'Přijetí se nepodařilo.');
			setBusy(false);
		}
	};

	return <div className={next ? 'next-level' : 'accept-challenge'}>
		<button className="primary-button" type="button" disabled={busy} onClick={accept}>{next ? `Přijmout úroveň ${next.level}` : 'Přijmout výzvu'}</button>
		{next && <span className="muted">Další cíl je {fmt(next.target)} km celkem.</span>}
		{error && <span className="bad" role="alert">{error}</span>}
	</div>;
}

export function BusDistanceChallengeDetail() {
	const { data, f } = useGame();
	const { id } = useParams();
	if (data.game !== 'eut2') return <Navigate to={`/${data.game}/zakazky`} replace />;
	const back = <Link to="/eut2/vyzvy" className="back"><BackIcon />Výzvy</Link>;
	const challenge = data.busDistanceChallenges.find(challenge => challenge.id === id);
	if (!challenge) return <main className="page">{back}<p>Výzvu se nepodařilo najít.</p></main>;
	const { rides, km, level, target, targets, done, last } = busDistanceProgress(data, challenge);
	const model = challenge.bus ? f.truck(challenge.bus) : 'Všechny autobusy';
	const acceptedAt = challenge.accepted_at;
	const progress = Math.min(km, target);
	const distanceText = distance(km, target);

	return (
		<main className="page">
			{back}
			<h1>{challenge.name}</h1>
			<p className="muted lead">{model} · {rideLabels(challenge)} · {acceptedAt === null ? 'Koncept' : `Přijato ${wallTime(Date.parse(acceptedAt) / 1000)}`}</p>
			{acceptedAt === null ? (
				<div className="next-level">
					<AcceptBusDistanceChallenge key={challenge.id} id={challenge.id} />
					<BusDistanceChallengeForm key={`edit-${challenge.id}`} draft={challenge} />
					{targets.length === 1 && <span className="muted">Cíl je {fmt(target)} km.</span>}
				</div>
			) : <>
				<div className="challenge-progress">
					{targets.length > 1 && <span className="muted">Úroveň {level} z {targets.length}</span>}
					<div className="challenge-progress-meter">
						<div className="bar" tabIndex={0} role="progressbar" aria-label="Postup výzvy" aria-valuemin={0} aria-valuemax={target} aria-valuenow={progress} aria-valuetext={distanceText}>
							<span className={done ? 'good' : ''} style={{ width: `${progress / target * 100}%` }} />
						</div>
						<span className="challenge-progress-tooltip" aria-hidden="true">{distanceText}</span>
					</div>
					{done && last && <span className="done-stamp">Dokončeno</span>}
				</div>
				{done && !last && <AcceptBusDistanceChallenge key={`${challenge.id}-${level}`} id={challenge.id} next={{ level: level + 1, target: targets[level] }} />}
			</>}
			{targets.length > 1 && <>
				<h2>Úrovně výzvy</h2>
				<div className="levels bus-challenge-levels">
					{targets.map((goal, index) => {
						const number = index + 1;
						const complete = number < level || (number === level && done);
						const current = acceptedAt !== null && number === level;
						const state = complete ? 'done' : current ? 'current' : 'future';
						return <div key={goal} className={`level ${state}`} aria-current={current ? 'step' : undefined}>
							<div className="n">Úroveň {number}</div>
							<div className="t">{fmt(goal)} km</div>
							<div className="d">{complete ? 'Splněno' : current ? `Zbývá ${fmt(Math.ceil(goal - km))} km` : 'Čeká na přijetí'}</div>
						</div>;
					})}
				</div>
			</>}
			{acceptedAt !== null && <><h2>Započítané jízdy</h2>
			{rides.length ? (
				<div className="table-wrap">
					<table>
						<thead><tr><th>Dokončeno</th><th>Trasa</th><th>Typ jízdy</th><th className="num">Ujeto</th></tr></thead>
						<tbody>
							{rides.sort((a, b) => b.end - a.end).map(ride => {
								const to = `/eut2/autobusy/${ride.type === 'drive' ? 'jizda/' : ''}${encodeURIComponent(ride.id)}`;
								const route = [f.city(ride.from), f.city(ride.to)].filter(Boolean).join(' → ');
								return (
									<tr key={`${ride.type}-${ride.id}`}>
										<td className="nowrap muted-strong">{wallTime(ride.end, false)}</td>
										<td><Link className="route" to={to}>{route || 'Otevřít jízdu'}</Link></td>
										<td>{BUS_RIDE_LABELS[ride.type]}</td>
										<td className="num">{ride.km.toLocaleString('cs-CZ', { maximumFractionDigits: 2 })} km</td>
									</tr>
								);
							})}
						</tbody>
					</table>
				</div>
			) : <p className="muted">Zatím se nezapočítala žádná jízda.</p>}</>}
		</main>
	);
}
