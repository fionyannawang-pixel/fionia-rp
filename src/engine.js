import {
  trimDefaults,
  currentCut,
  currentHair,
  cropped,
  styleAddons,
  petTypes,
} from "./rules.js";
import { Daylight, registerLighting } from "./daylight.js";
import * as THREE from "../vendor/build/three.module.min.js";
import { GLTFLoader } from "../vendor/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "../vendor/examples/jsm/utils/SkeletonUtils.js";
const V = {
  sub: (a, b) => a.map((v, i) => v - b[i]),
  dot: (a, b) => a.reduce((s, v, i) => s + v * b[i], 0),
  cross: (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ],
  norm: (a) => {
    let l = Math.hypot(...a) || 1;
    return a.map((v) => v / l);
  },
};
function rgb(h) {
  if (Array.isArray(h)) return h;
  let s = h.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);
}
function tri(out, a, b, c, na, nb, nc) {
  let n = V.norm(V.cross(V.sub(b, a), V.sub(c, a)));
  out.push(...a, ...(na || n), ...b, ...(nb || n), ...c, ...(nc || n));
}
function box() {
  let o = [];
  for (let [n, u, v] of [
    [
      [1, 0, 0],
      [0, 0, -1],
      [0, 1, 0],
    ],
    [
      [-1, 0, 0],
      [0, 0, 1],
      [0, 1, 0],
    ],
    [
      [0, 1, 0],
      [1, 0, 0],
      [0, 0, -1],
    ],
    [
      [0, -1, 0],
      [1, 0, 0],
      [0, 0, 1],
    ],
    [
      [0, 0, 1],
      [1, 0, 0],
      [0, 1, 0],
    ],
    [
      [0, 0, -1],
      [-1, 0, 0],
      [0, 1, 0],
    ],
  ]) {
    let p = (i, j) => n.map((x, k) => (x + i * u[k] + j * v[k]) * 0.5),
      a = p(-1, -1),
      b = p(1, -1),
      c = p(1, 1),
      d = p(-1, 1);
    tri(o, a, b, c, n, n, n);
    tri(o, a, c, d, n, n, n);
  }
  return o;
}
function sphere(n = 14, m = 9) {
  let o = [];
  let p = (i, j) => {
    let t = (Math.PI * j) / m,
      a = (2 * Math.PI * i) / n;
    return [Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a)];
  };
  for (let j = 0; j < m; j++)
    for (let i = 0; i < n; i++) {
      let a = p(i, j),
        b = p(i + 1, j),
        c = p(i + 1, j + 1),
        d = p(i, j + 1);
      tri(o, a, b, c, a, b, c);
      tri(o, a, c, d, a, c, d);
    }
  return o;
}
function lathe(profile, n = 16) {
  let o = [];
  let p = (i, j) => {
    let [y, r] = profile[j],
      a = (i * 2 * Math.PI) / n;
    return [r * Math.cos(a), y, r * Math.sin(a)];
  };
  for (let j = 0; j < profile.length - 1; j++)
    for (let i = 0; i < n; i++) {
      let a = p(i, j),
        b = p(i + 1, j),
        c = p(i + 1, j + 1),
        d = p(i, j + 1);
      tri(o, a, d, c);
      tri(o, a, c, b);
    }
  return o;
}
function cylinder(n = 14) {
  return lathe(
    [
      [-0.5, 0],
      [-0.5, 1],
      [0.5, 1],
      [0.5, 0],
    ],
    n,
  );
}
function sculpt(n = 24, m = 16, power = 0.78) {
  let o = [];
  let p = (i, j) => {
    let t = (Math.PI * j) / m,
      a = (2 * Math.PI * i) / n,
      sp = (v) => Math.sign(v) * Math.pow(Math.abs(v), power);
    return [
      sp(Math.sin(t) * Math.cos(a)),
      sp(Math.cos(t)),
      sp(Math.sin(t) * Math.sin(a)),
    ];
  };
  for (let j = 0; j < m; j++)
    for (let i = 0; i < n; i++) {
      let a = p(i, j),
        b = p(i + 1, j),
        c = p(i + 1, j + 1),
        d = p(i, j + 1),
        normal = (v) =>
          V.norm(
            v.map((x) => Math.sign(x) * Math.pow(Math.abs(x), 2 / power - 1)),
          );
      tri(o, a, b, c, normal(a), normal(b), normal(c));
      tri(o, a, c, d, normal(a), normal(c), normal(d));
    }
  return o;
}
function gable() {
  let o = [],
    a = [-0.5, 0, -0.5],
    b = [0.5, 0, -0.5],
    c = [0.5, 0, 0.5],
    d = [-0.5, 0, 0.5],
    e = [0, 1, -0.5],
    f = [0, 1, 0.5];
  for (let t of [
    [a, e, b],
    [d, c, f],
    [a, d, f],
    [a, f, e],
    [b, e, f],
    [b, f, c],
    [a, b, c],
    [a, c, d],
  ])
    tri(o, ...t);
  return o;
}
const G = {
  gable: gable(),
  chibihead: sculpt(),
  limb: lathe(
    [
      [-0.5, 0],
      [-0.47, 0.65],
      [-0.35, 0.88],
      [0.2, 1],
      [0.42, 0.85],
      [0.5, 0],
    ],
    14,
  ),
  lock: lathe(
    [
      [-1, 0],
      [-0.65, 0.45],
      [-0.2, 0.83],
      [0.4, 1],
      [0.8, 0.66],
      [1, 0],
    ],
    14,
  ),
  box: box(),
  ball: sphere(),
  fine: sphere(24, 16),
  cyl: cylinder(),
  cone: lathe(
    [
      [-0.5, 0],
      [-0.5, 1],
      [0.5, 0],
    ],
    12,
  ),
  skirt: lathe(
    [
      [-0.5, 0],
      [-0.5, 1],
      [-0.32, 0.96],
      [0.5, 0.55],
      [0.5, 0],
    ],
    20,
  ),
  shirt: lathe(
    [
      [-0.5, 0],
      [-0.5, 0.73],
      [-0.1, 0.79],
      [0.28, 1],
      [0.46, 0.79],
      [0.5, 0.35],
      [0.5, 0],
    ],
    20,
  ),
  hair: lathe(
    [
      [-0.5, 0.93],
      [-0.1, 1],
      [0.35, 0.96],
      [0.72, 0.75],
      [0.95, 0.38],
      [1, 0],
    ],
    24,
  ),
};
function rotate(v, r) {
  let [x, y, z] = v,
    [a, b, c] = r || [0, 0, 0];
  let s = Math.sin(a),
    q = Math.cos(a);
  [y, z] = [y * q - z * s, y * s + z * q];
  s = Math.sin(b);
  q = Math.cos(b);
  [x, z] = [x * q + z * s, -x * s + z * q];
  s = Math.sin(c);
  q = Math.cos(c);
  [x, y] = [x * q - y * s, x * s + y * q];
  return [x, y, z];
}
class Batch {
  constructor() {
    this.a = [];
    this.actors = [];
    this.props = [];
  }
  add(type, pos, scale, color, rot = [0, 0, 0], parent = null) {
    let geo = typeof type === "string" ? G[type] : type,
      cl = rgb(color).map((x) =>
        x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4,
      );
    for (let i = 0; i < geo.length; i += 6) {
      let p = rotate(
        [geo[i] * scale[0], geo[i + 1] * scale[1], geo[i + 2] * scale[2]],
        rot,
      ).map((v, k) => v + pos[k]);
      let n = rotate(
        [geo[i + 3] / scale[0], geo[i + 4] / scale[1], geo[i + 5] / scale[2]],
        rot,
      );
      if (parent) {
        p = rotate(p, parent.r).map((v, k) => v + parent.p[k]);
        n = rotate(n, parent.r);
      }
      this.a.push(...p, ...V.norm(n), ...cl);
    }
    return this;
  }
}
const loader = new GLTFLoader();
async function asset(name) {
  if (globalThis.FioniaFiles) {
    const base64 = globalThis.FioniaFiles[name];
    if (!base64) throw Error("Missing GLB " + name);
    const bytes = Uint8Array.fromBase64
      ? Uint8Array.fromBase64(base64)
      : Uint8Array.from(atob(base64), (s) => s.charCodeAt(0));
    delete globalThis.FioniaFiles[name];
    return loader.parseAsync(bytes.buffer, "");
  }
  return loader.loadAsync(
    new URL("../assets/" + name + ".glb", import.meta.url).href,
  );
}
// Keep shared, pre-allocated buffers. Upload only when the camera moves.
const planting = new Map();
let oldView = "",
  occluded = 0;
