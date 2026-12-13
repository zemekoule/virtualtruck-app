import type { BusDistanceChallenge, BusDistanceChallengeRules, Challenge, Drive, GameData, GameId, Job, NameKind, Refuel, TracePoint } from './types';

export class Unauthenticated extends Error {
	constructor() {
		super('Přihlášení vypršelo, načti stránku a přihlas se znovu.');
	}
}

export type User = { name: string; email: string; home_country: string | null; theme: string | null; two_factor_confirmed_at: string | null };

function xsrfToken() {
	const cookie = document.cookie.split('; ').find(c => c.startsWith('XSRF-TOKEN='));
	return cookie ? decodeURIComponent(cookie.slice('XSRF-TOKEN='.length)) : undefined;
}

async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
	const xsrf = xsrfToken();
	const response = await fetch(`/api/${path}`, {
		...options,
		headers: { Accept: 'application/json', ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }), ...(xsrf ? { 'X-XSRF-TOKEN': xsrf } : {}), ...options.headers },
	});
	if (response.status === 401) throw new Unauthenticated();
	if (response.status === 429) throw new Error('Příliš mnoho pokusů, zkus to znovu za minutu.');
	if (response.status === 413) throw new Error('Soubor je příliš velký.');
	const text = await response.text();
	if (!response.ok) throw new Error([409, 422].includes(response.status) ? validationMessage(text) : `${response.status} ${text}`);
	return text ? JSON.parse(text) : (null as T);
}

function validationMessage(text: string) {
	const { message, errors } = JSON.parse(text) as { message: string; errors?: Record<string, string[]> };
	return errors ? Object.values(errors).flat().join(' ') : message;
}

export async function currentUser(): Promise<User | null> {
	try {
		return await api<User>('user');
	} catch (e) {
		if (e instanceof Unauthenticated) return null;
		throw e;
	}
}

// Sanctum sets the XSRF-TOKEN cookie, which the session login and registration need.
const csrfCookie = () => api('sanctum/csrf-cookie');

/** @returns whether the login waits for a two-factor code */
export async function login(email: string, password: string) {
	await csrfCookie();
	const r = await api<{ two_factor: boolean }>('login', { method: 'POST', body: JSON.stringify({ email, password, remember: true }) });
	return r.two_factor;
}

export const twoFactorChallenge = (input: { code: string } | { recovery_code: string }) => api('two-factor-challenge', { method: 'POST', body: JSON.stringify(input) });

export async function register(name: string, email: string, password: string, passwordConfirmation: string) {
	await csrfCookie();
	await api('register', { method: 'POST', body: JSON.stringify({ name, email, password, password_confirmation: passwordConfirmation }) }).catch((e: unknown) => {
		throw e instanceof Error && e.message.startsWith('404 ') ? new Error('Registrace je zatím uzavřená.') : e;
	});
}

export const logout = () => api('logout', { method: 'POST' });
export const setTheme = (theme: string | null) => api('user/theme', { method: 'PUT', body: JSON.stringify({ theme }) });
export const setHomeCountry = (home_country: string | null) => api('user/home-country', { method: 'PUT', body: JSON.stringify({ home_country }) });

const post = (path: string, body: object = {}) => api(path, { method: 'POST', body: JSON.stringify(body) });
export const updatePassword = (current_password: string, password: string, password_confirmation: string) =>
	api('user/password', { method: 'PUT', body: JSON.stringify({ current_password, password, password_confirmation }) });
// Changes of two-factor authentication need a recently confirmed password.
export const confirmPassword = (password: string) => post('user/confirm-password', { password });
export const enableTwoFactor = () => post('user/two-factor-authentication');
export const twoFactorSetup = () => Promise.all([api<{ svg: string }>('user/two-factor-qr-code'), api<{ secretKey: string }>('user/two-factor-secret-key')])
	.then(([qr, key]) => ({ svg: qr.svg, secretKey: key.secretKey }));
export const confirmTwoFactor = (code: string) => post('user/confirmed-two-factor-authentication', { code });
export const recoveryCodes = () => api<string[]>('user/two-factor-recovery-codes');
export const regenerateRecoveryCodes = () => post('user/two-factor-recovery-codes');
export const disableTwoFactor = () => api('user/two-factor-authentication', { method: 'DELETE' });

