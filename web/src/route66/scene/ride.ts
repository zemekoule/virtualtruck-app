import { ACESFilmicToneMapping, DepthTexture, Fog, Group, HalfFloatType, Material, Mesh, type Object3D, PCFShadowMap, PerspectiveCamera, PointLight, Scene, SpotLight, Texture, UnsignedIntType, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget } from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { type CarModel, carKits, parkingLot } from './cars';
import { Daylight } from './daylight';
import { Kit, type Point } from './Kit';
import { ground, heightAt, mesas, road, sea, SOIL, telegraph } from './landscape';
import { clamp, lerp, randomFrom, smoothstep } from './math';
import { plants } from './plants';
import { ContactShadowPass, PhotographPass } from './postprocessing';
import { COUNT, GAP, nearestStop, roadAt, stopAt } from './road';
import { FERRIS_WHEEL, ferrisWheel, STOP_MODELS, wheelCabin } from './stops';
import { builtMaterial, carPaint, uniforms } from './surfaces';

export type RideCar = { model: CarModel; color: string };
type Options = {
	// The car the player had at each done stop, the ride does not go further.
	cars: RideCar[];
	reduced: boolean;
	onProgress: (share: number) => void;
	onPass: (stop: number) => void;
	onLeave: (to: number) => void;
	onArrive: (stop: number) => void;
	onCut: (dark: boolean) => void;
	onPlaying: (playing: boolean) => void;
	// The browser took the graphics card away and gave it back, the sky and reflections drawn there are gone.
	onRestored: () => void;
};

const LEG_MS = 6200, CUT_MS = 380, AFTER_CUT_MS = 3600, STAY_MS = 2300;
// Lights of the signs at the stops one comes to at night, in the coordinates of their model.
const SIGN_LIGHTS: Record<number, [color: string, at: Point][]> = {
	2: [['#ff8a4a', [0, 3, 3]], ['#ffcf6a', [-10.6, 5.5, 6]]],
	5: [['#7dffb0', [-5, 7, 3]], ['#ffb070', [6, 2.6, 1]]],
	7: [['#ff4f8f', [4, 3, -2]], ['#5cb4ff', [-1.5, 6.5, 5.5]]],
	13: [['#ffb060', [9, 6, 3]], ['#ff9a5c', [9, 12, -40]]],
};
// The camera stands further from the big ones.
const DISTANCE: Record<number, number> = { 0: 1.22, 5: 1.14, 7: 1.14, 12: 1.14, 13: 1.22 };

// The browser can paint and react between the parts of the scene.
const pause = () => new Promise<void>(resolve => setTimeout(resolve));

function disposeOf(root: Object3D) {
	const materials = new Set<Material>();
	root.traverse(o => {
		const { geometry, material } = o as Mesh;
		geometry?.dispose();
		for (const m of Array.isArray(material) ? material : [material]) if (m instanceof Material) materials.add(m);
		if ('dispose' in o && typeof o.dispose === 'function') o.dispose();
	});
	for (const m of materials) {
		for (const value of Object.values(m)) if (value instanceof Texture) value.dispose();
		m.dispose();
	}
}

function playerCar({ model, color }: RideCar, built: Material, paint: Material, detail: number) {
	const car = carKits(model, color, detail), group = new Group().add(car.paint.mesh(paint), car.parts.mesh(built)), wheel = car.wheel.geometry();
	const wheels = car.wheels.map(at => {
		const mesh = new Mesh(wheel, built);
		mesh.position.copy(at);
		mesh.castShadow = true;
		return mesh;
	});
	group.add(...wheels);
	return { group, wheels, radius: car.radius };
}

// The turning wheel on the pier, its cabins hang down.
function turningWheel(built: Material) {
	const group = new Group().add(ferrisWheel().mesh(built)), shapes = ['#b3402e', '#d0a03a', '#33708a', '#4f7f56'].map(c => wheelCabin(c).geometry());
	const cabins = Array.from({ length: FERRIS_WHEEL.cabins }, (_, i) => {
		const cabin = new Mesh(shapes[i % shapes.length], built), a = i / FERRIS_WHEEL.cabins * 2 * Math.PI;
		cabin.position.set(Math.cos(a), Math.sin(a), 0).multiplyScalar(FERRIS_WHEEL.radius);
		return cabin;
	});
	group.add(...cabins);
	group.position.set(...FERRIS_WHEEL.at);
	return { group, turn: (angle: number) => {
		group.rotation.z = angle;
		for (const cabin of cabins) cabin.rotation.z = -angle;
	} };
}

