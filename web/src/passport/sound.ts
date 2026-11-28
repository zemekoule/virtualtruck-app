let context: AudioContext | undefined;

function audio() {
	context ??= new AudioContext();
	if (context.state === 'suspended') void context.resume();
	return context;
}

function noise(seconds: number, from: number, to: number, volume: number) {
	const ctx = audio();
	const now = ctx.currentTime;
	const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
	const data = buffer.getChannelData(0);
	for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.sin(i / data.length * Math.PI);
	const source = ctx.createBufferSource();
	source.buffer = buffer;
	const filter = ctx.createBiquadFilter();
	filter.type = 'bandpass';
	filter.frequency.setValueAtTime(from, now);
	filter.frequency.exponentialRampToValueAtTime(to, now + seconds * 0.8);
	filter.Q.value = 1.4;
	const gain = ctx.createGain();
	gain.gain.setValueAtTime(0.01, now);
	gain.gain.linearRampToValueAtTime(volume, now + seconds * 0.3);
	gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
	source.connect(filter).connect(gain).connect(ctx.destination);
	source.start(now);
}

function thump(from: number, to: number, seconds: number, volume: number, type: OscillatorType = 'triangle', delay = 0) {
	const ctx = audio();
	const start = ctx.currentTime + delay;
	const osc = ctx.createOscillator();
	osc.type = type;
	osc.frequency.setValueAtTime(from, start);
	osc.frequency.exponentialRampToValueAtTime(to, start + seconds * 0.85);
	const gain = ctx.createGain();
	gain.gain.setValueAtTime(volume, start);
	gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
	osc.connect(gain).connect(ctx.destination);
	osc.start(start);
	osc.stop(start + seconds);
}

export const sounds = {
	page: () => noise(0.28, 900, 2200, 0.22),
	cover: () => {
		noise(0.35, 500, 1400, 0.18);
		thump(110, 45, 0.18, 0.5, 'sine', 0.3);
	},
	stamp: () => {
		thump(145, 38, 0.17, 0.85);
		thump(620, 180, 0.07, 0.18, 'square', 0.02);
	},
};
