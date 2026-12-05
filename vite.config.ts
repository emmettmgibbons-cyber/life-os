import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * Local development only: serve the files in /api the way Vercel does in production
 * (one file per route, exporting GET / POST that take a Request and return a Response).
 */
function localApi(): Plugin {
  return {
    name: 'local-api',
    configureServer(server) {
      Object.assign(process.env, loadEnv(server.config.mode, process.cwd(), ''))
      server.middlewares.use(async (req, res, next) => {
        const path = req.url?.split('?')[0] ?? ''
        if (!/^\/api\/[a-z-]+$/.test(path)) return next()
        try {
          const mod = await server.ssrLoadModule(`${path}.ts`)
          const handler = mod[req.method ?? 'GET']
          if (!handler) return void res.writeHead(405).end()
          const chunks: Buffer[] = []
          for await (const c of req) chunks.push(c as Buffer)
          const headers = new Headers()
          for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v)
          const body = chunks.length ? Buffer.concat(chunks) : undefined
          const out: Response = await handler(new Request(`http://${req.headers.host}${req.url}`, { method: req.method, headers, body }))
          res.writeHead(out.status, Object.fromEntries(out.headers))
          res.end(Buffer.from(await out.arrayBuffer()))
        } catch (e) {
          server.ssrFixStacktrace(e as Error)
          console.error(e)
          res.writeHead(500, { 'content-type': 'application/json' }).end(JSON.stringify({ error: 'Server error' }))
        }
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localApi()],
})
