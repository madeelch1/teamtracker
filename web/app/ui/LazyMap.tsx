'use client'
import dynamic from 'next/dynamic'

/** The map is large and needs a browser, so it loads after the page. */
export const RiderMap = dynamic(() => import('./RiderMap.tsx').then((m) => m.RiderMap), { ssr: false, loading: () => <div className="map" /> })
