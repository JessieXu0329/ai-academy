import { onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useUserStore } from '../stores/user'

export function useAuth() {
  const store = useUserStore()
  const { user, initialized, isAuthenticated } = storeToRefs(store)

  onMounted(async () => {
    if (!store.initialized) {
      await store.fetchUser()
    }
  })

  return { user, initialized, isAuthenticated }
}
