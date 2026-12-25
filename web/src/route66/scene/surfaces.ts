import { type Color, Color as ThreeColor, DoubleSide, type Material, MeshPhysicalMaterial, MeshStandardMaterial, type MeshStandardMaterialParameters, type Texture, Vector3 } from 'three';

// Shared by all materials of the scene, the ride changes them every frame.
export const uniforms = {
	uNight: { value: 0 },
	uTime: { value: 0 },
	uHaze: { value: 0 },
	uSky: { value: null as Texture | null },
	uSun: { value: new Vector3() },
	uSunColor: { value: new ThreeColor() as Color },
};

// The numbers are the cases of BUILT below.
export const SURFACES = { plain: 0, brick: 1, stucco: 2, wood: 3, metal: 4, concrete: 5, glass: 6, tower: 7, neon: 8, chrome: 9, tile: 10, rock: 11, graffiti: 12, rubber: 13, steel: 14 } as const;
export type Surface = keyof typeof SURFACES;

const NOISE = /* glsl */`
float hash2(vec2 p) {
	vec3 q = fract(vec3(p.xyx) * .1031);
	q += dot(q, q.yzx + 33.33);
	return fract((q.x + q.y) * q.z);
}
float hash3(vec3 p) {
	p = fract(p * .1031);
	p += dot(p, p.zyx + 31.32);
	return fract((p.x + p.y) * p.z);
}
float noise2(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3. - 2. * f);
	return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y);
}
float noise3(vec3 p) {
	vec3 i = floor(p), f = fract(p);
	f = f * f * (3. - 2. * f);
	return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float fbm2(vec2 p) {
	float s = 0., a = .5;
	for (int i = 0; i < 4; i++) {
		s += a * noise2(p);
		p = p * 2.03 + 17.;
		a *= .5;
	}
	return s;
}
float fbm3(vec3 p) {
	float s = 0., a = .5;
	for (int i = 0; i < 4; i++) {
		s += a * noise3(p);
		p = p * 2.03 + 17.;
		a *= .5;
	}
	return s;
}
`;

const BUMP = /* glsl */`
vec3 bump(vec3 n, float h) {
	vec3 p = -vViewPosition;
	vec3 sx = dFdx(p), sy = dFdy(p);
	vec3 r1 = cross(sy, n), r2 = cross(n, sx);
	float det = dot(sx, r1);
	vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
	return normalize(abs(det) * n - g);
}
`;

// The air in the distance takes the colour of the sky behind it.
const HAZE = /* glsl */`{
	vec3 toPoint = vW - cameraPosition;
	float dist = length(toPoint);
	vec3 dir = toPoint / dist;
	vec3 sky = min(textureLod(uSky, vec3(dir.x, max(dir.y, 0.) * .6 + .05, dir.z), 2.5).rgb, vec3(2.6));
	gl_FragColor.rgb = mix(gl_FragColor.rgb, sky, clamp(1. - exp(-pow(dist * uHaze, 1.35)), 0., 1.));
}`;

// GLSL put into a standard material. The colour part may also set sR (roughness), sM (metalness), sH (height for the bumps, metres) and sE (own light);
// it has vP and vON (the point and normal of the object), vW (the point of the world) and the noises.
type Patch = { attributes?: string; varyings?: string; vertex?: string; color?: string; normal?: string };

