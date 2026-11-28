import { useState } from 'react';
import { acceptChallenge } from './api';
import { useGame } from './format';

export function AcceptChallenge({ id }: { id: string }) {
	const { data, reload } = useGame();
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string>();
	const accept = () => {
		setBusy(true);
		acceptChallenge(data.game, id).then(reload, (e: Error) => {
			setError(e.message);
			setBusy(false);
		});
	};
	return (
		<span className="accept-challenge">
			<button type="button" className="primary-button" onClick={accept} disabled={busy}>Přijmout výzvu</button>
			{error && <span className="bad">{error}</span>}
		</span>
	);
}
