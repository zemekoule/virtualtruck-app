import countryDlcs from '../../../names/eut2/country_dlcs.json';

export const ISO: Record<string, string> = {
	albania: 'AL', austria: 'AT', belgium: 'BE', bosnia: 'BA', bulgaria: 'BG', croatia: 'HR', czech: 'CZ', denmark: 'DK', estonia: 'EE',
	finland: 'FI', france: 'FR', germany: 'DE', greece: 'GR', hungary: 'HU', iceland: 'IS', italy: 'IT', kosovo: 'XK', latvia: 'LV',
	lithuania: 'LT', luxembourg: 'LU', macedonia: 'MK', montenegro: 'ME', netherlands: 'NL', norway: 'NO', poland: 'PL', portugal: 'PT',
	romania: 'RO', russia: 'RU', serbia: 'RS', slovakia: 'SK', slovenia: 'SI', spain: 'ES', sweden: 'SE', switzerland: 'CH', turkey: 'TR', uk: 'GB',
};

// Archive names are not in the game files. Trailer packs (Krone, Feldbinder) only add factory towns, so they are no map region.
export const DLC_NAMES: Record<string, string> = {
	def: 'Základní hra', dlc_east: 'Going East!', dlc_north: 'Scandinavia', dlc_fr: 'Vive la France!', dlc_it: 'Italia',
	dlc_balt: 'Beyond the Baltic Sea', dlc_balkan_e: 'Road to the Black Sea', dlc_iberia: 'Iberia', dlc_balkan_w: 'West Balkans',
	dlc_greece: 'Greece', dlc_iceland: 'Iceland', dlc_polar: 'Nordic Horizons',
};

export const COUNTRY_DLCS: Record<string, string[]> = Object.fromEntries(
	Object.entries(countryDlcs).map(([country, dlcs]) => [country, dlcs.filter(d => d in DLC_NAMES)]),
);

export type StampLook = { ink: string; shape: 'rect' | 'oval' | 'hex'; rotation: number };

const INKS = ['#1e3a8a', '#991b1b', '#065f46', '#5b21b6', '#9a3412', '#0f766e'];
const SHAPES = ['rect', 'oval', 'hex'] as const;

export const stampLook = (index: number): StampLook => ({ ink: INKS[index % INKS.length], shape: SHAPES[index * 5 % 3], rotation: index * 37 % 13 - 6 });
