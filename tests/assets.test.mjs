import {
  migrateWardrobe,
  bedtime,
  collection,
  catalog,
  petTypes,
} from "../src/rules.js";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { trim, furnish } from "../src/rules.js";
function load(name) {
  const b = readFileSync(
    new URL("../assets/" + name + ".glb", import.meta.url),
  );
  assert.equal(b.toString("ascii", 0, 4), "glTF");
  assert.equal(b.readUInt32LE(8), b.length);
  const j = JSON.parse(b.toString("utf8", 20, 20 + b.readUInt32LE(12)));
  assert(!j.images?.length);
  assert(j.meshes.length);
  for (const a of j.accessors) {
    for (const x of [...(a.min || []), ...(a.max || [])])
      assert(Number.isFinite(x));
  }
  return j;
}
const commons = load("commons");
for (const tag of ["Venue_lobby", "Venue_ward"])
  assert(commons.nodes.some((o) => o.name === tag));
const a = load("willow"),
  c = load("wardrobe"),
  t = load("willowtown"),
  p = load("parlour"),
  e = load("companions"),
  grove = load("grove");
assert.equal(grove.meshes.length, 9);
for (const far of grove.meshes) {
  const full = t.meshes.find((m) => m.name === far.name.slice(4));
  assert(
    full &&
      grove.accessors[far.primitives[0].indices].count <
        t.accessors[full.primitives[0].indices].count * 0.3,
  );
}
assert.deepEqual(
  a.skins[0].joints.map((i) => a.nodes[i].name),
  c.skins[0].joints.map((i) => c.nodes[i].name),
);
assert.equal(a.skins[0].joints.length, 14);
assert.deepEqual(a.animations.map((v) => v.name).sort(), [
  "Dance",
  "Idle",
  "Jump",
  "Rest",
  "Run",
  "Sit",
  "Walk",
  "Wave",
]);
for (const m of [...a.meshes, ...c.meshes])
  for (const part of m.primitives)
    assert(
      part.attributes.JOINTS_0 !== undefined &&
        part.attributes.WEIGHTS_0 !== undefined,
    );
assert(
  a.meshes.find((m) => m.name === "Eyes").extras.targetNames.includes("Blink"),
);
assert(a.meshes.every((m) => !m.weights || m.weights.every((w) => w === 0)));
assert.deepEqual(
  Object.entries(catalog).map(([k, v]) => [k, v.price]),
  [
    ["petal", 140],
    ["harbor", 120],
  ],
);
assert.equal(collection.length, 8);
assert(collection.every(([id]) => !Object.hasOwn(catalog, id)));
for (const name of [
  "Apron",
  "Petal",
  "SeatPetal",
  "PetalShoes",
  "Harbor",
  "Culottes",
  "DeckShoes",
]) {
  assert(
    c.nodes.some((n) => n.name === name),
    name,
  );
  assert(!a.nodes.some((n) => n.name === name), name);
}
for (const v of [
  "Pajamas",
  "F_Gaze",
  "Lids",
  "SeatDress",
  "Acc_bow",
  "Acc_hat",
  "Acc_glasses",
  "F_Crop",
  "F_Russet",
  "F_Wave",
  "F_Corduroy",
  "F_Jeans",
  "F_Cargo",
  "F_Crew",
  "F_Wellies",
  "F_Trainers",
])
  assert(c.nodes.some((n) => n.name === v));
// Reject renamed slots (for example Blender's .001 suffix). The runtime
// addresses shoes, sleeve bands and apron dyes directly by material name.
for (const [part, slots] of Object.entries({
  Apron: ["RoseCheck", "Pocket", "Strap", "BowPin", "Collar", "NeckBow"],
  Petal: ["RoseSkirt", "Batiste", "PipingRose"],
  SeatPetal: ["RoseSkirt", "Batiste", "PipingRose"],
  Harbor: ["Navy", "Poplin", "Ivory", "NeckBow"],
  Culottes: ["Gold", "Navy", "Drill"],
  DeckShoes: ["Shoe", "Sole", "SockBand", "Laces", "Welt"],
  PetalShoes: ["Shoe", "Sole", "SockBand", "BootPin"],
})) {
  const used = c.meshes
    .find((m) => m.name === part)
    .primitives.map((p) => c.materials[p.material].name);
  for (const slot of slots) assert(used.includes(slot), part + " · " + slot);
}
for (const k of Object.keys(trim))
  assert(
    [...a.materials, ...c.materials].some((m) => m.name === k),
    k,
  );
for (const [m, expected] of [
  [1319, false],
  [1320, true],
  [1439, true],
  [0, true],
  [240, true],
  [241, false],
  [420, false],
])
  assert.equal(bedtime(m), expected);
for (const [cut] of collection)
  assert([...a.nodes, ...c.nodes].some((n) => n.name === "F_" + cut));
for (const [tag] of Object.values(petTypes))
  for (const part of ["Head", "Body", "Tail", "LegFL"])
    assert(
      e.nodes.some((n) => n.name === tag + part),
      tag + part,
    );
const avatarNodes = [...a.nodes, ...c.nodes].map((n) => n.name);
assert(avatarNodes.includes("Earrings"));
assert.equal(collection.length, 8);
assert.equal(new Set(collection.map((v) => v[1])).size, 7);
assert(!avatarNodes.includes("F_Indigo"));
assert(
  !avatarNodes.some((n) =>
    /^(Hair_|Crown$|Fringe$|SideFringe$|Dress$|Shorts$|Pants$|Jacket)/.test(n),
  ),
);
const old = {
  avatar: { style: "long", outfit: "pants", eyeSize: 1.24 },
  outfits: [
    { style: "sweep", outfit: "dress" },
    { style: "Twins", outfit: "petal" },
  ],
  designs: [{ outfit: "jacket", shirt: "#caa200" }, { outfit: "shorts" }],
};
migrateWardrobe(old);
migrateWardrobe(old);
assert.deepEqual(old, {
  avatar: { style: "Curls", outfit: "Violet", eyeSize: 1.24 },
  outfits: [
    { style: "Braids", outfit: "Garden" },
    { style: "Twins", outfit: "petal" },
  ],
  designs: [{ outfit: "Moss", shirt: "#caa200" }, { outfit: "Marina" }],
});
console.log(
  "PASS — sleep boundaries, 8 looks, retired styles migrated, separate earrings, 6 species",
);
const legacy = {
  furniture: [{ kind: "chair", color: "#88be44", x: 1, z: 1, r: 0 }],
};
furnish(legacy);
furnish(legacy);
assert.equal(legacy.furniture.length, 9);
assert.equal(legacy.furniture[0].color, "#88be44");
assert.equal(t.meshes.filter((m) => m.name.startsWith("House_")).length, 12);
assert(p.meshes.some((m) => m.name === "Prop_sofa"));
assert.equal(p.meshes.filter((m) => m.name.startsWith("Venue_")).length, 11);
for (const tag of ["Tote", "Lunch", "Parcel", "Fill5"])
  assert(p.nodes.some((n) => n.name === "Prop_" + tag));
for (const n of ["CatHead", "PupTail", "WheelFR", "Motor", "Fern"])
  assert(e.nodes.some((m) => m.name === n));
console.log(
  "PASS — seven self-contained GLBs, 9 foliage pairs, 14 bones, skin weights, 8 clips, morphs, modular outfits, 12 sites, interiors and companions",
);
