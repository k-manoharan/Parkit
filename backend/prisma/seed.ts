/**
 * Master seed — runs both sub-seeds in order:
 *   1. facilitySetup  (facility, zones, slots, cameras, gates, admins, alerts)
 *   2. mobileUsers    (users, vehicles, sessions, live detections)
 *
 * Run: npm run seed   OR   npx prisma db seed
 *
 * To run individually:
 *   npm run seed:facility
 *   npm run seed:users
 */

/* eslint-disable no-console */
import { execFileSync } from 'child_process';
import path from 'path';

const run = (file: string) => {
  console.log(`\n${'─'.repeat(50)}`);
  console.log(`▶  ${path.basename(file)}`);
  console.log('─'.repeat(50));
  const tsNodePath = path.join(
  __dirname,
  '../node_modules/ts-node/dist/bin.js'
);

execFileSync(
  process.execPath,
  [tsNodePath, '--transpile-only', file],
  { stdio: 'inherit' }
);
};

run(path.join(__dirname, 'seeds/facilitySetup.ts'));
run(path.join(__dirname, 'seeds/mobileUsers.ts'));

console.log('\n🎉  All seeds completed.');
