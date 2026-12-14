// What the browser checks (check-contrast.mjs, check-layout.mjs) share: the
// dev server they open pages on, and the browser they open them in.

import { spawn } from 'node:child_process'
import { chromium } from 'playwright'

// Starts vite on the port; resolves once it is ready. Stop it with stop().
export function startServer(port) {
  // Its own process group, so stopping it stops vite and not only npx
  const server = spawn('npx', ['vite', '--port', String(port), '--strictPort'], {
    // Not inherited: a stray server would hold the script's output open
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: true,
  })
  return new Promise((resolve, reject) => {
    server.stdout.on('data', (chunk) => {
      if (String(chunk).includes('ready')) resolve(server)
    })
    server.on('exit', (code) => reject(new Error(`vite exited with ${code}`)))
  })
}

export function stop(server) {
  try {
    process.kill(-server.pid)
  } catch {
    // already gone
  }
}

// Playwright's own Chromium, or Google Chrome when that build isn't
// installed (npx playwright install chromium fetches it)
export async function launch() {
  try {
    return await chromium.launch()
  } catch {
    return await chromium.launch({ channel: 'chrome' })
  }
}
