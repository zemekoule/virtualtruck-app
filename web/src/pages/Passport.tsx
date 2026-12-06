import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, Navigate } from 'react-router';
import countries from '../../../names/eut2/fuel_prices.json';
import { useAuth } from '../auth';
import { AcceptChallenge } from '../AcceptChallenge';
import { useGame, wallTime } from '../format';
import { BackIcon } from '../icons';
import { DLC_NAMES } from '../passport/countries';
import { COVERS, DEFAULT_COVER } from '../passport/covers';
import { sounds } from '../passport/sound';
import { Stamp } from '../passport/Stamp';
import { countryList, type Country, type PassportKind } from '../passport/stamps';
import '../passport/passport.css';

const PER_PAGE = 4;
const SOUND_KEY = 'passport-sound';

type Phase = 'closed' | 'opening' | 'open' | 'closing';
type Flip = { dir: 1 | -1; front: ReactNode; back: ReactNode };

const KINDS = {
	bus: {
		challenge: 'pas-autobus', title: 'Pas – autobusy', list: 'autobusy',
		rule: 'Razítko dostaneš za první zastávku autobusu v nové zemi, kam autobus opravdu dojel nebo odkud odjel.',
		missing: 'Zastav tu s autobusem.', firstPlace: 'První zastávka', jobs: 'Autobusových zakázek', stops: 'Zastávek', firstJob: 'První linka',
	},
	truck: {
		challenge: 'pas-kamion', title: 'Pas – kamiony', list: 'zakazky',
		rule: 'Razítko dostaneš za první naložení nebo doručení nákladu v nové zemi.',
		missing: 'Nalož nebo doruč tu náklad.', firstPlace: 'První město', jobs: 'Zakázek kamionem', stops: 'Naložení a doručení', firstJob: 'První zakázka',
	},
} as const;

const mrzName = (name: string) => name.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase().replace(/[^A-Z]+/g, '<');

function readSound() {
	try {
		return localStorage.getItem(SOUND_KEY) !== 'off';
	} catch {
		return true;
	}
}

