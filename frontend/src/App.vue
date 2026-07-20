<script setup lang="ts">
import { onMounted } from 'vue'
import { useUserStore } from './stores/user'
import LoginModal from './components/LoginModal.vue'

const store = useUserStore()
onMounted(async () => {
  if (!store.initialized) {
    await store.fetchUser()
  }
})
</script>

<template>
  <n-message-provider>
    <n-dialog-provider>
      <n-notification-provider>
        <router-view />
        <LoginModal />
      </n-notification-provider>
    </n-dialog-provider>
  </n-message-provider>
</template>
