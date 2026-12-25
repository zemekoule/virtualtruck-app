import { AdditiveBlending, BufferGeometry, CircleGeometry, Color, CubeCamera, DirectionalLight, Float32BufferAttribute, HalfFloatType, LinearMipmapLinearFilter, Mesh, MeshBasicMaterial, PMREMGenerator, Points, PointsMaterial, Scene, Vector3, WebGLCubeRenderTarget, type WebGLRenderer, type WebGLRenderTarget } from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { lerp, type Random, smoothstep } from './math';
import { between } from './road';
import { uniforms } from './surfaces';

// Each stop has its hour: elevation and azimuth of the sun in degrees (0 is to the right of the road), clouds, exposure, how much is night (lights on) and haze.
type Hour = [elevation: number, azimuth: number, clouds: number, exposure: number, night: number, haze: number];
const HOURS: Hour[] = [
	[16, 138, 0.36, 0.5, 0.1, 0.0013],
	[30, 142, 0.42, 0.42, 0, 0.0012],
	[0.2, -42, 0.48, 0.8, 0.85, 0.0017],
	[25, 140, 0.42, 0.44, 0, 0.0016],
	[41, 135, 0.4, 0.4, 0, 0.0011],
	[11, 140, 0.36, 0.6, 0.42, 0.0012],
	[10, 148, 0.44, 0.62, 0.12, 0.0011],
	[-3.1, -34, 0.26, 1.25, 1, 0.001],
	[15, 142, 0.3, 0.52, 0, 0.0011],
	[46, 136, 0.42, 0.4, 0, 0.0009],
	[31, 142, 0.36, 0.42, 0.05, 0.001],
	[50, 140, 0.16, 0.38, 0, 0.0014],
	[15, 140, 0.22, 0.5, 0.05, 0.0012],
	[3.6, -37, 0.4, 0.56, 0.55, 0.0011],
];

const LOW_SUN = new Color('#ff7a2e'), HIGH_SUN = new Color('#fff2dd'), MOON = new Color('#86a4e8');
const MOON_DIRECTION = new Vector3(-0.55, 0.62, 0.5).normalize();
// Metres driven between two updates of the reflections, they are too slow for every frame.
const REFLECTIONS_EVERY = 7;
const RADIUS = 8000;

function stars(random: Random) {
	const positions: number[] = [];
	for (let i = 0; i < 2600; i++) {
		const a = random() * 2 * Math.PI, y = 0.04 + random() * 0.9, r = Math.sqrt(1 - y * y);
		positions.push(Math.cos(a) * r * 3500, y * 3500, Math.sin(a) * r * 3500);
	}
	const geometry = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(positions, 3));
	return new Points(geometry, new PointsMaterial({ color: '#cfdcff', size: 1.7, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false, opacity: 0, blending: AdditiveBlending }));
}

