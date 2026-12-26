import { Store } from '@tanstack/store'

/** Whether the sidebar shows the history, over the files or the search. */
export const historyPanel = new Store({
  shown: false,
  /** Goes up when the history is asked for, to bring out a folded sidebar. */
  asked: 0,
})

export function openHistory() {
  historyPanel.setState((state) => ({ shown: true, asked: state.asked + 1 }))
}

/** Back to what the sidebar showed under it. */
export function closeHistory() {
  historyPanel.setState((state) =>
    state.shown ? { ...state, shown: false } : state,
  )
}
