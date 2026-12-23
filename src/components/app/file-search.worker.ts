import { searchResponder } from './file-search'
import type { SearchMessage } from './file-search'

const { receive } = searchResponder((reply) => self.postMessage(reply))

self.onmessage = ({ data }: MessageEvent<SearchMessage>) => receive(data)
