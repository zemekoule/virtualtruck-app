import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'react-router';
import { createToken, deleteToken, importSave, tokens, type SaveImportResult, type Token } from '../api';
import type { GameId } from '../types';
import { useGame, wallTime } from '../format';
import { HomeCountry, PasswordChange, ThemeChoice, TwoFactor } from './Account';

const time = (iso: string | null) => iso ? wallTime(Date.parse(iso) / 1000) : 'nikdy';

export function Settings() {
	const [list, setList] = useState<Token[]>();
	const [name, setName] = useState('plugin');
	const [created, setCreated] = useState<string>();
	const [error, setError] = useState('');
	const [busy, setBusy] = useState(false);
	const [copied, setCopied] = useState(false);
	const load = useCallback(() => tokens().then(setList, (e: Error) => setError(e.message)), []);
	useEffect(() => void load(), [load]);

	const create = (e: FormEvent) => {
		e.preventDefault();
		setError('');
		setBusy(true);
		createToken(name).then(t => {
			setCreated(t.token);
			setCopied(false);
			return load();
		}, (e: Error) => setError(e.message)).finally(() => setBusy(false));
	};
	const remove = (t: Token) => {
		if (!confirm(`Zrušit token „${t.name}“? Plugin s ním přestane posílat data.`)) return;
		setError('');
		setCreated(undefined);
		deleteToken(t.id).then(load, (e: Error) => setError(e.message));
	};

	const config = created && `url=${location.origin}\ntoken=${created}`;
	const copy = () => {
		if (!config) return;
		navigator.clipboard.writeText(config).then(() => setCopied(true), () => setError('Kopírování se nepovedlo, označ text a zkopíruj ho ručně.'));
	};

	return (
		<main className="page">
			<h1>Nastavení</h1>
			<h2>Vzhled</h2>
			<ThemeChoice />
			<h2>Domovská země</h2>
			<HomeCountry />
			<h2>Heslo</h2>
			<PasswordChange />
			<h2>Dvoufázové ověření</h2>
			<TwoFactor />
			<h2>Import ze savu</h2>
			<SaveImport />
			<h2>Tokeny pro plugin</h2>
			<p className="muted lead">Plugin posílá data s tokenem ze souboru <code>~/Library/Application Support/virtualtruck/config</code>. Token smí jen posílat data, číst je nebo vytvořit další token nejde.</p>
			{error && <p className="bad">{error}</p>}
			{config && (
				<div className="notice">
					<p>Token uvidíš jen teď. Ulož celý tento obsah do souboru <code>~/Library/Application Support/virtualtruck/config</code>:</p>
					<pre className="config">{config}</pre>
					<button type="button" className="link-button" onClick={copy}>{copied ? 'Zkopírováno' : 'Zkopírovat'}</button>
				</div>
			)}
			{list && (list.length ? (
				<div className="table-wrap">
					<table>
						<thead><tr><th>Název</th><th>Vytvořen</th><th>Naposledy použit</th><th /></tr></thead>
						<tbody>
							{list.map(t => (
								<tr key={t.id}>
									<td>{t.name}</td>
									<td>{time(t.created_at)}</td>
									<td>{time(t.last_used_at)}</td>
									<td><button type="button" className="link-button" onClick={() => remove(t)}>Zrušit</button></td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			) : <p className="muted">Zatím žádný token.</p>)}
			<form className="token-form" onSubmit={create}>
				<input aria-label="Název tokenu" required maxLength={255} value={name} onChange={e => setName(e.target.value)} />
				<button type="submit" className="link-button" disabled={busy}>Vytvořit token</button>
			</form>
		</main>
	);
}

const GAME_DIRS: Record<GameId, string> = { eut2: 'Euro Truck Simulator 2', ats: 'American Truck Simulator' };
const PROFILE_KEY = 'virtualtruck.saveProfile';
const STEAM_KEY = 'virtualtruck.saveProfileSteam';

// The game names the profile folder after the profile name in hexadecimal UTF-8 bytes (andros → 616E64726F73).
const profileFolder = (name: string) => [...new TextEncoder().encode(name)].map(b => b.toString(16).padStart(2, '0').toUpperCase()).join('');

function read(key: string) {
	try {
		return localStorage.getItem(key) ?? '';
	} catch {
		return '';
	}
}

function store(key: string, value: string) {
	try {
		localStorage.setItem(key, value);
	} catch { /* then it lasts only until reload */ }
}

function SaveImport() {
	const game = useParams().game as GameId;
	const { reload } = useGame();
	const [file, setFile] = useState<File>();
	const [busy, setBusy] = useState(false);
	const [result, setResult] = useState<SaveImportResult>();
	const [error, setError] = useState('');
	const [profile, setProfile] = useState(() => read(PROFILE_KEY));
	// With Steam Cloud on, the game keeps the profile in steam_profiles instead.
	const [steam, setSteam] = useState(() => read(STEAM_KEY) === '1');
	const [copied, setCopied] = useState(false);
	const path = `~/Library/Application Support/${GAME_DIRS[game]}/${steam ? 'steam_profiles' : 'profiles'}/${profile.trim() ? profileFolder(profile.trim()) : '<profil>'}/save/autosave/game.sii`;

	const changeProfile = (value: string) => {
		setProfile(value);
		setCopied(false);
		store(PROFILE_KEY, value);
	};
	const changeSteam = (value: boolean) => {
		setSteam(value);
		setCopied(false);
		store(STEAM_KEY, value ? '1' : '');
	};
	const copy = () => {
		if (!profile.trim()) {
			setError('Nejdřív napiš jméno profilu.');
			return;
		}
		setError('');
		navigator.clipboard.writeText(path).then(() => setCopied(true), () => setError('Kopírování se nepovedlo, označ cestu a zkopíruj ji ručně.'));
	};

	const submit = (e: FormEvent) => {
		e.preventDefault();
		setResult(undefined);
		if (!file) {
			setError('Nejdřív vyber soubor game.sii.');
			return;
		}
		setBusy(true);
		setError('');
		importSave(game, file).then(r => {
			setResult(r);
			reload();
		}, (e: Error) => setError(e.message)).finally(() => setBusy(false));
	};

	return (
		<form className="form" onSubmit={submit}>
			<p className="muted">Doplní zakázky, které plugin nezaznamenal, a depa této hry. Import jde pustit kdykoli znovu.</p>
			<label>Jméno profilu ve hře
				<input value={profile} onChange={e => changeProfile(e.target.value)} placeholder="např. andros" disabled={busy} />
			</label>
			<label className="check">
				<input type="checkbox" checked={steam} onChange={e => changeSteam(e.target.checked)} disabled={busy} />
				<span>Profil synchronizovaný přes Steam Cloud (složka <code>steam_profiles</code>)</span>
			</label>
			<p className="muted">Cesta k poslednímu automatickému savu (ostatní savy jsou ve vedlejších složkách <code>save/</code>). Zkopíruj ji, ve výběru souboru stiskni ⌘⇧G, vlož ji a potvrď.</p>
			<pre className="config path">{path}</pre>
			<button type="button" className="link-button" onClick={copy}>{copied ? 'Zkopírováno' : 'Zkopírovat cestu'}</button>
			<label>Save
				<input type="file" accept=".sii" onChange={e => {
					setFile(e.target.files?.[0]);
					setError('');
				}} disabled={busy} />
			</label>
			<button type="submit" className="link-button" disabled={busy}>{busy ? 'Importuji…' : 'Importovat'}</button>
			{error && <p className="bad">{error}</p>}
			{result && <p className="muted">Přidáno {result.imported} zakázek (dřív importovaných {result.imported_before}), v savu je {result.depots} dep.</p>}
		</form>
	);
}
