import { getRequestListener } from '@hono/node-server'
import react from '@vitejs/plugin-react'
import { loadEnv, type Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

// In development the Sarvam server runs inside Vite, so one command starts everything.
const sarvamServer = (): Plugin => ({
  name: 'thal-server',
  configureServer(server) {
    Object.assign(process.env, loadEnv('development', process.cwd(), ['SARVAM_', 'THAL_']))
    server.middlewares.use(async (req, res, next) => {
      if (!req.url?.startsWith('/api/')) return next()
      try {
        const { app } = await server.ssrLoadModule('/server/app.ts')
        await getRequestListener(app.fetch)(req, res)
      } catch (e) {
        next(e)
      }
    })
  },
})

export default defineConfig({
  plugins: [react(), sarvamServer()],
  server: { port: 5173, strictPort: true },
  build: { target: 'es2023', chunkSizeWarningLimit: 1200 },
  test: { include: ['test/**/*.test.ts'] },
})
