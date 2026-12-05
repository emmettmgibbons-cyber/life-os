import { execSync } from 'node:child_process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/** Read-only git facts baked in at build time for the code page. */
function git(cmd: string, fallback: string) {
  try {
    return execSync(`git ${cmd}`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trimEnd()
  } catch {
    return fallback
  }
}

const status = git('status --porcelain -uall', '')
  .split('\n')
  .filter(Boolean)
  .map((l) => {
    const xy = l.slice(0, 2)
    const path = l.slice(3).split(' -> ').pop()!.replace(/^"|"$/g, '')
    return [path, xy.includes('?') || xy.includes('A') ? 'A' : xy.includes('D') ? 'D' : 'M']
  })
const log = git("log -n 20 --pretty=format:%h%x09%ct%x09%s", '')
  .split('\n')
  .filter(Boolean)
  .map((l) => {
    const [hash, time, ...subject] = l.split('\t')
    return { hash, time: Number(time) * 1000, subject: subject.join('\t') }
  })

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: {
    __GIT_BRANCH__: JSON.stringify(git('rev-parse --abbrev-ref HEAD', 'main').trim()),
    __GIT_STATUS__: JSON.stringify(Object.fromEntries(status)),
    __GIT_LOG__: JSON.stringify(log),
  },
})
