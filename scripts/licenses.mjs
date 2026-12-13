import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'))
const rows = [],
  notices = []
for (const [path, pkg] of Object.entries(lock.packages)) {
  if (!path || pkg.dev) continue
  const name = path.slice('node_modules/'.length)
  const file = readdirSync(path).find((s) => /^licen[sc]e(\.txt|\.md)?$/i.test(s))
  const notice = file
    ? readFileSync(path + '/' + file, 'utf8')
    : readFileSync(path + '/README.md', 'utf8').split(/\n## license\s*/i)[1]
  if (!notice || !pkg.license) throw new Error('Missing license text: ' + name)
  const title = name + ' ' + pkg.version + ' · ' + pkg.license
  notices.push(title + '\n' + '='.repeat(title.length) + '\n' + notice.trim())
  rows.push('| ' + name + ' | ' + pkg.version + ' | ' + pkg.license + ' |')
}
const inventory = [
  '# Runtime dependencies',
  '',
  'From the pinned production dependency graph, including server packages and bundled adapters. Build-time-only packages and platform-specific optional dev binaries are catalogued separately in package-lock.json. The shipped /licenses.txt includes the complete notices from each installed runtime package. Run npm run licenses after a clean install to compare this index. The flight code is not offered under its dependencies’ terms.',
  '',
  'Aircraft, surface geometry, sky, logo, icons and synthesized sound are original. Manrope and IBM Plex Mono are bundled locally under OFL-1.1. For normalized observations and geography see [data and attribution](SOURCES.md).',
  '',
  '| Package | Version | License |',
  '| --- | --- | --- |',
  ...rows,
  '',
].join('\n')
const target = 'docs/LICENSES.md'
if (process.argv.includes('--write')) writeFileSync(target, inventory)
else if (readFileSync(target, 'utf8') !== inventory)
  throw new Error('Runtime license inventory changed. Review before regenerating.')
writeFileSync('dist/licenses.txt', notices.join('\n\n') + '\n')
console.log('Runtime licenses:', rows.length)
