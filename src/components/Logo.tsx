import svg from '#public/favicon.svg?raw'

export const logo = `data:image/svg+xml,${encodeURIComponent(svg)}`

/** The same bracket-and-cursor mark used by the favicon and installed app. */
export function Logo({ className = 'size-6' }: { className?: string }) {
  return (
    <img
      src={logo}
      width={32}
      height={32}
      alt=""
      aria-hidden="true"
      className={className}
    />
  )
}
