import { getLocalNews } from '@/lib/news'
import { formatPublished } from '@/lib/news-core'
import { LuNewspaper, LuExternalLink } from 'react-icons/lu'

const MESSAGES = {
  'no-key': 'Add GNEWS_API_KEY to .env to show local news',
  error: 'News is unavailable right now',
  empty: 'No recent news for this area',
}

// Recent news about the trail's area (weather warnings, closures, permits), newest first.
// Dates are absolute: reading the current time here would block prerendering under Cache Components.
export default async function News({ location }) {
  const place = String(location || '').trim()
  if (!place) return null

  const { status, articles } = await getLocalNews(place)

  return (
    <div className="card">
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="flex items-center gap-2 font-semibold">
          <LuNewspaper className="size-4 text-brand-700" aria-hidden />
          News around {place}
        </h3>
        {status === 'ok' && <span className="text-xs text-stone-500">Updated every 15 minutes</span>}
      </div>

      {status === 'ok' ? (
        <>
          <ul className="mt-4 divide-y divide-stone-200/80">
            {articles.map((a) => {
              const when = formatPublished(a.publishedAt)
              return (
                <li key={a.url} className="py-3 first:pt-0 last:pb-0">
                  <a href={a.url} target="_blank" rel="noopener noreferrer" className="group block">
                    <span className="font-medium text-ink group-hover:text-brand-700">
                      {a.title}
                      <LuExternalLink className="ml-1 inline size-3.5 align-baseline text-stone-400" aria-label="(opens in a new tab)" />
                    </span>
                    {a.description && <span className="mt-1 line-clamp-2 block text-sm text-stone-500">{a.description}</span>}
                    <span className="mt-1 block text-xs text-stone-500">
                      {a.source}
                      {when && <> &middot; <time dateTime={a.publishedAt}>{when}</time></>}
                    </span>
                  </a>
                </li>
              )
            })}
          </ul>
          <p className="mt-4 text-xs text-stone-400">
            News from{' '}
            <a href="https://gnews.io" target="_blank" rel="noopener noreferrer" className="underline hover:text-brand-700">GNews</a>
            . Articles belong to their publishers.
          </p>
        </>
      ) : (
        <p className="mt-2 text-sm text-stone-500">{MESSAGES[status] || MESSAGES.error}</p>
      )}
    </div>
  )
}

export function NewsSkeleton() {
  return <div className="h-64 animate-pulse rounded-3xl bg-stone-200/60" />
}
