// Compile the Node route once. Vercel can trace a native .mjs entry without
// needing to resolve browser-only ambient types in its separate function pass.
import { build } from 'vite'
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
await build({
  configFile: false,
  publicDir: false,
  build: {
    ssr: 'server/flight.ts',
    target: 'node24',
    minify: false,
    outDir: '.astra-server',
    emptyOutDir: true,
    rolldownOptions: { output: { entryFileNames: 'flight.mjs' } },
  },
})
const source = readFileSync('.astra-server/flight.mjs', 'utf8')
assert.ok(!/from ['"][^'"]+\.tsx?['"]/.test(source), 'Server bundle still imports TypeScript')
const git =
  process.env.VERCEL_GIT_COMMIT_SHA ||
  spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout?.trim()
const revision = /^[a-f0-9]{40}$/.test(git ?? '') ? git : 'unversioned'
const html = readFileSync('dist/index.html', 'utf8')
assert.ok(html.includes('<head>'))
writeFileSync(
  'dist/index.html',
  html.replace('<head>', '<head>\n    <meta name="astra-build" content="' + revision + '">'),
)
