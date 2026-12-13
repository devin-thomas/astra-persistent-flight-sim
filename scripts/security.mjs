import { readdirSync, readFileSync, statSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { evidence } from './runner.mjs'
import assert from 'node:assert/strict'
const files = (dir) =>
  readdirSync(dir).flatMap((n) => {
    const p = dir + '/' + n
    return statSync(p).isDirectory() ? files(p) : [p]
  })
const patterns = [
  /-----BEGIN [A-Z ]*PRIVATE KEY/,
  /postgres(?:ql)?:\/\/[^\s]*@/i,
  /github_pat_[A-Za-z0-9_]{22,}/,
  /gh[pousr]_[A-Za-z0-9]{24,}/,
  /sk-[A-Za-z0-9_-]{25,}/,
]
const repo = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean)
const product = [...files('dist'), ...files('.astra-server')]
for (const path of [...repo, ...product]) {
  const content = readFileSync(path, 'utf8')
  for (const pattern of patterns) assert.ok(!pattern.test(content), 'Credential-like content: ' + path)
  if (path.startsWith('dist/'))
    assert.ok(
      !/VERCEL_OIDC_TOKEN|ASTRA_(AUTH_SECRET|DATABASE_URL|STORAGE|OWNER_DIGESTS|VERIFIED_DIGESTS)|\.env\.local|node:sqlite/.test(
        content,
      ),
      'Server configuration in client: ' + path,
    )
}
assert.ok(!repo.some((path) => /(^|\/)(\.env|\.cache|\.vercel|node_modules)([./]|$)/.test(path)))
evidence('security', {
  sourceFiles: repo.length,
  builtFiles: product.length,
  credentialPatterns: patterns.length,
  serverConfigurationInBrowser: false,
  unexpectedSensitiveFiles: 0,
})
console.log(
  'Checked ' +
    repo.length +
    ' versioned paths and ' +
    product.length +
    ' outputs. No matching private key or service credential patterns.',
)
