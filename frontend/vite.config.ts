import { readFileSync } from 'node:fs'
import vue from '@vitejs/plugin-vue'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [vue(), {
      name: 'inline-loading-screen',
      transformIndexHtml(html: string) {
        const css = readFileSync(new URL('./public/loading-screen.css', import.meta.url), 'utf8')
        const motion = readFileSync(new URL('./public/logo-motion.css', import.meta.url), 'utf8')
        return html.replace('<link rel="stylesheet" href="/loading-screen.css" />', `<style>${css}</style>`)
          .replace('<link rel="stylesheet" href="/logo-motion.css" />', `<style>${motion}</style>`)
      },
    }],
    css: {
      postcss: './postcss.config.js',
    },
    server: {
      allowedHosts: [env.VITE_APP_HOST],
    },
    resolve: {
      alias: {
        '@': '/src',
      },
    },
    build: {
      rollupOptions: {
        external: [],
      }
    }
  }
})