export function patchMaterial<M extends Material>(material: M, key: string, { attributes = '', varyings = '', vertex = '', color = '', normal = '' }: Patch): M {
	material.onBeforeCompile = shader => {
		Object.assign(shader.uniforms, uniforms);
		shader.vertexShader = `uniform float uTime; ${attributes} ${varyings} varying vec3 vP; varying vec3 vW; varying vec3 vON;\n${shader.vertexShader}`
			.replace('#include <begin_vertex>', `#include <begin_vertex>\nvP = position; vON = normal; ${vertex}`)
			.replace('#include <project_vertex>', `#include <project_vertex>
				vec4 worldPoint = vec4(transformed, 1.);
				#ifdef USE_INSTANCING
					worldPoint = instanceMatrix * worldPoint;
				#endif
				vW = (modelMatrix * worldPoint).xyz;`);
		shader.fragmentShader = `uniform float uNight, uTime, uHaze; uniform samplerCube uSky; uniform vec3 uSun, uSunColor; varying vec3 vP; varying vec3 vW; varying vec3 vON; ${NOISE}\n${shader.fragmentShader}`
			.replace('#include <common>', `#include <common>\nfloat sR = -1., sM = -1., sH = 0.; vec3 sE = vec3(0.); ${varyings}`)
			.replace('void main() {', `${BUMP}\nvoid main() {`)
			.replace('#include <color_fragment>', `#include <color_fragment>\n${color}`)
			.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (sR >= 0.) roughnessFactor = sR;')
			.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif (sM >= 0.) metalnessFactor = sM;')
			.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nnormal = bump(normal, sH); ${normal}`)
			.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += sE;')
			.replace('#include <fog_fragment>', HAZE);
	};
	// Three.js shares compiled programs by this key.
	material.customProgramCacheKey = () => key;
	return material;
}

// p is the point on the face in metres, c the colour, px the size of a pixel (a pattern finer than that fades out), big and fine are noises.
const BUILT = /* glsl */`{
	int m = int(vM + .5);
	vec3 an = abs(vON);
	vec2 p = an.y>.7?vP.xz:(an.x>an.z?vP.zy:vP.xy);
	vec3 c = diffuseColor.rgb;
	float px = max(fwidth(p.x), fwidth(p.y));
	float big = fbm3(vP * .7), fine = noise3(vP * 9.);
	sR = .72;
	sM = 0.;
	if (m == 1) { // brick
		vec2 b = p / vec2(.235, .082);
		b.x += .5 * mod(floor(b.y), 2.);
		vec2 f = fract(b), i = floor(b);
		float e = smoothstep(0., .07, min(f.x, 1. - f.x)) * smoothstep(0., .16, min(f.y, 1. - f.y));
		float k = 1. - smoothstep(.02, .07, px);
		vec3 br = c * (.72 + .5 * hash2(i)) * (.86 + .28 * fine);
		br = mix(br, br * vec3(1.15, .92, .85), hash2(i + 7.));
		c = mix(c * .96, mix(vec3(.58, .53, .47) * .8, br, e), k);
		sH = e * .008 * k + fine * .002;
		sR = .88;
	} else if (m == 2) { // stucco
		c *= .86 + .22 * big + .05 * fine;
		float st = fbm2(vec2(p.x * 2.3, p.y * .25));
		c *= 1. - .2 * smoothstep(.5, .75, st);
		sH = noise2(p * 26.) * .0035 * (1. - smoothstep(.01, .05, px));
		sR = .93;
	} else if (m == 3) { // wood
		float w = p.x / .19;
		float i = floor(w), f = fract(w);
		float e = smoothstep(0., .06, min(f, 1. - f));
		float g = fbm2(vec2(p.x * 22. + i * 9., p.y * 1.3 + i * 5.));
		float k = 1. - smoothstep(.03, .12, px);
		c *= mix(.9, (.62 + .35 * hash2(vec2(i, 3.)) + .38 * g) * mix(.35, 1., e), k);
		sH = (e * .01 + g * .003) * k;
		sR = .85;
	} else if (m == 4) { // metal
		float r = sin(p.x * 31.4);
		float k = 1. - smoothstep(.03, .1, px);
		float ru = smoothstep(.52, .72, fbm3(vP * 1.3 + 3.));
		c *= .86 + .14 * r * k;
		c = mix(c, vec3(.27, .11, .045) * (.6 + .8 * fine), ru * .75);
		sH = r * .012 * k;
		sR = mix(.38, .9, ru);
		sM = mix(.55, 0., ru);
	} else if (m == 5) { // concrete
		c *= .75 + .4 * big + .1 * fine;
		sH = noise2(p * 18.) * .003;
		sR = .9;
	} else if (m == 6) { // glass
		sR = .06;
		sM = 0.;
		c *= .35;
		float rr = hash2(floor(p * .7) + floor(vW.xz * .05));
		sE = vec3(1., .66, .32) * vG * (.04 + uNight * (.5 + rr * .45)) * (.55 + .45 * smoothstep(-.2, 1.8, vP.y));
	} else if (m == 7) { // tower
		vec2 g = p / vec2(3.1, 3.7);
		vec2 f = fract(g), i = floor(g);
		float k = 1. - smoothstep(.8, 3., px);
		float w = smoothstep(.1, .16, f.x) * (1. - smoothstep(.84, .9, f.x)) * smoothstep(.22, .3, f.y) * (1. - smoothstep(.88, .94, f.y)) * step(an.y, .7);
		float r = hash2(i + floor(vP.xz * .004));
		c = mix(c * (.8 + .3 * big), mix(c * .35, vec3(.10, .14, .18), .75), w * max(k, .45));
		sR = mix(.7, .12, w * k);
		sM = .25 * w;
		sE = vec3(1., .72, .42) * w * step(.72, r) * (.04 + uNight * 1.6) * (.4 + r);
	} else if (m == 8) { // neon
		sR = .35;
		sE = c * c * vG * (.35 + uNight * 3.2);
		c *= .8;
	} else if (m == 9) { // chrome
		c = vec3(.78);
		sR = .14 + .12 * fine;
		sM = 1.;
	} else if (m == 10) { // tile
		float r = abs(sin(p.x * 11.));
		float y = fract(p.y / .36);
		float k = 1. - smoothstep(.05, .2, px);
		c *= .7 + .35 * hash2(floor(vec2(p.x * 3.5, p.y / .36))) + .12 * big;
		c *= mix(1., (.5 + .5 * r) * (.7 + .3 * smoothstep(0., .2, y)), k);
		sH = (r * .05 + y * .03) * k;
		sR = .85;
	} else if (m == 11) { // rock
		float s = vW.y * .33 + fbm2(vW.xz * .045) * 2.6;
		float l = noise2(vec2(s * 1.8, 3.)), l2 = noise2(vec2(s * 6., 9.));
		vec3 a = c * vec3(1.12, .92, .8), b = c * vec3(1.28, 1.22, 1.12), d = c * vec3(.62, .5, .46);
		c = mix(a, b, smoothstep(.5, .75, l));
		c = mix(c, d, smoothstep(.6, .8, l2) * .6);
		float er = fbm3(vW * vec3(.55, .16, .55));
		c *= .62 + .72 * er;
		sH = er * .9 + l2 * .12 + noise3(vW * 2.1) * .12;
		sR = .95;
	} else if (m == 12) { // graffiti
		vec3 q = vP * .75 + floor(vW.x * .31) * 3.7;
		vec3 pal = .5 + .5 * cos(6.283 * (vec3(0., .33, .62) + fbm3(q) * 2.3 + vW.x * .11));
		float t = smoothstep(.45, .5, fbm3(q * 2.3 + 9.));
		c = mix(c, pal * pal * .7, .62);
		c = mix(c, vec3(.9), (1. - smoothstep(.0, .02, abs(fbm3(q * 1.7 + 4.) - .47))) * .9);
		c = mix(c, pal.brg * .4, t * .55);
		c *= .75 + .4 * fine;
		sR = .62;
	} else if (m == 13) { // rubber
		c *= .8 + .3 * fine;
		sR = .92;
	} else if (m == 14) { // steel
		float ru = smoothstep(.55, .7, fbm3(vP * 2. + 3.));
		c = mix(c, vec3(.25, .1, .04), ru * .5);
		sR = mix(.42, .9, ru);
		sM = mix(.6, .1, ru);
	} else {
		c *= .88 + .2 * big;
		sR = .62;
	}
	// Dirt at the foot of walls, not on glass, lights, chrome, towers, rocks and tyres.
	if (m != 6 && m != 7 && m != 8 && m != 9 && m != 11 && m != 13) {
		c *= mix(vec3(.62, .55, .47), vec3(1.), smoothstep(-.05, .9, vP.y + big * .7 - .25));
	}
	diffuseColor.rgb = c;
}`;

// Everything built of a Kit is one material, a part has its surface as a number.
export const builtMaterial = (options: MeshStandardMaterialParameters = {}) => patchMaterial(new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, ...options }), 'built', {
	attributes: 'attribute float surface; attribute float glow;', varyings: 'varying float vM; varying float vG;', vertex: 'vM = surface; vG = glow;', color: BUILT,
});

export const carPaint = () => patchMaterial(new MeshPhysicalMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.38, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.06 }), 'paint', {
	color: 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.34, .27, .2), (1. - smoothstep(.28, .62, vP.y + fbm3(vP * 3.) * .22)) * .35);',
});
