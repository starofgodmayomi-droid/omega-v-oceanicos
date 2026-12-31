import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const apiDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceDir = path.resolve(apiDir, '..', '..', 'taproot');
const targetDir = path.resolve(apiDir, 'dist', 'taproot');
const files = ['state.json', 'DeltaVRO_Cent_Flow.mq5', 'delta-vro-cent-flow.observation.json'];

if (existsSync(sourceDir)) {
  mkdirSync(targetDir, { recursive: true });
  for (const file of files) {
    const src = path.join(sourceDir, file);
    if (existsSync(src)) copyFileSync(src, path.join(targetDir, file));
  }
}
