import { APP_NAME } from '@/lib/brand'

export default function Logo({ className = '', light = false }) {
  return (
    <span className={`inline-flex items-center gap-2 whitespace-nowrap ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- tiny static SVG */}
      <img src="/icon.svg" alt="" className="size-8 rounded-[10px]" />
      <span className={`text-lg font-bold tracking-tight ${light ? 'text-white' : 'text-ink'}`}>{APP_NAME}</span>
    </span>
  )
}
