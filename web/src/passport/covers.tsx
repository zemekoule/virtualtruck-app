import type { ReactNode } from 'react';

export type Cover = {
	color: string;
	foil: string;
	top: string[];
	bottom: string[];
	emblem: ReactNode;
};

const EU = '#5b1a24';
const BURGUNDY = '#641c24';
const NAVY = '#1c2742';
const GOLD = '#d6b66c';

const outline = (width: number) => ({ fill: 'none', stroke: 'currentColor', strokeWidth: width, strokeLinejoin: 'round', strokeLinecap: 'round' }) as const;

const shieldPath = (x: number, y: number, w: number, h: number) =>
	`M${x} ${y}H${x + w}V${y + h * 0.5}C${x + w} ${y + h * 0.8} ${x + w * 0.75} ${y + h * 0.93} ${x + w / 2} ${y + h}C${x + w * 0.25} ${y + h * 0.93} ${x} ${y + h * 0.8} ${x} ${y + h * 0.5}Z`;

const roundShieldPath = (x: number, y: number, w: number, h: number) =>
	`M${x} ${y}H${x + w}V${y + h - w / 2}A${w / 2} ${w / 2} 0 0 1 ${x} ${y + h - w / 2}Z`;

const starPoints = (cx: number, cy: number, r: number, n = 5, inner = 0.42) =>
	Array.from({ length: n * 2 }, (_, i) => {
		const radius = i % 2 ? r * inner : r;
		const angle = (Math.PI * i) / n - Math.PI / 2;
		return `${(cx + radius * Math.cos(angle)).toFixed(2)},${(cy + radius * Math.sin(angle)).toFixed(2)}`;
	}).join(' ');

const Shield = ({ d, width = 2.5 }: { d: string; width?: number }) => <path d={d} {...outline(width)} />;

const Star = ({ cx, cy, r, n = 5 }: { cx: number; cy: number; r: number; n?: number }) => <polygon points={starPoints(cx, cy, r, n, n === 6 ? 0.55 : 0.42)} />;

const Crown = ({ cx, y, w }: { cx: number; y: number; w: number }) => (
	<g transform={`translate(${cx - w / 2} ${y}) scale(${w / 20})`}>
		<path d="M1 13L0 4L5 8L10 0L15 8L20 4L19 13Z" />
		<rect x="1" y="14" width="18" height="2.5" />
	</g>
);

const LION = 'M16 4L24 2L30 6L32 14L30 20L36 28L42 38L44 46L46 52L48 62L52 68L42 68L40 60L36 54L30 58L24 60L22 56L28 50L30 44L26 38L18 40L10 42L10 38L18 34L22 30L14 28L6 26L6 22L14 22L12 19L6 16L6 12L12 8Z';

const Lion = ({ x, y, s, flip = false, tails = 1, crowned = false }: { x: number; y: number; s: number; flip?: boolean; tails?: 1 | 2; crowned?: boolean }) => (
	<g transform={flip ? `translate(${x + 60 * s} ${y}) scale(${-s} ${s})` : `translate(${x} ${y}) scale(${s})`}>
		<path d={LION} />
		<path d="M44 46C54 44 58 32 52 24C49 20 52 14 57 16" {...outline(3)} />
		{tails === 2 && <path d="M45 50C58 52 64 38 60 30" {...outline(3)} />}
		{crowned && <path d="M13 3L12 -6L16 -2L20 -9L24 -2L28 -6L27 3Z" />}
	</g>
);

const PASSANT = 'M1 6L4 1L8 0L11 3L12 6L30 5L34 7L35 15L32 15L31 10L27 11L26 15L23 15L22 11L15 11L13 15L10 15L10 11L7 10L5 15L2 15L3 9Z';

const Passant = ({ x, y, s }: { x: number; y: number; s: number }) => (
	<g transform={`translate(${x} ${y}) scale(${s})`}>
		<path d={PASSANT} />
		<path d="M34 7C38 4 38 0 35 -1" {...outline(1.6)} />
	</g>
);

