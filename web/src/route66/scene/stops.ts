import {
	BufferGeometry, CircleGeometry, ConeGeometry, CylinderGeometry, Euler, Float32BufferAttribute, IcosahedronGeometry, Matrix4, Quaternion, SphereGeometry, TorusGeometry, Vector3,
} from 'three';
import type { Park } from './cars';
import { Kit, type Point } from './Kit';
import type { Random } from './math';
import { bold, drawShield, lettering, weather } from './signs';

// Models of the 14 stops in the order of the way. They face +z, the road, which is about 17 m from their middle.
type Model = (k: Kit, tools: { park: Park; random: Random }) => void;

const onGround = (x: number, z: number, turn: number) => new Matrix4().makeRotationY(turn).setPosition(x, 0, z);

function windowIn(k: Kit, x: number, y: number, z: number, w: number, h: number, { panes = 1, bar = false, glow = 1, frame = '#d9d0bd' } = {}) {
	const edge = 0.07;
	k.box(w, h, 0.06, '#1d2529', x, y, z, 'glass', { glow });
	k.box(w + 2 * edge, edge, 0.16, frame, x, y - edge, z + 0.02, 'wood').box(w + 2 * edge, edge, 0.14, frame, x, y + h, z + 0.02);
	for (const side of [-1, 1]) k.box(edge, h, 0.14, frame, x + side * (w + edge) / 2, y, z + 0.02);
	for (let i = 1; i < panes; i++) k.box(0.045, h, 0.1, frame, x - w / 2 + i * w / panes, y, z + 0.02);
	if (bar) k.box(w, 0.045, 0.1, frame, x, y + h / 2, z + 0.02);
}

const door = (k: Kit, x: number, z: number, w = 1, h = 2.2, color = '#4a2c1f', y = 0) => k
	.box(w + 0.16, h + 0.08, 0.1, '#d9d0bd', x, y, z)
	.box(w, h, 0.1, color, x, y, z + 0.04, 'wood')
	.box(w * 0.62, h * 0.4, 0.04, '#12181b', x, y + h * 0.5, z + 0.09, 'glass', { glow: 0.8 })
	.box(0.05, 0.05, 0.1, '#bbb', x + w * 0.38, y + h * 0.46, z + 0.1, 'chrome');

const pole = (k: Kit, x: number, z: number, h: number, r = 0.09, color = '#5d615f') => k.cylinder(r, r * 1.25, h, color, x, 0, z, 'steel', { sides: 12 });

const bulb = (k: Kit, radius: number, color: string, at: Point, glow = 1) => k.add(new SphereGeometry(radius, 14, 10), color, at, { surface: 'neon', smooth: true, glow });

function lampPost(k: Kit, x: number, z: number) {
	pole(k, x, z, 5.6, 0.06, '#2c3330').tube([[x, 5.5, z], [x, 6.1, z], [x + 0.7, 6.2, z + 0.5], [x + 0.95, 5.9, z + 0.7]], 0.04, '#2c3330');
	bulb(k, 0.2, '#ffdca0', [x + 0.95, 5.75, z + 0.7]);
}

const barrel = (k: Kit, x: number, z: number, color = '#5a6f73') => k.cylinder(0.29, 0.29, 0.88, color, x, 0, z, 'metal', { sides: 18 });

function bench(k: Kit, x: number, z: number) {
	k.box(1.8, 0.06, 0.42, '#8a6844', x, 0.44, z, 'wood').box(1.8, 0.4, 0.05, '#8a6844', x, 0.6, z - 0.22, 'wood');
	for (const side of [-0.7, 0.7]) k.box(0.08, 0.44, 0.4, '#333', x + side, 0, z, 'steel');
}

function pump(k: Kit, x: number, z: number, color: string) {
	k.box(0.62, 0.16, 0.5, '#8b8a84', x, 0, z, 'concrete').box(0.52, 1.35, 0.4, color, x, 0.16, z, 'steel').box(0.36, 0.3, 0.42, '#f0ead8', x, 1, z);
	k.tube([[x + 0.27, 1.1, z], [x + 0.5, 0.7, z + 0.1], [x + 0.42, 0.35, z + 0.1], [x + 0.29, 0.8, z + 0.1]], 0.02, '#111', 'rubber');
	bulb(k, 0.24, '#fff2cf', [x, 1.75, z], 0.8);
}

const cornice = (k: Kit, w: number, d: number, y: number, z: number, color: string) => k.box(w + 0.5, 0.22, d + 0.5, color, 0, y, z, 'concrete').box(w + 0.3, 0.2, d + 0.3, color, 0, y - 0.2, z, 'concrete');

const neon = (k: Kit, points: Point[], color: string, radius = 0.035, glow = 1, segments = 60) => k.tube(points, radius, color, 'neon', glow, segments);

// The brown sign on a street, the skyline stands far behind.
const chicago: Model = (k, { park }) => {
	// x, height, width, z, colour.
	const towers: [number, number, number, number, string][] = [[-168, 128, 34, -330, '#8d8676'], [-128, 196, 40, -400, '#6f7a80'], [-92, 118, 40, -300, '#9a8b76'], [-60, 172, 34, -360, '#59646b'], [48, 206, 38, -410, '#7d858a'], [84, 146, 42, -310, '#8f7f6c'], [122, 236, 40, -430, '#525d66'], [160, 122, 46, -300, '#86796a'], [200, 170, 40, -380, '#6b777d'], [-206, 150, 40, -380, '#74807f'], [18, 112, 44, -270, '#8a7d6b'], [-22, 134, 36, -290, '#79828a'], [244, 120, 44, -340, '#8b8272']];
	for (const [x, h, w, z, c] of towers) {
		k.box(w, h, w * 0.9, c, x, 0, z, 'tower')
			.box(w * 0.7, h * 0.09, w * 0.6, c, x, h, z, 'tower')
			.box(w * 0.3, 6, w * 0.3, '#555', x, h * 1.09, z, 'concrete');
	}
	// The nine tubes of the tallest one.
	const tallX = -8, tallZ = -390;
	[[-1, -1, 250], [0, -1, 300], [1, -1, 210], [-1, 0, 300], [0, 0, 340], [1, 0, 300], [-1, 1, 210], [0, 1, 300], [1, 1, 250]].forEach(([a, b, h]) => k.box(18, h, 18, '#20262b', tallX + a * 18, 0, tallZ + b * 18, 'tower'));
	for (const a of [-7, 7]) k.cylinder(0.5, 1.4, 62, '#e8e6e0', tallX + a, 340, tallZ, 'plain');
	for (let i = -3; i < 6; i++) {
		const w = 9 + ((i * 7) % 4),
			h = 9 + ((i * i * 3) % 8);
		k.box(w, h, 10, ['#6b463a', '#85705a', '#5f554d', '#7c5344'][(i + 4) % 4], i * 12 - 10, 0, -34, 'brick').box(w + 0.4, 0.5, 10.4, '#b9ad97', i * 12 - 10, h, -34, 'concrete');
		for (let y = 3.6; y < h - 1; y += 3) for (let j = -1; j < 2; j++) windowIn(k, i * 12 - 10 + j * w * 0.3, y, -28.95, 1.1, 1.6, { glow: Math.floor(i + j + y) % 3 ? 0.2 : 1.2, bar: true });
		windowIn(k, i * 12 - 10, 0.7, -28.95, w * 0.7, 1.9, { panes: 4 });
	}
	k.box(150, 0.16, 4.2, '#a09a8d', 0, 0, 5.4, 'concrete').box(150, 0.18, 0.3, '#c3bdaf', 0, 0, 7.4, 'concrete');
	lampPost(k, -16, 5);
	lampPost(k, 20, 5);
	const x = 1.5;
	pole(k, x, 5, 5.4, 0.07, '#6d7270');
	k.box(2.1, 1.55, 0.06, '#4d2a14', x, 3.5, 5.1)
		.sign(
			2.06,
			1.5,
			(c, w, h) => {
				lettering(['HISTORIC', '', '', 'ROUTE'], { background: '#54300f', border: '#f3ead6', size: 0.8 })(c, w, h);
				drawShield(c, w / 2 - h * 0.245, h * 0.28, h * 0.0205, '#54300f', '#f3ead6');
			},
			[x, 4.28, 5.15],
			{ glow: 0.12 },
		)
		.box(1.6, 0.5, 0.06, '#4d2a14', x, 5.12, 5.1)
		.sign(1.56, 0.46, lettering(['BEGIN'], { background: '#54300f', border: '#f3ead6' }), [x, 5.37, 5.15], { glow: 0.12 });
	park(k, 'mustang', '#7b8a8f', onGround(12, 9.6, 0.03));
	bench(k, -5, 5);
	barrel(k, -7.4, 5, '#39443f');
};

