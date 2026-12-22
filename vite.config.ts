import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// Cloudflare Pages applies dist/_headers to every response. It is written at build time because the
// policy names the Supabase project, whose address stays in .env (and out of the public repo).
function securityHeaders(supabaseUrl: string | undefined): Plugin {
  return {
    name: 'security-headers',
    apply: 'build',
    generateBundle() {
      if (!supabaseUrl) throw new Error('VITE_SUPABASE_URL is not set in .env — the CSP in dist/_headers needs it')
      const supabase = new URL(supabaseUrl).origin
      const csp = [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self'",
        // Photos are signed Supabase Storage URLs; blob: and data: are local previews and resizing.
        `img-src 'self' data: blob: ${supabase}`,
        "font-src 'self'",
        `connect-src 'self' ${supabase} ${supabase.replace(/^https:/, 'wss:')}`,
        "worker-src 'self'",
        "manifest-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'none'",
      ].join('; ')
      const headers = [
        `Content-Security-Policy: ${csp}`,
        'X-Frame-Options: DENY',
        'X-Content-Type-Options: nosniff',
        'Referrer-Policy: strict-origin-when-cross-origin',
        'Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()',
        'Cross-Origin-Opener-Policy: same-origin',
      ]
      this.emitFile({ type: 'asset', fileName: '_headers', source: `/*\n${headers.map((h) => `  ${h}\n`).join('')}` })
    },
  }
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), securityHeaders(loadEnv(mode, process.cwd(), 'VITE_').VITE_SUPABASE_URL)],
  // Small font subsets would otherwise be inlined as data: URLs, which font-src 'self' refuses.
  build: { assetsInlineLimit: (file: string) => (/\.woff2?$/.test(file) ? false : undefined) },
}))
