import { NavLink } from 'react-router';
import { useGame } from './format';
import type { GameId, JobKind } from './types';

const PATHS: Record<JobKind, string> = { truck: 'zakazky', car: 'osobni', bus: 'autobusy' };
const LABELS: Record<JobKind, string> = { truck: 'Kamiony', car: 'Osobní', bus: 'Autobusy' };

export const hasVehicles = (game: GameId, kind: JobKind) => kind === 'truck' || kind === (game === 'ats' ? 'car' : 'bus');

export function VehicleNav({ kind }: { kind: JobKind }) {
	const { data } = useGame();
	const base = `/${data.game}/${PATHS[kind]}`;
	return (
		<nav className="sub-nav" aria-label={LABELS[kind]}>
			<NavLink to={base} end>Zakázky</NavLink>
			{kind === 'car' && <NavLink to={`${base}/road-trip`}>Road trip</NavLink>}
			<NavLink to={`${base}/tankovani`}>Tankování</NavLink>
			<NavLink to={`${base}/ceny-paliva`}>{kind === 'car' ? 'Ceny benzínu' : 'Ceny nafty'}</NavLink>
		</nav>
	);
}