// A brick house with a painted wall
const chenoa: Model = (k, { park, random }) => {
	k.box(15, 7.6, 11, '#8a4532', 0, 0, -6, 'brick');
	cornice(k, 15, 11, 7.6, -6, '#b7a88e');
	k.sign(
		12.6,
		5.6,
		(c, w, h) => {
			const g = c.createLinearGradient(0, 0, 0, h * 0.6);
			g.addColorStop(0, '#5d93ad');
			g.addColorStop(1, '#eadfb6');
			c.fillStyle = g;
			c.fillRect(0, 0, w, h);
			c.fillStyle = '#7b8a4c';
			c.beginPath();
			c.moveTo(0, h * 0.62);
			c.bezierCurveTo(w * 0.2, h * 0.48, w * 0.4, h * 0.62, w * 0.56, h * 0.55);
			c.bezierCurveTo(w * 0.75, h * 0.47, w * 0.9, h * 0.6, w, h * 0.52);
			c.lineTo(w, h);
			c.lineTo(0, h);
			c.fill();
			c.fillStyle = '#59693a';
			c.beginPath();
			c.moveTo(0, h * 0.8);
			c.quadraticCurveTo(w * 0.25, h * 0.62, w * 0.5, h * 0.78);
			c.lineTo(w * 0.5, h);
			c.lineTo(0, h);
			c.fill();
			c.fillStyle = '#4e4a48';
			c.beginPath();
			c.moveTo(w * 0.38, h);
			c.bezierCurveTo(w * 0.5, h * 0.8, w * 0.46, h * 0.66, w * 0.555, h * 0.555);
			c.lineTo(w * 0.57, h * 0.555);
			c.bezierCurveTo(w * 0.54, h * 0.68, w * 0.66, h * 0.8, w * 0.68, h);
			c.fill();
			c.strokeStyle = '#e8c65a';
			c.lineWidth = h * 0.012;
			c.setLineDash([h * 0.06, h * 0.05]);
			c.beginPath();
			c.moveTo(w * 0.53, h);
			c.bezierCurveTo(w * 0.58, h * 0.8, w * 0.51, h * 0.68, w * 0.562, h * 0.56);
			c.stroke();
			c.setLineDash([]);
			drawShield(c, w * 0.05, h * 0.09, h * 0.017);
			c.fillStyle = '#7c2218';
			c.font = bold(h * 0.26);
			c.textAlign = 'center';
			c.lineWidth = h * 0.03;
			c.strokeStyle = '#f1e6c6';
			c.strokeText('CHENOA', w * 0.74, h * 0.42);
			c.fillText('CHENOA', w * 0.74, h * 0.42);
			c.font = bold(h * 0.085);
			c.fillStyle = '#f1e6c6';
			c.fillText('ILLINOIS · HISTORIC ROUTE 66', w * 0.72, h * 0.92);
			weather(c, w, h, random);
		},
		[0, 4.2, -0.47],
		{ pixels: 2048 },
	);
	k.box(9, 6, 10, '#a5977f', 13, 0, -7, 'stucco').box(9.4, 0.4, 10.4, '#6f6557', 13, 6, -7, 'concrete');
	windowIn(k, 11.2, 1, -1.96, 2.8, 2, { panes: 3 });
	door(k, 14.6, -1.98);
	windowIn(k, 11, 3.9, -1.96, 1, 1.4, { bar: true });
	windowIn(k, 14.6, 3.9, -1.96, 1, 1.4, { bar: true });
	k.box(8.4, 0.1, 1.8, '#6b2d22', 13, 2.95 + 0.3, -1.2, 'metal');
	for (const [x, z] of [[-24, -34], [-17, -36], [-10, -37]])
		k.cylinder(3, 3, 17, '#a9aba6', x, 0, z, 'metal', { sides: 30 }).add(new ConeGeometry(3.15, 2, 30), '#94968f', [x, 18, z], { surface: 'metal', smooth: true });
	lampPost(k, -9.5, 2);
	park(k, 'pickup', '#4e6d78', onGround(-4.5, 3.4, 0.06));
	bench(k, 9.2, -1);
};

const barAndGrill: Model = (k, { park }) => {
	k.box(17, 4, 9, '#6d5545', 0, 0, -5, 'wood')
		.box(18.4, 0.3, 11.4, '#3a2d26', 0, 4, -4.4, 'metal')
		.extrude([[-9.2, 0], [9.2, 0], [9.2, 0.5], [0, 2.2], [-9.2, 0.5]], 0.3, '#5a4538', [0, 4.3, -0.4], 'wood');
	for (const x of [-8.6, -4.6, 4.6, 8.6]) k.box(0.2, 4, 0.2, '#4a382c', x, 0, 1, 'wood');
	k.box(18, 0.2, 3, '#7d6650', 0, 0, -0.1, 'wood');
	windowIn(k, -5.4, 1.1, -0.46, 3.4, 1.6, { panes: 4, glow: 1.4 });
	windowIn(k, 5.4, 1.1, -0.46, 3.4, 1.6, { panes: 4, glow: 1.4 });
	door(k, 0, -0.46, 1.3, 2.3, '#6d2a1c', 0.2);
	k.sign(1.5, 0.55, lettering(['OPEN'], { background: '#0b0a10', colors: ['#ff5a4c'], neon: true }), [-4.6, 2, -0.4], { glow: 1.3 }).sign(
		1.7,
		0.6,
		lettering(['COLD BEER'], { background: '#0b0a10', colors: ['#6fd8ff'], neon: true }),
		[5.9, 2, -0.4],
		{ glow: 1.3 },
	);
	neon(k, [[-9.1, 4.36, 1.32], [0, 4.36, 1.32], [9.1, 4.36, 1.32]], '#ff4b32');
	for (let i = 0; i < 19; i++) bulb(k, 0.05, '#ffc46b', [-9 + i, 3.85 - 0.12 * Math.abs(Math.sin(i * 1.57)), 1.3]);
	pole(k, -12.4, 3, 8.6, 0.14);
	pole(k, -8.8, 3, 8.6, 0.14);
	k.box(5.2, 3.3, 0.34, '#15161f', -10.6, 5.1, 3, 'steel').sign(
		5,
		3.1,
		(c, w, h) => {
			lettering(['ROUTE 66', 'BAR & GRILL'], { background: '#11121b', colors: ['#ffcf5a', '#ff5f47'], neon: true, border: '#58d5e8' })(c, w, h);
		},
		[-10.6, 6.75, 3.19],
		{ glow: 1.3 },
	);
	for (let i = 0; i < 9; i++) bulb(k, 0.07, '#ffd27a', [-13 + i * 0.6, 8.55, 3.1]);
	park(k, 'pickup', '#7a2f22', onGround(4, 5.4, 1.9));
	park(k, 'charger', '#38424a', onGround(10.4, 4.6, 1.75));
	barrel(k, 8.2, 0.9, '#7b4c32');
	bench(k, -3, 0.8);
};

