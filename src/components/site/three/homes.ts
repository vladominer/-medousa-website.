/**
 * Procedural 3D homes for the homepage hero: a modern villa, a family house and a city penthouse,
 * each with a furnished interior visitors can step into. Illustrative models only — not listings.
 */
import * as THREE from "three";

export type HomeKey = "villa" | "house" | "penthouse";

export interface HomeModel {
  key: HomeKey;
  group: THREE.Group;
  /** exterior orbit */
  target: THREE.Vector3;
  radius: number;
  height: number;
  baseAngle: number;
  /** waypoints from the front of the home to the interior viewpoint (last one = inside) */
  entry: THREE.Vector3[];
  insideYaw: number;
  tick: (t: number) => void;
}

// ------------------------------------------------------------------ building kit

class Kit {
  readonly box = new THREE.BoxGeometry(1, 1, 1);
  readonly cyl = new THREE.CylinderGeometry(1, 1, 1, 28);
  readonly sph = new THREE.SphereGeometry(1, 24, 16);
  readonly ico = new THREE.IcosahedronGeometry(1, 1);
  private trash: { dispose: () => void }[] = [this.box, this.cyl, this.sph, this.ico];
  constructor(readonly shadows: boolean) {}

  track<T extends { dispose: () => void }>(x: T): T {
    this.trash.push(x);
    return x;
  }
  std(p: THREE.MeshStandardMaterialParameters) {
    return this.track(new THREE.MeshStandardMaterial(p));
  }
  glass(opacity = 0.16) {
    return this.track(new THREE.MeshStandardMaterial({ color: 0x9fb9cc, transparent: true, opacity, roughness: 0.05, metalness: 0.6, depthWrite: false }));
  }
  mesh(g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, cast = true) {
    const o = new THREE.Mesh(geo, m);
    o.castShadow = this.shadows && cast;
    o.receiveShadow = this.shadows;
    g.add(o);
    return o;
  }
  b(g: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, cast = true) {
    const o = this.mesh(g, this.box, m, cast);
    o.scale.set(w, h, d);
    o.position.set(x, y, z);
    return o;
  }
  c(g: THREE.Object3D, r: number, h: number, x: number, y: number, z: number, m: THREE.Material) {
    const o = this.mesh(g, this.cyl, m);
    o.scale.set(r, h, r);
    o.position.set(x, y, z);
    return o;
  }
  s(g: THREE.Object3D, r: number, x: number, y: number, z: number, m: THREE.Material, geo?: THREE.BufferGeometry) {
    const o = this.mesh(g, geo ?? this.sph, m);
    o.scale.setScalar(r);
    o.position.set(x, y, z);
    return o;
  }
  light(g: THREE.Object3D, x: number, y: number, z: number, intensity: number, distance = 14, color = 0xffc58a) {
    const l = new THREE.PointLight(color, intensity, distance, 1.6);
    l.position.set(x, y, z);
    g.add(l);
    return l;
  }
  /**
   * A wall running along X (at depth z) or along Z (at x) with rectangular openings.
   * Openings: [center along the wall, width, bottom, top]. Glass is placed in every opening
   * whose bottom is above the floor; door openings (bottom == y0) stay open.
   */
  wall(g: THREE.Object3D, axis: "x" | "z", from: number, to: number, at: number, y0: number, y1: number, t: number,
       m: THREE.Material, openings: [number, number, number, number][], glass?: THREE.Material, frame?: THREE.Material) {
    const put = (a0: number, a1: number, b0: number, b1: number) => {
      if (a1 - a0 < 0.01 || b1 - b0 < 0.01) return;
      const mid = (a0 + a1) / 2, len = a1 - a0, h = b1 - b0, y = (b0 + b1) / 2;
      if (axis === "x") this.b(g, len, h, t, mid, y, at, m);
      else this.b(g, t, h, len, at, y, mid, m);
    };
    const ops = [...openings].sort((a, b) => a[0] - b[0]);
    let cur = from;
    for (const [cx, w, ob, ot] of ops) {
      const a0 = cx - w / 2, a1 = cx + w / 2;
      put(cur, a0, y0, y1);
      put(a0, a1, y0, ob);
      put(a0, a1, ot, y1);
      if (glass && ob > y0 + 0.01) {
        if (axis === "x") this.b(g, w, ot - ob, 0.04, cx, (ob + ot) / 2, at, glass, false);
        else this.b(g, 0.04, ot - ob, w, at, (ob + ot) / 2, cx, glass, false);
        if (frame) {
          if (axis === "x") { this.b(g, w + 0.1, 0.08, t + 0.06, cx, ob, at, frame); this.b(g, 0.05, ot - ob, t * 0.4, cx, (ob + ot) / 2, at, frame); }
          else { this.b(g, t + 0.06, 0.08, w + 0.1, at, ob, cx, frame); this.b(g, t * 0.4, ot - ob, 0.05, at, (ob + ot) / 2, cx, frame); }
        }
      }
      cur = a1;
    }
    put(cur, to, y0, y1);
  }
  dispose() {
    this.trash.forEach((d) => d.dispose());
  }
}

