import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import vue from '@vitejs/plugin-vue'
import { defineConfig, loadEnv } from 'vite'
import { renderSeo } from './src/utils/seo'
import { sectionIds } from './src/utils/entryRoute'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [vue(), {
      name: 'inline-loading-screen',
      transformIndexHtml: { order: 'post', handler(html: string) {
        const css = readFileSync(new URL('./public/loading-screen.css', import.meta.url), 'utf8')
        const motion = readFileSync(new URL('./public/logo-motion.css', import.meta.url), 'utf8')
        // About plays a recorded WebP; its live trajectory is only for recording.
        const loaderMotion = motion.slice(0, motion.indexOf('@keyframes brand-roll-sparse'))
        const compactCss = (value: string) => value.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([{}:;,])\s*/g, '$1').trim()
        return html.replace('<link rel="stylesheet" href="/loading-screen.css" />', `<style>${compactCss(css + loaderMotion)}</style>`)
          .replace('<link rel="stylesheet" href="/logo-motion.css" />', '')
          // Only the inline loader CSS is needed for first paint. main.ts waits
          // for the application styles before mounting and measuring sections.
          .replace(/<link\b(?=[^>]*rel="stylesheet")(?=[^>]*href="\/assets\/)[^>]*>/g,
            tag => tag.replace('>', ' data-app-styles media="print" onload="this.media=\'all\'">'))
          .replace(/<!--[\s\S]*?-->/g, '').replace(/>\s+</g, '><').trim()
      } },
    }, {
      name: 'section-seo-documents',
      // Match production's extensionless URLs before Vite falls back to the home document.
      configurePreviewServer(server) {
        const pages = new Set([...sectionIds, 'consultation', 'contact'])
        server.middlewares.use((req, _res, next) => {
          const [path, query] = (req.url || '').split('?')
          if (path && pages.has(path.slice(1))) req.url = path + '/index.html' + (query ? '?' + query : '')
          next()
        })
      },
      transformIndexHtml: {
        order: 'post',
        handler(html, context) {
          return renderSeo(html, context.originalUrl?.split('?')[0] || '/')
        },
      },
      generateBundle: {
        order: 'post',
        handler(_options, bundle) {
          const index = bundle['index.html']
          if (!index || index.type !== 'asset') throw new Error('Missing index.html for section SEO')
          const homePreloads = ['top-still.webp', 'background.webp'].map(name => {
            const asset = Object.values(bundle).find(item => item.type === 'asset' && item.names.includes(name))
            if (!asset) throw new Error(`Missing Home image: ${name}`)
            return `<link rel="preload" as="image" href="/${asset.fileName}" fetchpriority="high">`
          }).join('')
          const baseHtml = String(index.source)
          index.source = baseHtml.replace('</head>', homePreloads + '</head>')
          for (const route of [...sectionIds, 'consultation', 'contact']) {
            this.emitFile({ type: 'asset', fileName: `${route}/index.html`,
              source: renderSeo(route === 'home' ? String(index.source) : baseHtml, `/${route}`) })
          }
        },
      },
    }, {
      name: 'precompress-static-text',
      apply: 'build',
      writeBundle(options, bundle) {
        // Compress once at build time, not on each request. Keep originals for
        // clients that do not accept gzip; Nginx negotiates the .gz sidecars.
        for (const [fileName, output] of Object.entries(bundle)) {
          if (!/\.(?:html|css|js|svg|json)$/.test(fileName)) continue
          const source = output.type === 'chunk' ? output.code : output.source
          const compressed = gzipSync(source, { level: 9 })
          if (compressed.length < Buffer.byteLength(source)) {
            writeFileSync(resolve(options.dir!, `${fileName}.gz`), compressed)
          }
        }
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