const mule: Model = (k, { park, random }) => {
	k.box(14, 3.6, 9, '#8d6a47', 3, 0, -6, 'wood').extrude([[-8, 0], [8, 0], [0, 3.6]], 10.6, '#6a4c37', [3, 3.6, -11.6], 'wood');
	for (const s of [-1, 1]) k.box(9, 0.12, 11.4, '#4f4640', 3 + s * 4.02, 5.35, -6.2, 'metal', { rotation: [0, 0, -s * 0.422] });
	k.box(15, 0.14, 3, '#7f6147', 3, 0, 0.2, 'wood').box(15.4, 0.12, 3.4, '#5a4a40', 3, 3.1, 0.3, 'metal', { rotation: [0.1, 0, 0] });
	for (const x of [-4.2, -0.6, 6.6, 10.2]) k.box(0.2, 3.1, 0.2, '#5d4531', x, 0, 1.6, 'wood');
	windowIn(k, -1.4, 0.9, -1.46, 2.4, 1.5, { panes: 3 });
	windowIn(k, 7.2, 0.9, -1.46, 2.4, 1.5, { panes: 3 });
	door(k, 2.9, -1.46, 1.3, 2.3, '#5a7a6c', 0.1);
	k.box(8.8, 1.15, 0.12, '#e7d8ae', 3, 3.75, -0.7, 'wood').sign(8.6, 1.05, lettering(['MULE TRADING POST'], { colors: ['#5f2216'], background: '#e9dcb4' }), [3, 4.32, -0.62], { glow: 0.15 });
	for (const x of [-11.6, -7]) pole(k, x, 2.65, 8, 0.16, '#6b6f68');
	k.box(6.2, 4.6, 0.26, '#b8241c', -9.3, 3.7, 3, 'steel').sign(
		6,
		4.4,
		(c, w, h) => {
			c.fillStyle = '#e8c34c';
			c.fillRect(0, 0, w, h);
			c.fillStyle = '#a82319';
			c.fillRect(0, h * 0.72, w, h * 0.28);
			c.fillStyle = '#2b1c14';
			c.save();
			c.translate(w * 0.5, h * 0.4);
			c.scale(h * 0.0052, h * 0.0052);
			c.beginPath();
			c.moveTo(-58, 58);
			c.bezierCurveTo(-52, 14, -40, -2, -14, -20);
			c.lineTo(-26, -66);
			c.bezierCurveTo(-10, -62, -2, -44, 0, -28);
			c.lineTo(8, -72);
			c.bezierCurveTo(24, -58, 24, -38, 18, -22);
			c.bezierCurveTo(40, -8, 52, 16, 66, 28);
			c.bezierCurveTo(74, 40, 62, 52, 46, 48);
			c.bezierCurveTo(28, 44, 20, 34, 12, 32);
			c.bezierCurveTo(8, 44, 10, 52, 12, 58);
			c.fill();
			c.fillStyle = '#e8c34c';
			c.beginPath();
			c.arc(20, -2, 4, 0, 7);
			c.fill();
			c.restore();
			c.fillStyle = '#f6ecd0';
			c.font = bold(h * 0.2);
			c.textAlign = 'center';
			c.fillText('MULE · ROLLA, MO', w / 2, h * 0.92, w * 0.92);
			weather(c, w, h, random, 500);
		},
		[-9.3, 6, 3.15],
		{ glow: 0.25 },
	);
	park(k, 'pickup', '#8a8064', onGround(-3.2, 4.2, 0.2));
	barrel(k, 9.4, 0.4);
	barrel(k, 10.1, 0.6, '#a3482d');
	bench(k, 7.2, 0.3);
	k.cylinder(1.1, 1.1, 0.14, '#7a5a3d', -5.8, 0.8, 1, 'wood', { sides: 24 }).cylinder(0.1, 0.1, 0.8, '#4a3828', -5.8, 0, 1, 'wood');
};

