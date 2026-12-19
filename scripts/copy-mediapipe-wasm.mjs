// Copies the MediaPipe WASM runtime from the pinned npm package into
// public/mediapipe/wasm, so the app serves it from its own origin instead of
// loading it from a CDN at runtime. Runs automatically before `dev` and `build`.
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
const dest = join(root, 'public', 'mediapipe', 'wasm');

if (!existsSync(src)) {
  console.error(`MediaPipe WASM not found at ${src}. Run "npm ci" first.`);
  process.exit(1);
}

mkdirSync(dest, { recursive: true });
cpSync(src, dest, { recursive: true });
console.log('Copied MediaPipe WASM to public/mediapipe/wasm');
