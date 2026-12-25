import type { Draw } from './Kit';
import type { Random } from './math';

const FONT = 'Rajdhani, "Arial Narrow", sans-serif';
export const bold = (size: number, family = FONT) => `700 ${size}px ${family}`;

type Look = { background?: string; border?: string; colors?: string[]; family?: string; size?: number; neon?: boolean };

// Lines of a sign over each other, each as big as fits.
export const lettering = (lines: string[], { background, border, colors = ['#fff'], family, size = 0.72, neon = false }: Look = {}): Draw => (c, w, h) => {
	if (background) {
		c.fillStyle = background;
		c.fillRect(0, 0, w, h);
	}
	if (border) {
		c.strokeStyle = border;
		c.lineWidth = h * 0.035;
		c.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12);
	}
	c.textAlign = 'center';
	c.textBaseline = 'middle';
	const margin = border ? 0.1 : 0.02, line = h * (1 - 2 * margin) / lines.length;
	lines.forEach((text, i) => {
		c.font = bold(line * size, family);
		const width = c.measureText(text).width;
		if (width > w * 0.84) c.font = bold(line * size * w * 0.84 / width, family);
		c.fillStyle = colors[i % colors.length];
		if (neon) {
			c.shadowColor = colors[i % colors.length];
			c.shadowBlur = h * 0.03;
		}
		c.fillText(text, w / 2, h * margin + line * (i + 0.54));
	});
	c.shadowBlur = 0;
};

const SHIELD = 'M12 1.5c-2 1.6-4.4 2-7 1.2L2 6.2c1.6 3 .2 5-.3 7.8C1 19 6 21.5 12 24.5c6-3 11-5.5 10.3-10.5-.5-2.8-1.9-4.8-.3-7.8l-3-3.5c-2.6.8-5 .4-7-1.2z';

// The road shield, 24 wide at the scale of 1.
export function drawShield(c: CanvasRenderingContext2D, x: number, y: number, scale: number, fill = '#f2efe6', ink = '#1b1816') {
	c.save();
	c.translate(x, y);
	c.scale(scale, scale);
	const outline = new Path2D(SHIELD);
	c.fillStyle = fill;
	c.fill(outline);
	c.strokeStyle = ink;
	c.lineWidth = 1.1;
	c.stroke(outline);
	c.fillStyle = ink;
	c.textAlign = 'center';
	c.textBaseline = 'alphabetic';
	c.font = bold(4.3);
	c.fillText('ROUTE', 12, 8.8);
	c.font = bold(12.5);
	c.fillText('66', 12, 19);
	c.restore();
}

// Old paint: small holes in what is drawn.
export function weather(c: CanvasRenderingContext2D, w: number, h: number, random: Random, holes = 900) {
	c.globalCompositeOperation = 'destination-out';
	for (let i = 0; i < holes; i++) {
		c.globalAlpha = random() * 0.3;
		c.beginPath();
		c.ellipse(random() * w, random() * h, random() * h * 0.02 + 1, random() * h * 0.006 + 1, random() * 3, 0, 2 * Math.PI);
		c.fill();
	}
	c.globalAlpha = 1;
	c.globalCompositeOperation = 'source-over';
}

export function drawPath(c: CanvasRenderingContext2D, color: string, path: string) {
	c.fillStyle = color;
	c.fill(new Path2D(path));
}
