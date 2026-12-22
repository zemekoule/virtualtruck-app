import { NavLink } from 'react-router';
import { useGame } from './format';

export function PersonalNav() {
	const { data } = useGame();
	return (
		<nav className="sub-nav" aria-label="Osobní">
			<NavLink to={`/${data.game}/osobni`} end>Zakázky</NavLink>
			<NavLink to={`/${data.game}/osobni/road-trip`}>Road trip</NavLink>
		</nav>
	);
}
