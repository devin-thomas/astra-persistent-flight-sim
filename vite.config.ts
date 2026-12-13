import { defineConfig, type PreviewServer, type ViteDevServer } from 'vite'
import flight from './server/flight.ts'
function local(server: ViteDevServer | PreviewServer) {
  server.middlewares.use('/api/flight', (req, res) => {
    flight(req, res).catch(() => {
      res.statusCode = 500
      res.end('Local service unavailable')
    })
  })
}
export default defineConfig({
  plugins: [{ name: 'astra-local-endpoint', configureServer: local, configurePreviewServer: local }],
})
