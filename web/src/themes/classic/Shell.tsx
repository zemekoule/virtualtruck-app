import type { ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { useAuth } from '../../auth';
import { GAME_SHORT } from '../../format';
import { GAMES, sectionIn, sections } from '../../nav';
import type { GameId } from '../../types';

function Logo() {
	return (
		<svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
			<circle cx="6" cy="20" r="2.5" /><circle cx="20" cy="6" r="2.5" /><path d="M8.5 20h6a4 4 0 0 0 0-8h-3a4 4 0 0 1 0-8h6" />
		</svg>
	);
}

export function ClassicShell({ game, children }: { game: GameId; children: ReactNode }) {
	const { pathname } = useLocation();
	const auth = useAuth();
	return (
		<div className="app">
			<header className="topbar">
				<Link to={`/${game}`} className="brand"><Logo />VirtualTruck</Link>
				<div className="segmented" role="group" aria-label="Hra">
					{GAMES.map(g => <Link key={g} to={`/${g}/${sectionIn(g, pathname)}`} className={g === game ? 'active' : ''}>{GAME_SHORT[g]}</Link>)}
				</div>
				<nav className="nav">
					{sections(game).map(s => <NavLink key={s.path} to={`/${game}${s.path && `/${s.path}`}`} end={!s.path}>{s.label}</NavLink>)}
				</nav>
				<NavLink to={`/${game}/nastaveni`} className="text-button">Nastavení</NavLink>
				<button type="button" className="text-button" title={auth.user.email} onClick={auth.logout}>Odhlásit</button>
			</header>
			{children}
		</div>
	);
}
