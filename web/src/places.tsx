import { FilmIcon, InfoIcon, PhotoIcon, StarIcon } from './icons';
import type { AtlasPlace } from './types';

const KINDS = {
	landmarks: { name: 'Vyfocená památka', Icon: PhotoIcon },
	viewpoints: { name: 'Vyhlídka', Icon: FilmIcon },
	pointsoi: { name: 'Zajímavé místo', Icon: StarIcon },
	touristbs: { name: 'Informační tabule', Icon: InfoIcon },
};

export const placeKind = (p: AtlasPlace) => KINDS[p.id.split('.')[0] as keyof typeof KINDS];

export const PlaceList = ({ places }: { places: AtlasPlace[] }) => (
	<div className="places">
		{places.map(p => {
			const { name, Icon } = placeKind(p);
			return <span key={p.id} title={name}><Icon /><span className="sr-only">{name}: </span>{p.name}</span>;
		})}
	</div>
);

export const PlaceLegend = () => <div className="places legend">{Object.values(KINDS).map(({ name, Icon }) => <span key={name}><Icon />{name}</span>)}</div>;
