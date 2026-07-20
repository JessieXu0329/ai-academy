import { defineStore } from 'pinia'
import type { TutorialSummary } from '../api/types'

export const useTutorialStore = defineStore('tutorial', {
  state: () => ({ items: [] as TutorialSummary[], loading: false }),
  actions: { setItems(items: TutorialSummary[]) { this.items = items } },
})
