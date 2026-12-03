// Standard page width and padding for inner pages.
export default function Page({ children, className = '' }) {
  return <div className={`mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10 animate-rise ${className}`}>{children}</div>
}
