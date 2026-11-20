import type { ReactNode } from 'react';

const G = ({ children }: { children: ReactNode }) => (
	<g fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">{children}</g>
);

// Obsah <svg viewBox="0 0 64 64">, bez samotného <svg>. Kreslí se tahem currentColor.
export const LANDMARKS: Record<string, ReactNode> = {
	// Bunkr
	albania: <G>
		<path d="M10 50c0-12 10-20 22-20s22 8 22 20" />
		<path d="M8 50h48" />
		<path d="M27 30.5c0-3 10-3 10 0" />
		<path d="M22 40h20v4H22z" fill="currentColor" />
		<path d="M8 55h6 M50 55h6" />
	</G>,
	// Riesenrad
	austria: <G>
		<circle cx="32" cy="26" r="17" />
		<circle cx="32" cy="26" r="2.5" />
		<path d="M32 9v34 M42 12.2 22 39.8 M48.2 20.7 15.8 31.3 M48.2 31.3 15.8 20.7 M42 39.8 22 12.2" strokeWidth={1.4} />
		<path d="M29.5 7h5v4h-5z M39.5 10.2h5v4h-5z M45.7 18.7h5v4h-5z M45.7 29.3h5v4h-5z M39.5 37.8h5v4h-5z M29.5 41h5v4h-5z M19.5 37.8h5v4h-5z M13.3 29.3h5v4h-5z M13.3 18.7h5v4h-5z M19.5 10.2h5v4h-5z" fill="currentColor" strokeWidth={1} />
		<path d="M23 55 32 26l9 29 M14 55h36" />
	</G>,
	// Atomium
	belgium: <G>
		<path d="M35.6 12.1 45.4 17.9 M32 25.8 32 14.2 M49 24.2 49 35.8 M35.6 27.9 45.4 22.1 M45.4 42.1 35.6 47.9 M35.6 32.1 45.4 37.9 M28.4 47.9 18.6 42.1 M32 34.2 32 45.8 M15 35.8 15 24.2 M28.4 32.1 18.6 37.9 M18.6 17.9 28.4 12.1 M28.4 27.9 18.6 22.1" />
		<circle cx="32" cy="10" r="4.2" />
		<circle cx="49" cy="20" r="4.2" />
		<circle cx="49" cy="40" r="4.2" />
		<circle cx="32" cy="50" r="4.2" />
		<circle cx="15" cy="40" r="4.2" />
		<circle cx="15" cy="20" r="4.2" />
		<circle cx="32" cy="30" r="4.2" />
		<path d="M17 44 12 56 M47 44l5 12 M29 54l-2 2 M35 54l2 2" />
	</G>,
	// Starý most v Mostaru
	bosnia: <G>
		<path d="M8 46V24h8v22 M7.5 24 12 18l4.5 6" />
		<path d="M48 46V28h8v18 M47.5 28 52 22l4.5 6" />
		<path d="M16 36c5-8 10-12 16-12s11 4 16 12" />
		<path d="M18 46c0-11 6-18 14-18s14 7 14 18" />
		<path d="M8 46h10 M46 46h10" />
		<path d="M10 52c3-2 5-2 8 0s5 2 8 0 5-2 8 0 5 2 8 0 5-2 8 0 M18 56c3-2 5-2 8 0s5 2 8 0 5-2 8 0" />
	</G>,
	// Růže z Růžového údolí
	bulgaria: <G>
		<path d="M32 21c-3 0-4 3-2 5s6 1 6-3c0-4-5-6-8-4" />
		<path d="M23 20c-2 7 2 14 9 15 7-1 11-8 9-15" />
		<path d="M23 20c2-5 5-8 9-8s7 3 9 8" />
		<path d="M27 15c-4 2-5 6-3 10 M37 15c4 2 5 6 3 10" />
		<path d="M32 35v20" />
		<path d="M32 47c-4-2-9 0-11 4 4 1 9 0 11-4z M32 42c4-2 9-1 11 3-4 1-9 0-11-3z" />
	</G>,
	// Plitvická jezera
	croatia: <G>
		<path d="M8 15h24 M32 15c2 8 3 18 1 28" />
		<path d="M11 16v26 M16 16c1 9 1 17 0 26 M21 16c1 9 1 17 0 26 M26 16c1 9 1 17 0 26" strokeWidth={1.8} />
		<path d="M8 47c3-2 5-2 8 0s5 2 8 0 5-2 8 0 5 2 8 0 5-2 8 0 5 2 8 0 M14 53c3-2 5-2 8 0s5 2 8 0 5-2 8 0 5 2 8 0" />
		<path d="M43 40V34 M43 14l-5 9h3l-4 8h12l-4-8h3z" />
		<path d="M53 40v-4 M53 20l-3 6h2l-3 7h8l-3-7h2z" />
	</G>,
	// Karlův most a Staroměstská mostecká věž
	czech: <G>
		<path d="M11 54V28h12v26 M10 28l7-15 7 15 M17 13V9" />
		<path d="M14.5 54v-7a2.5 2.5 0 0 1 5 0v7" />
		<path d="M23 37h33 M23 41h33" />
		<path d="M23 51a6.5 6.5 0 0 1 13 0 M36 51a6.5 6.5 0 0 1 13 0 M49 51a3.5 3.5 0 0 1 7 0 M36 41v13 M49 41v13" />
		<path d="M30 37v-5 M42 37v-5 M53 37v-5" />
		<circle cx="30" cy="30.5" r="1.5" fill="currentColor" />
		<circle cx="42" cy="30.5" r="1.5" fill="currentColor" />
		<circle cx="53" cy="30.5" r="1.5" fill="currentColor" />
	</G>,
	// Malá mořská víla
	denmark: <G>
		<path d="M8 54c1-6 6-10 14-10h16c8 0 14 4 18 10z" />
		<circle cx="25" cy="15" r="3.5" />
		<path d="M28 12c3 1 5 4 6 9" />
		<path d="M28 18c3 5 5 11 6 18 M22 18c-1 6 0 12 2 18" />
		<path d="M24 23c-3 3-3 7 0 10" />
		<path d="M34 36c6 0 10 2 13 6 M24 36c5 5 14 7 22 7" />
		<path d="M47 42l5-5 M47 42l7 0" />
	</G>,
	// Hradby a věže Tallinnu
	estonia: <G>
		<path d="M8 54h48 M8 44h48" />
		<path d="M10 54V32h8v22 M9 32l5-11 5 11" />
		<path d="M40 54V30h8v24 M39 30l5-12 5 12" />
		<path d="M25 44V24h7v20 M24.5 24l4-16 4 16" />
		<path d="M32 44V34h6v10 M50 44v-8h6" />
		<path d="M14 38v3 M44 36v3 M28.5 30v3" strokeWidth={1.8} />
	</G>,
	// Sauna
	finland: <G>
		<path d="M10 54V33h30v21 M7 34l18-13 18 13" />
		<path d="M10 38h30 M10 43h30 M10 48h30" strokeWidth={1.4} />
		<path d="M28 54V40h7v14" />
		<path d="M14 40h7v6h-7z" />
		<path d="M33 25v-7h4v10" />
		<path d="M35 15c-2-2 0-3 1-4s1-3-1-4 M39 15c-2-2 0-3 1-4" />
		<path d="M51 54V44 M51 22l-5 9h3l-4 8h12l-4-8h3z" />
		<path d="M8 54h48" />
	</G>,
	// Eiffelova věž
	france: <G>
		<path d="M32 8v4 M29 12h6" />
		<path d="M29.5 12C29 24 26 38 18 55 M34.5 12C35 24 38 38 46 55" />
		<path d="M26 30h12 M22 43h20 M28.5 21h7" />
		<path d="M25 55c0-5 3-8 7-8s7 3 7 8" />
		<path d="M14 55h36" />
	</G>,
	// Braniborská brána s kvadrigou
	germany: <G>
		<path d="M8 30h48 M10 34h44 M10 30v-6h44v6" />
		<path d="M12 34v20 M19 34v20 M27 34v20 M37 34v20 M45 34v20 M52 34v20" />
		<path d="M8 54h48" />
		<path d="M24 24v-4h16v4" />
		<path d="M25 20v-4l3-4h2.5l-1 3 M30 20v-4l3-4h2.5l-1 3" />
		<path d="M38 20V10" />
		<circle cx="38" cy="10" r="2.5" />
	</G>,
	// Parthenón
	greece: <G>
		<path d="M10 26 32 13l22 13z" />
		<path d="M10 26v4h44v-4" />
		<path d="M14 32v18 M21 32v18 M28 32v18 M36 32v18 M43 32v18 M50 32v18" strokeWidth={3} />
		<path d="M10 50h44 M8 54h48" />
	</G>,
	// Budova parlamentu v Budapešti
	hungary: <G>
		<path d="M8 50V38h48v12" />
		<path d="M26 38v-6h12v6 M25 32c0-8 3-12 7-12s7 4 7 12" />
		<path d="M32 20V9" />
		<path d="M17 38V28l2-4 2 4v10 M43 38V28l2-4 2 4v10" />
		<path d="M10 38v-4 M14 38v-4 M50 38v-4 M54 38v-4" />
		<path d="M12 46v-4 M16 46v-4 M21 46v-4 M26 46v-4 M30 46v-4 M34 46v-4 M38 46v-4 M43 46v-4 M48 46v-4 M52 46v-4" strokeWidth={1.6} />
		<path d="M8 55c3-2 5-2 8 0s5 2 8 0 5-2 8 0 5 2 8 0 5-2 8 0 5 2 8 0" />
	</G>,
	// Gejzír
	iceland: <G>
		<path d="M8 54c6-4 14-6 24-6s18 2 24 6" />
		<path d="M28 48c0-10-1-18 0-28 M36 48c0-10 1-18 0-28" />
		<path d="M20 22c-5 0-7-5-3-8 0-5 6-7 9-4 2-4 9-4 11 0 4-2 9 1 8 5 4 2 2 8-3 7" />
		<path d="M27 26c-5 2-9 7-11 13 M37 26c5 2 9 7 11 13" />
		<circle cx="14" cy="44" r="1.2" fill="currentColor" />
		<circle cx="50" cy="44" r="1.2" fill="currentColor" />
	</G>,
	// Šikmá věž v Pise
	italy: <G>
		<g transform="rotate(7 32 54)">
			<path d="M24 54V15h16v39 M26 15V9h12v6" />
			<path d="M24 21h16 M24 28h16 M24 35h16 M24 42h16 M24 49h16" />
			<path d="M28 21v7 M32 21v7 M36 21v7 M28 35v7 M32 35v7 M36 35v7" strokeWidth={1.4} />
		</g>
		<path d="M12 55h40" />
	</G>,
	// Kulla, kamenný věžový dům
	kosovo: <G>
		<path d="M18 54V24h28v30" />
		<path d="M14 24l8-8h20l8 8z" />
		<path d="M30 24v7h12v-7 M34 24v7 M38 24v7" />
		<path d="M23 36v4 M32 38v3 M41 38v3 M23 46v3 M41 46v3" strokeWidth={2.6} />
		<path d="M29 54v-6a3 3 0 0 1 6 0v6" />
		<path d="M38 16v-5h3v5" />
		<path d="M8 54h48" />
	</G>,
	// Dům Černohlavců v Rize
	latvia: <G>
		<path d="M18 54V30h3.5v-5H25v-5h3.5v-5h7v5H39v5h3.5v5H46v24" />
		<path d="M32 15V8" />
		<circle cx="32" cy="23" r="2.5" />
		<path d="M22 40v-5h4v5z M30 40v-5h4v5z M38 40v-5h4v5z M22 49v-5h4v5z M38 49v-5h4v5z" strokeWidth={1.6} />
		<path d="M29 54v-6h6v6" />
		<path d="M12 54h40" />
	</G>,
	// Gediminova věž
	lithuania: <G>
		<path d="M8 54c5-8 11-13 18-14h12c7 1 13 6 18 14" />
		<path d="M26 40V20h12v20" />
		<path d="M25 20h14 M25 20v-3h3v3 M30.5 20v-3h3v3 M36 20v-3h3v3" />
		<path d="M30 30v-3a2 2 0 0 1 4 0v3z" />
		<path d="M32 17V8" />
	</G>,
	// Skála Bock s kasematy
	luxembourg: <G>
		<path d="M10 54c0-8 1-16 4-22l6-4h22l6 3c3 6 4 14 4 23" />
		<path d="M14 28v-6h3v2h3v-2h3v2h3v-2h3v2h3v-2h3v2h3v-2h3v2h3v-2h3v6" />
		<path d="M18 40v-3a2 2 0 0 1 4 0v3z M28 38v-3a2 2 0 0 1 4 0v3z M38 40v-3a2 2 0 0 1 4 0v3z M24 48v-3a2 2 0 0 1 4 0v3z M36 49v-3a2 2 0 0 1 4 0v3z" strokeWidth={1.8} />
		<path d="M38 22v-10h6v10 M37 12l4-4 4 4" />
		<path d="M8 54h48" />
	</G>,
	// Kříž tisíciletí na Vodně
	macedonia: <G>
		<path d="M8 54c8-10 16-16 24-16s16 6 24 16" />
		<path d="M29.5 38V22h-7v-5h7V9h5v8h7v5h-7v16" />
		<path d="M29.5 26l5 4 M34.5 26l-5 4 M29.5 32l5 4 M34.5 32l-5 4" strokeWidth={1.2} />
		<path d="M16 54v-4 M48 54v-4" />
	</G>,
	// Hradby Kotoru klikatící se do svahu
	montenegro: <G>
		<path d="M8 48 26 12l8 10 6-6 16 32" />
		<path d="M14 46l9-3-6-4 9-3-6-4 8-3-5-4 6-3" />
		<path d="M27 21v-4h4v4" />
		<path d="M40 48V38l2-3 2 3v10 M46 48v-6h6v6" />
		<path d="M8 53c3-2 5-2 8 0s5 2 8 0 5-2 8 0 5 2 8 0 5-2 8 0 5 2 8 0" />
	</G>,
	// Větrný mlýn
	netherlands: <G>
		<path d="M25 54l3-26h8l3 26 M27 28c1-6 9-6 10 0" />
		<path d="M30 54v-6h4v6" />
		<path d="M18.6 10.6 45.4 37.4 M45.4 10.6 18.6 37.4" />
		<path d="M28.5 20.5 18.6 10.6 21.8 7.4 31.7 17.3z M35.5 20.5 45.4 10.6 48.6 13.8 38.7 23.7z M35.5 27.5 45.4 37.4 42.2 40.6 32.3 30.7z M28.5 27.5 18.6 37.4 15.4 34.2 25.3 24.3z" />
		<circle cx="32" cy="24" r="2" fill="currentColor" />
		<path d="M12 54h40" />
	</G>,
	// Fjord s vikingskou lodí
	norway: <G>
		<path d="M8 42 16 12l7 16 M41 28l7-16 8 30" />
		<path d="M16 44c4 5 28 5 32 0" />
		<path d="M16 44c-3-3-3-8 1-9 2 0 2 2 1 3 M48 44c3-3 3-8-1-9" />
		<path d="M32 46V20 M24 22h16v14H24z" />
		<path d="M29 22v14 M35 22v14" strokeWidth={1.4} />
		<path d="M8 52c3-2 5-2 8 0s5 2 8 0 5-2 8 0 5 2 8 0 5-2 8 0 5 2 8 0" />
	</G>,
	// Palác kultury a vědy ve Varšavě
	poland: <G>
		<path d="M10 54V44h6v-4h6v-8h4V22h2v-6h2v-4h4v4h2v6h2v10h4v8h6v4h6v10" />
		<path d="M32 12V7" />
		<path d="M30 26v6 M34 26v6 M29 36v14 M35 36v14" strokeWidth={1.6} />
		<circle cx="32" cy="19" r="1.3" fill="currentColor" />
		<path d="M8 54h48" />
	</G>,
	// Lisabonská tramvaj
	portugal: <G>
		<path d="M10 46V24c0-3 2-5 5-5h34c3 0 5 2 5 5v22z" />
		<path d="M14 24h8v8h-8z M25 24h7v8h-7z M35 24h7v8h-7z M45 24h5v8h-5z" />
		<path d="M10 37h44" />
		<circle cx="20" cy="48" r="3" />
		<circle cx="44" cy="48" r="3" />
		<path d="M8 53h48" />
		<path d="M44 19 53 9 M30 9h26" />
	</G>,
	// Hrad Bran
	romania: <G>
		<path d="M10 54c2-6 5-10 10-11h24c5 1 8 5 10 11" />
		<path d="M18 43V28h8v15 M17 28l5-10 5 10" />
		<path d="M26 43V32h12v11 M25 32l4-6h6l4 6" />
		<path d="M38 43V24h8v19 M37 24l5-6 5 6" />
		<path d="M21 36v-3 M42 34v-3 M31 39v-3" strokeWidth={1.8} />
		<circle cx="48" cy="11" r="4" />
		<path d="M10 12c2-2 4-2 5 0 1-2 2-2 3-1 1-1 2-1 3 1 1-2 3-2 5 0-2 0-3 1-4 3-1-1-2-1-3 0-1-1-2-1-3 0-1-2-2-3-6-3z" fill="currentColor" strokeWidth={1} />
	</G>,
	// Chrám Vasila Blaženého
	russia: <G>
		<path d="M26 30c-3-5 3-8 6-13 3 5 9 8 6 13z M32 17v-8" />
		<path d="M28 27c3-1 6-4 6-8" strokeWidth={1.4} />
		<path d="M13 36c-3-4 2.5-6.5 5-10.5 2.5 4 8 6.5 5 10.5z M18 25.5V21" />
		<path d="M41 36c-3-4 2.5-6.5 5-10.5 2.5 4 8 6.5 5 10.5z M46 25.5V21" />
		<path d="M27 30v10 M37 30v10 M14 36v4 M22 36v4 M42 36v4 M50 36v4" />
		<path d="M10 54V40h44v14" />
		<path d="M29 54v-6a3 3 0 0 1 6 0v6" />
	</G>,
	// Pobědník v Bělehradě
	serbia: <G>
		<path d="M28 50V27 M36 50V27 M26 27h12 M27 24h10" />
		<path d="M32 30v18" strokeWidth={1.4} />
		<path d="M22 54v-4h20v4 M20 54h24" />
		<circle cx="32" cy="12" r="2.5" />
		<path d="M32 14.5V20l-2 4 M32 20l2 4" />
		<path d="M32 16l5-4 M32 16l-4 4 M28 19l-3 6" />
		<circle cx="38" cy="10.5" r="1.6" fill="currentColor" />
	</G>,
	// Bratislavský hrad
	slovakia: <G>
		<path d="M14 50V24h8v26 M14 24l1-4h6l1 4" />
		<path d="M42 50V24h8v26 M42 24l1-4h6l1 4" />
		<path d="M22 50V30h20v20 M22 30l3-4h14l3 4" />
		<path d="M26 35h2 M31 35h2 M36 35h2 M26 41h2 M31 41h2 M36 41h2 M17 30h2 M45 30h2 M17 37h2 M45 37h2" strokeWidth={2} />
		<path d="M8 56c6-4 14-6 24-6s18 2 24 6" />
	</G>,
	// Ostrov na Bledském jezeře
	slovenia: <G>
		<path d="M14 46c4-4 10-6 18-6s14 2 18 6" />
		<path d="M24 41v-7h12v6 M23 34l6-5h7" />
		<path d="M36 41V20h5v21 M35.5 20l3-10 3 10" />
		<path d="M18 44c-1-4 2-7 5-5 M46 44c0-4-2-6-5-5" />
		<path d="M8 51c3-2 5-2 8 0s5 2 8 0 5-2 8 0 5 2 8 0 5-2 8 0 5 2 8 0 M16 56c3-2 5-2 8 0s5 2 8 0 5-2 8 0 5 2 8 0" />
	</G>,
	// Sagrada Família
	spain: <G>
		<path d="M14 54V30c0-5 1.5-9 3-12 1.5 3 3 7 3 12v24" />
		<path d="M23 54V21c0-5 1.5-9 3-12 1.5 3 3 7 3 12v33" />
		<path d="M35 54V21c0-5 1.5-9 3-12 1.5 3 3 7 3 12v33" />
		<path d="M44 54V30c0-5 1.5-9 3-12 1.5 3 3 7 3 12v24" />
		<path d="M29 54v-8a3 3 0 0 1 6 0v8" />
		<path d="M25 28h2 M25 34h2 M25 40h2 M37 28h2 M37 34h2 M37 40h2 M16 36h2 M16 42h2 M46 36h2 M46 42h2" strokeWidth={1.6} />
		<path d="M10 54h44" />
	</G>,
	// Dalarnský koník
	sweden: <G>
		<path d="M21 10l3 8 2 10h18c3 0 4 2 4 5v21h-6l-2-12H28l-2 12h-6V36l-4-6-3-4-4-2v-5l6-4z" />
		<path d="M27 33c2 4 4 5 7 5s5-1 7-5" strokeWidth={1.6} />
		<path d="M14 19l5 7" strokeWidth={1.6} />
		<circle cx="14" cy="19" r="1.2" fill="currentColor" />
	</G>,
	// Matterhorn
	switzerland: <G>
		<path d="M8 54 20 38l6 2 8-24c1-3 2-5 4-6l2 2 2 6 3 12 5 6 10 18" />
		<path d="M27 37l4 2 2-4 3 3 3-3 3 3 3-1" />
		<path d="M38 12l-1 8-3 7" strokeWidth={1.4} />
	</G>,
	// Modrá mešita
	turkey: <G>
		<path d="M14 54V42h36v12 M18 42v-8h28v8" />
		<path d="M20 34a12 12 0 0 1 24 0 M32 22v-4" />
		<path d="M12 42c0-4 3-7 6-8 M52 42c0-4-3-7-6-8" />
		<path d="M29 54v-6a3 3 0 0 1 6 0v6" />
		<path d="M9 54V18 M7.5 19 9 10l1.5 9 M7 28h4 M7 38h4" />
		<path d="M55 54V18 M53.5 19 55 10l1.5 9 M53 28h4 M53 38h4" />
		<path d="M6 54h52" />
	</G>,
	// Big Ben
	uk: <G>
		<path d="M27 56V34 M37 56V34" />
		<path d="M25 34h14V22H25z" />
		<circle cx="32" cy="28" r="4.5" />
		<path d="M32 28v-3 M32 28l2 1.5" strokeWidth={1.6} />
		<path d="M26 22l1-5h10l1 5 M27 17l5-8 5 8 M32 9V7" />
		<path d="M27 44h10 M32 38v14" strokeWidth={1.6} />
	</G>,
};
