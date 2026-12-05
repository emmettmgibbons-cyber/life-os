/** The app's own source, loaded raw at build time: the editor shows real code. */
const SRC = import.meta.glob('/src/**/*.{ts,tsx,js,jsx,css,json}', { query: '?raw', import: 'default' }) as Record<string, () => Promise<string>>
const ROOT = import.meta.glob(['/*.{ts,json}', '!/package-lock.json'], { query: '?raw', import: 'default' }) as Record<string, () => Promise<string>>

const LOADERS: Record<string, () => Promise<string>> = {}
for (const [k, v] of Object.entries({ ...SRC, ...ROOT })) LOADERS[k.replace(/^\//, '')] = v

export const PATHS = Object.keys(LOADERS).sort()
export const PROJECT = 'life-os'
export const BRANCH = __GIT_BRANCH__
export const GIT_STATUS = __GIT_STATUS__
export const GIT_LOG = __GIT_LOG__

const cache = new Map<string, string>()
export async function load(path: string): Promise<string> {
  const hit = cache.get(path)
  if (hit !== undefined) return hit
  const fn = LOADERS[path]
  const text = fn ? (await fn()).replace(/\r\n/g, '\n') : ''
  cache.set(path, text)
  return text
}
export const cached = (path: string) => cache.get(path)
export const exists = (path: string) => path in LOADERS
export const loadAll = () => Promise.all(PATHS.map(async (p) => [p, await load(p)] as const))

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

export function findNode(path: string, nodes = TREE): TreeNode | null {
  const clean = path.replace(/^\.?\/+|\/+$/g, '')
  if (!clean) return { name: '', path: '', dir: true, children: TREE }
  for (const n of nodes) {
    if (n.path === clean) return n
    if (n.dir && clean.startsWith(n.path + '/')) return findNode(clean, n.children)
  }
  return null
}

export type Lang = 'tsx' | 'typescript' | 'css' | 'json' | 'javascript' | 'jsx'
export function langOf(path: string): Lang {
  const ext = path.split('.').pop()
  if (ext === 'tsx') return 'tsx'
  if (ext === 'ts') return 'typescript'
  if (ext === 'css') return 'css'
  if (ext === 'json') return 'json'
  if (ext === 'jsx') return 'jsx'
  return 'javascript'
}
export const LANG_LABEL: Record<Lang, string> = {
  tsx: 'TypeScript JSX',
  typescript: 'TypeScript',
  css: 'CSS',
  json: 'JSON',
  javascript: 'JavaScript',
  jsx: 'JavaScript JSX',
}
export const baseName = (p: string) => p.split('/').pop() ?? p