// Main street with a mural
const galena: Model = (k, { park, random }) => {
	k.box(13, 8.4, 12, '#7d3a2a', -1, 0, -6.6, 'brick');
	k.box(13.6, 0.3, 12.6, '#a9977c', -1, 8.4, -6.6, 'concrete').box(13.3, 0.8, 0.4, '#6d3325', -1, 7.4, -0.5, 'brick');
	k.sign(
		10.8,
		5.4,
		(c, w, h) => {
			const g = c.createLinearGradient(0, 0, 0, h);
			g.addColorStop(0, '#d98b45');
			g.addColorStop(0.5, '#f1d69a');
			g.addColorStop(1, '#e8c786');
			c.fillStyle = g;
			c.fillRect(0, 0, w, h);
			c.fillStyle = '#fbeec6';
			c.beginPath();
			c.arc(w * 0.76, h * 0.42, h * 0.15, 0, 7);
			c.fill();
			c.fillStyle = '#7c6a4c';
			c.beginPath();
			c.moveTo(0, h * 0.62);
			c.lineTo(w * 0.16, h * 0.44);
			c.lineTo(w * 0.3, h * 0.58);
			c.lineTo(w * 0.46, h * 0.4);
			c.lineTo(w * 0.62, h * 0.6);
			c.lineTo(w * 0.84, h * 0.48);
			c.lineTo(w, h * 0.6);
			c.lineTo(w, h);
			c.lineTo(0, h);
			c.fill();
			c.fillStyle = '#4c4644';
			c.fillRect(0, h * 0.84, w, h * 0.16);
			c.save();
			c.translate(w * 0.3, h * 0.62);
			c.scale(h * 0.0052, h * 0.0052);
			c.fillStyle = '#1f6470';
			c.beginPath();
			c.moveTo(-4, 40);
			c.bezierCurveTo(-6, 16, 10, 14, 34, 12);
			c.bezierCurveTo(48, -10, 62, -12, 86, -12);
			c.bezierCurveTo(108, -12, 116, 2, 126, 14);
			c.bezierCurveTo(150, 14, 156, 24, 154, 42);
			c.fill();
			c.fillStyle = '#d9e7e4';
			c.beginPath();
			c.moveTo(46, 11);
			c.quadraticCurveTo(58, -6, 78, -6);
			c.lineTo(78, 11);
			c.fill();
			c.beginPath();
			c.moveTo(84, -6);
			c.quadraticCurveTo(104, -5, 114, 11);
			c.lineTo(84, 11);
			c.fill();
			for (const x of [30, 122]) {
				c.fillStyle = '#17130f';
				c.beginPath();
				c.arc(x, 42, 15, 0, 7);
				c.fill();
				c.fillStyle = '#ddd8cb';
				c.beginPath();
				c.arc(x, 42, 7, 0, 7);
				c.fill();
			}
			c.restore();
			c.font = bold(h * 0.27);
			c.textAlign = 'center';
			c.lineWidth = h * 0.03;
			c.strokeStyle = '#f7e8bf';
			c.fillStyle = '#7a1f14';
			c.strokeText('GALENA', w * 0.33, h * 0.3);
			c.fillText('GALENA', w * 0.33, h * 0.3);
			drawShield(c, w * 0.86, h * 0.05, h * 0.0105);
			weather(c, w, h, random, 1200);
		},
		[-1, 4.2, -0.56],
		{ pixels: 2048 },
	);
	const houses: [string, number, number][] = [['#94714f', 7.2, 8], ['#6c5b52', 8.6, 9], ['#8b4937', 6.8, 8]];
	for (const [i, [c, h, w]] of houses.entries()) {
		const x = 10 + i * 9;
		k.box(w, h, 12, c, x, 0, -7, 'brick').box(w + 0.4, 0.35, 12.4, '#b3a48b', x, h, -7, 'concrete');
		windowIn(k, x - 1.6, 0.8, -0.96, w * 0.4, 2, { panes: 2 });
		door(k, x + 2, -0.96, 1.1, 2.4, ['#31545a', '#5d2a20', '#3c4a33'][i]);
		for (const a of [-2, 0, 2]) windowIn(k, x + a, 4.4, -0.96, 1, 1.7, { bar: true, glow: 0.5 });
		k.box(w * 0.9, 0.08, 1.9, ['#a43d2b', '#3f6a5d', '#b48a3a'][i], x, 3.2, -0.2, 'metal', { rotation: [0.25, 0, 0] });
	}
	k.box(46, 0.16, 3.4, '#9b9486', 10, 0, 0.8, 'concrete');
	lampPost(k, 6, 2);
	lampPost(k, -9, 2);
	park(k, 'pickup', '#7d4b2c', onGround(-4.6, 4.4, 0.04));
	park(k, 'mustang', '#c9b68a', onGround(14, 4.5, 3.1));
};

const uDropInn: Model = (k, { park }) => {
	const c = '#cfae86',
		b = '#9a5b3c',
		g = '#4f8d7a',
		n = '#7dffb0';
	k.box(22, 4.4, 9, c, 4, 0, -7, 'stucco').box(22.5, 0.4, 9.5, b, 4, 4.4, -7, 'stucco').box(22.6, 0.16, 9.6, g, 4, 4.05, -7, 'stucco').box(22.1, 0.8, 9.1, b, 4, 0, -7, 'brick');
	k.box(4, 13, 4, c, -5, 0, -3.4, 'stucco')
		.box(3.2, 2.2, 3.2, c, -5, 13, -3.4, 'stucco')
		.box(2.3, 1.7, 2.3, c, -5, 15.2, -3.4, 'stucco')
		.cylinder(0.05, 0.75, 3.4, b, -5, 16.9, -3.4, 'stucco', { sides: 4 })
		.add(new SphereGeometry(0.28, 16, 12), '#ccc', [-5, 20.2, -3.4], { surface: 'chrome', smooth: true });
	for (const a of [-1.25, 0, 1.25]) k.box(0.55, 9.4, 0.16, b, -5 + a, 3.8, -1.36, 'stucco');
	for (const s of [-1, 1])
		neon(k, [[-5 + s * 1.95, 4, -1.3], [-5 + s * 1.95, 13, -1.3], [-5 + s * 1.55, 13.4, -1.7], [-5 + s * 1.55, 15, -1.7]], n, 0.04, 0.9);
	neon(k, [[-6.9, 13, -1.32], [-3.1, 13, -1.32]], '#ff7a5a', 0.04, 0.9, 4);
	neon(k, [[-7, 4.5, -2.2], [15.1, 4.5, -2.2]], n, 0.035, 0.8, 4);
	k.box(12, 0.55, 6.6, c, -5, 4, 1.8, 'stucco').box(12.2, 0.14, 6.8, g, -5, 4.5, 1.8, 'stucco');
	neon(k, [[-11.1, 4.25, 5.2], [1.1, 4.25, 5.2]], '#ff7a5a', 0.04, 1, 4);
	for (const x of [-10.4, 0.4]) k.box(0.9, 4, 0.9, c, x, 0, 4.4, 'stucco').box(1, 0.9, 1, b, x, 0, 4.4, 'brick');
	k.box(9, 0.18, 1.6, '#a49d8f', -5, 0, 3.4, 'concrete');
	pump(k, -6.6, 3.4, '#b3271d');
	pump(k, -3.4, 3.4, '#b3271d');
	for (let i = 0; i < 4; i++) windowIn(k, 1.6 + i * 3.7, 1.05, -2.46, 2.8, 2.1, { panes: 3, glow: 1.2 });
	door(k, -5, -1.36, 1.2, 2.4, '#2f5b4f');
	k.sign(7, 1.1, lettering(['U-DROP INN CAFÉ'], { colors: ['#ff6a4d'], neon: true }), [7, 5.4, -2.3], { glow: 1 }).sign(3, 0.8, lettering(['CONOCO'], { background: '#a3221a', colors: ['#fff3dc'] }), [-5, 12.2, -1.24], {
		glow: 0.8,
	});
	park(k, 'cadillac', '#6fa3a0', onGround(7.4, 2.6, 0.06));
	barrel(k, 1.7, -1.7, '#8f3a2a');
	lampPost(k, 13.6, 4);
};

const cadillacRanch: Model = (k, { park }) => {
	['#a33a26', '#2d6a78', '#c29a2e', '#5d3f86', '#3f7a45', '#c05a20', '#a8456c', '#2f5490', '#8d8d86', '#b0392c'].forEach((c, i) => {
		const m = new Matrix4().compose(new Vector3(-14.5 + i * 3.2, 1.05, -3 - i * 0.55), new Quaternion().setFromEuler(new Euler(0, -Math.PI / 2 - 0.42, -2.08, 'YXZ')), new Vector3(1, 1, 1));
		park(k, 'cadillac', c, m, 'graffiti');
	});
	for (const [x, z] of [[-9, 2.4], [-3.3, 0.2], [6, -1.2], [11, 1]])
		k.cylinder(0.035, 0.035, 0.2, ['#c33', '#39c', '#dd3', '#ddd'][Math.floor(x + 20) % 4], x, 0.035, z, 'steel', { sides: 12, rotation: [0, 0, Math.PI / 2] });
	for (let i = 0; i < 14; i++) k.box(0.1, 1.25, 0.1, '#6d5b47', -42 + i * 6.4, 0, -40, 'wood');
};

