import { chromium } from 'playwright'
import { preview } from 'vite'
import { mkdirSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { arch, cpus, platform } from 'node:os'

export const out = '.test-output'
mkdirSync(out, { recursive: true })
export function evidence(name, data) {
  const meta = {
    commit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
    dirty: !!execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).trim(),
    utc: new Date().toISOString(),
    platform: platform(),
    arch: arch(),
    cpu: cpus()[0]?.model,
    node: process.version,
    seed: 1773,
  }
  writeFileSync(out + '/' + name + '.json', JSON.stringify({ ...meta, ...data }, null, 2) + '\n')
}
export async function run(test) {
  process.env.ASTRA_LOCAL = '1'
  process.env.ASTRA_FIXTURES = '1'
  const server = await preview({ preview: { host: '127.0.0.1', port: 0, strictPort: false } })
  const origin = 'http://127.0.0.1:' + server.httpServer.address().port
  let browser
  try {
    // Software graphics switches are isolated to this local test process.
    browser = await chromium.launch({
      executablePath: process.env.CHROME_BIN || undefined,
      headless: true,
      args: [
        '--enable-unsafe-swiftshader',
        '--use-angle=swiftshader',
        '--use-vulkan=swiftshader',
        '--use-webgpu-adapter=swiftshader',
        '--enable-unsafe-webgpu',
        '--enable-features=Vulkan',
        '--disable-vulkan-surface',
        '--disable-dev-shm-usage',
      ],
    })
    await test(browser, origin)
  } finally {
    await browser?.close()
    await server.close()
  }
}
