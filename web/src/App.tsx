import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useParams } from 'react-router';
import { currentUser, loadGame, logout, Unauthenticated, type User } from './api';
import { AuthContext, useAuth } from './auth';
import { GameContext, gameFormat } from './format';
import { Login } from './Login';
import { GAMES } from './nav';
import { Capitals } from './pages/Capitals';
import { Cargo } from './pages/Cargo';
import { BusStops } from './pages/BusStops';
import { BusDistanceChallengeDetail } from './pages/BusDistanceChallenges';
import { Challenges } from './pages/Challenges';
import { Cities } from './pages/Cities';
import { Depots } from './pages/Depots';
import { DriveDetail } from './pages/DriveDetail';
import { JobDetail } from './pages/JobDetail';
import { Jobs } from './pages/Jobs';
import { Live } from './pages/Live';
import { Fuel } from './pages/Fuel';
import { Refuels } from './pages/Refuels';
import { Route66 } from './pages/Route66';
import { RoadTrip } from './pages/RoadTrip';
import { RoadTripMap } from './pages/RoadTripMap';
import { Settings } from './pages/Settings';
import { Overview } from './pages/Overview';
import { Passengers } from './pages/Passengers';
import { Passport } from './pages/Passport';
import { Stats } from './pages/Stats';
import { themeOf } from './themes';
import type { GameData, GameId } from './types';

// Loaded once per game; switching pages does not reload it.
const cache = new Map<GameId, Promise<GameData>>();

function GameLayout() {
	const game = useParams().game as GameId;
	const auth = useAuth();
	const [state, setState] = useState<{ game: GameId; data?: GameData; error?: string }>({ game });
	// A reload of a game the user has left since (e.g. after a save import) must not replace the shown one.
	const shown = useRef(game);
	useEffect(() => {
		shown.current = game;
	}, [game]);
	const load = useCallback((fresh: boolean) => {
		if (fresh || !cache.has(game)) cache.set(game, loadGame(game));
		cache.get(game)!.then(data => {
			if (shown.current === game) setState({ game, data });
		}, (e: Error) => {
			cache.delete(game);
			if (e instanceof Unauthenticated) return auth.logout();
			if (shown.current === game) setState({ game, error: e.message });
		});
	}, [game, auth]);
	useEffect(() => load(false), [load]);
	const data = state.game === game ? state.data : undefined;
	const value = useMemo(() => data && { data, f: gameFormat(data), reload: () => load(true) }, [data, load]);

	const { Shell } = themeOf(auth.user.theme);

	if (!GAMES.includes(game)) return <Navigate to="/ats" replace />;
	return (
		<Shell game={game}>
			{state.error ? <p className="page bad">Data se nenačetla: {state.error}</p>
				: value ? <GameContext.Provider value={value}><Outlet /></GameContext.Provider>
				: <p className="page muted">Načítám data…</p>}
		</Shell>
	);
}

export function App() {
	const [user, setUser] = useState<User | null | undefined>(undefined);
	const [error, setError] = useState('');
	const check = useCallback(() => {
		cache.clear();
		currentUser().then(setUser, (e: Error) => setError(e.message));
	}, []);
	useEffect(check, [check]);
	// The login page always has the default theme.
	const theme = themeOf(user?.theme);
	useEffect(() => {
		document.documentElement.dataset.theme = theme.id;
		document.documentElement.style.colorScheme = theme.colorScheme;
	}, [theme]);
	// Logs out also when the session expired, then only the page state is cleared.
	const auth = useMemo(() => user && {
		user,
		logout: () => logout().catch(() => {}).finally(() => setUser(null)),
		refresh: () => currentUser().then(setUser),
	}, [user]);

	if (error) return <p className="page bad">API neodpovídá: {error}</p>;
	if (user === undefined) return <p className="page muted">Načítám…</p>;
	if (!auth) return <Login onLogin={check} />;
	return (
		<AuthContext.Provider value={auth}>
		<BrowserRouter>
			<Routes>
				<Route path="/" element={<Navigate to="/ats" replace />} />
				<Route path="/:game" element={<GameLayout />}>
					<Route index element={<Overview />} />
					<Route path="zakazky" element={<Jobs kind="truck" />} />
					<Route path="zakazky/:id" element={<JobDetail />} />
					<Route path="zakazky/tankovani" element={<Refuels kind="truck" />} />
					<Route path="zakazky/ceny-paliva" element={<Fuel kind="truck" />} />
					<Route path="osobni" element={<Jobs kind="car" />} />
					<Route path="osobni/road-trip" element={<RoadTrip />} />
					<Route path="osobni/road-trip/mapa" element={<RoadTripMap />} />
					<Route path="osobni/tankovani" element={<Refuels kind="car" />} />
					<Route path="osobni/ceny-paliva" element={<Fuel kind="car" />} />
					<Route path="osobni/:id" element={<JobDetail />} />
					<Route path="autobusy" element={<Jobs kind="bus" />} />
					<Route path="autobusy/tankovani" element={<Refuels kind="bus" />} />
					<Route path="autobusy/ceny-paliva" element={<Fuel kind="bus" />} />
					<Route path="autobusy/:id" element={<JobDetail />} />
					<Route path="autobusy/jizda/:id" element={<DriveDetail />} />
					<Route path="vyzvy" element={<Challenges />} />
					<Route path="vyzvy/vlastni/:id" element={<BusDistanceChallengeDetail />} />
					<Route path="vyzvy/pas-autobus" element={<Passport key="bus" kind="bus" />} />
					<Route path="vyzvy/pas-kamion" element={<Passport key="truck" kind="truck" />} />
					<Route path="vyzvy/zastavky-autobus" element={<BusStops />} />
					<Route path="vyzvy/cestujici-autobus" element={<Passengers />} />
					<Route path="vyzvy/hlavni-mesta-autobus" element={<Capitals />} />
					<Route path="vyzvy/sklady-kamion" element={<Depots />} />
					<Route path="vyzvy/route66-auto" element={<Route66 />} />
					<Route path="mesta" element={<Cities />} />
					<Route path="naklady" element={<Cargo />} />
					<Route path="palivo" element={<Navigate to="../zakazky/ceny-paliva" replace />} />
					<Route path="tankovani" element={<Navigate to="../zakazky/tankovani" replace />} />
					<Route path="statistiky" element={<Stats />} />
					<Route path="statistiky/osobni" element={<Stats tab="osobni" />} />
					<Route path="statistiky/autobusy" element={<Stats tab="autobusy" />} />
					<Route path="zive" element={<Live />} />
					<Route path="nastaveni" element={<Settings />} />
				</Route>
			</Routes>
		</BrowserRouter>
		</AuthContext.Provider>
	);
}
