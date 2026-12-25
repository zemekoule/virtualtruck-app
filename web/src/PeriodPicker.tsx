import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { dayId, plural } from './format';
import { CalendarIcon } from './icons';
import { LAST_DAYS, limits, type Period } from './period';

const WEEKDAYS = ['po', 'út', 'st', 'čt', 'pá', 'so', 'ne'];
const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

const date = (day: string) => new Date(`${day}T12:00`);
const dayText = (day: string) => date(day).toLocaleDateString('cs-CZ');
const lastText = (n: number) => `${plural(n, 'Poslední', 'Poslední', 'Posledních')} ${n} ${plural(n, 'den', 'dny', 'dní')}`;
const firstOfMonth = (day: Date, shift = 0) => new Date(day.getFullYear(), day.getMonth() + shift, 1, 12);

function periodText({ last, from, to }: Period) {
	if (last) return lastText(last);
	if (!from || !to) return 'Celé období';
	return from === to ? dayText(from) : `${dayText(from)} – ${dayText(to)}`;
}

function Calendar({ period, rides, onChange }: { period: Period; rides: Set<string>; onChange: (p: Period) => void }) {
	const { from, to } = limits(period);
	const [month, setMonth] = useState(() => firstOfMonth(to ? date(to) : rides.size ? date([...rides].sort().at(-1)!) : new Date()));
	const [first, setFirst] = useState<string>();
	const days = Array.from({ length: new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate() }, (_, i) => dayId(new Date(month.getFullYear(), month.getMonth(), i + 1)));
	const shown = first ? { from: first, to: first } : { from, to };
	const pick = (day: string) => first ? onChange(day < first ? { from: day, to: first } : { from: first, to: day }) : setFirst(day);
	const move = (e: KeyboardEvent<HTMLDivElement>) => {
		const buttons = [...e.currentTarget.querySelectorAll('button')];
		const next = buttons[buttons.indexOf(e.target as HTMLButtonElement) + STEPS[e.key]];
		if (!next) return;
		e.preventDefault();
		next.focus();
	};

	return (
		<div className="calendar">
			<header>
				<button type="button" onClick={() => setMonth(firstOfMonth(month, -1))} aria-label="Předchozí měsíc">‹</button>
				<b aria-live="polite">{month.toLocaleDateString('cs-CZ', { month: 'long', year: 'numeric' })}</b>
				<button type="button" onClick={() => setMonth(firstOfMonth(month, 1))} aria-label="Další měsíc">›</button>
			</header>
			<div className="calendar-days" onKeyDown={move}>
				{WEEKDAYS.map(d => <span key={d} aria-hidden="true">{d}</span>)}
				{days.map((day, i) => {
					const edge = day === shown.from || day === shown.to;
					const inside = !!shown.from && !!shown.to && day > shown.from && day < shown.to;
					return (
						<button
							key={day} type="button" onClick={() => pick(day)}
							className={[edge && 'edge', inside && 'inside', rides.has(day) && 'ride'].filter(Boolean).join(' ')}
							style={i ? undefined : { gridColumnStart: (month.getDay() + 6) % 7 + 1 }}
							aria-label={`${dayText(day)}${rides.has(day) ? ', den s jízdou' : ''}`} aria-pressed={edge || inside}
						>{i + 1}</button>
					);
				})}
			</div>
			<p className="muted" aria-live="polite">{first ? 'Teď vyber poslední den.' : 'Vyber první a poslední den. Tečka označuje dny s jízdou.'}</p>
		</div>
	);
}

export function PeriodPicker({ period, rides, onChange }: { period: Period; rides: Set<string>; onChange: (p: Period) => void }) {
	const [open, setOpen] = useState(false);
	const root = useRef<HTMLDivElement>(null);
	const button = useRef<HTMLButtonElement>(null);
	const close = () => {
		setOpen(false);
		button.current?.focus();
	};
	const choose = (p: Period) => {
		onChange(p);
		close();
	};
	useEffect(() => {
		if (!open) return;
		const outside = (e: PointerEvent) => {
			if (!root.current?.contains(e.target as Node)) setOpen(false);
		};
		document.addEventListener('pointerdown', outside);
		return () => document.removeEventListener('pointerdown', outside);
	}, [open]);
	const presets: [string, Period][] = [['Celé období', {}], ...LAST_DAYS.map((last): [string, Period] => [lastText(last), { last }])];
	const custom = !!period.from;

	return (
		<div className="period" ref={root} onKeyDown={e => e.key === 'Escape' && open && close()}>
			<button type="button" className="period-button" ref={button} aria-expanded={open} aria-label={`Období: ${periodText(period)}`} onClick={() => setOpen(!open)}><CalendarIcon />{periodText(period)}</button>
			{open && (
				<div className="period-popover" role="group" aria-label="Výběr období">
					<div className="period-presets">
						{presets.map(([label, p]) => {
							const active = !custom && p.last === period.last;
							return <button key={label} type="button" className={active ? 'active' : ''} aria-pressed={active} onClick={() => choose(p)}>{label}</button>;
						})}
						<button type="button" className={custom ? 'active' : ''} aria-pressed={custom} onClick={() => root.current?.querySelector<HTMLButtonElement>('.calendar-days button')?.focus()}>Vlastní</button>
					</div>
					<Calendar period={period} rides={rides} onChange={choose} />
				</div>
			)}
		</div>
	);
}
