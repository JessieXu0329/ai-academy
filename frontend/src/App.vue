<script setup lang="ts">
import { onMounted, computed } from 'vue'
import { useRoute } from 'vue-router'
import { useUserStore } from './stores/user'
import AppHeader from './components/Layout/AppHeader.vue'
import LoginModal from './components/LoginModal.vue'
import VipModal from './components/VipModal.vue'
import ProfileModal from './components/ProfileModal.vue'

const route = useRoute()
const store = useUserStore()

const showHeader = computed(() => {
  return route.meta?.hideHeader !== true
})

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
        <div class="app-wrapper">
          <AppHeader v-if="showHeader" />
          <main class="app-main">
            <router-view />
          </main>
        </div>
        <LoginModal />
        <VipModal />
        <ProfileModal />
      </n-notification-provider>
    </n-dialog-provider>
  </n-message-provider>
</template>

<style>
html {
  overflow-y: scroll;
  scrollbar-gutter: stable;
}

body {
  margin: 0;
  padding: 0;
  font-family: Lato, "Microsoft YaHei", sans-serif;
  background-color: #f8f7fb;
  color: #252230;
}

.app-wrapper {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.app-main {
  flex: 1;
}
</style>
