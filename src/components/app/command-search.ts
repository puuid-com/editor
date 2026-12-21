import { defaultFilter } from 'cmdk'

/** Below this, letters match here and there rather than at word starts. */
const SCATTERED = 0.2

/**
 * cmdk's score, without the matches nobody means: `sort` is spelled out in
 * order by "Share link… their profile", but isn't what it's about. Letters
 * that start words still match, as `nj` does New JSON file, and so do whole
 * words in another order.
 */
export function scoreCommand(
  value: string,
  search: string,
  keywords?: Array<string>,
) {
  const score = defaultFilter(value, search, keywords)
  if (score > SCATTERED) return score
  const text = [value, ...(keywords ?? [])].join(' ').toLowerCase()
  const words = search.toLowerCase().split(/\s+/)
  return words.every((word) => text.includes(word))
    ? Math.max(score, SCATTERED / 2)
    : 0
}

/**
 * The closest of the commands listed in `root`. cmdk sorts them by moving
 * their elements, which TanStack Redact puts back as it renders, so the first
 * one listed isn't always the best.
 */
export function closestCommand(root: Element, search: string) {
  let best: { el: Element; value: string; score: number } | null = null
  for (const el of root.querySelectorAll(
    '[cmdk-item]:not([data-disabled="true"])',
  )) {
    const value = el.getAttribute('data-value') ?? ''
    const score = scoreCommand(value, search)
    if (score > (best?.score ?? 0)) best = { el, value, score }
  }
  return best
}
