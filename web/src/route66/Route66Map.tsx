import shapes from '../../../names/ats/state_shapes.json';
import type { Stop } from './progress';
import { Shield } from './Shield';

const SHAPES = Object.entries(shapes as unknown as Record<string, { code: string; label: [number, number]; ring: [number, number][] }>);
const ON_THE_WAY = ['illinois', 'missouri', 'kansas', 'oklahoma', 'texas', 'new_mexico', 'arizona', 'california'];

// The strip of America with the road, in the game coordinates.
const VIEW = { x: -113500, y: -27000, width: 157000, height: 56000 };
const WIDTH = 1312, SCALE = WIDTH / VIEW.width, HEIGHT = Math.round(VIEW.height * SCALE);
const at = (x: number, y: number) => [(x - VIEW.x) * SCALE, (y - VIEW.y) * SCALE];

// Where the state codes and names of the stops are not over the road or each other.
const CODE_SHIFT: Record<string, [number, number]> = { oklahoma: [0, 22], arizona: [0, 30], new_mexico: [-62, 30], illinois: [30, 72] };
const LABELS: Record<string, { shift: [number, number]; lines: string[] }> = {
	poi_r66_01: { shift: [-62, -12], lines: ['Začátek stezky'] },
	poi_r66_02: { shift: [-78, 6], lines: ['Route 66 v Chenoa'] },
	poi_r66_03: { shift: [-86, 4], lines: ['Route 66 Bar & Grill'] },
	poi_r66_04: { shift: [78, 34], lines: ['Obchodní stanice Mule'] },
	poi_r66_05: { shift: [-26, -57], lines: ['Nástěnná malba', 'v Galeně'] },
	poi_r66_06: { shift: [30, 40], lines: ['Conoco Tower', 'a U-Drop Inn'] },
	poi_r66_07: { shift: [-10, -40], lines: ['Cadillac Ranch'] },
	poi_r66_08: { shift: [-30, 42], lines: ['Motel Blue Swallow'] },
	poi_r66_09: { shift: [4, -69], lines: ['Návštěvnické', 'centrum Gallup'] },
	poi_r66_11: { shift: [70, 48], lines: ['Seligman Sundries'] },
	poi_r66_10: { shift: [-22, -61], lines: ['Grand Canyon', 'Caverns'] },
	poi_r66_13: { shift: [52, 50], lines: ['Ludlow Café'] },
	poi_r66_12: { shift: [-30, -42], lines: ['Barstow'] },
	poi_r66_14: { shift: [4, 52], lines: ['Konec Route 66'] },
};

// Two stops in Arizona are closer than the width of their numbers.
const NUDGE: Record<string, number> = { poi_r66_11: 7, poi_r66_10: -8 };
const key = (s: Stop) => s.id.replace('pointsoi.', '');

export function Route66Map({ stops, next }: { stops: Stop[]; next?: Stop }) {
	const points = stops.map(s => at(s.x, s.y));
	const state = (s: Stop) => s.done ? 'done' : s === next ? 'next' : '';
	return (
		<div className="r66-map">
			<svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="Mapa zastávek Route 66 od Chicaga po Santa Monicu">
				<g transform={`scale(${SCALE}) translate(${-VIEW.x} ${-VIEW.y})`}>
					{SHAPES.map(([id, { ring }]) => <path key={id} className={ON_THE_WAY.includes(id) ? 'state on' : 'state'} d={`M${ring.map(p => p.join(' ')).join('L')}Z`} />)}
				</g>
				{SHAPES.map(([id, { code, label }]) => {
					const [x, y] = at(...label), [dx, dy] = CODE_SHIFT[id] ?? [0, 0];
					return y > 14 && y < HEIGHT - 6 && <text key={id} className="code" x={x + dx} y={y + dy}>{code}</text>;
				})}
				<polyline className="road" points={points.join(' ')} />
				<polyline className="line" points={points.join(' ')} />
				{stops.map((s, i) => {
					const { shift: [dx, dy], lines } = LABELS[key(s)], [x, y] = points[i];
					return (
						<g key={s.id} className={`stop ${state(s)}`}>
							{Math.abs(dy) > 30 && <path className="lead-line" d={`M${x} ${y}L${x + dx * 0.75} ${dy < 0 ? y + dy + 15 * lines.length - 9 : y + dy - 13}`} />}
							{s === next && <circle className="ring" cx={x} cy={y} r={19} />}
							<text className="name" x={x + dx} y={y + dy}>{lines.map((l, j) => <tspan key={l} x={x + dx} dy={j ? 15 : 0}>{l}</tspan>)}</text>
						</g>
					);
				})}
				{stops.map((s, i) => <svg key={s.id} x={points[i][0] - 14 + (NUDGE[key(s)] ?? 0)} y={points[i][1] - 15} width={28} height={30}><Shield text={i + 1} className={state(s)} /></svg>)}
			</svg>
		</div>
	);
}
