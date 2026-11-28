import type { GameId } from './types';

export const GAMES: GameId[] = ['ats', 'eut2'];

// Car jobs are only in ATS, bus jobs and the challenges only in ETS2.
const SECTIONS: { path: string; label: string; games?: GameId[] }[] = [
	{ path: '', label: 'Přehled' },
	{ path: 'zakazky', label: 'Zakázky' },
	{ path: 'osobni', label: 'Osobní', games: ['ats'] },
	{ path: 'autobusy', label: 'Autobusy', games: ['eut2'] },
	{ path: 'vyzvy', label: 'Výzvy', games: ['eut2'] },
	{ path: 'mesta', label: 'Města' },
	{ path: 'naklady', label: 'Náklady' },
	{ path: 'palivo', label: 'Palivo' },
	{ path: 'tankovani', label: 'Tankování' },
	{ path: 'statistiky', label: 'Statistiky' },
	{ path: 'zive', label: 'Živě' },
];

export const sections = (game: GameId) => SECTIONS.filter(s => !s.games || s.games.includes(game));

// Switching the game keeps the section, a job detail goes back to its list, a section the other game lacks goes to the jobs.
export function sectionIn(other: GameId, pathname: string) {
	const s = pathname.split('/')[2] ?? '';
	return s === 'nastaveni' || sections(other).some(x => x.path === s) ? s : 'zakazky';
}
