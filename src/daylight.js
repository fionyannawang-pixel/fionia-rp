import * as THREE from "../vendor/build/three.module.min.js";

// Keep one shader for town glass, street lanterns and the interior pendants.
// The artist's vertex colours select enamel, window glass and lamp lenses.
const lampPoints = [];
const uniforms = { lanternLevel: { value: 0 }, glassLevel: { value: 0 } };
const patched = new Set();
export function registerLighting(mesh) {
  if (mesh.name.startsWith("Lantern")) {
    const p = mesh.position.clone();
    p.y += mesh.scale.y * 2.71;
    lampPoints.push(p);
  }
  if (
    !mesh.name.startsWith("House_") &&
    !mesh.name.startsWith("Lantern") &&
    mesh.name !== "Parlour"
  )
    return;
  const material = mesh.material;
  if (patched.has(material)) return;
  patched.add(material);
  material.customProgramCacheKey = () => "willow-panels-1";
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader =
      "uniform float lanternLevel; uniform float glassLevel;\n" +
      shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `
    #include <emissivemap_fragment>
    #ifdef USE_COLOR
      vec3 pigment=vColor.rgb;
      float lantern=1.-smoothstep(.025,.06,distance(pigment,vec3(1.,.651,.231)));
      float pane=1.-smoothstep(.013,.038,min(distance(pigment,vec3(.089,.246,.292)),distance(pigment,vec3(.262,.584,.604))));
      totalEmissiveRadiance += lantern*lanternLevel*vec3(1.0,.523,.142) + pane*glassLevel*vec3(.97,.44,.116);
    #endif`,
      );
  };
}
const blend = (a, b, t) => {
  let f = THREE.MathUtils.clamp((t - a) / (b - a), 0, 1);
  return f * f * (3 - 2 * f);
};
const sand = new THREE.Color(0xffebc9),
  twilight = new THREE.Color(0xff9959),
  moon = new THREE.Color(0x9fbaff);
const skyDay = new THREE.Color(0xc3dfea),
  skyDusk = new THREE.Color(0xffac83),
  skyDark = new THREE.Color(0x233557),
  mist = new THREE.Color(0xa6bac2);
export class Daylight {
  constructor(scene) {
    this.points = Array.from({ length: 3 }, () => {
      const p = new THREE.PointLight(0xffb661, 0, 6.25, 1.7);
      scene.add(p);
      return p;
    });
    this.at = new THREE.Vector3();
    this.rank = [];
    this.lastZone = "";
  }
  update(renderer, batch, target) {
    const { scene, ambient, sun, rim, zone } = renderer;
    const outside = zone === "town" || zone === "plot";
    const hour = (batch.minutes ?? 540) / 60,
      day = blend(5, 7.3, hour) * (1 - blend(17.3, 20.4, hour));
    const lowSun = Math.max(
      0,
      1 - Math.abs(hour - 18.25) / 1.92,
      1 - Math.abs(hour - 6.5) / 1.63,
    );
    const cloud =
      batch.weather === "rain"
        ? 0.86
        : batch.weather === "cloudy"
          ? 0.59
          : batch.weather === "snow"
            ? 0.43
            : 0;
    const lamps = 1 - blend(0.14, 0.87, day);
    uniforms.lanternLevel.value = outside
      ? lamps * 1.54
      : Math.max(0.22, lamps);
    uniforms.glassLevel.value = outside ? lamps * 0.97 : 0;
    const angle = ((hour - 12) * Math.PI) / 13;
    sun.position.set(
      target[0] + 15 * Math.sin(angle),
      target[1] + (day > 0.12 ? 9.8 + 12 * Math.max(0, Math.cos(angle)) : 14),
      target[2] + 9.5,
    );
    sun.color
      .copy(sand)
      .lerp(twilight, lowSun * 0.94)
      .lerp(moon, 1 - day);
    sun.intensity = outside
      ? (0.54 + 1.52 * day) * (1 - 0.69 * cloud)
      : 0.9 + day * 0.9;
    ambient.color.set(0xfff9ed).lerp(moon, outside ? (1 - day) * 0.72 : 0.18);
    ambient.groundColor
      .set(0xffdbc7)
      .lerp(new THREE.Color(0x907caf), outside ? (1 - day) * 0.74 : 0.14);
    ambient.intensity = outside ? 1.06 + 0.71 * day : 1.64;
    rim.intensity = outside ? 0.28 + 0.38 * day : 0.62;
    scene.background
      .copy(skyDark)
      .lerp(skyDay, day)
      .lerp(skyDusk, lowSun * 0.86)
      .lerp(mist, cloud * day);
    scene.fog.color.copy(scene.background).lerp(sand, day * 0.13);
    scene.fog.density = outside ? 0.022 + 0.014 * cloud : 0.01;
    this.at.set(...target);
    if (outside && lamps > 0) {
      if (
        this.lastZone !== zone ||
        !this.lastPos ||
        this.at.distanceToSquared(this.lastPos) > 0.49
      ) {
        this.lastPos = this.at.clone();
        this.rank = [...lampPoints]
          .sort(
            (a, b) =>
              a.distanceToSquared(this.at) - b.distanceToSquared(this.at),
          )
          .slice(0, 3);
      }
    }
    this.lastZone = zone;
    for (let i = 0; i < this.points.length; i++) {
      const p = this.points[i];
      if (outside) {
        if (this.rank[i]) p.position.copy(this.rank[i]);
        p.intensity = zone === "town" && this.rank[i] ? lamps * 15.2 : 0;
      } else {
        p.position.set(
          i === 0 ? -2.43 : i === 1 ? 2.43 : 0,
          2.78,
          i === 2 ? 2.25 : -2.32,
        );
        p.intensity = i === 2 ? 1.83 : 3.1 + lamps * 4.25;
      }
    }
  }
}