const blueSwallow: Model = (k, { park }) => {
	const c = '#c98f80';
	k.box(27, 3.3, 7, c, 5, 0, -9, 'stucco').box(27.8, 0.35, 8.4, '#8c4a42', 5, 3.3, -8.6, 'tile').box(8, 3.9, 7, c, -9.5, 0, -6.5, 'stucco').box(8.8, 0.35, 7.8, '#8c4a42', -9.5, 3.9, -6.5, 'tile');
	for (let i = 0; i < 5; i++) {
		const x = -5 + i * 5.3;
		door(k, x, -5.46, 1, 2.1, '#2f6f8c');
		windowIn(k, x + 1.5, 1, -5.46, 1.2, 1.2, { glow: [1.5, 0.1, 1.5, 1.2, 0.1][i], bar: true });
		k.box(1.9, 2.4, 0.08, '#8a5f56', x + 3.3, 0, -5.46, 'wood')
			.add(new SphereGeometry(0.12, 10, 8), '#ffd9a0', [x + 0.75, 2.45, -5.3], { surface: 'neon', smooth: true, glow: 1 })
			.box(1, 0.06, 1, '#6b5a4c', x + 0.1, 0, -4.8, 'concrete');
		k.sign(0.3, 0.3, lettering([String(i + 1)], { colors: ['#fff4d8'] }), [x, 1.95, -5.33], { glow: 0.5 });
	}
	windowIn(k, -10.6, 1, -2.96, 2.8, 1.6, { panes: 3, glow: 1.6 });
	door(k, -7.4, -2.96, 1.1, 2.2, '#2f6f8c');
	neon(k, [[-13.7, 4.05, -2.5], [-5.3, 4.05, -2.5]], '#ff3f7f', 0.045, 1.2, 4);
	neon(k, [[-5, 3.45, -4.35], [18.8, 3.45, -4.35]], '#ff3f7f', 0.045, 1.2, 4);
	neon(k, [[-5, 3.25, -4.35], [18.8, 3.25, -4.35]], '#35b4ff', 0.035, 1.2, 4);
	neon(k, [[-13.7, 3.85, -2.5], [-5.3, 3.85, -2.5]], '#35b4ff', 0.035, 1.2, 4);
	for (const x of [-3.7, 0.7]) pole(k, x, 2.6, 7.2, 0.12, '#8f9aa0');
	k.box(5.6, 3.3, 0.36, '#1b2350', -1.5, 4, 2.6, 'steel')
		.sign(
			5.4,
			3.1,
			(c, w, h) => {
				c.fillStyle = '#131a40';
				c.fillRect(0, 0, w, h);
				c.shadowBlur = h * 0.05;
				c.lineJoin = 'round';
				c.textAlign = 'center';
				c.shadowColor = '#3fb4ff';
				c.fillStyle = '#bfe6ff';
				c.font = `italic 700 ${h * 0.25}px Georgia, serif`;
				c.fillText('Blue Swallow', w / 2, h * 0.36, w * 0.88);
				c.shadowColor = '#ff4d8d';
				c.fillStyle = '#ffc2d8';
				c.font = bold(h * 0.36);
				c.fillText('MOTEL', w / 2, h * 0.74);
				c.shadowColor = '#ffb13f';
				c.fillStyle = '#ffe2a8';
				c.font = bold(h * 0.115);
				c.fillText('100% REFRIGERATED AIR', w / 2, h * 0.92);
				c.shadowBlur = 0;
			},
			[-1.5, 5.65, 2.79],
			{ glow: 1.25 },
		)
		.sign(
			5.8,
			3.4,
			(c, w, h) => {
				const s = h / 100;
				c.translate(w * 0.5, h * 0.56);
				c.scale(s, s);
				const p = new Path2D('M-74 20C-52 6-34 2-18 2C-6-22 18-40 58-42C40-30 28-14 24 2C40 4 54 0 74-10C62 10 44 22 18 24C2 34-18 32-30 24C-44 26-58 26-74 20Z');
				c.shadowColor = '#39b0ff';
				c.shadowBlur = 26;
				c.fillStyle = '#1d4fa8';
				c.fill(p);
				c.lineWidth = 3.4;
				c.strokeStyle = '#d4f0ff';
				c.stroke(p);
				c.beginPath();
				c.moveTo(-18, 2);
				c.bezierCurveTo(0, 6, 14, 6, 24, 2);
				c.stroke();
			},
			[-1.5, 8.9, 2.7],
			{ glow: 1.4 },
		)
		.box(2.6, 0.62, 0.2, '#1b2350', -1.5, 3.1, 2.6, 'steel')
		.sign(2.5, 0.54, lettering(['VACANCY'], { background: '#131a40', colors: ['#ff6a4d'], neon: true }), [-1.5, 3.4, 2.72], { glow: 1.25 });
	park(k, 'cadillac', '#7e9db0', onGround(6.2, -0.6, 1.4));
	park(k, 'mustang', '#b39a55', onGround(11.6, -0.8, 1.35));
	for (const x of [-12.8, -6]) k.cylinder(0.35, 0.28, 0.5, '#8d5a42', x, 0, -2.2, 'stucco');
};

// Adobe under red cliffs
const gallup: Model = (k, { park }) => {
	const a = '#b98a62';
	const adobe = (w: number, h: number, d: number, x: number, z: number) => {
		k.box(w, h, d, a, x, 0, z, 'stucco').box(w + 0.1, 0.3, d + 0.1, '#a97a55', x, h, z, 'stucco');
		for (let i = 0; i < w / 1.3 - 0.5; i++) k.cylinder(0.09, 0.1, 0.8, '#5b3d29', x - w / 2 + 0.8 + i * 1.3, h - 0.95, z + d / 2 + 0.2, 'wood', { sides: 10, rotation: [Math.PI / 2, 0, 0] });
	};
	adobe(17, 4, 9, 0, -7);
	adobe(7, 5.6, 7, -2, -4.6);
	adobe(6, 3.4, 7, 11, -6.5);
	k.box(7.6, 0.24, 3, '#7a573b', -2, 2.95, 0.2, 'wood');
	for (const x of [-5.3, 1.3]) k.cylinder(0.16, 0.18, 2.95, '#6a4830', x, 0, 1.4, 'wood');
	door(k, -2, -1.06, 1.5, 2.3, '#2f7280');
	windowIn(k, -7.6, 1.1, -2.46, 1.6, 1.5, { panes: 2, frame: '#2f7280' });
	windowIn(k, 4.6, 1.1, -2.46, 1.6, 1.5, { panes: 2, frame: '#2f7280' });
	windowIn(k, 7, 1.1, -2.46, 1.2, 1.5, { panes: 2, frame: '#2f7280' });
	windowIn(k, 11, 1.1, -2.96, 2, 1.4, { panes: 3, frame: '#2f7280' });
	k.sign(5.6, 1, lettering(['GALLUP · VISITOR CENTER'], { colors: ['#5b2413'] }), [-2, 4.2, -1.03], { glow: 0.1 });
	pole(k, -10.4, 1.6, 9.4, 0.06, '#c9c9c4');
	k.sign(
		2.9,
		1.8,
		(c, w, h) => {
			c.fillStyle = '#eeb422';
			c.fillRect(0, 0, w, h);
			c.strokeStyle = '#b3201a';
			c.lineWidth = h * 0.036;
			c.beginPath();
			c.arc(w / 2, h / 2, h * 0.13, 0, 7);
			c.stroke();
			for (const [a, b] of [[0, 1], [1, 0], [0, -1], [-1, 0]])
				for (const o of [-1.5, -0.5, 0.5, 1.5]) {
					const l = Math.abs(o) > 1 ? 0.28 : 0.36;
					c.beginPath();
					c.moveTo(w / 2 + a * h * 0.13 + b * o * h * 0.055, h / 2 + b * h * 0.13 + a * o * h * 0.055);
					c.lineTo(w / 2 + a * h * l + b * o * h * 0.055, h / 2 + b * h * l + a * o * h * 0.055);
					c.stroke();
				}
		},
		[-8.9, 8.4, 1.6],
		{ turn: 0.12 },
	);
	for (const [x, z, s] of [[-13, -4, 1], [6.8, 0.2, 0.8], [8.3, 0.6, 0.6]])
		k.add(new IcosahedronGeometry(s, 3), '#a4643f', [x, s * 0.35, z], { surface: 'rock', smooth: true });
	park(k, 'pickup', '#a8a294', onGround(6.2, 3.4, 0.2));
	bench(k, 1.4, -0.2);
};

