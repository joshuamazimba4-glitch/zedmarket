'use client'

import { useEffect } from 'react'

// Registers the service worker only on the live (production) site, so it
// never caches stale files while you are developing on localhost.
export default function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {})
    }
  }, [])
  return null
}