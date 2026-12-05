/**
 * The app's own source, loaded raw at build time, so the viewer shows the real
 * code. Only the patterns below are included: no .env files, no keys, no lockfile.
 */
type Loader = () => Promise<string>
const FILES = {
  ...(import.meta.glob('/src/**/*.{ts,tsx,css}', { query: '?raw', import: 'default' }) as Record<string, Loader>),
  ...(import.meta.glob('/api/**/*.ts', { query: '?raw', import: 'default' }) as Record<string, Loader>),
  ...(import.meta.glob('/supabase/**/*.sql', { query: '?raw', import: 'default' }) as Record<string, Loader>),
  ...(import.meta.glob(['/*.{ts,json,html}', '!/package-lock.json'], { query: '?raw', import: 'default' }) as Record<string, Loader>),
}

const LOADERS: Record<string, Loader> = {}
for (const [k, v] of Object.entries(FILES)) {
  const path = k.replace(/^\//, '')
  // belt and braces: never list anything that looks like an env or secrets file
  if (!/(^|\/)\.env|secret|credential/i.test(path)) LOADERS[path] = v
}

export const PATHS = Object.keys(LOADERS).sort()

const cache = new Map<string, string>()
export async function load(path: string): Promise<string> {
  const hit = cache.get(path)
  if (hit !== undefined) return hit
  const fn = LOADERS[path]
  const text = fn ? (await fn()).replace(/\r\n/g, '\n') : ''
  cache.set(path, text)
  return text
}

export type TreeNode = { name: string; path: string; dir: boolean; children: TreeNode[] }

export function buildTree(paths: string[]): TreeNode[] {
  const root: TreeNode = { name: '', path: '', dir: true, children: [] }
  for (const p of paths) {
    let node = root
    const parts = p.split('/')
    parts.forEach((name, i) => {
      const path = parts.slice(0, i + 1).join('/')
      const dir = i < parts.length - 1
      let next = node.children.find((c) => c.name === name && c.dir === dir)
      if (!next) node.children.push((next = { name, path, dir, children: [] }))
      node = next
    })
  }
  const sort = (n: TreeNode) => {
    n.children.sort((a, b) => (a.dir === b.dir ? a.name.localeCompare(b.name) : a.dir ? -1 : 1))
    n.children.forEach(sort)
  }
  sort(root)
  return root.children
}
export const TREE = buildTree(PATHS)

export type Lang = 'tsx' | 'typescript' | 'css' | 'json' | 'sql' | 'html'
export function langOf(path: string): Lang {
  const ext = path.split('.').pop()
  if (ext === 'tsx') return 'tsx'
  if (ext === 'css') return 'css'
  if (ext === 'json') return 'json'
  if (ext === 'sql') return 'sql'
  if (ext === 'html') return 'html'
  return 'typescript'
}
