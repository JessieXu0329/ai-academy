import { defineStore } from 'pinia'
import type { CoachMessage, TutorialSummary } from '../api/types'

export const useCoachStore = defineStore('coach', {
  state: () => ({ messages: [] as CoachMessage[], matches: [] as TutorialSummary[], streaming: false }),
  actions: {
    reset() { this.messages = []; this.matches = []; this.streaming = false },
  },
})
