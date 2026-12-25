import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { dayId, useGame, wallTime } from '../format';
import { SEAL } from './emblems';
import { Postmark } from './Postmark';
import type { Stop } from './progress';
import './ride.css';
import type { Ride, RideCar } from './scene/ride';
import { Shield } from './Shield';

// The scene has four bodies of cars, the others get the most similar one. The game does not tell the colour.
const CARS: Record<string, RideCar> = {
	'ford.mustang_67': { model: 'mustang', color: '#8e1512' },
	'dodge.vipergts_02': { model: 'mustang', color: '#1d3f7a' },
	'dodge.charger_70': { model: 'charger', color: '#151a22' },
	'dodge.challengr_23': { model: 'charger', color: '#5b2a12' },
	'ford.victoria_06': { model: 'charger', color: '#c9c5b8' },
	'ford.f150_23': { model: 'pickup', color: '#39505f' },
	'ford.bronco_24': { model: 'pickup', color: '#6d6a52' },
	'ram.1500_25': { model: 'pickup', color: '#701a15' },
};
const carOf = (stop: Stop) => CARS[stop.done?.drive.truck ?? ''] ?? CARS['ford.mustang_67'];

type Props = {
	stops: Stop[];
	done: number;
	next?: Stop;
	// A stop chosen outside the ride, a new object for each choice.
	target?: { stop: number };
	onFailed: () => void;
};

// A ride through the done part of the road in 3D. The scene is loaded only here, it is as big as the rest of the page.
export function Route66Ride({ stops, done, next, target, onFailed }: Props) {
	const { data, f } = useGame();
	const host = useRef<HTMLDivElement>(null), swipe = useRef<number>(undefined), failed = useRef(onFailed);
	const [ride, setRide] = useState<Ride>();
	const [loaded, setLoaded] = useState(0);
	const [attempt, setAttempt] = useState(0);
	// The stop nearest to the car and the one it goes to.
	const [current, setCurrent] = useState(done - 1);
	const [heading, setHeading] = useState(done - 1);
	const [moving, setMoving] = useState(false);
	const [dark, setDark] = useState(false);
	const [playing, setPlaying] = useState(false);
	const cars = stops.slice(0, done).map(carOf), latest = useRef(cars);
	failed.current = onFailed;
	latest.current = cars;

	useEffect(() => {
		const abort = new AbortController();
		let made: Ride | undefined;
		void (async () => {
			try {
				const { createRide } = await import('./scene/ride');
				// Signs are drawn with the font of the page.
				await document.fonts.load('700 40px Rajdhani').catch(() => undefined);
				setCurrent(latest.current.length - 1);
				setHeading(latest.current.length - 1);
				made = await createRide(host.current!, {
					cars: latest.current, reduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
					onProgress: setLoaded, onPass: setCurrent, onCut: setDark, onPlaying: setPlaying, onRestored: () => setAttempt(n => n + 1),
					onLeave: to => {
						setHeading(to);
						setMoving(true);
					},
					onArrive: stop => {
						setCurrent(stop);
						setHeading(stop);
						setMoving(false);
					},
				}, abort.signal);
				if (abort.signal.aborted) made.dispose();
				else setRide(made);
			} catch (e) {
				if (abort.signal.aborted) return;
				console.error(e);
				failed.current();
			}
		})();
		return () => {
			abort.abort();
			made?.dispose();
			setRide(undefined);
			setLoaded(0);
			setMoving(false);
			setPlaying(false);
			setDark(false);
		};
	}, [attempt]);
	useEffect(() => ride?.setCars(latest.current), [ride, done]);
	useEffect(() => {
		if (!target || !ride) return;
		ride.stop();
		ride.go(target.stop);
	}, [ride, target]);

	const go = (stop: number) => {
		if (!ride || stop < 0 || stop >= done || (stop === heading && !playing)) return;
		if (playing) ride.stop();
		ride.go(stop);
	};
	const keys = (e: KeyboardEvent) => {
		const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
		// With a modifier it is a shortcut of the browser.
		if (!step || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
		e.preventDefault();
		go(heading + step);
	};
	const released = (e: PointerEvent) => {
		const way = e.clientX - (swipe.current ?? e.clientX);
		swipe.current = undefined;
		if (Math.abs(way) > 50) go(heading + (way < 0 ? 1 : -1));
	};
	const stop = stops[current], at = stop.done;
	return (
		<section
			className={`ride${ride ? ' ready' : ''}${moving ? ' moving' : ''}${dark ? ' dark' : ''}`} aria-label="Jízda po splněné části Route 66" aria-busy={!ride} tabIndex={0}
			onKeyDown={keys} onPointerDown={e => swipe.current = e.clientX} onPointerUp={released} onPointerCancel={() => swipe.current = undefined}
		>
			<div ref={host} className="scene" />
			<div className="loading" role="status" aria-hidden={!!ride}>
				<div>
					<img src={SEAL} alt="" width="400" height="316" />
					<b>Chystám tvoji cestu</b>
					<span className="lane"><i style={{ width: `${Math.max(3, loaded * 100)}%` }} /></span>
				</div>
			</div>
			{ride && <>
				<button type="button" className="play" onClick={() => playing ? ride.stop() : ride.play()}>{playing ? 'Zastavit' : <><span aria-hidden="true">▶ </span>Přehrát moji cestu</>}</button>
				{at && (
					<div className="note" aria-live="polite" inert={moving}>
						<span className="number">Zastávka {current + 1} · {stop.state}</span>
						<h2>{stop.name}</h2>
						<p>{f.truck(at.drive.truck)} · <Link to={`/${data.game}/osobni/road-trip/mapa?dny=${dayId(new Date(at.drive.telemetry.start * 1000))}`}>{wallTime(at.when)}</Link></p>
						{next && current === done - 1 && <p className="next">Další na trase: <b>{next.name}</b></p>}
						<Postmark key={current} when={at.when} />
					</div>
				)}
				<div className="rail">
					<button type="button" className="round" onClick={() => go(heading - 1)} disabled={heading === 0} aria-label="Předchozí zastávka">‹</button>
					<ol>
						{stops.map((s, i) => (
							<li key={s.id}>
								<button type="button" className={`${s.done ? 'done' : s === next ? 'next' : ''}${i === current ? ' at' : ''}`} onClick={() => go(i)} disabled={!s.done} aria-label={`${i + 1}. ${s.name}`} aria-current={i === current ? 'step' : undefined} title={s.name}>
									<Shield text={i + 1} className={s.done ? 'done' : s === next ? 'next' : ''} />
								</button>
							</li>
						))}
					</ol>
					<button type="button" className="round" onClick={() => go(heading + 1)} disabled={heading >= done - 1} aria-label="Další zastávka">›</button>
				</div>
			</>}
		</section>
	);
}
