const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export const TruckIcon = () => <svg width="20" height="20" viewBox="0 0 20 20" {...stroke} aria-hidden="true"><path d="M2 5h10v8H2z M12 8h3l3 3v2h-6" /><circle cx="5.5" cy="14.5" r="1.5" /><circle cx="14.5" cy="14.5" r="1.5" /></svg>;
export const CarIcon = () => <svg width="20" height="20" viewBox="0 0 20 20" {...stroke} aria-hidden="true"><path d="M3 13v-3l2-4h8l3 4v3z M3 10h13" /><circle cx="6.5" cy="14" r="1.5" /><circle cx="13" cy="14" r="1.5" /></svg>;
export const BusIcon = () => <svg width="20" height="20" viewBox="0 0 20 20" {...stroke} aria-hidden="true"><path d="M3 14V4h14v10z M3 9h14 M10 4v5" /><circle cx="6" cy="15" r="1.5" /><circle cx="14" cy="15" r="1.5" /></svg>;
export const CityIcon = () => <svg width="20" height="20" viewBox="0 0 20 20" {...stroke} aria-hidden="true"><path d="M3 17V8l4-2v11 M7 17V4l6 3v10 M13 17V9l4 2v6 M2 17h16" /></svg>;
export const BackIcon = () => <svg width="16" height="16" viewBox="0 0 16 16" {...stroke} strokeWidth={1.8} aria-hidden="true"><path d="M10 3 5 8l5 5" /></svg>;
export const CalendarIcon = () => <svg width="16" height="16" viewBox="0 0 16 16" {...stroke} aria-hidden="true"><rect x="2" y="3" width="12" height="11" rx="2" /><path d="M2 6.5h12M5.5 1.5v3M10.5 1.5v3" /></svg>;
export const SearchIcon = () => <svg width="16" height="16" viewBox="0 0 16 16" {...stroke} aria-hidden="true"><circle cx="7" cy="7" r="4.5" /><path d="M10.5 10.5 14 14" /></svg>;
export const FitIcon = () => <svg width="18" height="18" viewBox="0 0 18 18" {...stroke} strokeWidth={1.8} aria-hidden="true"><path d="M3 7V3h4M15 7V3h-4M3 11v4h4M15 11v4h-4" /></svg>;
export const PhotoIcon = () => <svg width="16" height="16" viewBox="0 0 16 16" {...stroke} aria-hidden="true"><path d="M1.5 5h3l1.2-2h4.6l1.2 2h3v8h-13z" /><circle cx="8" cy="8.8" r="2.3" /></svg>;
export const FilmIcon = () => <svg width="16" height="16" viewBox="0 0 16 16" {...stroke} aria-hidden="true"><rect x="1.5" y="4.5" width="8.5" height="7.5" rx="1.5" /><path d="M10 7.5l4.5-2.5v6.5L10 9" /></svg>;
export const StarIcon = () => <svg width="16" height="16" viewBox="0 0 16 16" {...stroke} aria-hidden="true"><path d="M8 1.8l1.9 4 4.3.5-3.2 3 .9 4.3L8 11.4l-3.9 2.2.9-4.3-3.2-3 4.3-.5z" /></svg>;
export const InfoIcon = () => <svg width="16" height="16" viewBox="0 0 16 16" {...stroke} aria-hidden="true"><circle cx="8" cy="8" r="6.3" /><path d="M8 7.3v3.7M8 5v.1" /></svg>;
