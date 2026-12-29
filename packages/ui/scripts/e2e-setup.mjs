// Own Vite through its API so teardown closes the actual HTTP server.
// Playwright's shell/taskkill webServer teardown hangs in restricted Windows
// environments even after every test passes. No test or build is skipped.
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { copyFile, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { build, preview } from 'vite'

// Serves the built pages with the same headers Cloudflare Pages sends, so every
// browser test also proves the content security policy blocks nothing we use.
async function deployedHeaders() {
  const text = await readFile(new URL('../dist/_headers', import.meta.url), 'utf8')
  return Object.fromEntries(text.split(/\r?\n/).filter((line) => /^\s+\S/.test(line)).map((line) => {
    const colon = line.indexOf(':')
    return [line.slice(0, colon).trim(), line.slice(colon + 1).trim()]
  }))
}

export default async function setup() {
  const available = await fetch('http://localhost:4173/mahjong-mcr/', { signal: AbortSignal.timeout(2000) })
    .then(response => response.ok).catch(() => false)
  if (available) {
    if (process.env.CI) throw new Error('E2E preview port4173 is already in use')
    return // Preserve the existing local reuse-server convention.
  }
  const root = fileURLToPath(new URL('../', import.meta.url))
  const require = createRequire(import.meta.url)
  execFileSync(process.execPath, [require.resolve('typescript/bin/tsc'), '-b'], { cwd: root, stdio: 'inherit' })
  await build({ root })
  await copyFile(new URL('../dist/index.html', import.meta.url), new URL('../dist/404.html', import.meta.url))
  const server = await preview({ root, preview: { port: 4173, strictPort: true, headers: await deployedHeaders() } })
  return async () => {
    const closed = new Promise((resolve, reject) => server.httpServer.close(error => error ? reject(error) : resolve()))
    server.httpServer.closeAllConnections()
    await closed
  }
}