/** Shared palette */
function palette(k: Kit) {
  return {
    white: k.std({ color: 0xefebe4, roughness: 0.85 }),
    siding: k.std({ color: 0xe9e4da, roughness: 0.9 }),
    dark: k.std({ color: 0x2a2a2c, roughness: 0.55, metalness: 0.2 }),
    roof: k.std({ color: 0x33363b, roughness: 0.8 }),
    frame: k.std({ color: 0x1d1d1f, roughness: 0.4, metalness: 0.5 }),
    wood: k.std({ color: 0x8a5a3a, roughness: 0.7 }),
    walnut: k.std({ color: 0x5b3a26, roughness: 0.6 }),
    oak: k.std({ color: 0xb48a62, roughness: 0.75 }),
    stone: k.std({ color: 0xcfc7ba, roughness: 0.95 }),
    brick: k.std({ color: 0x8c5a48, roughness: 0.95 }),
    slate: k.std({ color: 0x3a3836, roughness: 0.9 }),
    lawn: k.std({ color: 0x27321f, roughness: 1 }),
    asphalt: k.std({ color: 0x1c1d22, roughness: 1 }),
    leaf: k.std({ color: 0x2f4a2a, roughness: 0.9, flatShading: true }),
    leafLight: k.std({ color: 0x4c6b3a, roughness: 0.9, flatShading: true }),
    trunk: k.std({ color: 0x3b2a1e, roughness: 1 }),
    linen: k.std({ color: 0xe6e1d8, roughness: 1 }),
    sage: k.std({ color: 0x8a9a86, roughness: 1 }),
    rug: k.std({ color: 0xd4cabb, roughness: 1 }),
    burgundy: k.std({ color: 0x840029, roughness: 0.8 }),
    brass: k.std({ color: 0xc9a36a, roughness: 0.35, metalness: 0.8 }),
    piano: k.std({ color: 0x0d0d0f, roughness: 0.2, metalness: 0.3 }),
    water: k.std({ color: 0x2aa6c7, emissive: 0x0c6f8f, emissiveIntensity: 0.9, roughness: 0.08, metalness: 0.1 }),
    glow: k.std({ color: 0xffd9a8, emissive: 0xffc98a, emissiveIntensity: 1.6 }),
    roomGlow: k.std({ color: 0xffd2a0, emissive: 0xffb36b, emissiveIntensity: 0.55 }),
    fire: k.std({ color: 0xff8a3d, emissive: 0xff6a1a, emissiveIntensity: 2.4 }),
    glass: k.glass(),
  };
}
type Pal = ReturnType<typeof palette>;

function tree(k: Kit, p: Pal, g: THREE.Object3D, x: number, z: number, s: number, light = false) {
  k.c(g, 0.16 * s, 2.4 * s, x, 1.2 * s, z, p.trunk);
  k.s(g, 1.7 * s, x, 3.2 * s, z, light ? p.leafLight : p.leaf, k.ico);
  k.s(g, 1.2 * s, x + 0.7 * s, 4.1 * s, z - 0.3 * s, p.leaf, k.ico);
}
function ground(k: Kit, g: THREE.Object3D, m: THREE.Material) {
  const plane = k.track(new THREE.PlaneGeometry(500, 500));
  const o = k.mesh(g, plane, m, false);
  o.rotation.x = -Math.PI / 2;
}
function plant(k: Kit, p: Pal, g: THREE.Object3D, x: number, y: number, z: number) {
  k.c(g, 0.28, 0.55, x, y + 0.28, z, p.slate);
  k.s(g, 0.55, x, y + 0.95, z, p.leafLight, k.ico);
}
function flicker(t: number) {
  return 1 + Math.sin(t * 9) * 0.08 + Math.sin(t * 23.7) * 0.05;
}

// ------------------------------------------------------------------ 1. modern villa

