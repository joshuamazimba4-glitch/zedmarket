import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import ServiceWorkerRegister from './ServiceWorkerRegister'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'ZedMarket - Buy & Sell Everything in Zambia',
  description: 'Zambia\'s online marketplace. Find great deals on electronics, farming, cars, fashion, jobs and services.',
  applicationName: 'ZedMarket',
  themeColor: '#1a1a2e',
  icons: {
    icon: '/pwa-icon?size=192',
    apple: '/pwa-icon?size=180',
  },
  appleWebApp: {
    capable: true,
    title: 'ZedMarket',
    statusBarStyle: 'black-translucent',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className={inter.className}>
        {children}
        <ServiceWorkerRegister />
      </body>
    </html>
  )
}