export function Passport({ kind }: { kind: PassportKind }) {
	const k = KINDS[kind];
	const { data, f } = useGame();
	const { user } = useAuth();
	const accepted = data.challenges[k.challenge];
	const [phase, setPhase] = useState<Phase>('closed');
	const [spread, setSpread] = useState(0);
	const [flip, setFlip] = useState<Flip & { to: number }>();
	const [dlc, setDlc] = useState('');
	const [status, setStatus] = useState<'all' | 'got' | 'missing'>('all');
	const [selected, setSelected] = useState<string>();
	const [stamped, setStamped] = useState(0);
	const [sound, setSound] = useState(readSound);

	const all = useMemo(() => data.game === 'eut2' ? countryList(data.jobs, kind, accepted ? Date.parse(accepted.accepted_at) / 1000 : Infinity) : [], [data, kind, accepted]);
	const shown = all.filter(c => (!dlc || c.dlcs.includes(dlc)) && (status === 'all' || (status === 'got') === !!c.first));
	const pageCount = 1 + Math.max(1, Math.ceil(shown.length / PER_PAGE));
	const spreads = Math.ceil(pageCount / 2);
	// Reloaded data can leave fewer pages than the open spread.
	if (spread > spreads - 1) setSpread(spreads - 1);
	const got = all.filter(c => c.first).length;
	const firstStamp = Math.min(...all.flatMap(c => c.first ? [c.first.when] : []));
	const current = all.find(c => c.id === selected) ?? all.find(c => c.first) ?? all[0];
	const play = (s: keyof typeof sounds) => sound && sounds[s]();

	useEffect(() => {
		if (phase !== 'open') return;
		const keys = (e: KeyboardEvent) => {
			// The accept confirmation sits over the passport, the pages under it must stay put.
			if (document.querySelector('dialog[open]')) return;
			if (e.key === 'ArrowRight') turn(1);
			if (e.key === 'ArrowLeft') turn(-1);
		};
		window.addEventListener('keydown', keys);
		return () => window.removeEventListener('keydown', keys);
	});

	if (data.game !== 'eut2') return <Navigate to={`/${data.game}/zakazky`} replace />;
	const back = <Link to={`/${data.game}/vyzvy`} className="back"><BackIcon />Výzvy</Link>;
	if (!current) return null;

	const cover = (user.home_country && COVERS[user.home_country]) || DEFAULT_COVER;
	const holderPage = (
		<Page side="left" title="Držitel · Holder" number={1} footer={<span>{`P<VTC<<${mrzName(user.name)}`.padEnd(44, '<').slice(0, 44)}</span>}>
			<div className="holder">
				<div className="holder-photo" aria-hidden="true">{user.name.split(/\s+/).map(w => w[0]).join('').slice(0, 2)}</div>
				<dl>
					<dt>Jméno · Name</dt><dd>{user.name}</dd>
					<dt>Domovská země · Home country</dt>
					<dd>{user.home_country ? countries.find(c => c.id === user.home_country)?.name : <Link to={`/${data.game}/nastaveni`}>zvol v Nastavení</Link>}</dd>
					<dt>Razítka · Stamps</dt><dd>{got} z {all.length}</dd>
					<dt>První razítko · First stamp</dt><dd>{Number.isFinite(firstStamp) ? wallTime(firstStamp) : '—'}</dd>
				</dl>
			</div>
		</Page>
	);
	const page = (index: number) => {
		if (index === 0) return holderPage;
		const items = shown.slice((index - 1) * PER_PAGE, index * PER_PAGE);
		return (
			<Page side={index % 2 ? 'right' : 'left'} title={index % 2 ? 'Víza · Visas' : 'Vstupní razítka · Entries'} number={index + 1}>
				<div className="slots">
					{items.map(c => (
						<button key={c.id} type="button" className={`slot${c.id === current.id ? ' selected' : ''}`} onClick={() => select(c)}>
							{c.first
								? <Stamp country={c.id} code={c.code} name={c.name} city={f.city(c.first.city)} date={wallTime(c.first.when)} look={c.look} />
								: <span className="slot-empty"><b>{c.code}</b>{c.name}<small>{c.dlcs.map(d => DLC_NAMES[d]).join(' · ')}</small></span>}
						</button>
					))}
					{index === 1 && !items.length && <p className="slots-none">Filtru neodpovídá žádná země.</p>}
				</div>
			</Page>
		);
	};

	function select(c: Country) {
		setSelected(c.id);
		if (c.first) {
			setStamped(n => n + 1);
			play('stamp');
		}
	}
	function turn(dir: 1 | -1) {
		const to = spread + dir;
		if (flip || to < 0 || to >= spreads) return;
		play('page');
		if (matchMedia('(max-width: 760px)').matches) return setSpread(to);
		setFlip(dir === 1 ? { dir, to, front: page(2 * spread + 1), back: page(2 * to) } : { dir, to, front: page(2 * spread), back: page(2 * to + 1) });
	}
	function toggleCover() {
		play('cover');
		if (phase === 'closed') {
			setPhase('opening');
			setTimeout(() => setPhase('open'), 800);
		} else if (phase === 'open') {
			setFlip(undefined);
			setSpread(0);
			setPhase('closing');
			setTimeout(() => setPhase('closed'), 800);
		}
	}
	function filter(change: () => void) {
		change();
		setFlip(undefined);
		setSpread(0);
		play('page');
	}
	function toggleSound() {
		setSound(!sound);
		try {
			localStorage.setItem(SOUND_KEY, sound ? 'off' : 'on');
		} catch { /* the choice then lasts only until reload */ }
	}

	// While a page turns, the pages under it already show where it lands.
	const left = flip?.dir === -1 ? page(2 * flip.to) : page(2 * spread);
	const right = flip?.dir === 1 ? page(2 * flip.to + 1) : page(2 * spread + 1);

	return (
		<main className="page passport-page">
			{back}
			<svg width="0" height="0" className="sr-only" aria-hidden="true">
				<filter id="ink-grunge" x="-10%" y="-10%" width="120%" height="120%">
					<feTurbulence type="fractalNoise" baseFrequency="0.65" numOctaves="3" result="noise" />
					<feDisplacementMap in="SourceGraphic" in2="noise" scale="1.6" xChannelSelector="R" yChannelSelector="G" result="displaced" />
					<feColorMatrix in="noise" type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 -1.6 1.38" result="mask" />
					<feComposite in="displaced" in2="mask" operator="in" />
				</filter>
			</svg>

			<div className="passport-head">
				<div>
					<h1>{k.title}</h1>
					<p className="muted lead">{k.rule} {accepted ? `Počítají se zakázky převzaté od ${wallTime(Date.parse(accepted.accepted_at) / 1000)}.` : 'Počítají se jen zakázky převzaté po přijetí výzvy.'}</p>
				</div>
				{!accepted && <AcceptChallenge id={k.challenge} />}
				<div className="passport-progress">
					<span>Razítka <b>{got} z {all.length}</b></span>
					<span className="passport-bar"><span style={{ width: `${got / all.length * 100}%` }} /></span>
				</div>
				<button type="button" className="icon-button" onClick={toggleSound} aria-pressed={sound} title={sound ? 'Vypnout zvuky' : 'Zapnout zvuky'}>
					<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
						<path d="M11 5 6 9H3v6h3l5 4z" />
						{sound ? <path d="M15.5 8.5a5 5 0 0 1 0 7M18.4 5.6a9 9 0 0 1 0 12.8" /> : <path d="m16 9 6 6m0-6-6 6" />}
					</svg>
				</button>
			</div>

			<div className="passport-filters">
				<div className="chips" role="group" aria-label="DLC">
					{['', ...Object.keys(DLC_NAMES).filter(d => all.some(c => c.dlcs.includes(d)))].map(d => (
						<button key={d} type="button" className={d === dlc ? 'active' : ''} onClick={() => filter(() => setDlc(d))}>{d ? DLC_NAMES[d] : 'Vše'}</button>
					))}
				</div>
				<div className="chips" role="group" aria-label="Stav">
					{([['all', 'Vše'], ['got', 'Získaná'], ['missing', 'Chybějící']] as const).map(([s, label]) => (
						<button key={s} type="button" className={s === status ? 'active' : ''} onClick={() => filter(() => setStatus(s))}>{label}</button>
					))}
				</div>
			</div>

			<div className="passport-layout">
				<section className="book-area">
					<div className={`book phase-${phase}`}>
						<div className="book-inside">
							<div className="book-half left">
								{left}
								{phase === 'open' && !flip && spread > 0 && <button type="button" className="page-curl prev" onClick={() => turn(-1)} title="Předchozí dvoustrana" aria-label="Předchozí dvoustrana" />}
							</div>
							<div className="book-half right">
								{right}
								{phase === 'open' && !flip && spread < spreads - 1 && <button type="button" className="page-curl next" onClick={() => turn(1)} title="Další dvoustrana" aria-label="Další dvoustrana" />}
							</div>
							<div className="book-crease" />
							{flip && (
								<div className={`page-leaf ${flip.dir === 1 ? 'next' : 'prev'}`} onAnimationEnd={() => { setSpread(flip.to); setFlip(undefined); }}>
									<div className="leaf-face front">{flip.front}</div>
									<div className="leaf-face back">{flip.back}</div>
								</div>
							)}
						</div>
						<button type="button" className="cover-leaf" onClick={toggleCover} disabled={phase !== 'closed'} aria-label="Otevřít pas">
							<span className="leaf-face front cover-front" style={{ background: cover.color, color: cover.foil }}>
								<span className="cover-lines">{cover.top.map(t => <span key={t}>{t}</span>)}</span>
								<svg className="cover-emblem" viewBox="0 0 100 120" aria-hidden="true">{cover.emblem}</svg>
								<span className="cover-lines big">{cover.bottom.map(t => <span key={t}>{t}</span>)}</span>
								<span className="cover-hint">Otevři pas</span>
							</span>
							<span className="leaf-face back">{holderPage}</span>
						</button>
					</div>
					{phase === 'open' && (
						<div className="book-controls">
							<button type="button" onClick={() => turn(-1)} disabled={spread === 0 || !!flip}>‹ Předchozí</button>
							<span>Dvoustrana {spread + 1} / {spreads}</span>
							<button type="button" onClick={() => turn(1)} disabled={spread >= spreads - 1 || !!flip}>Další ›</button>
							<button type="button" className="close" onClick={toggleCover}>Zavřít pas</button>
						</div>
					)}
				</section>

				<aside className="stamp-detail">
					<header>
						<span className="detail-code">{current.code}</span>
						<div>
							<h2>{current.name}</h2>
							<p className="muted">{current.dlcs.map(d => DLC_NAMES[d]).join(' · ') || 'Mapa hry'}</p>
						</div>
					</header>
					<div className="detail-paper">
						{current.first
							? <Stamp key={stamped} className="slam" country={current.id} code={current.code} name={current.name} city={f.city(current.first.city)} date={wallTime(current.first.when)} look={current.look} />
							: <p className="detail-missing">Razítko zatím chybí.<br />{k.missing}</p>}
					</div>
					{current.first && (
						<dl className="detail-facts">
							<div><dt>{k.firstPlace}</dt><dd>{f.city(current.first.city)}</dd></div>
							<div><dt>Kdy</dt><dd>{wallTime(current.first.when)}</dd></div>
							<div><dt>{k.jobs}</dt><dd>{current.jobs}</dd></div>
							<div><dt>{k.stops}</dt><dd>{current.stops}</dd></div>
							<div className="wide"><dt>{k.firstJob}</dt><dd><Link to={`/${data.game}/${k.list}/${current.first.job.id}`}>{f.city(current.first.job.src_city)} → {f.city(current.first.job.dst_city)}</Link></dd></div>
							<div className="wide"><dt>Navštívená města</dt><dd>{current.cities.map(c => f.city(c)).join(', ')}</dd></div>
						</dl>
					)}
				</aside>
			</div>
		</main>
	);
}

function Page({ side, title, number, footer, children }: { side: 'left' | 'right'; title: string; number: number; footer?: ReactNode; children: ReactNode }) {
	return (
		<div className={`paper ${side}`}>
			<div className="paper-head"><span>{title}</span><span>Str. {String(number).padStart(2, '0')}</span></div>
			<div className="paper-body">{children}</div>
			<div className="paper-foot">{footer ?? <span>Evropská silniční přeprava · VirtualTruck</span>}</div>
		</div>
	);
}