const seligman: Model = (k, { park }) => {
	k.box(14, 4.4, 10, '#9d3b2b', 0, 0, -6, 'wood')
		.box(14.4, 2.4, 0.3, '#dfcfa6', 0, 4.2, -0.9, 'wood')
		.box(14.8, 0.2, 0.5, '#6b2a1e', 0, 6.6, -0.9, 'wood')
		.sign(13.6, 2.1, lettering(['HISTORIC SELIGMAN SUNDRIES'], { colors: ['#8a2116'], size: 0.8, family: 'Georgia, serif' }), [0, 5.55, -0.72], { glow: 0.15 });
	for (let i = 0; i < 15; i++) k.box(0.97, 0.05, 2.4, i % 2 ? '#e9e0cd' : '#a3271c', -6.8 + i * 0.97, 3.15, 0.25, 'plain', { rotation: [0.32, 0, 0] });
	for (const x of [-6.8, 6.8]) k.cylinder(0.05, 0.05, 2.8, '#ddd', x, 0, 1.3, 'steel');
	windowIn(k, -4.2, 0.7, -0.96, 4, 1.9, { panes: 3 });
	windowIn(k, 4.2, 0.7, -0.96, 4, 1.9, { panes: 3 });
	door(k, 0, -0.96, 1.5, 2.4, '#2e6470');
	k.box(16, 0.16, 3.6, '#8f8069', 0, 0, 0.8, 'wood').sign(1.4, 0.5, lettering(['OPEN'], { background: '#121212', colors: ['#ff5a4c'], neon: true }), [-5, 2, -0.88], { glow: 0.8 });
	pole(k, 9.6, 1.4, 5.2, 0.07);
	k.sign(2, 2.1, (c, w) => drawShield(c, w * 0.02, 0, w / 24.5), [9.6, 4.7, 1.5], { glow: 0.15 });
	pump(k, 8, 0.6, '#a3271c');
	barrel(k, -7.7, 0.4);
	barrel(k, -7.2, 1.1, '#a8762f');
	bench(k, -2.6, 0.3);
	k.box(8, 3.4, 7, '#8b8372', 14.5, 0, -7, 'metal');
	door(k, 13, -3.46);
	park(k, 'cadillac', '#93434b', onGround(-3.4, 4.9, 0.05));
	park(k, 'mustang', '#3e6b57', onGround(6.6, 5, 3.1));
};

// An entrance in a rock
const caverns: Model = (k, { park }) => {
	const rock = (r: number, sx: number, sy: number, sz: number, x: number, y: number, z: number, c = '#8d6a4e') => {
		const g = new IcosahedronGeometry(r, 24),
			p = g.attributes.position;
		for (let i = 0; i < p.count; i++) {
			const v = new Vector3().fromBufferAttribute(p, i),
				n = Math.sin(v.x * 0.9 + x) * Math.cos(v.z * 1.1 + z) * 0.1 + Math.sin(v.y * 1.9 + v.x * 1.3) * 0.06 + Math.sin(v.z * 2.7 + v.y * 2.1 + v.x * 1.7) * 0.035;
			v.multiplyScalar(1 + n);
			p.setXYZ(i, v.x * sx, v.y * sy, v.z * sz);
		}
		g.computeVertexNormals();
		k.add(g, c, [x, y, z], { surface: 'rock', smooth: true });
	};
	rock(9, 1.35, 0.72, 0.8, 6, 0, -13);
	rock(6, 1.2, 0.8, 0.8, -6, -0.6, -13, '#80604a');
	rock(6.5, 1.2, 0.7, 0.8, 18, -0.5, -14, '#94704f');
	rock(1.4, 1.2, 0.7, 1, -2.2, 0, -4.4);
	rock(1, 1.2, 0.8, 1, 11.4, 0, -4);
	k.box(5.4, 4.1, 3, '#050403', 5, 0, -5.2, 'rubber');
	for (const x of [2.2, 7.8]) k.box(0.5, 4.2, 0.6, '#5b4330', x, 0, -3.5, 'wood');
	k.box(6.8, 0.55, 0.7, '#5b4330', 5, 4.1, -3.5, 'wood');
	k.box(3.2, 0.06, 0.06, '#ffbf6b', 5, 3.4, -3.66, 'neon', { glow: 0.7 });
	for (const x of [3.2, 6.8]) bulb(k, 0.14, '#ffd08a', [x, 2.9, -3.55]);
	k.sign(6.2, 0.8, lettering(['GRAND CANYON CAVERNS'], { colors: ['#f0dfb6'], background: '#5b3420' }), [5, 5.1, -3.1], { glow: 0.3 });
	for (let i = 0; i < 6; i++) for (const s of [-1, 1]) k.box(0.1, 1, 0.1, '#6b4e37', 5 + s * 2.5, 0, -4 + i * 1.3, 'wood');
	for (const s of [-1, 1]) k.box(0.07, 0.09, 6.6, '#7a5b40', 5 + s * 2.5, 0.95, -0.8, 'wood');
	k.box(9, 3.2, 6, '#b7a07c', -11.5, 0, -6, 'stucco').box(10, 0.3, 7.4, '#5d4636', -11.5, 3.2, -5.6, 'wood');
	windowIn(k, -13.4, 1, -2.96, 2.4, 1.4, { panes: 3 });
	door(k, -10, -2.96);
	pole(k, -7.2, 2.6, 6.4, 0.13);
	pole(k, -3.4, 2.6, 6.4, 0.13);
	k.box(5.6, 2.7, 0.28, '#2e5d63', -5.3, 3.9, 2.6, 'steel').sign(
		5.4,
		2.5,
		lettering(['CAVERNS INN', '210 FEET UNDERGROUND'], { background: '#27545a', border: '#efd9a0', colors: ['#f7e2ac', '#efb45c'] }),
		[-5.3, 5.25, 2.76],
		{ glow: 0.5 },
	);
	park(k, 'pickup', '#5f7a86', onGround(12, 1.2, 2.7));
};

