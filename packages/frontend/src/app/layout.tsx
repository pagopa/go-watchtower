import type { Metadata } from 'next'
import localFont from 'next/font/local'
import { Toaster } from 'sonner'
import { AuthProvider } from '@/providers/auth-provider'
import { QueryProvider } from '@/providers/query-provider'
import { ThemeProvider } from '@/providers/theme-provider'
import './globals.css'

// Self-hosted so that the build does not depend on Google Fonts being reachable.
const figtree = localFont({
  src: './fonts/figtree-variable.woff2',
  variable: '--font-figtree',
  display: 'swap',
  weight: '300 900',
})

const appEnv = process.env.NEXT_PUBLIC_APP_ENV
const appName = appEnv ? `Watchtower [${appEnv.toUpperCase()}]` : 'Watchtower'

export const metadata: Metadata = {
  title: {
    template: `%s | ${appName}`,
    default: appName,
  },
  description: "Watchtower veglia sull'infrastruttura digitale di PagoPa 24 ore su 24. Un punto unico di osservazione per allarmi, incidenti e azioni — perché nessun problema passi inosservato.",
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    // The font variable must be on <html>: the Tailwind theme reads it from :root.
    <html lang="it" className={figtree.variable} suppressHydrationWarning>
      <body className="font-sans">
        <ThemeProvider>
          <QueryProvider>
            <AuthProvider>
              {children}
              <Toaster richColors position="top-right" />
            </AuthProvider>
          </QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
