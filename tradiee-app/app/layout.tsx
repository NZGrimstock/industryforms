import type { Metadata, Viewport } from 'next'
import './globals.css'
import { ToastProvider } from '@/components/ui/toast'

export const metadata: Metadata = {
  title: 'IndustryForms — Job Management',
  description: 'Job management for NZ/AU tradespeople',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'IndustryForms',
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full">
      <head>
        {/* ponytail: plain Google Fonts link instead of next/font/google — the latter's
            build-time font fetch broke Vercel builds without a warm cache (2026-12-06). */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700;800&display=swap" />
      </head>
      <body className="h-full bg-gray-50 font-sans">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  )
}