// The sky, the light of the sun or moon and the reflections of the sky in everything shiny.
export class Daylight {
	readonly light = new DirectionalLight('#fff', 3);
	readonly direction = new Vector3();
	private readonly sky = new Sky();
	private readonly stars: Points<BufferGeometry, PointsMaterial>;
	// The surroundings as the cars reflect them: the sky without the sun and the ground.
	private readonly around = new Scene();
	private readonly aroundSky = new Sky();
	private readonly aroundGround = new Mesh(new CircleGeometry(RADIUS / 2, 24).rotateX(-Math.PI / 2), new MeshBasicMaterial());
	private readonly cube = new WebGLCubeRenderTarget(128, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter });
	private readonly cubeCamera = new CubeCamera(1, RADIUS + 1000, this.cube);
	private readonly pmrem: PMREMGenerator;
	private reflections?: WebGLRenderTarget;
	private reflectedAt = Infinity;

	constructor(private readonly renderer: WebGLRenderer, private readonly scene: Scene, private readonly ground: Color[], random: Random, shadowMap: number) {
		this.pmrem = new PMREMGenerator(renderer);
		this.stars = stars(random);
		for (const sky of [this.sky, this.aroundSky]) {
			sky.scale.setScalar(RADIUS);
			const u = sky.material.uniforms;
			u.cloudScale.value = 0.00021;
			u.cloudDensity.value = 0.5;
		}
		this.aroundSky.material.uniforms.showSunDisc.value = 0;
		this.aroundGround.position.y = -30;
		this.around.add(this.aroundSky, this.aroundGround);
		uniforms.uSky.value = this.cube.texture;

		const { shadow } = this.light;
		this.light.castShadow = true;
		shadow.mapSize.setScalar(shadowMap);
		Object.assign(shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 1, far: 420 });
		shadow.bias = -0.0004;
		shadow.normalBias = 0.05;
		scene.add(this.sky, this.stars, this.light, this.light.target);
	}

	// How strong the lights of signs and cars are, 0 by day and 1 at night.
	get night() {
		return uniforms.uNight.value;
	}

	update(s: number, time: number, camera: Vector3) {
		const [a, b, t] = between(HOURS, s), [elevation, azimuth, clouds, exposure, night, haze] = a.map((v, i) => lerp(v, b[i], t));
		const up = elevation * Math.PI / 180, around = azimuth * Math.PI / 180, sun = new Vector3(Math.cos(up) * Math.cos(around), Math.sin(up), Math.cos(up) * Math.sin(around));
		this.renderer.toneMappingExposure = exposure;
		uniforms.uNight.value = night;
		uniforms.uHaze.value = haze;
		for (const { material: { uniforms: u } } of [this.sky, this.aroundSky]) {
			u.sunPosition.value.copy(sun).multiplyScalar(1000);
			u.cloudCoverage.value = clouds;
			u.rayleigh.value = lerp(2.3, 1.1, smoothstep(2, 22, elevation));
			u.mieCoefficient.value = lerp(0.006, 0.0035, smoothstep(0, 20, elevation));
			u.time.value = time * 6;
		}

		const day = smoothstep(-1.2, 9, elevation), moon = smoothstep(0.5, -3.5, elevation), { color } = this.light;
		if (moon > day) {
			color.copy(MOON);
			this.light.intensity = moon * 1.3;
			this.direction.copy(MOON_DIRECTION);
		} else {
			color.copy(LOW_SUN).lerp(HIGH_SUN, smoothstep(0, 24, elevation));
			this.light.intensity = day * 9.5 + smoothstep(-1, 2, elevation) * 1.6;
			this.direction.copy(sun).setY(Math.max(sun.y, 0.055)).normalize();
		}
		uniforms.uSun.value.copy(this.direction);
		uniforms.uSunColor.value.copy(color).multiplyScalar(this.light.intensity);
		this.stars.material.opacity = smoothstep(0.8, 1, night) * 0.8;
		this.sky.position.copy(camera);
		this.stars.position.copy(camera);
		if (Math.abs(s - this.reflectedAt) > REFLECTIONS_EVERY) this.reflect(s);
	}

	// Shadows only around the point the camera looks at.
	shine(around: Vector3) {
		this.light.target.position.copy(around);
		this.light.position.copy(around).addScaledVector(this.direction, 210);
	}

	dispose() {
		for (const sky of [this.sky, this.aroundSky]) sky.dispose();
		this.reflections?.dispose();
		this.cube.dispose();
		this.pmrem.dispose();
		this.light.dispose();
		// The uniforms are shared, a new scene may have its own sky there already.
		if (uniforms.uSky.value === this.cube.texture) uniforms.uSky.value = null;
	}

	private reflect(s: number) {
		this.reflectedAt = s;
		const [a, b, t] = between(this.ground, s), old = this.reflections;
		this.aroundGround.material.color.copy(a).lerp(b, t).multiply(this.light.color).multiplyScalar(0.05 + this.light.intensity * 0.09);
		this.cubeCamera.update(this.renderer, this.around);
		this.reflections = this.pmrem.fromCubemap(this.cube.texture);
		this.scene.environment = this.reflections.texture;
		this.scene.environmentIntensity = lerp(0.5, 0.9, this.night);
		old?.dispose();
	}
}