function plant(o, far) {
  let set = planting.get(o.geometry);
  if (!set) {
    const kind = /^(Apple|Birch|Linden)/.test(o.name)
      ? "tree"
      : o.name.startsWith("Posy")
        ? "flower"
        : "bush";
    set = { kind, far, plants: [] };
    planting.set(o.geometry, set);
  }
  set.plants.push(o);
}
function finishGarden() {
  for (const [geometry, set] of planting) {
    const make = (g, shadow) => {
      const m = new THREE.InstancedMesh(
        g,
        set.plants[0].material,
        set.plants.length,
      );
      m.frustumCulled = false;
      m.receiveShadow = true;
      m.castShadow = shadow;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      town.scene.add(m);
      return m;
    };
    set.nearMesh = make(geometry, true);
    set.farMesh = make(set.far.geometry, false);
    for (const o of set.plants) o.removeFromParent();
  }
}
const clipMatrix = new THREE.Matrix4(),
  viewFrustum = new THREE.Frustum(),
  bounds = new THREE.Sphere();
function updateGarden(cam, target) {
  const stamp = cam.position.toArray().concat(target, cam.aspect).join(",");
  if (stamp === oldView) return;
  oldView = stamp;
  occluded = 0;
  cam.updateMatrixWorld();
  clipMatrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  viewFrustum.setFromProjectionMatrix(clipMatrix);
  const [tx, ty, tz] = target,
    dx = cam.position.x - tx,
    dy = cam.position.y - ty,
    dz = cam.position.z - tz;
  const length2 = dx * dx + dy * dy + dz * dz;
  for (const { kind, plants, nearMesh, farMesh } of planting.values()) {
    const tree = kind === "tree",
      flower = kind === "flower";
    nearMesh.count = farMesh.count = 0;
    for (const o of plants) {
      const { x, z } = o.position,
        s = o.scale.x,
        y = o.position.y + (tree ? 3.74 : 0.43) * s;
      const dist = Math.hypot(tx - x, tz - z);
      if (!tree && dist > (flower ? 21 : 32)) continue;
      bounds.center.set(x, y, z);
      bounds.radius = (tree ? 3.98 : 1.16) * s;
      const near = dist < (tree ? 19 : flower ? 10 : 12);
      if (!viewFrustum.intersectsSphere(bounds) && !(near && dist < 11))
        continue;
      if (tree && dist < 17) {
        const t = Math.max(
          0,
          Math.min(
            1,
            ((x - tx) * dx + (y - ty) * dy + (z - tz) * dz) / length2,
          ),
        );
        const root = Math.max(
          0,
          Math.min(
            1,
            ((x - tx) * dx + (z - tz) * dz) / (dx * dx + dz * dz + 0.00001),
          ),
        );
        const trunk =
          root > 0.03 &&
          Math.hypot(tx + root * dx - x, tz + root * dz - z) < 0.41 * s;
        if (
          trunk ||
          (t > 0.03 &&
            Math.hypot(tx + t * dx - x, ty + t * dy - y, tz + t * dz - z) <
              2.26 * s)
        ) {
          occluded++;
          continue;
        }
      }
      const mesh = near ? nearMesh : farMesh;
      mesh.setMatrixAt(mesh.count++, o.matrixWorld);
    }
    for (const mesh of [nearMesh, farMesh]) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
class Precipitation {
  constructor(scene) {
    this.model = new THREE.Object3D();
    this.systems = ["rain", "snow"].map((k, i) => {
      const geo = i
        ? new THREE.IcosahedronGeometry(0.034, 0)
        : new THREE.BoxGeometry(0.011, 0.206, 0.011);
      const mat = new THREE.MeshBasicMaterial({
        color: i ? 0xfffcf2 : 0xbcdae9,
        transparent: true,
        opacity: i ? 0.9 : 0.67,
        depthWrite: false,
      });
      const m = new THREE.InstancedMesh(geo, mat, i ? 170 : 240);
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.visible = false;
      scene.add(m);
      return m;
    });
  }
  update(weather, center, now) {
    const m = this.systems[weather === "snow" ? 1 : 0],
      rain = weather === "rain",
      obj = this.model;
    for (const o of this.systems) o.visible = false;
    if (!rain && weather !== "snow") return;
    m.visible = true;
    obj.rotation.z = rain ? -0.178 : 0;
    for (let i = 0; i < m.count; i++) {
      const x = ((i * 7.129 + now * 0.56) % 16) - 8,
        z = ((i * 4.783) % 16) - 8;
      const y = 9 - ((now * (rain ? 8.21 : 1.27) + i * 1.377) % 9);
      obj.position.set(
        center[0] + x + (rain ? 0 : 0.335 * Math.sin(now + i)),
        y,
        center[2] + z,
      );
      obj.updateMatrix();
      m.setMatrixAt(i, obj.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  }
}

let body, closet, town, room, extras, grove;
export async function ready() {
  [body, closet, town, room, extras, grove] = await Promise.all(
    ["willow", "wardrobe", "willowtown", "parlour", "companions", "grove"].map(
      asset,
    ),
  );
  const commons = await asset("commons");
  for (const o of [...commons.scene.children]) room.scene.add(o);
  const chunks = new Map();
  // Move trees and their shadows off both southern shopfronts.
  const border = {
    Apple004: [20.1, 27],
    Birch005: [32.6, 24.7],
    Birch006: [32, 28.6],
    Birch007: [31.4, 32.3],
    Birch011: [-20, 27],
    Birch012: [-32, 28.4],
    Birch013: [-32.5, 23.6],
    Linden010: [-31.6, 32.4],
  };
  for (const o of town.scene.children) {
    const pos = border[o.name.replace(".", "")];
    if (pos) o.position.set(pos[0], o.position.y, pos[1]);
  }
  town.scene.updateMatrixWorld(true);
  town.scene.traverse((o) => {
    if (!o.isMesh) return;
    registerLighting(o);
    o.castShadow = o.name !== "Meadow";
    o.receiveShadow = true;
    if (o.name.startsWith("House_") || o.name === "Meadow" || o.name === "Well")
      return;
    const distant = grove.scene.getObjectByName(
      "Far_" + o.name.replace(/_?\d{3}$/, ""),
    );
    if (distant) {
      plant(o, distant);
      return;
    }
    const key =
      o.geometry.uuid +
      "_" +
      Math.floor(o.position.x / 16) +
      "_" +
      Math.floor(o.position.z / 16);
    if (!chunks.has(key)) chunks.set(key, []);
    chunks.get(key).push(o);
  });
  finishGarden();
  for (const group of chunks.values()) {
    if (group.length < 2) continue;
    const first = group[0],
      i = new THREE.InstancedMesh(first.geometry, first.material, group.length);
    group.forEach((o, k) => {
      i.setMatrixAt(k, o.matrixWorld);
      o.removeFromParent();
    });
    i.castShadow = !first.name.startsWith("Sedge");
    i.receiveShadow = true;
    i.computeBoundingSphere();
    town.scene.add(i);
  }
  for (const o of [...room.scene.children])
    if (o.name.startsWith("Prop_")) extras.scene.add(o);
  room.scene.traverse((o) => {
    if (o.isMesh) registerLighting(o);
    if (o.isMesh) o.castShadow = o.receiveShadow = true;
  });
  const base = body.scene.getObjectByName("Willow"),
    wardrobe = closet.scene.getObjectByName("Willow");
  let skin;
  base.traverse((o) => {
    if (o.isSkinnedMesh) skin = o.skeleton;
  });
  for (const child of [...wardrobe.children]) {
    if (child.isBone) continue;
    child.traverse((m) => {
      if (m.isSkinnedMesh) {
        if (!m.skeleton.bones.every((b, i) => skin.bones[i].name === b.name))
          throw Error("Wardrobe joint mismatch");
        m.bind(skin, m.bindMatrix);
      }
    });
    base.add(child);
  }
  // Preserve independently adjustable bone proportions during clip playback.
  for (const a of body.animations)
    a.tracks = a.tracks.filter((t) => t.name.endsWith(".quaternion"));
}
const dyes = {
  Check: ["shirt", 1],
  Warp: ["shirt", 1.39],
  Cross: ["shirt", 1.76],
  Purl: ["Ivory", 0.83],
  Cord: ["bottom", 1],
  Chino: ["bottom", 1],
  PocketEdge: ["bottom", 0.69],
  PocketFlap: ["bottom", 1.12],
  Denim: ["bottom", 1],
  Canvas: ["shoes", 1],
  Rain: ["shoes", 1],
  SoftHair: ["hair", 1],
  Tress: ["hair", 1.12],
  HairShadow: ["hair", 0.8],
  DotEye: ["eyes", 1],
  Tea: ["eyes", 0.65],
  Velvet: ["Ribbon", 1],
  Pin: ["Metal", 1],
  Bell: ["Gold", 1],
  Milk: ["Linen", 1],
  Daisy: ["Petals", 1],
  Buttons: ["Gold", 1],
  Fleece: ["shirt", 1],
  Card: ["shirt", 1],
  Quilt: ["shirt", 1],
  Cable: ["shirt", 1.34],
  Rib: ["shirt", 0.74],
  Weave: ["shirt", 1],
  StrapDress: ["bottom", 1],
  Kilt: ["bottom", 1],
  Twill: ["bottom", 1],
  Gingham: ["bottom", 0.71],
  Edge: ["bottom", 0.49],
  Berry: ["ink", 1],
  Sprig: ["Leaves", 1],
  Mary: ["shoes", 1],
  ShoeEdge: ["Sole", 1],
  Hair: ["hair", 1],
  HairSun: ["hair", 1.33],
  HairDeep: ["hair", 0.6],
  HairGlint: ["hair", 2.08],
  Skin: ["skin", 1],
  RoseCheck: ["shirt", 1],
  RoseSkirt: ["bottom", 1],
  Batiste: ["Pocket", 1],
  Poplin: ["shirt", 1],
  Drill: ["bottom", 1],
  Navy: ["Collar", 1],
  PipingRose: ["Linen", 0.94],
  LeafThread: ["Strap", 1],
  BowShadow: ["Strap", 0.7],
  TieShade: ["NeckBow", 0.75],
  Press: ["bottom", 0.76],
  Pique: ["Sock", 1],
  Shirt: ["shirt", 1],
  ShirtShade: ["shirt", 0.53],
  Bottom: ["bottom", 1],
  BottomShade: ["bottom", 0.58],
  Shoe: ["shoes", 1],
  Brow: ["brow", 1],
  Eye: ["eyes", 1],
  IrisLight: ["eyes", 2.65],
};
// Procedural fabric coordinates are attached to the undeformed mesh, so stitches
// travel with the skin instead of sliding when a joint bends.
function printMaterial(material, uniforms) {
  const quilt = material.name === "Quilt",
    gingham = ["RoseCheck", "RoseSkirt", "Batiste", "Pocket"].includes(
      material.name,
    ),
    knit = ["Fleece", "Card", "Twill", "StrapDress", "Rib", "Cord"].includes(
      material.name,
    );
  material.customProgramCacheKey = () =>
    "fioni-fabric-" + quilt + knit + gingham;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader =
      "varying vec3 vCloth;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n vCloth=position;",
      );
    shader.fragmentShader =
      "varying vec3 vCloth; uniform float repeatScale; uniform float motif; uniform vec3 ink;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
   #include <color_fragment>
   ${
     quilt
       ? `vec2 qf=vec2(vCloth.x+vCloth.y,vCloth.x-vCloth.y)*6.8;
    vec2 seam=abs(fract(qf)-.5);
    diffuseColor.rgb*=.73+.32*smoothstep(.0,.125,min(seam.x,seam.y));`
       : knit
         ? `
    vec2 yarn=vec2(vCloth.x+vCloth.z*.52,vCloth.y)*39.;
    float fine=1.-smoothstep(.28,.85,fwidth(yarn.x));
    diffuseColor.rgb*=1.+fine*(.089*cos(yarn.x*6.28)+.039*cos(yarn.y*6.28+3.*abs(fract(yarn.x)-.5)));`
         : ""
   }
   ${
     gingham
       ? `
    vec2 grid=vec2(vCloth.x-vCloth.z*.5,vCloth.y)*31.35;
    vec2 width=max(vec2(.001),fwidth(grid));
    vec2 check=(1.-smoothstep(vec2(.24)-.5*width,vec2(.24)+.5*width,abs(fract(grid)-.5)));
    vec2 amount=(vec2(.5)-check)*(1.-smoothstep(vec2(.33),vec2(.99),width));
    diffuseColor.rgb*=1.+.105*(amount.x+amount.y);`
       : ""
   }
   if(motif>0.5 && vCloth.y < 1.4){
     vec2 p=vec2(vCloth.x + vCloth.z*0.38,vCloth.y) * (9.0 / repeatScale);
     vec2 w=clamp(fwidth(p),0.001,0.32);
     vec2 d=abs(fract(p)-.5);
     vec2 bar=1.-smoothstep(vec2(.185)-w*.5,vec2(.185)+w*.5,d);
     float weight=0.;
     if(motif<1.5) weight=bar.y*.89;
     else if(motif<2.5) weight=.38*(bar.x+bar.y)+.15*bar.x*bar.y;
     else{
       p.x+=mod(floor(p.y),2.)*.5;
       vec2 q=fract(p)-.5;
       float r=length(q);
       float radius=motif<3.5?.157:.22+.069*cos(5.*atan(q.y,q.x));
       weight=1.-smoothstep(radius-w.x*.48,radius+w.x*.48,r);
       if(motif>3.5 && r<.076)weight=.21;
     }
     diffuseColor.rgb=mix(diffuseColor.rgb,ink,weight*.91);
   }`,
      );
  };
}

class Actor {
  constructor() {
    this.root = clone(body.scene);
    this.nodes = {};
    this.dyes = new Map();
    this.fabric = {
      ink: { value: new THREE.Color() },
      repeatScale: { value: 1 },
      motif: { value: 0 },
    };
    this.morphs = [];
    this.root.traverse((o) => {
      this.nodes[o.name] = o;
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = false;
        o.frustumCulled = false;
        const m = o.material;
        if (!this.dyes.has(m.name)) this.dyes.set(m.name, m.clone());
        o.material = this.dyes.get(m.name);
        if (o.morphTargetDictionary) this.morphs.push(o);
      }
    });
    for (const n of [
      "Shirt",
      "Bottom",
      "RoseCheck",
      "RoseSkirt",
      "Batiste",
      "Pocket",
      "Poplin",
      "Drill",
      "Fleece",
      "Card",
      "Quilt",
      "Twill",
      "StrapDress",
      "Rib",
      "Kilt",
      "Weave",
      "Check",
      "Warp",
      "Cross",
      "Cord",
      "Chino",
      "Denim",
      "PocketFlap",
      "Gingham",
      "Edge",
    ])
      printMaterial(this.dyes.get(n), this.fabric);
    // Grip in the imported rest pose. World space is recomputed after the walk clip.
    this.palm = this.nodes.ForeL.worldToLocal(
      new THREE.Vector3(0.425, 0.693, 0.092),
    );
    this.mixer = new THREE.AnimationMixer(this.root);
    this.actions = Object.fromEntries(
      body.animations.map((c) => [c.name, this.mixer.clipAction(c)]),
    );
    this.start = performance.now() / 1000;
  }
  morph(key, value) {
    for (const m of this.morphs) {
      const i = m.morphTargetDictionary[key];
      if (i !== undefined) m.morphTargetInfluences[i] = value;
    }
  }
  style(a, act) {
    const sleep = act === "rest",
      sit = act === "sit";
    const n = this.nodes;
    for (const [k, m] of this.dyes) {
      if (Object.hasOwn(trimDefaults, k)) m.color.set(a[k] || trimDefaults[k]);
      const d = dyes[k];
      if (d && a[d[0]]) m.color.set(a[d[0]]).multiplyScalar(d[1]);
    }
    const hair = currentHair(a.style),
      cut = currentCut(a.outfit);
    const short = cropped.includes(hair),
      round = a.expression !== "calm";
    const f = (key, on) => (n["F_" + key].visible = !!on);
    n.Lids.visible = sleep;
    n.Eyes.visible = round && !sleep;
    f("Eye", !round && !short && !sleep);
    f("Gaze", !round && short && !sleep);
    f("Ears", !short);
    n.Brows.visible = hair === "Braids" || hair === "Wave" || a.browLift !== 0;
    n.Nose.visible = a.nose !== 1;
    f("Cap", !short);
    f("Crop", short);
    f("Bangs", !short && hair !== "Braids");
    f("Part", hair === "Braids");
    f("Strands", ["Pony", "Twins", "Frost"].includes(hair));
    for (const h of cropped) f(h, hair === h);
    for (const h of ["Pony", "Curls", "Braids", "Twins"])
      f(h, hair === h && !sleep && !(a.accessory === "hat" && h === "Pony"));
    for (const k of ["bow", "hat", "glasses"])
      n["Acc_" + k].visible = !sleep && a.accessory === k;
    n.Blossom.visible = !sleep && a.accessory === "none";
    n.Earrings.visible = !sleep && a.earrings !== false;
    f("Band", !sleep && a.accessory === "Band");
    f("Pins", !sleep && (a.accessory === "Pins" || a.pins === true));
    for (const [h, item] of [
      ["Pony", "PonyBow"],
      ["Twins", "TwinBows"],
      ["Braids", "BraidBows"],
    ])
      f(item, !sleep && hair === h && a.accessory === item);

    // The boutique owns its sleeves and shoes. A seated skirt has its own lap mesh.
    const apron = !sleep && cut === "petal",
      sailor = !sleep && cut === "harbor";
    n.Pajamas.visible = sleep;
    n.Apron.visible = n.PetalShoes.visible = apron;
    n.Petal.visible = apron && !sit;
    n.SeatPetal.visible = apron && sit;
    n.Harbor.visible = n.Culottes.visible = n.DeckShoes.visible = sailor;
    n.Leg.visible = !sleep;
    this.morph("KneeLength", (a.legs - 1) / 0.6);
    for (const tag of styleAddons) f(tag, !sleep && tag === cut);
    const skirts = {
      Tartan: "Moss",
      Berries: "Berry",
      Pleats: "Garden",
      Ice: "Frost",
    };
    n.SeatDress.visible = sit && Object.values(skirts).includes(cut);
    for (const [panel, style] of Object.entries(skirts))
      f(panel, !sleep && !sit && cut === style);
    for (const [piece, style] of Object.entries({
      Slacks: "Violet",
      Corduroy: "Flannel",
      Jeans: "Sage",
      Cargo: "Marina",
      Crew: "Marina",
      Wellies: "Marina",
      Tall: "Moss",
      Winter: "Frost",
    }))
      f(piece, !sleep && cut === style);
    f("Pendant", !sleep && cut === "Frost" && a.pendant !== false);
    f("Flat", !sleep && ["Berry", "Violet", "Garden"].includes(cut));
    f("Trainers", !sleep && ["Flannel", "Sage"].includes(cut));
    this.fabric.motif.value = Math.max(
      0,
      ["plain", "stripe", "check", "dots", "blossom"].indexOf(a.pattern),
    );
    this.fabric.ink.value.set(a.ink || "#fff1ba");
    this.fabric.repeatScale.value = a.repeatScale || 1;
    n.Bag.visible = !sleep && a.bag !== false;
    n.Head.scale.set((a.head * a.face) / a.width, a.head, a.head);
    n.Hips.position.y = 0.807 + 0.653 * (a.legs - 1);
    for (const side of ["L", "R"]) {
      n["Thigh" + side].scale.y = a.legs;
      n["Foot" + side].scale.y = 1 / a.legs;
    }
    n.Blush.visible = a.blush > 0.01;
    n.Freckles.visible = a.freckles > 0.01;
    this.dyes
      .get("Cheek")
      .color.set(a.skin)
      .lerp(new THREE.Color("#ef695a"), a.blush);
    this.dyes
      .get("Speck")
      .color.set(a.skin)
      .lerp(new THREE.Color("#74392b"), a.freckles);
    const weights = {
      Length: (a.hairLength - 1) * 2,
      Cheeks: a.blush * 2 - 1,
      EyeSize: (a.eyeSize - 1) * 2.5,
      EyeTilt: a.eyeTilt / 0.45,
      Spacing: a.spacing ?? 0,
      BrowLift: a.browLift ?? 0,
      MouthSize: (a.mouth - 1) * 2,
      NoseSize: (a.nose - 1) * 2,
      Joy: a.smile ?? 0,
    };
    for (const [k, v] of Object.entries(weights)) this.morph(k, v);
  }
  update({ p, a, act, moving, phase }, now, dt, preview) {
    const seat = act === "sit",
      sleep = act === "rest";
    const key = JSON.stringify(a) + (sleep ? "rest" : seat ? "sit" : "");
    if (this.key !== key) {
      this.style(a, act);
      this.key = key;
    }
    const clip =
      { dance: "Dance", wave: "Wave", sit: "Sit", rest: "Rest", run: "Run" }[
        act
      ] || (p.y > 0.035 ? "Jump" : moving ? "Walk" : "Idle");
    if (this.clip !== clip) {
      const snap = seat || sleep || ["Sit", "Rest"].includes(this.clip);
      if (snap) this.mixer.stopAllAction();
      else this.actions[this.clip]?.fadeOut(0.12);
      const action = this.actions[clip].reset().play();
      if (this.clip && !snap) action.fadeIn(0.12);
      this.clip = clip;
    }
    this.mixer.update(dt);
    const t = now - this.start;
    this.morph(
      "Blink",
      sleep
        ? 1
        : preview
          ? 0
          : Math.max(0, 1 - Math.abs((t % 4.18) - 3.84) * 12),
    );
    const bob = moving
      ? 0.039 * Math.abs(Math.sin(phase))
      : act === "dance"
        ? 0.071 * Math.abs(Math.sin(t * 3.14))
        : 0.009 * (1 + Math.sin(t * 2));
    const goal = (this.goal ??= new THREE.Vector3());
    goal.set(p.x, p.y + bob + 0.037, p.z);
    if (
      p.id &&
      this.smoothing &&
      this.root.position.distanceToSquared(goal) < 16
    )
      this.root.position.lerp(goal, 1 - Math.exp(-dt * 13));
    else this.root.position.copy(goal);
    this.smoothing = !(seat || sleep);
    const yaw = p.yaw,
      scale = 0.855 * a.height;
    this.root.rotation.set(sleep ? -Math.PI / 2 : 0, yaw, 0, "YXZ");
    this.root.scale.set(0.855 * a.width, scale, 0.855);
    if (seat) {
      const couch = p.seat === "sofa",
        depth = couch ? 0.29 : 0.09;
      const cushion = couch ? 0.719 : 0.638;
      this.root.position.set(
        p.x + Math.sin(yaw) * depth,
        cushion + 0.13 * scale - this.nodes.Hips.position.y * scale,
        p.z + Math.cos(yaw) * depth,
      );
    }
    if (sleep) {
      // Fit the actual bed length, aligning the crown with the headboard.
      const length = 1.37 + 0.653 * (a.legs - 1) + 1.13 * a.head;
      const fit = Math.min(scale, 2.19 / length);
      const depth = length * fit - 1.035;
      this.root.scale.y = fit;
      this.root.position.set(
        p.x + Math.sin(yaw) * depth,
        1.108 + Math.max(0, a.head - 1) * 0.42,
        p.z + Math.cos(yaw) * depth,
      );
    }
  }
  release() {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.root);
    for (const m of this.dyes.values()) m.dispose();
    this.root.traverse((o) => o.skeleton?.dispose());
  }
}
function batchGeometry(b) {
  const geo = new THREE.BufferGeometry(),
    buf = new THREE.InterleavedBuffer(new Float32Array(b.a), 9);
  ["position", "normal", "color"].forEach((k, i) =>
    geo.setAttribute(k, new THREE.InterleavedBufferAttribute(buf, 3, i * 3)),
  );
  return geo;
}
// Local material copies isolate paint on one piece from all other instances.
const finishes = {
  Prop_sofa: { teal: 1, teal2: 1.32, mint: 1.67, deep: 0.56 },
  Prop_chair: { peach: 1, honey: 0.66 },
  Prop_bed: { rose: 1, pink: 1.48 },
  Prop_table: { oak: 1, honey: 1.24 },
  Prop_counter: { teal: 0.77, teal2: 0.95, mint: 1 },
  Prop_toilet: { cream: 1, trim: 0.87 },
  Prop_shelf: { wood: 0.6, oak: 1, honey: 1.25 },
  Fern: { Flowerpot: 1 },
  Motor: { Paint: 1 },
};
class Prop {
  constructor({ type, color }, scene) {
    this.type = type;
    this.color = color;
    this.root = new THREE.Group();
    this.bits = [];
    this.own = [];
    this.distance = 0;
    for (const original of extras.scene.children) {
      const k = original.name;
      if (type === "Motor" ? !/^(Motor|Wheel)/.test(k) : !k.startsWith(type))
        continue;
      const o = original.clone(true);
      o.traverse((mesh) => {
        if (mesh.isMesh) {
          mesh.castShadow = mesh.receiveShadow = true;
          const factor = finishes[type]?.[mesh.material.name];
          if (color && factor) {
            mesh.material = mesh.material.clone();
            this.own.push(mesh.material);
            mesh.material.color.set(color).multiplyScalar(factor);
          }
        }
      });
      this.bits.push(o);
      this.root.add(o);
    }
    scene.add(this.root);
  }
  update({ p, phase = 0, play = false }, now) {
    const step = this.last
      ? Math.hypot(this.last.x - p.x, this.last.z - p.z)
      : 0;
    this.distance += step;
    this.last = { x: p.x, z: p.z };
    this.root.position.set(p.x, (p.y || 0) + 0.033, p.z);
    this.root.rotation.y = p.yaw || 0;
    if (play) {
      const size =
        Object.values(petTypes).find((v) => v[0] === this.type)?.[4] ?? 1;
      this.root.position.y += Math.abs(Math.sin(now * 6)) * 0.31 * size;
    }
    for (const bit of this.bits) {
      if (bit.name.startsWith("Wheel")) bit.rotation.x = this.distance / 0.294;
      if (bit.name.includes("Tail"))
        bit.rotation.y = Math.sin(now * (play ? 14 : 5)) * (play ? 0.9 : 0.56);
      if (bit.name.includes("Leg"))
        bit.rotation.x =
          step > 0.002
            ? Math.sin(phase) * (/(FL|BR)$/.test(bit.name) ? 0.43 : -0.43)
            : 0;
      if (bit.name.endsWith("Head"))
        bit.rotation.z = Math.sin(now * 2.34) * (play ? 0.34 : 0.092);
    }
  }
  dispose() {
    this.root.removeFromParent();
    this.own.forEach((m) => m.dispose());
  }
}

class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.preview = canvas.id !== "world";
    this.webgl = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      preserveDrawingBuffer: true,
      alpha: false,
    });
    this.gl = this.webgl.getContext();
    this.webgl.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
    this.webgl.shadowMap.enabled = true;
    this.webgl.shadowMap.type = THREE.PCFSoftShadowMap;
    const sc = (this.scene = new THREE.Scene());
    sc.background = new THREE.Color();
    this.cam = new THREE.PerspectiveCamera(
      this.preview ? 30 : 49,
      1,
      0.06,
      150,
    );
    this.sun = new THREE.DirectionalLight(0xffebc9, 2.14);
    this.sun.castShadow = true;
    const D = this.preview ? 2 : 15;
    Object.assign(this.sun.shadow.camera, {
      left: -D,
      right: D,
      top: D,
      bottom: -D,
      near: 0.2,
      far: 75,
    });
    this.sun.shadow.camera.updateProjectionMatrix();
    this.sun.shadow.mapSize.setScalar(this.preview ? 512 : 2048);
    this.sun.shadow.normalBias = this.preview ? 0.006 : 0.019;
    this.sun.shadow.bias = -0.00016;
    this.sun.shadow.radius = 2.4;
    this.ambient = new THREE.HemisphereLight(0xfff9ed, 0xffdbc7, 1.82);
    this.rim = new THREE.DirectionalLight(0xc4eaff, 0.67);
    this.rim.position.set(1, 3, -4);
    sc.add(this.ambient, this.sun, this.sun.target, this.rim);
    this.mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.91,
      side: THREE.DoubleSide,
    });
    if (!this.preview) this.weather = new Precipitation(sc);
    if (!this.preview) this.daylight = new Daylight(sc);
    this.actors = new Map();
    this.props = new Map();
    this.decor = [];
    this.last = performance.now() / 1000;
    if (this.preview) {
      this.floor = new THREE.Mesh(
        new THREE.PlaneGeometry(90, 90),
        new THREE.MeshStandardMaterial({ color: 0xb4d8c1 }),
      );
      this.floor.rotation.x = -Math.PI / 2;
      this.floor.receiveShadow = true;
      sc.add(this.floor);
    } else sc.fog = new THREE.FogExp2(0xffeccd, 0.022);
  }
  setPlan(batch, valid) {
    if (this.plan) {
      this.plan.removeFromParent();
      this.tint.dispose();
      this.ghost.geometry.dispose();
      this.grid.geometry.dispose();
      this.grid.material.dispose();
      this.plan = null;
    }
    if (!batch) return;
    this.plan = new THREE.Group();
    this.scene.add(this.plan);
    this.tint = new THREE.MeshBasicMaterial({
      color: valid ? 0x04b886 : 0xe24e35,
      transparent: true,
      opacity: 0.59,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.ghost = new THREE.Mesh(batchGeometry(batch), this.tint);
    this.ghost.position.y = 0.063;
    this.plan.add(this.ghost);
    for (const a of batch.props) {
      const o = new Prop({ ...a, color: null }, this.plan);
      o.update(a, 0);
      o.root.traverse((m) => {
        if (m.isMesh) m.material = this.tint;
      });
    }
    this.grid = new THREE.GridHelper(12, 24, 0x367b68, 0xf7edd3);
    this.grid.position.y = 0.084;
    this.grid.scale.z = 1;
    this.grid.material.transparent = true;
    this.grid.material.opacity = 0.56;
    this.plan.add(this.grid);
  }
  setStatic(batch) {
    this.zone = batch.zone;
    for (const o of this.decor) o.dispose();
    this.decor = batch.props.map((a) => {
      const o = new Prop(a, this.scene);
      o.update(a, 0);
      return o;
    });
    if (this.fixed) {
      this.scene.remove(this.fixed);
      this.fixed.geometry.dispose();
      this.fixed = null;
    }
    if (batch.a.length) {
      this.fixed = new THREE.Mesh(batchGeometry(batch), this.mat);
      this.fixed.castShadow = this.fixed.receiveShadow = true;
      this.scene.add(this.fixed);
    }
    if (this.preview) return;
    if (town) {
      town.scene.visible = this.zone === "town";
      if (!town.scene.parent) this.scene.add(town.scene);
    }
    if (room) {
      const active = room.scene.getObjectByName("Venue_" + this.zone);
      for (const obj of room.scene.children)
        if (obj.name.startsWith("Venue_")) obj.visible = obj === active;
      room.scene.getObjectByName("Parlour").visible = !active;
      room.scene.getObjectByName("CoffeeBar").visible = this.zone === "cafe";
      room.scene.visible = !["town", "plot"].includes(this.zone);
      if (!room.scene.parent) this.scene.add(room.scene);
    }
  }
  draw(batch, eye, target, sky, light) {
    const sc = this.scene,
      c = this.canvas,
      w = c.clientWidth,
      h = c.clientHeight;
    if (!w || !h) return;
    if (w !== this.w || h !== this.h) {
      this.webgl.setSize(w, h, false);
      this.cam.aspect = w / h;
      this.cam.updateProjectionMatrix();
      this.w = w;
      this.h = h;
    }
    const now = performance.now() / 1000,
      dt = Math.min(0.1, now - this.last);
    this.last = now;
    const used = new Set();
    for (const a of batch.actors) {
      const id = a.p.id || "local";
      used.add(id);
      if (!this.actors.has(id)) {
        const actor = new Actor();
        this.actors.set(id, actor);
        sc.add(actor.root);
      }
      this.actors.get(id).update(a, now, dt, this.preview);
    }
    for (const [id, o] of this.actors)
      if (!used.has(id)) {
        sc.remove(o.root);
        o.release();
        this.actors.delete(id);
      }
    const present = new Set();
    batch.props.forEach((a, i) => {
      const id = a.id || i;
      present.add(id);
      let o = this.props.get(id);
      if (o && (a.type !== o.type || o.color !== a.color)) {
        o.dispose();
        o = null;
      }
      if (!o) {
        o = new Prop(a, this.scene);
        this.props.set(id, o);
      }
      o.update(a, now);
      if (a.carry) {
        const actor = this.actors.get("local");
        if (actor) {
          const offset = a.carry;
          actor.nodes.ForeL.localToWorld(o.root.position.copy(actor.palm));
          o.root.translateX(offset[0]);
          o.root.translateY(offset[1]);
          o.root.translateZ(offset[2]);
        }
      }
    });
    for (const [id, o] of this.props)
      if (!present.has(id)) {
        o.dispose();
        this.props.delete(id);
      }
    if (this.motion) {
      sc.remove(this.motion);
      this.motion.geometry.dispose();
      this.motion = null;
    }
    if (batch.a.length) {
      this.motion = new THREE.Mesh(batchGeometry(batch), this.mat);
      this.motion.castShadow = true;
      this.motion.receiveShadow = true;
      sc.add(this.motion);
    }
    if (this.preview) sc.background.set(0xd8edda);
    else {
      sc.background.setRGB(...sky, THREE.SRGBColorSpace);
      sc.fog.color.copy(sc.background).lerp(new THREE.Color(0xfff4d6), 0.33);
    }
    this.ambient.intensity = (this.preview ? 2.1 : 1.76) * light * light;
    this.sun.intensity = (this.preview ? 1.71 : 2.02) * light ** 4;
    this.sun.target.position.set(...target);
    this.sun.position.set(target[0] - 10, 19 + target[1], target[2] + 9);
    this.daylight?.update(this, batch, target);
    if (!this.preview && room?.scene.visible) {
      const divider = room.scene.getObjectByName("Divider");
      const u = (1.4 - target[2]) / (eye[2] - target[2]);
      const crosses =
        u > 0 && u < 1 && target[0] + u * (eye[0] - target[0]) > 1.04;
      if (divider)
        divider.visible = this.zone === "home" && !crosses && !this.plan;
      const lights = room.scene.getObjectByName("Pendants");
      if (lights)
        lights.visible =
          room.scene.getObjectByName("Parlour").visible &&
          !this.plan &&
          eye[1] < 4.11 &&
          batch.actors[0]?.act !== "rest";
    }
    this.cam.position.set(...eye);
    this.cam.lookAt(...target);
    if (this.zone === "town") {
      updateGarden(this.cam, target);
      for (const id of this.hiddenHouses || [])
        town.scene.getObjectByName("House_" + id).visible = true;
      this.hiddenHouses = batch.cutaway || [];
      for (const id of this.hiddenHouses)
        town.scene.getObjectByName("House_" + id).visible = false;
    }
    this.weather?.update(batch.weather, target, now);
    this.webgl.render(sc, this.cam);
  }
  dispose() {
    for (const a of this.actors.values()) a.release();
    this.mat.dispose();
    this.floor?.geometry.dispose();
    this.floor?.material.dispose();
    this.webgl.dispose();
    this.webgl.forceContextLoss();
  }
  info() {
    return {
      clips: body.animations.map((a) => a.name),
      actors: this.actors.size,
      action: this.actors.get("local")?.clip,
      visibleParts: Object.entries(this.actors.get("local")?.nodes || {})
        .filter(
          ([k, n]) =>
            n.visible &&
            (/^F_[a-zA-Z]+$/.test(k) ||
              [
                "Earrings",
                "Blossom",
                "Pajamas",
                "Lids",
                "Eyes",
                "Acc_bow",
                "Petal",
                "Harbor",
                "Culottes",
                "Apron",
                "PetalShoes",
                "DeckShoes",
                "SeatPetal",
                "SeatDress",
              ].includes(k)),
        )
        .map(([k]) => k),
      triangles: this.webgl.info.render.triangles,
      draws: this.webgl.info.render.calls,
      groveTypes: planting.size,
      occluded,
      weatherInstances:
        this.weather?.systems.find((m) => m.visible)?.count || 0,
      props: [...this.props.values()].map((p) => p.type),
      shadow: !!this.sun.shadow.map,
      lamps: this.daylight?.points.filter((p) => p.intensity > 0).length,
      zone: this.zone,
    };
  }
}
export { Batch, Renderer, rotate };
