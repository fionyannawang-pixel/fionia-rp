// Repackage the same ES modules and exported binary meshes into a local file.
// A small dependency-ordered module graph keeps the build independent of npm.
import { readFile, writeFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { posix as path } from "node:path";
const base = new URL("./", import.meta.url);
const read = (f) => readFile(new URL(f, base), "utf8");
const modules = [
  "vendor/build/three.core.min.js",
  "vendor/build/three.module.min.js",
  "vendor/examples/jsm/utils/BufferGeometryUtils.js",
  "vendor/examples/jsm/utils/SkeletonUtils.js",
  "vendor/examples/jsm/loaders/GLTFLoader.js",
  "src/rules.js",
  "src/daylight.js",
  "src/engine.js",
  "src/venues.js",
  "src/activities.js",
  "src/world.js",
  "src/services.js",
  "src/community.js",
  "src/shifts.js",
  "src/connection.js",
  "src/passport.js",
  "src/game.js",
];
const sources = [];
for (const name of modules) {
  const source = (await read(name)).replace(
    /(\bfrom\s*['"])(\.\.?\/[^'"]+?\.js)(?:\?v=\d+)?(['"])/g,
    (_, start, dep, end) => {
      const file = path.normalize(path.join(path.dirname(name), dep));
      const id = modules.indexOf(file);
      if (id < 0 || id >= sources.length)
        throw Error("Dependency order: " + name + " -> " + file);
      return start + "FIONIA_MODULE_" + id + end;
    },
  );
  sources.push(source);
}
const assets = {};
for (const file of await readdir(new URL("assets/", base))) {
  if (file.endsWith(".glb"))
    assets[file.slice(0, -4)] = (
      await readFile(new URL("assets/" + file, base))
    ).toString("base64");
}
const literal = (x) => JSON.stringify(x).replaceAll("<", "\\u003c");
const boot = `<script>
globalThis.FioniaFiles=${literal(assets)};
(async()=>{
 const codes=${literal(sources)},urls=[];
 for(const code of codes){
  const src=code.replace(/FIONIA_MODULE_(\\d+)/g,(_,n)=>urls[n]);
  urls.push(URL.createObjectURL(new Blob([src],{type:'text/javascript'})))
 }
 try{await import(urls.at(-1))}
 catch(e){const el=document.getElementById('fatal');el.hidden=false;el.textContent='FIONIA · '+e.message;throw e}
 finally{urls.forEach(url=>URL.revokeObjectURL(url))}
})();
</script>`;
const styles = await read("src/style.css");
const html = (await read("index.html"))
  .replace(
    '<link rel="stylesheet" href="src/style.css?v=128">',
    () => "<style>" + styles + "</style>",
  )
  .replace('<script type="module" src="src/game.js?v=128"></script>', () => boot);
const output =
  process.argv[2] ||
  fileURLToPath(new URL("../FIONIA-RP-1.2.8-Play.html", base));
await writeFile(
  output,
  html + "\n<!--\n" + (await read("vendor/LICENSE")) + "\n-->\n",
);
console.log(
  "Offline game:",
  output,
  modules.length,
  "modules",
  Object.keys(assets).length,
  "GLBs",
);