const NAME_FILES = import.meta.glob<Record<string, string>>('../../names/*/{companies,cities,cargo}.json', { import: 'default' });
const names = (game: GameId, kind: Exclude<NameKind, 'trucks'>) => NAME_FILES[`../../names/${game}/${kind}.json`]();

const UNFINISHED = ['running', 'suspended'];
// Cancelling an external (WoT) job sends no SDK event and plugins before 3.1.0 do not log the bus job cancel event, so both are marked by hand on the page.
export const canCancelByHand = (j: Job) => (j.kind === 'bus' || !!j.telemetry?.market?.startsWith('external_')) && UNFINISHED.includes(j.status);

export async function loadGame(game: GameId): Promise<GameData> {
	const [{ jobs, drives, depots, cancellations, refuels, challenges, bus_distance_challenges }, companies, cities, cargo] = await Promise.all([
		api<{ jobs: (Job & { truck_name: string | null })[]; drives: (Drive & { truck_name: string | null })[]; depots: { city: string; company: string }[]; cancellations: string[]; refuels: Refuel[]; challenges: Record<string, Challenge>; bus_distance_challenges?: BusDistanceChallenge[] }>(`games/${game}`),
		names(game, 'companies'),
		names(game, 'cities'),
		names(game, 'cargo'),
	]);
	const data: GameData = {
		game,
		jobs: jobs.map(({ truck_name: _truckName, ...job }) => job),
		drives: drives.map(({ truck_name: _truckName, ...drive }) => drive),
		depots: {},
		names: { companies, cities, cargo, trucks: {} },
		refuels,
		challenges,
		busDistanceChallenges: bus_distance_challenges ?? [],
	};
	// The game sends the truck name only with a job, so a truck is named after its latest job (jobs come newest first).
	for (const j of [...jobs, ...drives]) if (j.truck && j.truck_name) data.names.trucks[j.truck] ??= j.truck_name;
	for (const d of depots) (data.depots[d.city] ??= []).push(d.company);
	const cancelled = new Set(cancellations);
	for (const j of data.jobs) {
		if (cancelled.has(j.id) && canCancelByHand(j)) {
			j.status = 'cancelled';
			j.cancelledByHand = true;
		}
	}
	return data;
}

export const setCancelledByHand = (game: GameId, id: string, cancelled: boolean) =>
	api(`games/${game}/cancellations/${encodeURIComponent(id)}`, { method: cancelled ? 'PUT' : 'DELETE' });

export const acceptChallenge = (game: GameId, id: string, level = 1) => api(`games/${game}/challenges/${id}`, { method: 'PUT', body: JSON.stringify({ level }) });
export const saveBusDistanceChallenge = (id: string, rules: BusDistanceChallengeRules) =>
	api(`games/eut2/bus-distance-challenges/${id}`, { method: 'PUT', body: JSON.stringify(rules) });
export const acceptBusDistanceChallenge = (id: string) =>
	api(`games/eut2/bus-distance-challenges/${id}/accept`, { method: 'PUT' });
export const advanceBusDistanceChallenge = (id: string, level: number) =>
	api(`games/eut2/bus-distance-challenges/${id}/level`, { method: 'PUT', body: JSON.stringify({ level }) });

export type SaveImportResult = { imported: number; imported_before: number; plugin_not_in_save: number; depots: number };

export const importSave = (game: GameId, file: File) => {
	const body = new FormData();
	body.append('save', file);
	return api<SaveImportResult>(`games/${game}/save`, { method: 'POST', body });
};

export const latestTracePoint = async (game: GameId) => (await api<{ point: TracePoint | null }>(`games/${game}/position`)).point;

export type Token = { id: number; name: string; last_used_at: string | null; created_at: string };

export const tokens = () => api<Token[]>('tokens');
export const createToken = (name: string) => api<{ id: number; token: string }>('tokens', { method: 'POST', body: JSON.stringify({ name }) });
export const deleteToken = (id: number) => api(`tokens/${id}`, { method: 'DELETE' });