function villa(k: Kit, p: Pal): HomeModel {
  const g = new THREE.Group();
  ground(k, g, p.lawn);
  k.b(g, 24, 0.25, 7, 0, 0.12, 8, p.stone, false);
  k.b(g, 10.4, 0.1, 4, 2.4, 0.22, 8.4, p.white, false);
  const water = k.b(g, 9.6, 0.06, 3.3, 2.4, 0.26, 8.4, p.water, false);
  k.light(g, 2.4, 0.7, 8.4, 4, 9, 0x5fd4ff);
  for (let i = 0; i < 2; i++) { k.b(g, 0.7, 0.25, 1.9, -3.5 + i * 1.1, 0.4, 9.4, p.linen); }
  [[-14, -6, 1.6], [-17, 3, 1.2], [15, -7, 1.8], [18, 2, 1.3], [-6, -10, 2], [8, -11, 1.7], [-22, 12, 1.4, 1], [22, 13, 1.1, 1], [12, -16, 2.2], [-12, -15, 2.1]]
    .forEach(([x, z, s, l]) => tree(k, p, g, x, z, s, !!l));
  for (let i = 0; i < 7; i++) k.s(g, 0.55, -11 + i * 0.9, 0.45, 4.6, p.leafLight, k.ico);

  // ground floor
  k.b(g, 18, 0.3, 10.4, 0, 0.15, 0, p.stone);
  k.b(g, 16.4, 3.4, 0.3, 0, 2.0, -4.6, p.white);
  k.b(g, 0.3, 3.4, 9.2, -8.1, 2.0, 0, p.white);
  k.b(g, 0.4, 3.4, 9.2, 8.1, 2.0, 0, p.wood);
  k.b(g, 17.4, 0.4, 10.6, 0.2, 3.9, -0.1, p.white);
  k.b(g, 16, 3.3, 0.05, 0, 2.0, 4.55, p.glass, false);
  for (let i = 0; i <= 8; i++) if (i !== 4 && i !== 5) k.b(g, 0.07, 3.3, 0.1, -8 + i * 2, 2.0, 4.56, p.frame);
  k.b(g, 14, 0.05, 0.12, 0, 3.66, 3.9, p.glow, false);
  // upper floor, cantilevered
  k.b(g, 11.5, 3.0, 8.6, 2.6, 5.6, -0.6, p.white);
  k.b(g, 12.6, 0.32, 9.6, 2.6, 7.26, -0.6, p.dark);
  k.b(g, 6.6, 2.3, 0.05, 4.6, 5.55, 3.72, p.glass, false);
  k.b(g, 6.4, 2.1, 0.05, 4.6, 5.55, 3.3, p.roomGlow, false);
  k.b(g, 4.8, 3.0, 0.25, -0.8, 5.6, 3.66, p.wood);
  for (let i = 0; i < 9; i++) k.b(g, 0.08, 3.0, 0.35, -3.0 + i * 0.55, 5.6, 3.86, p.walnut);
  k.b(g, 3.0, 0.1, 2.2, 7.0, 4.1, 4.6, p.white);
  k.b(g, 3.0, 0.9, 0.04, 7.0, 4.6, 5.68, p.glass, false);

  // interior
  k.b(g, 15.6, 0.02, 8.8, 0, 0.31, 0, p.oak, false);
  k.b(g, 4.8, 0.02, 3.2, -2.5, 0.33, 1.0, p.rug, false);
  k.b(g, 4.2, 3.3, 0.25, -2.5, 1.95, -4.35, p.slate);
  const fire = k.b(g, 1.6, 0.42, 0.08, -2.5, 1.05, -4.2, p.fire, false);
  const fireLight = k.light(g, -2.5, 1.0, -3.4, 5, 7, 0xff7a2e);
  k.b(g, 1.9, 1.1, 0.05, -2.5, 2.55, -4.2, p.burgundy);
  k.b(g, 1.5, 0.04, 0.06, -2.5, 2.7, -4.16, p.linen, false);
  k.b(g, 3.8, 0.42, 1.0, -2.5, 0.55, -0.6, p.linen);
  k.b(g, 3.8, 0.55, 0.25, -2.5, 1.0, -1.05, p.linen);
  k.b(g, 1.0, 0.42, 2.3, -4.0, 0.55, 0.65, p.linen);
  k.b(g, 0.25, 0.55, 2.3, -4.4, 1.0, 0.65, p.linen);
  k.b(g, 0.5, 0.42, 0.14, -1.6, 0.95, -0.85, p.burgundy);
  k.b(g, 0.5, 0.42, 0.14, -3.3, 0.95, -0.85, p.brass);
  k.c(g, 0.65, 0.32, -2.2, 0.5, 1.2, p.walnut);
  k.s(g, 0.18, -2.1, 0.78, 1.15, p.brass);
  k.b(g, 0.9, 0.85, 0.9, 0.2, 0.75, 1.9, p.slate);
  k.c(g, 0.02, 1.7, -5.0, 1.15, -1.1, p.frame);
  k.s(g, 0.22, -5.0, 2.05, -1.1, p.glow);
  for (let i = 0; i < 11; i++) k.b(g, 1.1, 0.08, 0.32, -7.35, 0.55 + i * 0.3, 3.2 - i * 0.34, p.walnut);
  k.b(g, 2.6, 0.07, 1.1, 4.8, 1.05, 2.4, p.walnut);
  [[-0.9, -0.42], [0.9, -0.42], [-0.9, 0.42], [0.9, 0.42]].forEach(([dx, dz]) => k.b(g, 0.06, 0.72, 0.06, 4.8 + dx * 1.1, 0.66, 2.4 + dz, p.frame));
  [-0.75, 0, 0.75].forEach((dx) => { k.b(g, 0.45, 0.06, 0.45, 4.8 + dx, 0.75, 1.6, p.linen); k.b(g, 0.45, 0.06, 0.45, 4.8 + dx, 0.75, 3.2, p.linen); });
  k.b(g, 3.4, 0.9, 1.1, 4.8, 0.76, -0.6, p.walnut);
  k.b(g, 3.6, 0.08, 1.25, 4.8, 1.25, -0.6, p.white);
  [-1, 0, 1].forEach((dx) => {
    k.c(g, 0.005, 1.2, 4.8 + dx, 3.05, -0.6, p.frame);
    k.s(g, 0.17, 4.8 + dx, 2.35, -0.6, p.glow);
  });
  k.b(g, 5.6, 0.92, 0.7, 4.8, 0.77, -4.1, p.dark);
  k.b(g, 5.6, 1.1, 0.4, 4.8, 2.7, -4.25, p.oak);
  k.b(g, 5.4, 0.04, 0.05, 4.8, 2.12, -4.05, p.glow, false);
  k.b(g, 1.0, 2.4, 0.75, 7.4, 1.5, -4.0, p.white);
  plant(k, p, g, -6.6, 0.3, -3.6);
  plant(k, p, g, 7.3, 0.3, 3.6);
  k.light(g, -2.5, 2.9, 0.5, 9);
  k.light(g, 4.5, 2.9, -0.5, 8);

  return {
    key: "villa", group: g, target: new THREE.Vector3(1, 3, 0), radius: 33, height: 5.5, baseAngle: 0.35,
    entry: [new THREE.Vector3(-0.3, 1.9, 10.5), new THREE.Vector3(-0.3, 1.75, 5.6), new THREE.Vector3(-0.3, 1.65, 3.8)],
    insideYaw: -0.26,
    tick: (t) => {
      const f = flicker(t);
      fireLight.intensity = 5 * f;
      (fire.material as THREE.MeshStandardMaterial).emissiveIntensity = 2.4 * f;
      (water.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.85 + Math.sin(t * 1.3) * 0.12;
    },
  };
}

// ------------------------------------------------------------------ 2. family house (gabled, two storeys)

function house(k: Kit, p: Pal): HomeModel {
  const g = new THREE.Group();
  ground(k, g, p.lawn);
  const W = 6, D = 4, F1 = 0.3, F2 = 3.4, TOP = 6.4;
  // driveway, path, garden
  k.b(g, 3.6, 0.05, 14, 8.5, 0.03, 10, p.stone, false);
  k.b(g, 1.3, 0.05, 8, -1.2, 0.03, 8, p.stone, false);
  [[-12, -5, 1.6], [-14, 4, 1.3, 1], [13, -8, 1.8], [-7, -10, 2.1], [5, -11, 1.9], [-16, 13, 1.2, 1], [17, 12, 1.4]].forEach(([x, z, s, l]) => tree(k, p, g, x, z, s, !!l));
  for (let i = 0; i < 6; i++) k.s(g, 0.5, -5.5 + i * 0.85, 0.4, 5.0, p.leafLight, k.ico);
  // picket fence
  for (let i = 0; i < 22; i++) if (i < 9 || i > 11) k.b(g, 0.08, 0.9, 0.08, -10 + i * 0.85, 0.45, 12, p.white);
  k.b(g, 18.7, 0.08, 0.05, -1.1, 0.75, 12, p.white);

  k.b(g, 2 * W + 0.4, F1, 2 * D + 0.4, 0, F1 / 2, 0, p.stone);
  // ground floor walls with windows and the front door
  k.wall(g, "x", -W, W, D, F1, F2, 0.25, p.siding, [[-3.6, 2.4, 1.1, 2.7], [-1.2, 1.15, F1, 2.55], [2.8, 3.0, 1.0, 2.7]], p.glass, p.frame);
  k.wall(g, "x", -W, W, -D, F1, F2, 0.25, p.siding, [[3.4, 2.2, 1.2, 2.6]], p.glass, p.frame);
  k.wall(g, "z", -D, D, -W, F1, F2, 0.25, p.siding, [[2.2, 1.6, 1.2, 2.6]], p.glass, p.frame);
  k.wall(g, "z", -D, D, W, F1, F2, 0.25, p.siding, [[0, 2.0, 1.2, 2.6]], p.glass, p.frame);
  k.b(g, 2 * W + 0.3, 0.3, 2 * D + 0.3, 0, F2 + 0.15, 0, p.white); // floor between storeys
  // upper floor with lit bedrooms
  k.wall(g, "x", -W, W, D, F2 + 0.3, TOP, 0.25, p.siding, [[-3.6, 1.8, F2 + 1.0, F2 + 2.4], [0, 1.6, F2 + 1.0, F2 + 2.4], [3.6, 1.8, F2 + 1.0, F2 + 2.4]], p.glass, p.frame);
  k.b(g, 2 * W - 0.5, TOP - F2 - 0.4, 2 * D - 0.5, 0, (F2 + 0.3 + TOP) / 2, 0, p.roomGlow, false);
  k.b(g, 2 * W - 0.6, 0.05, 2 * D - 0.6, 0, F2 + 0.33, 0, p.oak, false);
  // gabled roof
  const rise = 2.6, over = 0.6, half = D + over;
  const slope = Math.hypot(half, rise), ang = Math.atan2(rise, half);
  for (const sgn of [1, -1]) {
    const r = k.b(g, 2 * W + 1.2, 0.22, slope, 0, TOP + rise / 2, sgn * half / 2, p.roof);
    r.rotation.x = sgn * ang;
  }
  const tri = new THREE.Shape([new THREE.Vector2(-D, 0), new THREE.Vector2(D, 0), new THREE.Vector2(0, rise * (D / half))]);
  const triGeo = k.track(new THREE.ExtrudeGeometry(tri, { depth: 0.25, bevelEnabled: false }));
  for (const sx of [-W, W - 0.25]) {
    const o = k.mesh(g, triGeo, p.siding);
    o.rotation.y = Math.PI / 2;
    o.position.set(sx + 0.25, TOP, 0);
  }
  k.b(g, 0.9, 2.2, 0.9, -W + 1.0, TOP + 1.6, -1.6, p.brick); // chimney
  // porch
  k.b(g, 3.4, 0.2, 2.2, -1.2, 0.35, D + 1.1, p.stone);
  k.b(g, 3.6, 0.15, 2.4, -1.2, 2.95, D + 1.15, p.roof);
  for (const dx of [-1.6, 1.6]) k.b(g, 0.14, 2.6, 0.14, -1.2 + dx, 1.65, D + 2.15, p.white);
  k.s(g, 0.12, -0.4, 2.6, D + 0.3, p.glow);
  k.light(g, -1.2, 2.5, D + 1.0, 3, 6);
  // garage
  k.b(g, 4.4, 3.0, 6.0, 8.5, 1.5, -0.5, p.siding);
  k.b(g, 3.4, 2.3, 0.08, 8.5, 1.25, 2.52, p.white);
  for (let i = 0; i < 4; i++) k.b(g, 3.4, 0.03, 0.1, 8.5, 0.5 + i * 0.55, 2.56, p.dark, false);
  k.b(g, 4.8, 0.2, 6.6, 8.5, 3.1, -0.5, p.roof);

  // interior — living room (left), dining + kitchen (right)
  k.b(g, 2 * W - 0.3, 0.02, 2 * D - 0.3, 0, F1 + 0.01, 0, p.oak, false);
  k.b(g, 0.6, 2.9, 2.6, -W + 0.4, F1 + 1.45, -1.6, p.brick);
  const fire = k.b(g, 0.08, 0.5, 1.1, -W + 0.72, F1 + 0.55, -1.6, p.fire, false);
  const fireLight = k.light(g, -W + 1.4, F1 + 0.8, -1.6, 4, 6, 0xff7a2e);
  k.b(g, 0.3, 0.08, 2.8, -W + 0.75, F1 + 1.3, -1.6, p.walnut); // mantel
  k.b(g, 3.2, 0.02, 2.6, -3.4, F1 + 0.03, -0.8, p.rug, false);
  k.b(g, 1.0, 0.45, 2.8, -1.6, F1 + 0.25, -0.8, p.sage); // sofa facing the fire
  k.b(g, 0.25, 0.55, 2.8, -1.2, F1 + 0.7, -0.8, p.sage);
  k.b(g, 0.9, 0.4, 0.9, -4.2, F1 + 0.22, 1.6, p.linen); // armchair
  k.b(g, 1.0, 0.36, 0.7, -3.3, F1 + 0.2, -0.8, p.walnut); // coffee table
  // bookshelf on the back wall
  k.b(g, 2.6, 2.4, 0.4, -3.4, F1 + 1.2, -D + 0.35, p.walnut);
  for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++)
    k.b(g, 0.12, 0.38, 0.26, -4.4 + i * 0.4, F1 + 0.35 + r * 0.58, -D + 0.45, [p.burgundy, p.linen, p.sage, p.brass][(r + i) % 4], false);
  // stairs to the upper floor
  for (let i = 0; i < 10; i++) k.b(g, 1.0, 0.18, 0.3, 0.2, F1 + 0.1 + i * 0.3, -D + 0.5 + i * 0.3, p.oak);
  // dining
  k.b(g, 2.0, 0.07, 1.0, 2.0, F1 + 0.75, 1.4, p.oak);
  for (const dx of [-0.6, 0.6]) for (const dz of [-0.75, 0.75]) k.b(g, 0.45, 0.06, 0.45, 2.0 + dx, F1 + 0.45, 1.4 + dz, p.walnut);
  k.c(g, 0.005, 1.4, 2.0, F2 - 0.7, 1.4, p.frame);
  k.s(g, 0.28, 2.0, F2 - 1.45, 1.4, p.glow);
  // kitchen along the right and back walls
  k.b(g, 0.7, 0.92, 5.0, W - 0.5, F1 + 0.46, -0.6, p.white);
  k.b(g, 0.72, 0.05, 5.0, W - 0.5, F1 + 0.94, -0.6, p.slate);
  k.b(g, 0.4, 0.9, 5.0, W - 0.35, F1 + 2.1, -0.6, p.sage);
  k.b(g, 3.0, 0.92, 0.7, 3.4, F1 + 0.46, -D + 0.5, p.white);
  plant(k, p, g, -W + 0.7, F1, D - 0.7);
  k.light(g, -2.8, 2.9, 0, 7);
  k.light(g, 2.6, 2.9, 0.4, 6);

  return {
    key: "house", group: g, target: new THREE.Vector3(1.5, 3.5, 0), radius: 30, height: 5.5, baseAngle: -0.4,
    entry: [new THREE.Vector3(-1.2, 1.9, 11), new THREE.Vector3(-1.2, 1.7, 6.2), new THREE.Vector3(-1.2, 1.65, 3.2), new THREE.Vector3(0.6, 1.65, 2.6)],
    insideYaw: -1.15,
    tick: (t) => {
      const f = flicker(t + 3);
      fireLight.intensity = 4 * f;
      (fire.material as THREE.MeshStandardMaterial).emissiveIntensity = 2.4 * f;
    },
  };
}