const EAGLE_WING = 'M34 30L24 12L14 8L4 14L8 20L2 24L8 30L3 34L10 39L7 44L16 46L26 44L34 42Z';

const EagleBody = () => (
	<>
		<path d={EAGLE_WING} />
		<path d={EAGLE_WING} transform="matrix(-1 0 0 1 80 0)" />
		<ellipse cx="40" cy="42" rx="9" ry="17" />
		<path d="M33 56L47 56L53 72L44 68L40 74L36 68L27 72Z" />
		<path d="M35 54L29 63M45 54L51 63M25 63H33M47 63H55" {...outline(2.5)} />
	</>
);

const Eagle = ({ x, y, s, crowned = false }: { x: number; y: number; s: number; crowned?: boolean }) => (
	<g transform={`translate(${x} ${y}) scale(${s})`}>
		<EagleBody />
		<ellipse cx="40" cy="22" rx="6" ry="7" />
		<path d="M35 19L27 23L35 25Z" />
		{crowned && <Crown cx={40} y={4} w={14} />}
	</g>
);

const DoubleEagle = ({ x, y, s, crowns = 0 }: { x: number; y: number; s: number; crowns?: 0 | 1 | 3 }) => (
	<g transform={`translate(${x} ${y}) scale(${s})`}>
		<EagleBody />
		<path d="M37 30L30 18M43 30L50 18" {...outline(6)} />
		<circle cx="29" cy="15" r="5" />
		<circle cx="51" cy="15" r="5" />
		<path d="M25 12L17 15L25 18Z" />
		<path d="M55 12L63 15L55 18Z" />
		{crowns === 1 && <Crown cx={40} y={-4} w={16} />}
		{crowns === 3 && (
			<>
				<Crown cx={40} y={-10} w={16} />
				<Crown cx={29} y={-1} w={10} />
				<Crown cx={51} y={-1} w={10} />
			</>
		)}
	</g>
);

const BRANCH_LEAVES = [
	[16, 56, -80],
	[17, 66, -70],
	[20, 76, -58],
	[25, 86, -45],
	[31, 94, -32],
	[38, 101, -20],
];

const Branch = ({ flip = false }: { flip?: boolean }) => (
	<g transform={flip ? 'matrix(-1 0 0 1 100 0)' : undefined}>
		<path d="M46 108C26 102 14 84 16 48" {...outline(2)} />
		{BRANCH_LEAVES.map(([x, y, a]) => (
			<g key={`${x}-${y}`} transform={`translate(${x} ${y}) rotate(${a})`}>
				<ellipse cx="0" cy="-4" rx="2" ry="4.5" />
				<ellipse cx="0" cy="4" rx="2" ry="4.5" />
			</g>
		))}
	</g>
);

const Wreath = () => (
	<>
		<Branch />
		<Branch flip />
	</>
);

