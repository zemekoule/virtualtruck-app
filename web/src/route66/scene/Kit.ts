import {
	BoxGeometry, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, CylinderGeometry, Euler, ExtrudeGeometry, Float32BufferAttribute, Group, type Material, Matrix4, Mesh, MeshStandardMaterial,
	PlaneGeometry, Shape, SRGBColorSpace, TubeGeometry, Vector2, Vector3,
} from 'three';
import { patchMaterial, type Surface, SURFACES } from './surfaces';

export type Point = [x: number, y: number, z: number];
export type Draw = (c: CanvasRenderingContext2D, width: number, height: number) => void;
type Look = { surface?: Surface; glow?: number; rotation?: Point; smooth?: boolean };
type Sign = { width: number; height: number; draw: Draw; at: Point; glow: number; turn: number; pixels: number };

// Collects the parts of one model into a single geometry, so that it is one draw call.
export class Kit {
	private positions: number[] = [];
	private normals: number[] = [];
	private colors: number[] = [];
	private surfaces: number[] = [];
	private glows: number[] = [];
	private signs: Sign[] = [];

	add(geometry: BufferGeometry, color: string, [x, y, z]: Point = [0, 0, 0], { surface = 'plain', glow = 0, rotation = [0, 0, 0], smooth = false }: Look = {}) {
		const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
		g.applyMatrix4(new Matrix4().makeRotationFromEuler(new Euler(...rotation)).setPosition(x, y, z));
		if (!smooth) g.computeVertexNormals();
		const c = new Color(color), count = g.attributes.position.count;
		this.append(g);
		for (let i = 0; i < count; i++) {
			this.colors.push(c.r, c.g, c.b);
			this.surfaces.push(SURFACES[surface]);
			this.glows.push(glow);
		}
		return this;
	}

	join(kit: Kit, matrix = new Matrix4(), surface?: Surface) {
		this.append(kit.geometry().applyMatrix4(matrix));
		for (const v of kit.colors) this.colors.push(v);
		for (const v of kit.surfaces) this.surfaces.push(surface ? SURFACES[surface] : v);
		for (const v of kit.glows) this.glows.push(v);
		return this;
	}

	// Boxes and cylinders stand on y.
	box(width: number, height: number, depth: number, color: string, x = 0, y = 0, z = 0, surface?: Surface, look?: Look) {
		return this.add(new BoxGeometry(width, height, depth), color, [x, y + height / 2, z], { surface, ...look });
	}

	cylinder(top: number, bottom: number, height: number, color: string, x = 0, y = 0, z = 0, surface?: Surface, { sides = 20, ...look }: Look & { sides?: number } = {}) {
		return this.add(new CylinderGeometry(top, bottom, height, sides), color, [x, y + height / 2, z], { surface, smooth: true, ...look });
	}

	extrude(outline: [number, number][], depth: number, color: string, at: Point, surface?: Surface, look?: Look) {
		return this.add(new ExtrudeGeometry(new Shape(outline.map(p => new Vector2(...p))), { depth, bevelEnabled: false }), color, at, { surface, ...look });
	}

	tube(points: Point[], radius: number, color: string, surface: Surface = 'steel', glow = 0, segments = 40) {
		return this.add(new TubeGeometry(new CatmullRomCurve3(points.map(p => new Vector3(...p))), segments, radius, 6), color, [0, 0, 0], { surface, glow, smooth: true });
	}

	sign(width: number, height: number, draw: Draw, at: Point, { glow = 0, turn = 0, pixels = 1024 } = {}) {
		this.signs.push({ width, height, draw, at, glow, turn, pixels });
		return this;
	}

	geometry() {
		const g = new BufferGeometry();
		g.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
		g.setAttribute('normal', new Float32BufferAttribute(this.normals, 3));
		g.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
		g.setAttribute('surface', new Float32BufferAttribute(this.surfaces, 1));
		g.setAttribute('glow', new Float32BufferAttribute(this.glows, 1));
		return g;
	}

	mesh(material: Material) {
		const mesh = new Mesh(this.geometry(), material);
		mesh.castShadow = mesh.receiveShadow = true;
		return mesh;
	}

	build(material: Material) {
		return new Group().add(this.mesh(material), ...this.signs.map(signMesh));
	}

	private append({ attributes: { position, normal } }: BufferGeometry) {
		for (const v of position.array) this.positions.push(v);
		for (const v of normal.array) this.normals.push(v);
	}
}

function signMesh({ width, height, draw, at, glow, turn, pixels }: Sign) {
	const canvas = document.createElement('canvas');
	canvas.width = pixels;
	canvas.height = Math.round(pixels * height / width);
	draw(canvas.getContext('2d')!, canvas.width, canvas.height);
	const map = new CanvasTexture(canvas);
	map.colorSpace = SRGBColorSpace;
	map.anisotropy = 16;
	const mesh = new Mesh(new PlaneGeometry(width, height), patchMaterial(new MeshStandardMaterial({ map, roughness: 0.7, transparent: true, alphaTest: 0.35 }), `sign ${glow}`, {
		color: `{
			float wear = fbm3(vP * 2. + vW * .3);
			diffuseColor.rgb *= .78 + .36 * wear;
			sE = diffuseColor.rgb * diffuseColor.rgb * ${glow.toFixed(2)} * (.25 + uNight * 1.5);
			sH = wear * .004;
		}`,
	}));
	mesh.position.set(...at);
	mesh.rotation.y = turn;
	mesh.receiveShadow = true;
	return mesh;
}
