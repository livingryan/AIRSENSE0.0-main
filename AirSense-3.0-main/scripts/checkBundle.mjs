import fs from 'node:fs';
import path from 'node:path';

const distAssets = path.resolve(process.cwd(), 'dist', 'assets');

if (!fs.existsSync(distAssets)) {
  console.error('FAIL: dist/assets not found. Run `npm run build` first.');
  process.exit(1);
}

const files = fs.readdirSync(distAssets).filter((f) => f.endsWith('.js'));
const threeChunks = files.filter((f) => f.startsWith('three-'));
const indexChunks = files.filter((f) => f.startsWith('index-'));

if (threeChunks.length === 0) {
  console.error('FAIL: Expected isolated `three-*.js` chunk in dist/assets.');
  process.exit(1);
}

if (indexChunks.length === 0) {
  console.error('FAIL: Expected `index-*.js` chunk in dist/assets.');
  process.exit(1);
}

const ALLOWED_THREE_REFS = new Set([
  ...threeChunks,
  ...files.filter((f) => f.startsWith('AsteroidBeltPlanet-')),
  ...files.filter((f) => f.startsWith('ExperiencePage-')),
  ...files.filter((f) => f.startsWith('atmosphereScene-')),
]);

let failed = false;

for (const file of files) {
  if (ALLOWED_THREE_REFS.has(file)) continue;
  const content = fs.readFileSync(path.join(distAssets, file), 'utf8');
  // Check for static ES imports of the three chunk (ignoring Vite's preload manifest array `assets/three-...`)
  // or bundled Three.js class signatures.
  const staticImportsThree = threeChunks.some(
    (tc) =>
      content.includes(`from"./${tc}"`) ||
      content.includes(`from "./${tc}"`) ||
      content.includes(`import"./${tc}"`) ||
      content.includes(`import "./${tc}"`),
  );
  const hasThreeSignature =
    content.includes('THREE.WebGLRenderer') ||
    content.includes('ShaderMaterial') ||
    content.includes('PerspectiveCamera');
  if (staticImportsThree || hasThreeSignature) {
    console.error(`FAIL: ${file} unexpectedly references Three.js.`);
    failed = true;
  }
}

if (failed) {
  process.exit(1);
}

console.log('=== Bundle Isolation Audit ===');
console.log(`PASS  Isolated Three.js chunk(s): ${threeChunks.join(', ')}`);
console.log(`PASS  Main entry chunk(s): ${indexChunks.join(', ')} (0 Three.js references)`);
console.log(`PASS  Checked ${files.length} JS chunks — no Three.js leakage into dashboard/main routes.`);
