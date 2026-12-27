import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateSeedDataset } from '../src/data/seedGenerator';
import type { CaseNote } from '../src/types/security';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const INITIAL_NOTES: CaseNote[] = [
  {
    id: 'NOTE-001',
    targetType: 'incident',
    targetId: 'inc-2026-0101',
    author: 'sarah.lindqvist',
    text: 'Verified elena.vance was offline in Finance calendar during 17:42Z MFA denials. Escalating for session revocation review.',
    createdAt: '2026-12-25T19:40:12Z',
  },
  {
    id: 'NOTE-002',
    targetType: 'incident',
    targetId: 'inc-2026-0102',
    author: 'david.okafor',
    text: 'Cross-checked CHG-4821 approval window; backup hash matches nightly retention policy.',
    createdAt: '2026-12-25T20:22:08Z',
  },
];

const snapshot = generateSeedDataset(42073);

const outDir = path.join(rootDir, 'backend', 'data');
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, 'seed_42073.json');

const payload = {
  seed: 42073,
  snapshot,
  notes: INITIAL_NOTES,
};

fs.writeFileSync(outPath, JSON.stringify(payload, null, 2) + '\n', 'utf-8');
console.log(
  `Exported seed 42073 -> ${outPath} (` +
    `${snapshot.incidents.length} incidents, ` +
    `${snapshot.alerts.length} alerts, ` +
    `${snapshot.events.length} events, ` +
    `${snapshot.assets.length} assets, ` +
    `${snapshot.identities.length} identities, ` +
    `${snapshot.dataSources.length} dataSources, ` +
    `${INITIAL_NOTES.length} notes)`
);
