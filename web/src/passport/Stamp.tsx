import { LANDMARKS } from './landmarks';
import type { StampLook } from './countries';

const BORDERS = {
	rect: <><rect x="6" y="8" width="198" height="108" rx="14" strokeWidth="3.5" /><rect x="12" y="14" width="186" height="96" rx="10" strokeWidth="1.2" /></>,
	oval: <><ellipse cx="105" cy="62" rx="99" ry="55" strokeWidth="3.5" /><ellipse cx="105" cy="62" rx="92" ry="48" strokeWidth="1.2" strokeDasharray="4 2" /></>,
	hex: <><polygon points="32,8 178,8 202,62 178,116 32,116 8,62" strokeWidth="3.5" /><polygon points="36,14 174,14 195,62 174,110 36,110 15,62" strokeWidth="1.2" /></>,
};

// SVG text does not wrap, long names are squeezed to the space left of the landmark.
const fit = (text: string, perChar: number, max: number) => text.length * perChar > max ? { textLength: max, lengthAdjust: 'spacingAndGlyphs' as const } : {};

export function Stamp({ country, code, name, city, date, look, className }: {
	country: string; code: string; name: string; city: string; date: string; look: StampLook; className?: string;
}) {
	const shapeInset = look.shape === 'rect' ? 0 : 8;
	return (
		<svg viewBox="0 0 210 124" className={`ink-stamp ${className ?? ''}`} style={{ color: look.ink, '--stamp-rot': `${look.rotation}deg` } as React.CSSProperties} aria-label={`${name}, ${city}, ${date}`} role="img">
			<g fill="none" stroke="currentColor" strokeLinejoin="round">{BORDERS[look.shape]}</g>
			<ellipse cx={44 + shapeInset} cy="36" rx="20" ry="13" fill="none" stroke="currentColor" strokeWidth="2.2" />
			<text x={44 + shapeInset} y="41.5" textAnchor="middle" className="stamp-code">{code}</text>
			<text x="132" y="34" textAnchor="middle" className="stamp-city" {...fit(city.toUpperCase(), 7.2, 104 - shapeInset)}>{city.toUpperCase()}</text>
			<text x="132" y="47" textAnchor="middle" className="stamp-label">VSTUP · ENTRY</text>
			<text x={26 + shapeInset} y="74" className="stamp-name" {...fit(name.toUpperCase(), 10, 112 - shapeInset)}>{name.toUpperCase()}</text>
			<rect x={25 + shapeInset} y="82" width="108" height="20" rx="3" fill="none" stroke="currentColor" strokeWidth="1.3" />
			<text x={79 + shapeInset} y="96" textAnchor="middle" className="stamp-date" {...fit(date, 6.6, 100)}>{date}</text>
			<svg x="140" y="50" width="56" height="56" viewBox="0 0 64 64">{LANDMARKS[country]}</svg>
		</svg>
	);
}
