import { backendApi } from '../api/backend'

export function useTracking() {
  function track(event: string, properties: Record<string, unknown> = {}) {
    void backendApi.post('/api/tracking', { event, properties }).catch(() => undefined)
  }
  return { track }
}