const ludlow: Model = (k, { park }) => {
	k.box(14, 3.6, 9, '#cfc4a8', 0, 0, -6, 'stucco').box(16, 0.28, 12, '#8e3b2b', 0, 3.6, -5.2, 'metal').box(14.1, 0.8, 9.1, '#8b7a63', 0, 0, -6, 'brick');
	for (const x of [-7.4, 7.4]) k.cylinder(0.08, 0.08, 3.6, '#ddd', x, 0, 0.5, 'steel');
	windowIn(k, -4, 1.05, -1.46, 4, 1.8, { panes: 4 });
	windowIn(k, 4.4, 1.05, -1.46, 3.4, 1.8, { panes: 3 });
	door(k, 1.2, -1.46, 1.2, 2.3, '#8e3b2b');
	k.sign(4.4, 0.8, lettering(['LUDLOW CAFE'], { colors: ['#8e2a1c'] }), [-3.6, 3.2, -1.4]);
	pole(k, 9.6, 2, 8, 0.15);
	pole(k, 11.8, 2, 8, 0.15);
	k.box(4.6, 1.5, 0.3, '#a92e20', 10.7, 6.3, 2, 'steel')
		.sign(4.4, 1.35, lettering(['LUDLOW'], { background: '#a32a1c', colors: ['#fff0cf'] }), [10.7, 7.05, 2.17], { glow: 0.4 })
		.box(3.6, 1.3, 0.3, '#e0b23c', 10.7, 4.8, 2, 'steel')
		.sign(3.4, 1.15, lettering(['CAFÉ'], { background: '#e0b23c', colors: ['#6b1d12'] }), [10.7, 5.45, 2.17], { glow: 0.3 })
		.extrude([[-1.5, 0.4], [0.9, 0.4], [0.9, 0.9], [2, 0], [0.9, -0.9], [0.9, -0.4], [-1.5, -0.4]], 0.16, '#e0b23c', [10.7, 3.7, 1.94], 'steel');
	pump(k, -9.4, 1.4, '#7c8a86');
	barrel(k, -7.7, -0.4, '#7b5a43');
	k.box(6, 2.8, 4, '#8a8072', -14, 0, -9, 'metal');
	park(k, 'cadillac', '#d0c4a4', onGround(3.2, 2.8, 0.1));
	bench(k, -1, -0.6);
	for (const x of [5.8, 6.7]) k.box(0.75, 1.5, 0.7, x > 6 ? '#a32a1c' : '#2d5f86', x, 0, -1, 'steel');
};

// The rounded front of a streamlined diesel with a step under the windshield.
function locomotiveNose() {
	const sections = 26, ring = 25, positions: number[] = [], index: number[] = [];
	for (let i = 0; i <= sections; i++) {
		const t = i / sections, narrow = Math.sqrt(1 - t * t), top = 3.1 * (t < 0.42 ? 1 : 1 - 0.34 * Math.min(1, (t - 0.42) / 0.16));
		for (let j = 0; j < ring; j++) {
			const a = j / (ring - 1) * Math.PI, y = Math.sin(a), z = -Math.cos(a);
			positions.push(1.4 - t * 4.4, 1 + Math.pow(Math.max(0, y), 0.6) * top * Math.pow(narrow, 0.35), 0.1 + Math.sign(z) * Math.pow(Math.abs(z), 0.55) * 1.52 * Math.pow(narrow, 0.45));
			if (i < sections && j < ring - 1) {
				const p = i * ring + j;
				index.push(p, p + ring, p + 1, p + 1, p + ring, p + ring + 1);
			}
		}
	}
	const geometry = new BufferGeometry();
	geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
	geometry.setIndex(index);
	geometry.computeVertexNormals();
	return geometry;
}

// Casa del Desierto
const barstow: Model = (k) => {
	const w = '#b98d6d',
		r = '#8d4630',
		X = -1;
	k.box(34, 7.6, 8, w, X, 0, -12, 'brick').box(34.6, 0.4, 8.6, '#cdb796', X, 7.6, -12, 'concrete').box(34.2, 0.3, 8.2, '#cdb796', X, 3.9, -12, 'concrete');
	k.extrude([[-5, 0], [5, 0], [0, 2.3]], 35.2, r, [X - 17.6, 8, -12], 'tile', { rotation: [0, Math.PI / 2, 0] });
	for (const x of [X - 11, X + 11]) {
		k.box(6.6, 10.4, 6.6, w, x, 0, -10.6, 'brick')
			.box(7.2, 0.4, 7.2, '#cdb796', x, 10.4, -10.6, 'concrete')
			.cylinder(0.05, 5.2, 2.3, r, x, 10.8, -10.6, 'tile', { sides: 4, rotation: [0, Math.PI / 4, 0] });
		for (const a of [-1.5, 0, 1.5]) windowIn(k, x + a, 7.3, -7.26, 0.8, 1.7, { bar: true, glow: 0.5 });
	}
	const arch = (x: number, y: number, z: number, w2: number, h: number) => {
		k.box(w2, h, 0.3, '#0d0a08', x, y, z, 'glass', { glow: 0.7 })
			.add(new CircleGeometry(w2 / 2, 24, 0, Math.PI), '#0d0a08', [x, y + h, z + 0.15], { surface: 'glass', smooth: true, glow: 0.7 })
			.add(new TorusGeometry(w2 / 2 + 0.12, 0.13, 8, 28, Math.PI), '#cdb796', [x, y + h, z + 0.14], { surface: 'concrete', smooth: true });
		for (const s of [-1, 1]) k.cylinder(0.15, 0.17, h, '#cdb796', x + s * (w2 / 2 + 0.16), y, z + 0.16, 'concrete');
	};
	for (let i = -7; i < 8; i++) {
		const x = X + i * 2.25,
			t = Math.abs(Math.abs(x - X) - 11) < 3.4;
		arch(x, 0.3, t ? -7.3 : -7.98, 1.5, 2.2);
		if (!t) windowIn(k, x, 4.9, -7.96, 0.9, 1.6, { bar: true, glow: 0.6 });
	}
	k.sign(5.4, 0.7, lettering(['BARSTOW'], { background: '#3a241a', colors: ['#efdcb2'] }), [X, 4.42, -7.7], { glow: 0.2 });
	k.box(60, 0.5, 4.4, '#9a9080', 0, 0, -4.8, 'concrete').box(80, 0.22, 3.6, '#776a5c', 0, 0, 0.1, 'rock');
	for (let i = 0; i < 90; i++) k.box(0.24, 0.14, 2.5, '#4c3d31', -40 + i * 0.9, 0.2, 0.1, 'wood');
	for (const z of [-0.62, 0.82]) k.box(80, 0.15, 0.08, '#9b8f86', 0, 0.33, z, 'chrome');
	const silver = '#b9bcbd',
		red = '#a3231a',
		profile: [number, number][] = [[-1.45, 0.9], [-1.52, 1.4], [-1.52, 3], [-1.2, 3.75], [-0.5, 4.1], [0.5, 4.1], [1.2, 3.75], [1.52, 3], [1.52, 1.4], [1.45, 0.9]],
		coach = (x: number, length: number, c: string) => k.extrude(profile, length, c, [x, 0.1, 0.1], c === silver ? 'steel' : 'plain', { rotation: [0, Math.PI / 2, 0] });
	coach(14.6, 20, silver);
	coach(1.4, 12.8, silver);
	k.box(12.7, 0.7, 3.1, red, 7.8, 1.6, 0.1).box(19.8, 0.5, 3.1, red, 24.6, 1.7, 0.1);
	for (let i = 0; i < 9; i++) k.box(1.4, 0.8, 3.12, '#12181c', 16.4 + i * 2.1, 2.45, 0.1, 'glass', { glow: 1 });
	for (const x of [8.2, 10.4, 12.2]) k.add(new CylinderGeometry(0.32, 0.32, 3.14, 20), '#12181c', [x, 2.9, 0.1], { surface: 'glass', smooth: true, glow: 0.8, rotation: [Math.PI / 2, 0, 0] });
	k.add(locomotiveNose(), red, [0, 0, 0], { smooth: true })
		.box(0.08, 0.95, 2.3, '#10161a', -0.93, 3.02, 0.1, 'glass', { glow: 0.3, rotation: [0, 0, -0.78] })
		.add(new CylinderGeometry(0.24, 0.24, 0.3, 20), '#fff2cf', [-2.55, 2.3, 0.1], { surface: 'neon', smooth: true, glow: 1, rotation: [0, 0, Math.PI / 2] })
		.box(15, 0.7, 2.3, '#17130f', 6.4, 0.35, 0.1, 'rubber')
		.box(18, 0.7, 2.3, '#17130f', 24.6, 0.35, 0.1, 'rubber');
	for (const x of [-15.5, 12]) lampPost(k, x, -3.6);
};

