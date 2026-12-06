import { useRef, useState } from 'react';
import { acceptChallenge } from './api';
import { blockedBy, CHALLENGE_TITLES, EXCLUSIVE, PASSENGER_LEVELS } from './challenges';
import { fmt, useGame } from './format';

// A level above 1 is the next level of an accepted challenge, it keeps counting from the first acceptance.
export function AcceptChallenge({ id, level = 1 }: { id: string; level?: number }) {
	const { data, reload } = useGame();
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
	if (blocker) return <span className="muted">Přijmout půjde po dokončení výzvy „{CHALLENGE_TITLES[blocker]}“.</span>;
	return (
		<span className="accept-challenge">
			<button type="button" className="primary-button" onClick={() => { setError(undefined); dialog.current?.showModal(); }}>{level > 1 ? `Přijmout úroveň ${level}` : 'Přijmout výzvu'}</button>
			<dialog ref={dialog} className="dialog" aria-labelledby={`accept-${id}`} onCancel={e => busy && e.preventDefault()}>
				<form method="dialog">
					<h2 id={`accept-${id}`}>{level > 1 ? `Přijmout úroveň ${level}?` : `Přijmout výzvu „${CHALLENGE_TITLES[id]}“?`}</h2>
					{level > 1
						? <p>Cíl je {fmt(PASSENGER_LEVELS[level - 1])} cestujících. Postup pokračuje od dosavadního počtu, počítají se dál všechny linky od prvního přijetí výzvy.</p>
						: <p>Počítat se budou jen zakázky, které převezmeš od teď. Přijetí nejde vzít zpět.</p>}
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
