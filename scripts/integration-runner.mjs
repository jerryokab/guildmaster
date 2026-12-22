import process from "node:process";
import { spawnSync } from 'node:child_process';
const result = spawnSync(process.execPath, ['--import', 'tsx', '--test', 'tests/integration/database.test.ts', 'tests/integration/migrations.test.ts', 'tests/integration/activity.test.ts'], {
  stdio: 'inherit',
  env: { ...process.env, APP_ENV: 'test' }
});
process.exitCode = result.status ?? 1;
