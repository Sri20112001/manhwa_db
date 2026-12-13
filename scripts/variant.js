#!/usr/bin/env node
/**
 * Runs a command with EXPO_PUBLIC_APP_VARIANT set, on Windows and Unix alike.
 *   node scripts/variant.js reader expo start
 */
const { spawn } = require('node:child_process');

const [variant, ...command] = process.argv.slice(2);
if (!variant || command.length === 0) {
  console.error('Usage: node scripts/variant.js <info|reader|gallery> <command...>');
  process.exit(1);
}

const child = spawn(`npx ${command.join(' ')}`, {
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, EXPO_PUBLIC_APP_VARIANT: variant },
});
child.on('exit', (code) => process.exit(code ?? 0));
