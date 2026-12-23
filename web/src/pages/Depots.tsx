import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { AcceptChallenge } from '../AcceptChallenge';
import { acceptedAt } from '../challenges';
import { DEPOTS_CHALLENGE, depotProgress, type DepotState, hasSaveDepots, MIN_MILES } from '../depotChallenge';
import { fmt, useGame, wallTime } from '../format';
import { BackIcon } from '../icons';
import { BackButton, DepotMap } from './DepotMap';
import './depots.css';

const Bar = ({ done, total }: { done: number; total: number }) => <span className="bar"><span className={done === total ? 'good' : ''} style={{ width: `${done / total * 100}%` }} /></span>;

// The fewest missing first, finished ones at the end.
const byMissing = <T extends { name: string; done: number; total: number }>(items: T[]) => [...items].sort((a, b) =>
	Number(a.done === a.total) - Number(b.done === b.total) || a.total - a.done - (b.total - b.done) || a.name.localeCompare(b.name, 'cs'));

function StatePanel({ state, city, depot, onCity, onDepot }: { state: DepotState; city?: string; depot?: string; onCity: (id?: string) => void; onDepot: (company: string) => void }) {
	const open = useRef<HTMLLIElement>(null);
	// Keeps the opened city in view in the list only, scrollIntoView would move the page off the map on a phone.
	useEffect(() => {
		const list = open.current?.closest('.depots-list');
		if (!list) return;
		const item = open.current!.getBoundingClientRect(), view = list.getBoundingClientRect();
		if (item.top < view.top || item.bottom > view.bottom) list.scrollTop += item.top - view.top - 12;
	}, [city]);
	const missing = state.total - state.done;
	return <>
		<h2>{state.name}{!missing && <span className="done-stamp">Dokončeno</span>}</h2>
		<p><span className="muted">{missing ? `Chybí ${fmt(missing)}` : 'Všechny sklady hotové'}</span><b>{fmt(state.done)} / {fmt(state.total)}</b></p>
		<Bar {...state} />
		<ul>
			{byMissing(state.cities).map(c => (
				<li key={c.id} ref={c.id === city ? open : undefined} className={c.done === c.total ? 'full' : ''}>
					<button type="button" aria-expanded={c.id === city} onClick={() => onCity(c.id === city ? undefined : c.id)}>{c.name}<span>{c.done === c.total && '✓ '}{c.done} / {c.total}</span></button>
					{c.id === city && <ul>
						{[...c.depots].sort((a, b) => Number(a.done) - Number(b.done)).map(d => (
							<li key={d.company}><button type="button" className={d.done ? 'done' : ''} aria-pressed={d.company === depot} onClick={() => onDepot(d.company)}>{d.name}{d.done && <span className="sr-only"> hotovo</span>}</button></li>
						))}
					</ul>}
				</li>
			))}
		</ul>
	</>;
}

export function Depots() {
	const { data, f } = useGame();
	const [params, setParams] = useSearchParams();
	const [selected, setSelected] = useState<{ city: string; company: string }>();
	const all = useMemo(() => data.game === 'ats' ? depotProgress(data, f) : undefined, [data, f]);
	const state = all?.states.find(s => s.id === params.get('stat'));
	const city = state?.cities.find(c => c.id === params.get('mesto'));
	// Going back in the browser changes the city too.
	const depot = selected && selected.city === city?.id ? selected.company : undefined;

	const show = (stat?: string, mesto?: string) => setParams({ ...stat && { stat }, ...mesto && { mesto } });
	const up = () => show(city && state?.id);
	useEffect(() => {
		if (!state) return;
		const escape = (e: KeyboardEvent) => {
			if (e.key === 'Escape' && !document.querySelector('dialog[open]')) up();
		};
		window.addEventListener('keydown', escape);
		return () => window.removeEventListener('keydown', escape);
	});

	if (!all) return <Navigate to={`/${data.game}/vyzvy`} replace />;
	const accepted = data.challenges[DEPOTS_CHALLENGE];
	const pick = (company: string) => setSelected(company === depot ? undefined : { city: city!.id, company });
	const finished = all.states.filter(s => s.done === s.total).length;
	return (
		<main className="page depots-page">
			<Link to={`/${data.game}/vyzvy`} className="back"><BackIcon />Výzvy</Link>
			<div className="depots-head">
				<div>
					<h1>Všechny sklady</h1>
					<p className="muted lead">
						Nalož nebo doruč náklad v každém skladu v Americe.{' '}
						{accepted ? `Započítaly se zakázky do přijetí ${wallTime(acceptedAt(data, DEPOTS_CHALLENGE))}, od něj se počítají dokončené zakázky z pluginu od ${MIN_MILES} mil.`
							: `Při přijetí se započítají všechny dosavadní zakázky, potom už jen dokončené zakázky z pluginu od ${MIN_MILES} mil.`}
					</p>
					{!hasSaveDepots(data) && <p className="muted lead">Jsou tu všechny sklady ve hře. Jestli nemáš všechna DLC, nahraj save v <Link to={`/${data.game}/nastaveni`}>Nastavení</Link> a zůstanou jen sklady, které jsou v něm.</p>}
					{!accepted && <div className="lead"><AcceptChallenge id={DEPOTS_CHALLENGE} /></div>}
				</div>
				<div className="challenge-progress">
					<p><span className="muted">{accepted ? 'Navštívené sklady' : 'Započítá se při přijetí'}</span><b>{fmt(all.done)} / {fmt(all.total)}</b></p>
					<Bar {...all} />
					{all.done === all.total ? <span className="done-stamp">Dokončeno</span> : <span className="muted">Hotové státy: {finished} z {all.states.length}</span>}
				</div>
			</div>
			<div className="depots-layout">
				<DepotMap states={all.states} state={state} city={city} depot={depot} onState={id => show(id)} onCity={id => show(state!.id, id)} onDepot={pick}>
					{state && <BackButton onClick={up}>{city ? `Zpět na stát ${state.name}` : 'Zpět na celou mapu'}</BackButton>}
				</DepotMap>
				<aside key={state?.id} className="depots-list">
					{state ? <StatePanel state={state} city={city?.id} depot={depot} onCity={id => show(state.id, id)} onDepot={pick} /> : <>
						<h2>Kam dál?</h2>
						<p className="muted">Nahoře jsou státy, kde ti chybí nejméně skladů.</p>
						<ul>
							{byMissing(all.states).map(s => (
								<li key={s.id} className={s.done === s.total ? 'full' : ''}>
									<button type="button" onClick={() => show(s.id)}>{s.name}<span>{s.done === s.total ? '✓ hotovo' : `chybí ${fmt(s.total - s.done)}`}</span></button>
								</li>
							))}
						</ul>
					</>}
				</aside>
			</div>
		</main>
	);
}
