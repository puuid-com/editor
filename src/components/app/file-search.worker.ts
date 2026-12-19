import { searchResponder } from './file-search'
import type { SearchSources, SearchTerms } from './file-search'

const respond = searchResponder((reply) => self.postMessage(reply))

self.onmessage = ({ data }: MessageEvent<SearchSources | SearchTerms>) =>
  respond(data)
