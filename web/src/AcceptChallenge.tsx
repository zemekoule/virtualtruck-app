import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { acceptChallenge } from './api';
import { useAuth } from './auth';
import { blockedBy, CAPITAL_OF, CHALLENGE_TITLES, EXCLUSIVE, PASSENGER_LEVELS } from './challenges';
import { DEPOTS_CHALLENGE, depotProgress, MIN_MILES } from './depotChallenge';
import { fmt, useGame } from './format';
import { ROUTE_66 } from './route66/progress';

// A level above 1 is the next level of an accepted challenge, it keeps counting from the first acceptance.
export function AcceptChallenge({ id, level = 1 }: { id: string; level?: number }) {
	const { data, reload, f } = useGame();
	const { user } = useAuth();
	const home = id === 'hlavni-mesta-autobus' ? CAPITAL_OF[user.home_country ?? ''] : undefined;
	const dialog = useRef<HTMLDialogElement>(null);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string>();
	const blocker = blockedBy(data, id);
	const exclusive = EXCLUSIVE[id];
	const accept = () => {
		setBusy(true);
		acceptChallenge(data.game, id, level).then(() => {
			dialog.current?.close();
			reload();
		}, (e: Error) => {
			setError(e.message);
			setBusy(false);
		});
	};
	if (id === 'hlavni-mesta-autobus' && !home) {
		const settings = <Link to={`/${data.game}/nastaveni`}>Nastavení</Link>;
		return <span className="muted">{user.home_country ? <>Hlavní město tvé domovské země ve hře není. Přijmout půjde po změně domovské země v {settings}.</> : <>Přijmout půjde po výběru domovské země v {settings}.</>}</span>;
	}
	const depots = id === DEPOTS_CHALLENGE ? depotProgress(data, f) : undefined;
	if (blocker) return <span className="muted">Přijmout půjde po dokončení výzvy „{CHALLENGE_TITLES[blocker]}“.</span>;
	return (
		<span className="accept-challenge">
			<button type="button" className="primary-button" onClick={() => { setError(undefined); dialog.current?.showModal(); }}>{level > 1 ? `Přijmout úroveň ${level}` : 'Přijmout výzvu'}</button>
			<dialog ref={dialog} className="dialog" aria-labelledby={`accept-${id}`} onCancel={e => busy && e.preventDefault()}>
				<form method="dialog">
					<h2 id={`accept-${id}`}>{level > 1 ? `Přijmout úroveň ${level}?` : `Přijmout výzvu „${CHALLENGE_TITLES[id]}“?`}</h2>
					{level > 1
						? <p>Cíl je {fmt(PASSENGER_LEVELS[level - 1])} cestujících. Postup pokračuje od dosavadního počtu, počítají se dál všechny linky od prvního přijetí výzvy.</p>
						: depots ? <>
							<p>Z dosavadních zakázek se započítá {fmt(depots.done)} z {fmt(depots.total)} skladů. Od přijetí se počítají už jen dokončené zakázky z pluginu od {MIN_MILES} mil.</p>
							<p>Save nahraný po přijetí už žádnou zakázku nepřidá. Jestli máš starší zakázky, které tu chybí, můžeš ho nahrát napřed v <Link to={`/${data.game}/nastaveni`}>Nastavení</Link>. Přijetí nejde vzít zpět.</p>
						</>
						: id === ROUTE_66 ? <p>Počítat se budou jen místa, která od teď autem objevíš nebo u nich zastavíš, mimo zakázky. Přijetí nejde vzít zpět.</p>
						: <p>Počítat se budou jen zakázky, které převezmeš od teď. Přijetí nejde vzít zpět.</p>}
					{home && <p>Výzva bude počítat s hlavním městem {f.city(home)}. Pozdější změna domovské země ji neovlivní.</p>}
					{exclusive && <p>Dokud výzvu nedokončíš, nepůjde přijmout výzvu „{CHALLENGE_TITLES[exclusive]}“.</p>}
					{error && <p className="bad">{error}</p>}
					<footer>
						<button className="secondary-button" disabled={busy}>Zrušit</button>
						<button type="button" className="primary-button" onClick={accept} disabled={busy}>Přijmout</button>
					</footer>
				</form>
			</dialog>
		</span>
	);
}
