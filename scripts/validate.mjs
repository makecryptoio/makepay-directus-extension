import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = process.cwd();

const requiredFiles = [
  'README.md',
  'package.json',
  'src/index.ts',
  'src/makepay.ts',
  'test/makepay.test.ts',
  'docs/SETUP.md',
  'docs/ROADMAP.md',
  'docs/REPOSITORY_PROTECTION.md',
  'SECURITY.md',
  'CONTRIBUTING.md',
  'LICENSE',
  '.github/workflows/validate.yml',
  '.github/dependabot.yml',
];

const forbidden = [
  new RegExp('Jo' + 'zef', 'i'),
  new RegExp('orange' + 'btc', 'i'),
  new RegExp('vcp' + '_[A-Za-z0-9]+'),
  new RegExp('sbp' + '_[A-Za-z0-9]+'),
  new RegExp('Payments' + '2025'),
];

function fail(message) {
  console.error(`validate: ${message}`);
  process.exitCode = 1;
}

function walk(dir) {
  const entries = [];
  for (const name of readdirSync(dir)) {
    if (['.git', 'node_modules', 'dist'].includes(name)) {
      continue;
    }

    const path = join(dir, name);
    const stat = statSync(path);
    if (stat.isDirectory()) {
      entries.push(...walk(path));
    } else {
      entries.push(path);
    }
  }
  return entries;
}

for (const file of requiredFiles) {
  if (!existsSync(join(root, file))) {
    fail(`missing ${file}`);
  }
}

const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
if (pkg.name !== 'directus-extension-makepay') {
  fail('unexpected package name');
}
if (pkg['directus:extension']?.type !== 'endpoint') {
  fail('Directus endpoint extension metadata is required');
}

const index = readFileSync(join(root, 'src/index.ts'), 'utf8');
for (const expected of ['/payment-links', '/webhooks', 'router.post']) {
  if (!index.includes(expected)) {
    fail(`index.ts missing ${expected}`);
  }
}

const makepay = readFileSync(join(root, 'src/makepay.ts'), 'utf8');
for (const expected of [
  'X-MakeCrypto-Key-Id',
  'X-MakeCrypto-Key-Secret',
  '/api/partner/v1/makepay/payment-links',
  'createHmac',
  'timingSafeEqual',
]) {
  if (!makepay.includes(expected)) {
    fail(`makepay.ts missing ${expected}`);
  }
}

for (const path of walk(root)) {
  const rel = relative(root, path);
  if (/\.(png|jpg|jpeg|gif|webp|zip|tar|gz)$/i.test(rel)) {
    continue;
  }

  const content = readFileSync(path, 'utf8');
  for (const pattern of forbidden) {
    if (pattern.test(content)) {
      fail(`${rel} contains forbidden pattern ${pattern}`);
    }
  }
}

if (process.exitCode) {
  process.exit();
}

console.log('validate: Directus extension metadata and safety checks passed');