// ------------------------------------------------------------------ 3. city penthouse

function windowTexture(k: Kit, seed: number) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 512;
  const x = c.getContext("2d")!;
  x.fillStyle = "#15171d";
  x.fillRect(0, 0, 256, 512);
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let r = 0; r < 16; r++)
    for (let col = 0; col < 8; col++) {
      const v = rnd();
      x.fillStyle = v < 0.45 ? "#262a33" : v < 0.8 ? "#ffcf8a" : v < 0.93 ? "#f6e6c8" : "#9fc4ff";
      x.globalAlpha = v < 0.45 ? 1 : 0.55 + rnd() * 0.45;
      x.fillRect(col * 32 + 5, r * 32 + 6, 22, 20);
    }
  const t = k.track(new THREE.CanvasTexture(c));
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function penthouse(k: Kit, p: Pal): HomeModel {
  const g = new THREE.Group();
  ground(k, g, p.asphalt);
  const H = 42;
  const tex = windowTexture(k, 7);
  const facade = (w: number, h: number, d: number, seed: number) => {
    const t = seed === 7 ? tex : k.track(tex.clone());
    t.repeat.set(Math.max(1, Math.round(w / 6)), h / 24);
    t.offset.set(seed * 0.13, 0);
    t.needsUpdate = true;
    return k.std({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.65, roughness: 0.6, metalness: 0.3 });
  };
  // the tower
  k.b(g, 14, H, 14, 0, H / 2, 0, facade(14, H, 14, 7));
  k.b(g, 15, 0.4, 15, 0, H + 0.2, 0, p.dark);
  // surrounding skyline (instanced variety)
  let s = 42;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 46; i++) {
    const a = rnd() * Math.PI * 2, r = 30 + rnd() * 120;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    // keep the camera's side of the tower clear so the penthouse (and the headline) stay readable
    if ((z > -12 && r < 85) || (x < -10 && z > -30 && r < 110)) continue;
    const w = 8 + rnd() * 10, h = 14 + rnd() * 60, d = 8 + rnd() * 10;
    k.b(g, w, h, d, x, h / 2, z, facade(w, h, d, i), false);
  }
  // street lights / avenues glowing below
  for (let i = -6; i <= 6; i++) k.b(g, 0.3, 0.05, 180, i * 22, 0.05, 0, p.glow, false);

  // penthouse level
  const Y = H + 0.4;
  k.b(g, 13.6, 0.05, 13.6, 0, Y + 0.02, 0, p.oak, false);
  k.b(g, 12, 3.6, 0.05, 0, Y + 1.8, 2.5, p.glass, false); // front glazing
  for (let i = 0; i <= 6; i++) if (i !== 3) k.b(g, 0.06, 3.6, 0.08, -6 + i * 2, Y + 1.8, 2.5, p.frame);
  k.b(g, 0.05, 3.6, 9, -6, Y + 1.8, -2, p.glass, false);
  k.b(g, 0.05, 3.6, 9, 6, Y + 1.8, -2, p.glass, false);
  k.b(g, 12, 3.6, 0.25, 0, Y + 1.8, -6.5, p.slate);
  k.b(g, 13.4, 0.35, 10.4, 0, Y + 3.78, -1.8, p.white);
  k.b(g, 11, 0.04, 0.12, 0, Y + 3.58, 2.1, p.glow, false);
  // terrace
  k.b(g, 13.6, 1.0, 0.04, 0, Y + 0.5, 6.8, p.glass, false);
  k.b(g, 13.6, 0.05, 0.08, 0, Y + 1.02, 6.8, p.frame);
  const water = k.b(g, 4.4, 0.06, 2.2, 3.6, Y + 0.08, 5.0, p.water, false);
  for (const dx of [-4.6, -3.4]) k.b(g, 0.7, 0.25, 1.8, dx, Y + 0.2, 4.9, p.linen);
  plant(k, p, g, -6.2, Y, 6.2);
  plant(k, p, g, 6.2, Y, 3.2);
  // loft interior
  k.b(g, 4.4, 0.02, 3.0, -1.2, Y + 0.05, -0.6, p.rug, false);
  k.b(g, 3.6, 0.42, 1.0, -1.2, Y + 0.25, -2.2, p.linen); // sofa facing the view
  k.b(g, 3.6, 0.6, 0.25, -1.2, Y + 0.6, -2.65, p.linen);
  k.b(g, 0.5, 0.42, 0.14, -0.4, Y + 0.6, -2.45, p.burgundy);
  k.c(g, 0.6, 0.3, -1.2, Y + 0.2, -0.6, p.brass);
  // grand piano
  k.c(g, 0.85, 0.3, 3.4, Y + 1.0, -0.4, p.piano);
  k.b(g, 1.4, 0.3, 0.8, 3.4, Y + 1.0, 0.4, p.piano);
  for (const [dx, dz] of [[-0.5, 0.6], [0.5, 0.6], [0, -1.1]]) k.c(g, 0.06, 0.85, 3.4 + dx, Y + 0.45, -0.4 + dz, p.piano);
  // kitchen and dining at the back
  k.b(g, 5.0, 0.92, 0.7, -2.5, Y + 0.46, -5.9, p.dark);
  k.b(g, 5.0, 1.1, 0.4, -2.5, Y + 2.3, -6.15, p.walnut);
  k.b(g, 2.8, 0.95, 1.0, -2.5, Y + 0.48, -4.3, p.white);
  [-1, 0, 1].forEach((dx) => { k.c(g, 0.005, 1.0, -2.5 + dx * 0.9, Y + 3.1, -4.3, p.frame); k.s(g, 0.16, -2.5 + dx * 0.9, Y + 2.55, -4.3, p.glow); });
  // bedroom behind a glass partition
  k.b(g, 0.05, 3.5, 4.5, 2.2, Y + 1.75, -4.2, p.glass, false);
  k.b(g, 2.2, 0.5, 2.4, 4.3, Y + 0.3, -4.6, p.linen);
  k.b(g, 2.2, 1.0, 0.15, 4.3, Y + 0.6, -6.0, p.walnut);
  k.b(g, 2.0, 1.2, 0.05, -2.5, Y + 2.0, -6.35, p.burgundy);
  k.light(g, -1.5, Y + 3.0, -1.5, 9);
  k.light(g, 3.0, Y + 3.0, -3.5, 6);

  return {
    key: "penthouse", group: g, target: new THREE.Vector3(0, H - 4, 0), radius: 46, height: 14, baseAngle: 0.5,
    entry: [new THREE.Vector3(0, Y + 2.4, 16), new THREE.Vector3(0.0, Y + 1.8, 7.5), new THREE.Vector3(0.0, Y + 1.7, 3.6), new THREE.Vector3(1.0, Y + 1.65, 1.6)],
    insideYaw: -0.2,
    tick: (t) => {
      (water.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.85 + Math.sin(t * 1.3) * 0.12;
    },
  };
}