export const COVERS: Record<string, Cover> = {
	albania: {
		color: BURGUNDY,
		foil: GOLD,
		top: ['REPUBLIKA E SHQIPËRISË', 'REPUBLIC OF ALBANIA'],
		bottom: ['PASAPORTË', 'PASSPORT'],
		emblem: (
			<g fill="currentColor">
				<path d="M38 26Q50 8 62 26Z" />
				<path d="M58 16Q68 10 66 2M42 16Q32 10 34 2" {...outline(2)} />
				<Shield d={shieldPath(18, 30, 64, 82)} />
				<DoubleEagle x={23} y={44} s={0.68} />
			</g>
		),
	},
	austria: {
		color: EU,
		foil: GOLD,
		top: ['EUROPÄISCHE UNION', 'REPUBLIK ÖSTERREICH'],
		bottom: ['REISEPASS'],
		emblem: (
			<g fill="currentColor">
				<Eagle x={8} y={24} s={1.05} />
				<path d="M44 20H56V14H53V17H51.5V14H48.5V17H47V14H44Z" />
				<path d="M20 74L14 84M80 74L86 84" {...outline(2)} />
			</g>
		),
	},
	belgium: {
		color: EU,
		foil: GOLD,
		top: ['EUROPESE UNIE', 'UNION EUROPÉENNE', 'EUROPÄISCHE UNION', 'BELGIË · BELGIQUE · BELGIEN'],
		bottom: ['PASPOORT', 'PASSEPORT', 'REISEPASS'],
		emblem: (
			<g fill="currentColor">
				<Crown cx={50} y={8} w={30} />
				<Shield d={shieldPath(20, 34, 60, 78)} />
				<Lion x={28} y={46} s={0.75} />
			</g>
		),
	},
	bosnia: {
		color: NAVY,
		foil: GOLD,
		top: ['BOSNA I HERCEGOVINA', 'БОСНА И ХЕРЦЕГОВИНА', 'BOSNIA AND HERZEGOVINA'],
		bottom: ['PASOŠ', 'ПАСОШ', 'PASSPORT'],
		emblem: (
			<g fill="currentColor">
				<path d="M20 22H80V64C80 88 64 102 50 110C36 102 20 88 20 64Z" {...outline(3)} />
				<path d="M44 22H76V40L50 92C47 94 44 94 44 90Z" />
				{[0, 1, 2, 3, 4, 5, 6].map((i) => <Star key={i} cx={30 + i * 3.2} cy={30 + i * 10} r={4} />)}
			</g>
		),
	},
	bulgaria: {
		color: EU,
		foil: GOLD,
		top: ['ЕВРОПЕЙСКИ СЪЮЗ', 'EUROPEAN UNION', 'РЕПУБЛИКА БЪЛГАРИЯ', 'REPUBLIC OF BULGARIA'],
		bottom: ['ПАСПОРТ', 'PASSPORT'],
		emblem: (
			<g fill="currentColor">
				<Crown cx={50} y={8} w={30} />
				<Shield d={shieldPath(20, 34, 60, 78)} />
				<Lion x={28} y={46} s={0.75} />
			</g>
		),
	},
	croatia: {
		// Croatia is the only EU state with a dark blue passport.
		color: '#1b2440',
		foil: GOLD,
		top: ['EUROPSKA UNIJA', 'REPUBLIKA HRVATSKA'],
		bottom: ['PUTOVNICA'],
		emblem: (
			<g fill="currentColor">
				{[0, 1, 2, 3, 4].map((i) => <path key={i} d={roundShieldPath(21 + i * 11.6, 14, 11, 16)} {...outline(1.5)} />)}
				<Shield d={roundShieldPath(20, 34, 60, 76)} />
				{Array.from({ length: 25 }, (_, i) => [i % 5, Math.floor(i / 5)])
					.filter(([c, r]) => (c + r) % 2 === 0 && !(r === 4 && (c === 0 || c === 4)))
					.map(([c, r]) => <rect key={`${c}-${r}`} x={20 + c * 12} y={34 + r * 12} width="12" height="12" />)}
				<path d="M32 94H68C64 104 58 108 50 110C42 108 36 104 32 94Z" />
			</g>
		),
	},
	czech: {
		color: EU,
		foil: GOLD,
		top: ['EVROPSKÁ UNIE', 'ČESKÁ REPUBLIKA'],
		bottom: ['CESTOVNÍ PAS'],
		emblem: (
			<g fill="currentColor">
				<Shield d={shieldPath(16, 22, 68, 90)} />
				<Lion x={24} y={42} s={0.82} tails={2} crowned />
			</g>
		),
	},
	denmark: {
		color: EU,
		foil: GOLD,
		top: ['DEN EUROPÆISKE UNION', 'DANMARK'],
		bottom: ['PAS'],
		emblem: (
			<g fill="currentColor">
				<Crown cx={50} y={6} w={32} />
				<Shield d={shieldPath(20, 30, 60, 80)} />
				<Passant x={30} y={40} s={1} />
				<Passant x={30} y={62} s={1} />
				<Passant x={35} y={84} s={0.75} />
				{[[26, 58], [72, 58], [50, 58], [27, 80], [72, 80], [50, 80], [50, 101]].map(([cx, cy]) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="1.8" />)}
			</g>
		),
	},
	estonia: {
		color: EU,
		foil: GOLD,
		top: ['EUROOPA LIIT', 'EESTI'],
		bottom: ['PASS'],
		emblem: (
			<g fill="currentColor">
				<Wreath />
				<Shield d={shieldPath(26, 22, 48, 72)} />
				<Passant x={33} y={30} s={0.85} />
				<Passant x={33} y={50} s={0.85} />
				<Passant x={37} y={70} s={0.65} />
			</g>
		),
	},
	finland: {
		color: EU,
		foil: GOLD,
		top: ['EUROOPAN UNIONI', 'EUROPEISKA UNIONEN', 'SUOMI · FINLAND'],
		bottom: ['PASSI · PASS'],
		emblem: (
			<g fill="currentColor">
				<Shield d={shieldPath(16, 22, 68, 90)} />
				<Lion x={26} y={40} s={0.78} crowned />
				<path d="M30 60L22 34M18 50L28 46" {...outline(2.5)} />
				<path d="M26 98Q50 104 74 96" {...outline(2.5)} />
				{[[26, 32], [74, 32], [26, 80], [74, 82], [50, 30]].map(([cx, cy]) => <Star key={`${cx}-${cy}`} cx={cx} cy={cy} r={3.5} />)}
			</g>
		),
	},
	france: {
		color: EU,
		foil: GOLD,
		top: ['UNION EUROPÉENNE', 'RÉPUBLIQUE FRANÇAISE'],
		bottom: ['PASSEPORT'],
		emblem: (
			<g fill="currentColor">
				<Wreath />
				<path d="M50 14V42M50 90V104" {...outline(5)} />
				<path d="M50 16C60 12 66 22 60 30L50 30Z" />
				<ellipse cx="50" cy="66" rx="22" ry="24" {...outline(3)} />
				<ellipse cx="50" cy="66" rx="19" ry="21" fill="none" />
				<text x="50" y="76" textAnchor="middle" fontSize="26" fontFamily="Georgia, serif" fontWeight="bold">RF</text>
			</g>
		),
	},
	germany: {
		color: EU,
		foil: GOLD,
		top: ['EUROPÄISCHE UNION', 'BUNDESREPUBLIK DEUTSCHLAND'],
		bottom: ['REISEPASS'],
		emblem: (
			<g fill="currentColor">
				<Eagle x={6} y={18} s={1.1} />
			</g>
		),
	},
	greece: {
		color: EU,
		foil: GOLD,
		top: ['ΕΥΡΩΠΑΪΚΗ ΕΝΩΣΗ', 'EUROPEAN UNION', 'ΕΛΛΗΝΙΚΗ ΔΗΜΟΚΡΑΤΙΑ', 'HELLENIC REPUBLIC'],
		bottom: ['ΔΙΑΒΑΤΗΡΙΟ', 'PASSPORT'],
		emblem: (
			<g fill="currentColor">
				<Wreath />
				<Shield d={shieldPath(28, 30, 44, 62)} width={3} />
				<rect x="45" y="36" width="10" height="48" />
				<rect x="32" y="50" width="36" height="10" />
			</g>
		),
	},
	hungary: {
		color: EU,
		foil: GOLD,
		top: ['EURÓPAI UNIÓ', 'MAGYARORSZÁG'],
		bottom: ['ÚTLEVÉL'],
		emblem: (
			<g fill="currentColor">
				<path d="M30 32Q30 14 50 12Q70 14 70 32Z" />
				<rect x="28" y="30" width="44" height="6" />
				<path d="M52 12L56 2M51 6L60 8" {...outline(2.5)} />
				<Shield d={roundShieldPath(20, 38, 60, 74)} />
				<path d="M50 38V112" {...outline(2.5)} />
				{[0, 1, 2, 3].map((i) => <rect key={i} x="20" y={40 + i * 16} width="30" height="8" />)}
				<path d="M54 104Q58 92 64 98Q68 88 72 98Q76 94 78 100L76 106Q66 110 56 108Z" />
				<rect x="63.5" y="56" width="5" height="38" />
				<rect x="58" y="62" width="16" height="4" />
				<rect x="55" y="72" width="22" height="4" />
				<Crown cx={66} y={86} w={12} />
			</g>
		),
	},
	iceland: {
		color: NAVY,
		foil: GOLD,
		top: ['ÍSLAND', 'ICELAND', 'ISLANDE'],
		bottom: ['VEGABRÉF', 'PASSPORT', 'PASSEPORT'],
		emblem: (
			<g fill="currentColor">
				<Shield d={shieldPath(28, 28, 44, 62)} width={3} />
				<rect x="40" y="28" width="9" height="60" />
				<rect x="28" y="50" width="44" height="9" />
				<rect x="14" y="100" width="72" height="7" />
			</g>
		),
	},
	italy: {
		color: EU,
		foil: GOLD,
		top: ['UNIONE EUROPEA', 'REPUBBLICA ITALIANA'],
		bottom: ['PASSAPORTO'],
		emblem: (
			<g fill="currentColor">
				<Wreath />
				<circle cx="50" cy="58" r="22" {...outline(5)} />
				{Array.from({ length: 12 }, (_, i) => <rect key={i} x="46" y="30" width="8" height="6" transform={`rotate(${i * 30} 50 58)`} />)}
				<Star cx={50} cy={60} r={17} />
				<path d="M26 104Q50 112 74 104" {...outline(4)} />
			</g>
		),
	},
	kosovo: {
		color: BURGUNDY,
		foil: GOLD,
		top: ['REPUBLIKA E KOSOVËS', 'REPUBLIKA KOSOVO', 'REPUBLIC OF KOSOVO'],
		bottom: ['PASAPORTË', 'PASOŠ', 'PASSPORT'],
		emblem: (
			<g fill="currentColor">
				<Shield d="M18 22H82V60C82 86 66 102 50 110C34 102 18 86 18 60Z" />
				{[0, 1, 2, 3, 4, 5].map((i) => <Star key={i} cx={28 + i * 8.8} cy={34 + Math.abs(i - 2.5) * 2.4} r={4.2} />)}
				<path d="M30 58L38 50L46 53L52 46L60 50L68 52L71 62L66 70L69 78L60 84L54 94L46 90L40 84L33 80L32 70Z" />
			</g>
		),
	},
	latvia: {
		color: EU,
		foil: GOLD,
		top: ['EIROPAS SAVIENĪBA', 'LATVIJAS REPUBLIKA'],
		bottom: ['PASE'],
		emblem: (
			<g fill="currentColor">
				<Star cx={34} cy={16} r={6} />
				<Star cx={50} cy={11} r={6} />
				<Star cx={66} cy={16} r={6} />
				<Shield d={shieldPath(20, 26, 60, 86)} />
				<path d="M38 52A12 12 0 0 1 62 52Z" />
				{[-60, -30, 0, 30, 60].map((a) => <path key={a} d="M50 36V30" transform={`rotate(${a} 50 52)`} {...outline(2.5)} />)}
				<path d="M20 56H80M50 56V108" {...outline(2.5)} />
				<Lion x={23} y={62} s={0.42} />
				<Lion x={53} y={62} s={0.42} flip />
			</g>
		),
	},
	lithuania: {
		color: EU,
		foil: GOLD,
		top: ['EUROPOS SĄJUNGA', 'LIETUVOS RESPUBLIKA'],
		bottom: ['PASAS'],
		emblem: (
			<g fill="currentColor">
				<Shield d={shieldPath(14, 22, 72, 90)} />
				<g transform="translate(20 46)">
					<ellipse cx="34" cy="28" rx="16" ry="8" />
					<path d="M22 24L12 12" {...outline(8)} />
					<ellipse cx="9" cy="11" rx="7" ry="4" transform="rotate(25 9 11)" />
					<path d="M14 6L14 1" {...outline(2)} />
					<path d="M22 32L13 36L9 43M24 33L19 42L14 46M44 33L50 42L48 50M42 33L40 42L36 48" {...outline(3)} />
					<path d="M49 24C56 26 60 34 58 44" {...outline(3)} />
					<path d="M33 22V8" {...outline(5)} />
					<circle cx="33" cy="4" r="3.5" />
					<path d="M33 12L24 4L16 -8" {...outline(2.5)} />
					<circle cx="38" cy="16" r="5" />
				</g>
			</g>
		),
	},
	luxembourg: {
		color: EU,
		foil: GOLD,
		top: ['UNION EUROPÉENNE', 'GRAND-DUCHÉ DE LUXEMBOURG'],
		bottom: ['PASSEPORT'],
		emblem: (
			<g fill="currentColor">
				<Crown cx={50} y={8} w={30} />
				<Shield d={shieldPath(20, 34, 60, 78)} />
				{[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <path key={i} d={`M22 ${41 + i * 8}H78`} opacity="0.45" {...outline(3)} />)}
				<Lion x={28} y={48} s={0.74} tails={2} crowned />
			</g>
		),
	},
	macedonia: {
		color: BURGUNDY,
		foil: GOLD,
		// The French line "RÉPUBLIQUE DE MACÉDOINE DU NORD" is left out to fit the cover.
		top: ['РЕПУБЛИКА СЕВЕРНА МАКЕДОНИЈА', 'REPUBLIC OF NORTH MACEDONIA'],
		bottom: ['ПАСОШ · PASAPORTË', 'PASAPORT · PASSPORT', 'PASSEPORT'],
		emblem: (
			<g fill="currentColor">
				<Wreath />
				<circle cx="50" cy="52" r="11" />
				{Array.from({ length: 9 }, (_, i) => <path key={i} d="M50 36V30" transform={`rotate(${-80 + i * 20} 50 52)`} {...outline(2.5)} />)}
				<path d="M26 80L42 56L50 66L58 58L74 80Z" />
				<path d="M28 88Q34 84 40 88T52 88T64 88T74 88M32 95Q38 91 44 95T56 95T68 95" {...outline(2)} />
				<path d="M40 106Q50 112 60 106" {...outline(3)} />
			</g>
		),
	},
	montenegro: {
		color: BURGUNDY,
		foil: GOLD,
		top: ['CRNA GORA', 'MONTENEGRO'],
		bottom: ['PASOŠ', 'PASSPORT'],
		emblem: (
			<g fill="currentColor">
				<DoubleEagle x={5} y={26} s={1.12} crowns={1} />
			</g>
		),
	},
	netherlands: {
		color: EU,
		foil: GOLD,
		top: ['EUROPESE UNIE', 'KONINKRIJK DER NEDERLANDEN'],
		bottom: ['PASPOORT'],
		emblem: (
			<g fill="currentColor">
				<Crown cx={50} y={14} w={26} />
				<Shield d={shieldPath(30, 34, 40, 58)} width={2.2} />
				<Lion x={35} y={44} s={0.5} crowned />
				<Lion x={2} y={44} s={0.5} flip crowned />
				<Lion x={68} y={44} s={0.5} crowned />
				<path d="M10 100Q50 112 90 100" {...outline(4)} />
			</g>
		),
	},
	norway: {
		// The real cover has the emblem in the top left and the text in the bottom left.
		color: '#b3262e',
		foil: GOLD,
		top: ['KONGERIKET NORGE', 'KONGERIKET NOREG', 'NORGGA GONAGASRIIKA', 'KINGDOM OF NORWAY'],
		bottom: ['PASS · PÁSSA · PASSPORT'],
		emblem: (
			<g fill="currentColor">
				<Crown cx={50} y={8} w={30} />
				<Shield d={shieldPath(20, 34, 60, 78)} />
				<Lion x={30} y={46} s={0.72} crowned />
				<path d="M33 64L28 100" {...outline(2.5)} />
				<path d="M30 64C24 60 22 70 28 74L33 70Z" />
			</g>
		),
	},
	poland: {
		color: EU,
		foil: GOLD,
		top: ['UNIA EUROPEJSKA', 'RZECZPOSPOLITA POLSKA'],
		bottom: ['PASZPORT'],
		emblem: (
			<g fill="currentColor">
				<Shield d={shieldPath(14, 22, 72, 90)} />
				<Eagle x={19} y={38} s={0.78} crowned />
			</g>
		),
	},
	portugal: {
		color: EU,
		foil: GOLD,
		top: ['UNIÃO EUROPEIA', 'PORTUGAL'],
		bottom: ['PASSAPORTE'],
		emblem: (
			<g fill="currentColor">
				<Wreath />
				<circle cx="50" cy="56" r="30" {...outline(3)} />
				<ellipse cx="50" cy="56" rx="30" ry="9" transform="rotate(-25 50 56)" {...outline(2.5)} />
				<ellipse cx="50" cy="56" rx="30" ry="9" transform="rotate(25 50 56)" {...outline(2.5)} />
				<Shield d={shieldPath(34, 36, 32, 42)} width={5} />
				{[[46, 44], [39, 53], [46, 53], [53, 53], [46, 62]].map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="8" height="7" />)}
			</g>
		),
	},
	romania: {
		color: EU,
		foil: GOLD,
		top: ['UNIUNEA EUROPEANĂ', 'ROMÂNIA'],
		bottom: ['PAȘAPORT'],
		emblem: (
			<g fill="currentColor">
				<Eagle x={6} y={24} s={1.1} crowned />
				<path d="M31 18V6M27 10H35" transform="translate(6 24) scale(1.1)" {...outline(2.2)} />
				<path d="M20 74L12 54M80 74L88 56" {...outline(2.5)} />
			</g>
		),
	},
	russia: {
		color: '#6b1a20',
		foil: GOLD,
		top: ['РОССИЙСКАЯ ФЕДЕРАЦИЯ'],
		bottom: ['ПАСПОРТ'],
		emblem: (
			<g fill="currentColor">
				<DoubleEagle x={6} y={32} s={1.1} crowns={3} />
				<path d="M20 94L14 76M80 94L86 82" {...outline(2.5)} />
				<circle cx="86" cy="80" r="3.5" />
			</g>
		),
	},
	serbia: {
		color: BURGUNDY,
		foil: GOLD,
		top: ['РЕПУБЛИКА СРБИЈА', 'REPUBLIC OF SERBIA'],
		bottom: ['ПАСОШ', 'PASSPORT'],
		emblem: (
			<g fill="currentColor">
				<Crown cx={50} y={6} w={32} />
				<Shield d={shieldPath(18, 30, 64, 82)} />
				<DoubleEagle x={23} y={44} s={0.68} />
			</g>
		),
	},
	slovakia: {
		color: EU,
		foil: GOLD,
		top: ['EURÓPSKA ÚNIA', 'SLOVENSKÁ REPUBLIKA'],
		bottom: ['CESTOVNÝ PAS'],
		emblem: (
			<g fill="currentColor">
				<Shield d={shieldPath(16, 22, 68, 90)} />
				<rect x="46" y="30" width="8" height="54" />
				<rect x="36" y="40" width="28" height="7" />
				<rect x="30" y="56" width="40" height="7" />
				<path d="M17 82Q28 72 38 80Q50 66 62 80Q72 72 83 82C80 94 66 104 50 112C34 104 20 94 17 82Z" />
			</g>
		),
	},
	slovenia: {
		color: EU,
		foil: GOLD,
		top: ['EVROPSKA UNIJA', 'REPUBLIKA SLOVENIJA'],
		bottom: ['POTNI LIST'],
		emblem: (
			<g fill="currentColor">
				<Shield d={shieldPath(20, 22, 60, 88)} width={3} />
				<Star cx={39} cy={36} r={6} n={6} />
				<Star cx={61} cy={36} r={6} n={6} />
				<Star cx={50} cy={48} r={6} n={6} />
				<path d="M24 86L38 62L44 70L50 54L56 70L62 62L76 86Z" />
				<path d="M30 92Q35 88 40 92T50 92T60 92T70 92M34 99Q39 95 44 99T54 99T66 99" {...outline(2.5)} />
			</g>
		),
	},
	spain: {
		color: EU,
		foil: GOLD,
		top: ['UNIÓN EUROPEA', 'ESPAÑA'],
		bottom: ['PASAPORTE'],
		emblem: (
			<g fill="currentColor">
				<Crown cx={50} y={8} w={30} />
				<Shield d={roundShieldPath(26, 34, 48, 64)} />
				<path d="M50 34V98M26 62H74" {...outline(2)} />
				<path d="M31 58V46H34V43H37V46H40V43H43V46H46V58Z" />
				<Lion x={55} y={39} s={0.28} crowned />
				{[0, 1, 2, 3].map((i) => <path key={i} d={`M${31 + i * 5} 66V88`} {...outline(2.5)} />)}
				<path d="M54 66L70 82M70 66L54 82M62 66V84M54 74H70" {...outline(1.5)} />
				<path d="M8 38H20M10 40V104M18 40V104M8 104H20M80 38H92M82 40V104M90 40V104M80 104H92" {...outline(2.5)} />
				<Crown cx={14} y={26} w={12} />
				<Crown cx={86} y={26} w={12} />
				<path d="M6 76Q14 68 22 76M78 76Q86 68 94 76" {...outline(3)} />
			</g>
		),
	},
	sweden: {
		color: EU,
		foil: GOLD,
		top: ['EUROPEISKA UNIONEN', 'SVERIGE'],
		bottom: ['PASS'],
		emblem: (
			<g fill="currentColor">
				<Crown cx={29} y={24} w={38} />
				<Crown cx={71} y={24} w={38} />
				<Crown cx={50} y={66} w={38} />
			</g>
		),
	},
	switzerland: {
		// The Swiss cross stands free on the cover, without a shield.
		color: '#c0151f',
		foil: '#f1ede4',
		top: ['SCHWEIZ · SUISSE', 'SVIZZERA · SVIZRA', 'SWITZERLAND'],
		bottom: ['PASS · PASSEPORT', 'PASSAPORTO · PASSAPORT', 'PASSPORT'],
		emblem: (
			<g fill="currentColor">
				<rect x="40" y="30" width="20" height="60" />
				<rect x="20" y="50" width="60" height="20" />
			</g>
		),
	},
	turkey: {
		// Turkey has no official coat of arms, the cover shows the crescent and star in an oval.
		color: '#5e1b22',
		foil: GOLD,
		top: ['TÜRKİYE CUMHURİYETİ'],
		bottom: ['PASAPORT', 'PASSPORT'],
		emblem: (
			<g fill="currentColor">
				<ellipse cx="50" cy="60" rx="30" ry="38" {...outline(3)} />
				<path d="M20 60A20 20 0 1 0 60 60A20 20 0 1 0 20 60ZM30.4 60A14.8 14.8 0 1 0 60 60A14.8 14.8 0 1 0 30.4 60Z" fillRule="evenodd" />
				<Star cx={68} cy={60} r={8} />
			</g>
		),
	},
	uk: {
		color: '#1a2236',
		foil: GOLD,
		top: ['BRITISH PASSPORT'],
		bottom: ['UNITED KINGDOM OF', 'GREAT BRITAIN AND', 'NORTHERN IRELAND'],
		emblem: (
			<g fill="currentColor">
				<Crown cx={50} y={8} w={24} />
				<Shield d={shieldPath(32, 30, 36, 50)} width={3} />
				<Shield d={shieldPath(37, 36, 26, 38)} width={1.5} />
				<path d="M50 36V74M37 54H63" {...outline(1.5)} />
				<Lion x={4} y={44} s={0.48} flip crowned />
				<Lion x={67} y={44} s={0.48} />
				<path d="M71 49L64 38" {...outline(2)} />
				<path d="M8 94Q50 106 92 94" {...outline(4)} />
			</g>
		),
	},
};

export const DEFAULT_COVER: Cover = {
	color: '#15233d',
	foil: GOLD,
	top: ['CESTOVNÍ PAS'],
	bottom: ['ŘIDIČ KAMIONU'],
	emblem: (
		<g fill="currentColor">
			<Wreath />
			<circle cx="50" cy="56" r="26" {...outline(6)} />
			<circle cx="50" cy="56" r="7" />
			<path d="M50 56V82M50 56L26 48M50 56L74 48" {...outline(6)} />
		</g>
	),
};