const santaMonica: Model = (k) => {
	const w = '#7c5b42';
	k.box(16, 0.5, 78, w, 9, 1.8, -42, 'wood');
	for (let i = 0; i < 14; i++) for (const x of [1.6, 6.6, 11.6, 16.4]) k.cylinder(0.24, 0.28, 11, '#4f3d2f', x, -9, -4 - i * 5.7, 'wood', { sides: 10 });
	for (const x of [1.1, 16.9]) {
		for (let i = 0; i < 40; i++) k.box(0.1, 1.1, 0.1, '#d8d2c4', x, 2.3, -3.4 - i * 1.98, 'wood');
		k.box(0.12, 0.1, 78, '#d8d2c4', x, 3.4, -42, 'wood').box(0.06, 0.06, 78, '#d8d2c4', x, 2.9, -42, 'wood');
	}
	k.box(12, 0.3, 9, w, 9, 1, 0, 'wood', { rotation: [0.17, 0, 0] });
	for (const x of [1.6, 16.4]) k.cylinder(0.17, 0.2, 8.4, '#27506a', x, 0.8, 1.6, 'steel');
	k.sign(
		16.4,
		4.6,
		(c, w2, h) => {
			c.lineWidth = h * 0.05;
			const p = new Path2D();
			p.moveTo(w2 * 0.015, h * 0.97);
			p.quadraticCurveTo(w2 * 0.5, -h * 0.42, w2 * 0.985, h * 0.97);
			p.lineTo(w2 * 0.985, h * 0.97);
			p.quadraticCurveTo(w2 * 0.5, h * 0.72, w2 * 0.015, h * 0.97);
			c.fillStyle = '#1f4e74';
			c.fill(p);
			c.strokeStyle = '#f4e9cf';
			c.stroke(p);
			c.textAlign = 'center';
			c.shadowColor = '#ffb46b';
			c.shadowBlur = h * 0.04;
			c.fillStyle = '#fff1d2';
			c.font = bold(h * 0.25);
			c.fillText('SANTA MONICA', w2 / 2, h * 0.53);
			c.font = bold(h * 0.13);
			c.fillText('★  ROUTE 66 · END OF THE TRAIL  ★', w2 / 2, h * 0.72);
		},
		[9, 8.2, 1.7],
		{ glow: 0.9, pixels: 2048 },
	);
	const hut = (x: number, z: number, wd: number, d: number, h: number, c: string, r: string) => {
		k.box(wd, h, d, c, x, 2.3, z, 'wood').cylinder(0.1, wd * 0.78, 1.8, r, x, 2.3 + h, z, 'tile', { sides: 4, rotation: [0, Math.PI / 4, 0] });
		windowIn(k, x, 3.2, z + d / 2 + 0.03, wd * 0.7, 1.3, { panes: 3, glow: 1.4 });
	};
	hut(13.2, -14, 5, 6, 3.2, '#c9b48e', '#7f3b2c');
	hut(5, -26, 5, 6, 3.4, '#79979b', '#a88546');
	hut(13.4, -34, 5, 8, 3.6, '#b3664d', '#5c4a3d');
	for (let i = 0; i < 9; i++)
		for (const x of [1.1, 16.9])
			bulb(k.cylinder(0.05, 0.06, 3.6, '#36423f', x, 2.3, -6 - i * 8.4, 'steel', { sides: 8 }), 0.2, '#ffd9a0', [x, 6, -6 - i * 8.4]);
	for (const s of [-1, 1])
		for (const z of [-46.2, -49.8])
			k.tube([[9 + s * 5.4, 2.3, z], [9, 14.6, -48]], 0.2, '#ddd8cc', 'steel', 0, 4);
};

export const STOP_MODELS: Model[] = [chicago, chenoa, barAndGrill, mule, galena, uDropInn, cadillacRanch, blueSwallow, gallup, seligman, caverns, ludlow, barstow, santaMonica];

export const FERRIS_WHEEL = { radius: 10.5, cabins: 20, at: [9, 14.6, -48] as Point };

export function ferrisWheel() {
	const k = new Kit(), r = FERRIS_WHEEL.radius, steel = { surface: 'steel', smooth: true } as const, light = { surface: 'neon', smooth: true, glow: 1 } as const;
	for (const z of [-1.1, 1.1]) {
		k.add(new TorusGeometry(r, 0.13, 8, 90), '#e6e1d4', [0, 0, z], steel).add(new TorusGeometry(r * 0.82, 0.07, 8, 80), '#e6e1d4', [0, 0, z], steel);
		k.add(new TorusGeometry(r + 0.16, 0.05, 6, 90), '#ff5a3c', [0, 0, z * 1.12], light).add(new TorusGeometry(r * 0.5, 0.04, 6, 60), '#ffc14a', [0, 0, z * 1.12], light);
		for (let i = 0; i < 20; i++) {
			const rotation: Point = [0, 0, i / 20 * 2 * Math.PI];
			k.add(new CylinderGeometry(0.05, 0.05, r, 6).translate(0, r / 2, 0), '#e6e1d4', [0, 0, z], { ...steel, rotation });
			if (i % 2) k.add(new CylinderGeometry(0.03, 0.03, r * 0.94, 6).translate(0, r / 2, 0), ['#ff5a3c', '#ffc14a', '#4fb7ff'][i % 3], [0, 0, z * 1.13], { ...light, rotation });
		}
	}
	return k.add(new CylinderGeometry(0.5, 0.5, 3, 20), '#b0aca2', [0, 0, 0], { ...steel, rotation: [Math.PI / 2, 0, 0] });
}

export function wheelCabin(color: string) {
	const k = new Kit().cylinder(0.85, 0.7, 1, color, 0, -1.5, 0).cylinder(0.05, 1, 0.5, color, 0, 0.4, 0);
	for (let i = 0; i < 4; i++) k.cylinder(0.03, 0.03, 1, '#ddd', Math.cos(i * Math.PI / 2) * 0.75, -0.5, Math.sin(i * Math.PI / 2) * 0.75, 'steel', { sides: 6 });
	return k;
}
