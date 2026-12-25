import { type Camera, Matrix4, ShaderMaterial, Vector2, type WebGLRenderer, type WebGLRenderTarget } from 'three';
import { FullScreenQuad, Pass } from 'three/addons/postprocessing/Pass.js';

const VERTEX = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';

// Darkens corners and the ground under things, found in the depth of the finished frame.
export class ContactShadowPass extends Pass {
	private readonly quad: FullScreenQuad;
	private readonly material = new ShaderMaterial({
		uniforms: { frame: { value: null }, depth: { value: null }, unproject: { value: new Matrix4() }, project: { value: new Matrix4() }, pixel: { value: new Vector2() }, strength: { value: 1 } },
		depthTest: false, depthWrite: false, vertexShader: VERTEX,
		fragmentShader: /* glsl */`
			varying vec2 vUv;
			uniform sampler2D frame, depth;
			uniform mat4 unproject, project;
			uniform vec2 pixel;
			uniform float strength;

			vec3 pointAt(vec2 uv) {
				vec4 p = unproject * vec4(vec3(uv, texture2D(depth, uv).r) * 2. - 1., 1.);
				return p.xyz / p.w;
			}

			void main() {
				// The sun is so bright that its glow would cover the whole picture.
				vec4 c = min(texture2D(frame, vUv), vec4(16.));
				vec3 p = pointAt(vUv);
				gl_FragColor = c;
				if (strength == 0. || -p.z > 160.) return;
				vec3 right = pointAt(vUv + vec2(pixel.x, 0.)) - p, left = p - pointAt(vUv - vec2(pixel.x, 0.));
				vec3 up = pointAt(vUv + vec2(0., pixel.y)) - p, down = p - pointAt(vUv - vec2(0., pixel.y));
				vec3 normal = normalize(cross(abs(right.z) < abs(left.z) ? right : left, abs(up.z) < abs(down.z) ? up : down));
				float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.283, hidden = 0.;
				for (int i = 0; i < 18; i++) {
					float k = (float(i) + .5) / 18., a = turn + float(i) * 2.399963;
					vec4 q = project * vec4(p + vec3(cos(a), sin(a), 0.) * (k * k * 1.035 + .069), 1.);
					vec3 toOther = pointAt(q.xy / q.w * .5 + .5) - p;
					float dist = length(toOther);
					hidden += max(0., dot(normal, toOther) / (dist + .001) - .12) * (1. - smoothstep(.345, 1.955, dist));
				}
				float light = mix(pow(clamp(1. - hidden / 18. * 2.3, 0., 1.), 1.35), 1., smoothstep(70., 160., -p.z));
				gl_FragColor.rgb *= mix(vec3(light), vec3(1.), dot(c.rgb, vec3(.12)));
			}`,
	});

	constructor(private readonly camera: Camera, on: boolean) {
		super();
		this.material.uniforms.strength.value = on ? 1 : 0;
		this.quad = new FullScreenQuad(this.material);
	}

	override setSize(width: number, height: number) {
		this.material.uniforms.pixel.value.set(1 / width, 1 / height);
	}

	override render(renderer: WebGLRenderer, write: WebGLRenderTarget, read: WebGLRenderTarget) {
		const u = this.material.uniforms;
		u.frame.value = read.texture;
		u.depth.value = read.depthTexture;
		u.unproject.value.copy(this.camera.projectionMatrixInverse);
		u.project.value.copy(this.camera.projectionMatrix);
		renderer.setRenderTarget(this.renderToScreen ? null : write);
		this.quad.render(renderer);
	}

	override dispose() {
		this.material.dispose();
		this.quad.dispose();
	}
}

// The look of an old photograph: more contrast, darker corners and a little grain.
export class PhotographPass extends Pass {
	private readonly quad: FullScreenQuad;
	private readonly material = new ShaderMaterial({
		uniforms: { frame: { value: null }, time: { value: 0 }, aspect: { value: 1 } },
		depthTest: false, vertexShader: VERTEX,
		fragmentShader: /* glsl */`
			varying vec2 vUv;
			uniform sampler2D frame;
			uniform float time, aspect;

			void main() {
				vec3 c = texture2D(frame, vUv).rgb;
				float light = dot(c, vec3(.2126, .7152, .0722));
				c = mix(vec3(light), c, 1.03);
				c = mix(c, c * c * (3. - 2. * c), .42);
				c += mix(vec3(-.006, .0, .014), vec3(.014, .004, -.012), smoothstep(.1, .8, light));
				c *= 1. - .62 * pow(length((vUv - .5) * vec2(min(aspect, 1.6) / 1.6, 1.)) * 1.18, 2.6);
				c += (fract(sin(dot(gl_FragCoord.xy + time * 61., vec2(12.9898, 78.233))) * 43758.5453) - .5) * .022;
				gl_FragColor = vec4(c, 1.);
			}`,
	});

	constructor() {
		super();
		this.quad = new FullScreenQuad(this.material);
	}

	set time(seconds: number) {
		this.material.uniforms.time.value = seconds % 10;
	}

	override setSize(width: number, height: number) {
		this.material.uniforms.aspect.value = width / height;
	}

	override render(renderer: WebGLRenderer, write: WebGLRenderTarget, read: WebGLRenderTarget) {
		this.material.uniforms.frame.value = read.texture;
		renderer.setRenderTarget(this.renderToScreen ? null : write);
		this.quad.render(renderer);
	}

	override dispose() {
		this.material.dispose();
		this.quad.dispose();
	}
}