export type Ride = Awaited<ReturnType<typeof createRide>>;

// Builds the scene into the host and stands at the last done stop. Throws when the browser has no WebGL.
export async function createRide(host: HTMLElement, options: Options, signal: AbortSignal) {
	const { reduced } = options, small = window.matchMedia('(max-width: 700px), (pointer: coarse)').matches, random = randomFrom(7);
	const renderer = new WebGLRenderer({ powerPreference: 'high-performance' });
	const scene = new Scene(), camera = new PerspectiveCamera(34, 1, 0.3, 9000);
	const cleanup: (() => void)[] = [() => {
		renderer.setAnimationLoop(null);
		disposeOf(scene);
		renderer.dispose();
		renderer.domElement.remove();
	}];
	const dispose = () => cleanup.splice(0).reverse().forEach(f => f());
	const step = async (share: number) => {
		options.onProgress(share);
		await pause();
		signal.throwIfAborted();
	};
	try {
		renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.25 : 1.5));
		renderer.shadowMap.enabled = true;
		renderer.shadowMap.type = PCFShadowMap;
		renderer.toneMapping = ACESFilmicToneMapping;
		host.prepend(renderer.domElement);
		// Only turns the haze on, its colour and distance are in surfaces.ts.
		scene.fog = new Fog('#fff', 1e6, 2e6);
		const daylight = new Daylight(renderer, scene, SOIL, random, small ? 2048 : 4096);
		cleanup.push(() => daylight.dispose());
		const lamps = [new PointLight('#fff', 0, 60, 1.7), new PointLight('#fff', 0, 60, 1.7)], headlights = new SpotLight('#ffe3b0', 0, 60, 0.42, 0.85, 1.3);
		scene.add(...lamps, headlights, headlights.target);

		await step(0.06);
		scene.add(ground());
		await step(0.2);
		scene.add(road(random));
		await step(0.25);
		const built = builtMaterial(), pieces = plants(built, small ? 'reduced' : 'full');
		scene.add(...pieces.map(p => p.group));
		await step(0.45);
		const water = sea();
		scene.add(telegraph(built), ...mesas(built, random), water);
		await step(0.55);

		const park = parkingLot(), wheel = turningWheel(built), stops: Group[] = [];
		for (const [i, model] of STOP_MODELS.entries()) {
			const kit = new Kit(), at = roadAt(stopAt(i)), front = at.right.clone().multiplyScalar(-1).addScaledVector(at.forward, -0.34);
			model(kit, { park, random: randomFrom(100 + i) });
			const stop = kit.build(built);
			stop.position.copy(at.position).addScaledVector(at.right, 17);
			stop.rotation.y = Math.atan2(front.x, front.z);
			if (i === COUNT - 1) stop.add(wheel.group);
			stops.push(stop);
			scene.add(stop);
			await step(0.55 + 0.25 * (i + 1) / COUNT);
		}

		const paint = carPaint(), garage = new Map<string, ReturnType<typeof playerCar>>();
		const carAt = (stop: number) => {
			const car = options.cars[clamp(stop, 0, options.cars.length - 1)], key = `${car.model} ${car.color}`;
			let made = garage.get(key);
			if (!made) {
				made = playerCar(car, built, paint, small ? 0.6 : 1);
				garage.set(key, made);
				scene.add(made.group);
			}
			return made;
		};
		options.cars.forEach((_, i) => carAt(i));
		await step(0.85);

		const target = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: small ? 2 : 4, depthTexture: new DepthTexture(4, 4, UnsignedIntType) });
		const composer = new EffectComposer(renderer, target), glow = new UnrealBloomPass(new Vector2(4, 4), 0.3, 0.55, 5), photograph = new PhotographPass(), contacts = new ContactShadowPass(camera, !small), output = new OutputPass();
		for (const pass of [new RenderPass(scene, camera), contacts, glow, output, photograph]) composer.addPass(pass);
		cleanup.push(() => {
			for (const pass of [contacts, glow, output, photograph]) pass.dispose();
			composer.dispose();
		});

		let last = options.cars.length - 1;
		let s = stopAt(last), time = 0, lastFrame = 0, visible = true, playing = false, stayUntil = 0;
		let leg: { from: number; to: number; start: number; duration: number } | undefined;
		let cut: { at: number; from: number; to: number } | undefined;
		const pointer = new Vector2(), look = new Vector2();

		// At a stop from across the road, between them behind the car.
		function view() {
			const at = roadAt(s), stop = nearestStop(s), away = Math.abs(s - stopAt(stop)), tall = camera.aspect < 1, drift = Math.sin(time * 0.16) * 0.8;
			const far = clamp(1.65 / camera.aspect, 1, 2.3) * (DISTANCE[stop] ?? 1), big = stop === 0 || stop === COUNT - 1;
			const stand = at.position.clone().addScaledVector(at.right, -10.5 * far).addScaledVector(at.forward, -8.6 * far + drift).setY(1.95 * (tall ? 2 : 1) * (DISTANCE[stop] ?? 1));
			const subject = at.position.clone().addScaledVector(at.right, 15).addScaledVector(at.forward, 1.6 + drift * 0.4).setY(tall ? 1.2 : big ? 5.2 : 3.3);
			const rise = Math.sin(clamp(away / (GAP / 2)) * Math.PI / 2), ahead = roadAt(s + 16);
			const behind = at.position.clone().addScaledVector(at.forward, -14.5 - 2 * rise).addScaledVector(at.right, -1.4).setY(2.5 + 2.4 * rise), front = ahead.position.addScaledVector(ahead.right, 2.6).setY(0.1);
			const standing = 1 - smoothstep(7, 56, away);
			return { eye: behind.lerp(stand, standing), subject: front.lerp(subject, standing), angle: lerp(44, tall ? 46 : 34, standing) };
		}

		function drive(now: number) {
			if (cut && now >= cut.at) {
				s = cut.from;
				leg = { from: cut.from, to: cut.to, start: now, duration: AFTER_CUT_MS };
				cut = undefined;
				options.onCut(false);
			}
			if (leg) {
				const t = clamp((now - leg.start) / leg.duration), hard = t < 0.5 ? 8 * t ** 4 : 1 - (2 - 2 * t) ** 4 / 2;
				s = lerp(leg.from, leg.to, lerp(hard, t * t * (3 - 2 * t), 0.55));
				options.onPass(nearestStop(s));
				if (t < 1) return;
				s = leg.to;
				leg = undefined;
				stayUntil = now + STAY_MS;
				options.onArrive(nearestStop(s));
			} else if (playing && !cut && now >= stayUntil) {
				if (nearestStop(s) < last) go(nearestStop(s) + 1);
				else setPlaying(false);
			}
		}

		function placeCar(driven: number) {
			const at = roadAt(s), night = daylight.night, current = carAt(nearestStop(s));
			for (const car of garage.values()) car.group.visible = car === current;
			const { group, wheels, radius } = current;
			group.position.copy(at.position).addScaledVector(at.right, 2.1).addScaledVector(at.forward, -1.7).setY(0.05);
			group.rotation.y = Math.atan2(-at.forward.z, at.forward.x);
			for (const w of wheels) w.rotation.z -= driven / radius;
			headlights.position.copy(group.position).setY(0.8).addScaledVector(at.forward, 2.6);
			headlights.target.position.copy(group.position).addScaledVector(at.forward, 26).setY(-0.4);
			headlights.intensity = night * 320;
			const stop = nearestStop(s), signs = SIGN_LIGHTS[stop], brightness = night * 95 * (1 - smoothstep(30, 66, Math.abs(s - stopAt(stop))));
			lamps.forEach((lamp, i) => {
				lamp.intensity = signs ? brightness : 0;
				if (signs) {
					lamp.color.set(signs[i][0]);
					lamp.position.set(...signs[i][1]).applyEuler(stops[stop].rotation).add(stops[stop].position);
				}
			});
		}

		function draw(now: number) {
			const seconds = Math.min(0.05, (now - lastFrame) / 1000), before = s;
			lastFrame = now;
			if (!reduced) time += seconds;
			uniforms.uTime.value = time;
			drive(now);

			const { eye, subject, angle } = view(), side = new Vector3().subVectors(subject, eye).cross(camera.up).normalize();
			look.lerp(pointer, 1 - Math.exp(-seconds * 3));
			eye.addScaledVector(side, look.x * 1.5);
			eye.y = Math.max(eye.y + look.y * 0.5, heightAt(eye.x, eye.z) + 1.1);
			camera.position.copy(eye);
			camera.fov = angle;
			camera.updateProjectionMatrix();
			camera.lookAt(subject);

			daylight.update(s, time, eye);
			placeCar(s - before);
			const at = roadAt(s), lit = at.position.addScaledVector(at.right, 14).addScaledVector(at.forward, leg ? 18 : 2);
			// In steps of two metres, the edges of shadows would shimmer otherwise.
			daylight.shine(lit.set(Math.round(lit.x / 2) * 2, 0, Math.round(lit.z / 2) * 2));
			wheel.turn(time * 0.07);
			// The towers of Chicago are not seen from the farms behind it, stops not done yet are a surprise.
			stops.forEach((stop, i) => stop.visible = i <= last && (i ? Math.abs(stopAt(i) - s) < 250 : s < 88));
			for (const piece of pieces) piece.group.visible = Math.abs(piece.s - s) < 390;
			water.visible = s > 10.5 * GAP;
			glow.strength = lerp(0.04, 0.3, smoothstep(0.5, 0.9, daylight.night));
			glow.threshold = lerp(9, 1.6, smoothstep(0.6, 0.9, daylight.night));
			photograph.time = time;
			composer.render(seconds);
		}

		function go(stop: number, jump = reduced) {
			const to = stopAt(clamp(stop, 0, last)), way = to - s, now = performance.now();
			leg = cut = undefined;
			options.onCut(false);
			if (jump) {
				s = to;
				stayUntil = now + STAY_MS;
				options.onArrive(nearestStop(s));
				return;
			}
			options.onLeave(nearestStop(to));
			if (Math.abs(way) < 1) {
				stayUntil = now + STAY_MS;
				options.onArrive(nearestStop(s));
				return;
			}
			// Back or over more stops with a cut to just before the stop, the car never reverses.
			if (way < 0 || way > GAP * 1.6) {
				cut = { at: now + CUT_MS, from: to - 78, to };
				options.onCut(true);
			} else leg = { from: s, to, start: now, duration: LEG_MS * clamp(way / GAP, 0.4, 1) };
		}

		function setPlaying(on: boolean) {
			playing = on;
			options.onPlaying(on);
		}

		const size = () => {
			const { clientWidth: width, clientHeight: height } = host;
			if (!width || !height) return;
			renderer.setSize(width, height, false);
			composer.setSize(width, height);
			camera.aspect = width / height;
		};
		const resized = new ResizeObserver(size), seen = new IntersectionObserver(([entry]) => visible = entry.isIntersecting);
		const moved = (e: PointerEvent) => {
			const box = host.getBoundingClientRect();
			if (e.pointerType === 'mouse' && !reduced) pointer.set((e.clientX - box.left) / box.width * 2 - 1, 1 - (e.clientY - box.top) / box.height * 2);
		};
		const left = () => pointer.set(0, 0);
		resized.observe(host);
		seen.observe(host);
		host.addEventListener('pointermove', moved);
		host.addEventListener('pointerleave', left);
		renderer.domElement.addEventListener('webglcontextrestored', options.onRestored);
		cleanup.push(() => {
			resized.disconnect();
			seen.disconnect();
			host.removeEventListener('pointermove', moved);
			host.removeEventListener('pointerleave', left);
			renderer.domElement.removeEventListener('webglcontextrestored', options.onRestored);
		});

		size();
		daylight.update(s, time, view().eye);
		await step(0.9);
		// The programs differ by where the picture goes, the scene is drawn for the passes and not to the canvas.
		renderer.setRenderTarget(composer.readBuffer);
		await renderer.compileAsync(scene, camera);
		renderer.setRenderTarget(null);
		await step(0.96);
		draw(performance.now());
		options.onProgress(1);
		renderer.setAnimationLoop(now => visible && draw(now));

		return {
			go,
			// From the first stop to the last done one.
			play() {
				go(0);
				setPlaying(true);
			},
			stop: () => setPlaying(false),
			// A stop was done meanwhile.
			setCars(cars: RideCar[]) {
				options.cars = cars;
				last = cars.length - 1;
				cars.forEach((_, i) => carAt(i));
			},
			dispose,
		};
	} catch (e) {
		dispose();
		throw e;
	}
}
