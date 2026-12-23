import { getLocale } from '#/paraglide/runtime'

/** A number the way the page's language writes it, as `12,480`. */
export const formatCount = (count: number) => count.toLocaleString(getLocale())