// ------------------------------------------------------------------ world

export interface World {
  scene: THREE.Scene;
  sun: THREE.DirectionalLight;
  get: (key: HomeKey) => HomeModel;
  dispose: () => void;
}

export function createWorld(shadows: boolean): World {
  const k = new Kit(shadows);
  const p = palette(k);
  const scene = new THREE.Scene();

  const skyGeo = k.track(new THREE.SphereGeometry(400, 32, 16));
  const skyMat = k.track(new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { top: { value: new THREE.Color(0x0e1630) }, mid: { value: new THREE.Color(0x3d4673) }, horizon: { value: new THREE.Color(0xf0a070) } },
    vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader:
      "uniform vec3 top; uniform vec3 mid; uniform vec3 horizon; varying vec3 vP;" +
      "void main(){ float h = max(vP.y, 0.0); vec3 c = mix(horizon, mid, smoothstep(0.0, 0.18, h)); c = mix(c, top, smoothstep(0.18, 0.75, h));" +
      "float glow = pow(max(dot(normalize(vec3(-0.75, 0.05, -0.65)), vP), 0.0), 18.0); c += vec3(1.0, 0.55, 0.3) * glow * 0.55;" +
      "gl_FragColor = vec4(c, 1.0); }",
  }));
  const sky = new THREE.Mesh(skyGeo, skyMat);
  sky.frustumCulled = false;
  scene.add(sky);
  scene.fog = new THREE.Fog(0x2f3352, 70, 220);

  const starPos: number[] = [];
  for (let i = 0; i < 500; i++) {
    const th = Math.random() * Math.PI * 2, ph = Math.random() * 0.9 + 0.35;
    starPos.push(Math.cos(th) * Math.cos(ph) * 350, Math.sin(ph) * 350, Math.sin(th) * Math.cos(ph) * 350);
  }
  const starGeo = k.track(new THREE.BufferGeometry());
  starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, k.track(new THREE.PointsMaterial({ color: 0xffffff, size: 1.1, sizeAttenuation: false, transparent: true, opacity: 0.7, fog: false })));
  scene.add(stars);

  scene.add(new THREE.HemisphereLight(0x8fa3c8, 0x2b2a26, 0.6));
  const sun = new THREE.DirectionalLight(0xffb27a, 1.5);
  if (shadows) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 120 });
    sun.shadow.bias = -0.0005;
  }
  scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(0x6f7fb0, 0.35);
  fill.position.set(25, 18, 30);
  scene.add(fill);

  const builders: Record<HomeKey, () => HomeModel> = { villa: () => villa(k, p), house: () => house(k, p), penthouse: () => penthouse(k, p) };
  const built = new Map<HomeKey, HomeModel>();
  return {
    scene,
    sun,
    get(key) {
      let m = built.get(key);
      if (!m) {
        m = builders[key]();
        m.group.visible = false;
        scene.add(m.group);
        built.set(key, m);
      }
      // keep the sun and its shadow camera on the chosen home
      sun.target.position.copy(m.target);
      sun.position.copy(m.target).add(new THREE.Vector3(-34, 16, -18));
      // sky follows the camera height so the penthouse view still sees the horizon
      sky.position.set(0, m.target.y, 0);
      stars.position.set(0, m.target.y, 0);
      return m;
    },
    dispose: () => k.dispose(),
  };
}
