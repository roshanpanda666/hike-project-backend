// Shown while a page loads its data (pages read the login cookie and call the API).
export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-10 sm:px-6" aria-busy="true" aria-label="Loading">
      <div className="h-9 w-56 animate-pulse rounded-full bg-stone-200/80" />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => <div key={i} className="h-72 animate-pulse rounded-3xl bg-stone-200/50" />)}
      </div>
    </div>
  )
}
