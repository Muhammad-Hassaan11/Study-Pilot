import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, posix, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { demoViewFor, homeFor } from '../src/features/lms/access.ts';

const SRC = fileURLToPath(new URL('../src', import.meta.url));
function walk(dir: string): string[] { // throws when the folder is missing
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : /\.(ts|tsx|js|jsx)$/.test(name) ? [path] : [];
  });
}
const name = (path: string) => relative(SRC, path).split(sep).join('/');
const folder = (dir: string) => walk(join(SRC, dir)).map((p) => ({ name: name(p), text: readFileSync(p, 'utf8') }));

// Everything LMS code may import from this app. Anything not listed fails, so a new provider cannot slip in.
const ALLOWED = [
  /^features\/lms(\/|$)/, /^components\//, /^theme\//, /^features\/foundation\/(provider|model)$/,
  /^features\/planner\/(time|clock)$/, /^features\/overview\/select$/,
];
// The class code (Task 9): exactly this file may reach the server, through the app's own client.
const NETWORK_FILE = 'features/lms/demo/class-link.ts', NETWORK = /^(lib\/(supabase|network-error)|expo-network)$/;
const PACKAGES = new Set(['react', 'react-native', 'react-native-safe-area-context', 'expo-router', 'expo-router/react-navigation', 'expo-file-system', 'expo-print',
  'expo-sharing', 'expo-crypto', 'expo-modules-core', 'expo-document-picker', 'expo-image-picker', 'expo-image-manipulator', '@react-native-async-storage/async-storage']);
const importsOf = (text: string) =>
  [...text.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)(['"`])([^'"`]+)\1/g)].map((m) => m[2]);

function problems(file: { name: string; text: string }): string[] {
  const found: string[] = [];
  for (const spec of importsOf(file.text)) {
    if (spec.startsWith('.') || spec.startsWith('@/')) {
      const target = (spec.startsWith('@/') ? spec.slice(2) : posix.join(posix.dirname(file.name), spec)).replace(/\.tsx?$/, '');
      if (!ALLOWED.some((a) => a.test(target)) && !(file.name === NETWORK_FILE && NETWORK.test(target))) found.push(`imports ${spec}`);
      if (file.name.startsWith('app/') && target.startsWith('features/lms/demo')) found.push(`screen imports ${spec}`);
    } else if (!PACKAGES.has(spec) && !(file.name === NETWORK_FILE && NETWORK.test(spec))) found.push(`imports ${spec}`);
  }
  for (const [label, pattern] of [['fetch', /\bfetch\b/], ['linking', /\bLinking\b/], ['http', /https?:\/\//i], ['host', /shu\.edu/i],
    ['socket', /XMLHttpRequest|WebSocket|EventSource/], ['source.id', /\bsource\??\.id\b/]] as const) {
    if (pattern.test(file.text)) found.push(label);
  }
  return found;
}

test('the LMS folders are where this test looks', () => {
  const feature = folder('features/lms').map((f) => f.name), app = folder('app/lms').map((f) => f.name);
  for (const f of ['types.ts', 'validate.ts', 'access.ts', 'provider.tsx', 'demo/model.ts', 'demo/seed.ts', 'demo/split.ts', 'demo/source.ts', 'demo/device.ts', 'demo/class-link.ts']) {
    assert.ok(feature.includes(`features/lms/${f}`), f);
  }
  for (const f of ['_layout.tsx', 'index.tsx', 'courses.tsx', 'teach.tsx']) assert.ok(app.includes(`app/lms/${f}`), f);
});

test('LMS code is isolated: no other feature, no network, no host name', () => {
  for (const file of [...folder('features/lms'), ...folder('app/lms')]) assert.deepEqual(problems(file), [], file.name);
});

test('the scanner notices each kind of problem', () => {
  const at = 'features/lms/demo/x.ts';
  for (const text of ["import { usePlanner } from '@/features/planner/provider';", "import x from '../../courses/model.ts';",
    "import { supabase } from '@/lib/supabase';", "import '@/lib/offline/cache';", "const a = await import('../../ai/provider');",
    "import { createClient } from '@supabase/supabase-js';", 'await fetch (x)', 'const f = fetch;', 'Linking.openURL(x)', "import * as L from 'expo-linking';", "const u = 'https://a.b'", "const u = 'HTTP://a.b'", "'lms.shu.edu.pk'",
    "import * as N from 'expo-notifications';", "if (source.id === 'demo')"]) {
    assert.notDeepEqual(problems({ name: at, text }), [], text);
  }
  assert.notDeepEqual(problems({ name: 'app/lms/x.tsx', text: "import { seed } from '@/features/lms/demo/seed';" }), []);
  assert.deepEqual(problems({ name: at, text: "import { monday } from '../../planner/time.ts';" }), []);
});

test('only class-link.ts may use the network, and only through the app\'s own client', () => {
  const text = "import { supabase } from '@/lib/supabase'; import { getNetworkStateAsync } from 'expo-network';";
  assert.deepEqual(problems({ name: NETWORK_FILE, text }), []);
  for (const other of ['features/lms/demo/class-sync.ts', 'features/lms/class-link.ts', 'features/lms/demo/source.ts', 'app/lms/join.tsx']) {
    assert.equal(problems({ name: other, text }).length, 2, other);
  }
  for (const bad of ['await fetch(x)', "const u = 'https://a.b'", "import '@/lib/offline/cache';", "import { createClient } from '@supabase/supabase-js';"]) {
    assert.notDeepEqual(problems({ name: NETWORK_FILE, text: bad }), [], bad);
  }
});

test('every LMS screen is registered on one side in the layout', () => {
  const files = folder('app/lms'), layout = files.find((f) => f.name === 'app/lms/_layout.tsx')!.text;
  const sides = [...layout.matchAll(/<Stack\.Protected guard=\{view === '(?:learn|teach)'\}>([\s\S]*?)<\/Stack\.Protected>/g)].map((m) => m[1]).join('');
  assert.notEqual(sides, '');
  for (const f of files) {
    const route = f.name.slice('app/lms/'.length).replace(/\.tsx$/, '').replace(/\/index$/, '');
    if (route === '_layout' || route === 'index') continue;
    assert.ok(sides.includes(`name="${route}"`), `${route} must be listed under the student or the teacher guard`);
  }
});

test('demoViewFor decides the side from the role, and asks without one', () => {
  assert.equal(demoViewFor(null), null);
  assert.equal(demoViewFor(undefined), null);
  assert.equal(demoViewFor('professional'), null);
  assert.equal(demoViewFor('student'), 'learn');
  assert.equal(demoViewFor('teacher'), 'teach');
  assert.equal(homeFor('learn'), '/lms/courses');
  assert.equal(homeFor('teach'), '/lms/teach');
});
