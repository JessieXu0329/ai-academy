<script setup lang="ts">
import { onMounted, computed } from 'vue'
import { useRoute } from 'vue-router'
import { darkTheme, type GlobalThemeOverrides } from 'naive-ui'
import { useUserStore } from './stores/user'
import AppHeader from './components/Layout/AppHeader.vue'
import AppFooter from './components/Layout/AppFooter.vue'
import LoginModal from './components/LoginModal.vue'
import VipModal from './components/VipModal.vue'
import ProfileModal from './components/ProfileModal.vue'
import './assets/styles/tech-theme.css'

const route = useRoute()
const store = useUserStore()

const themeOverrides: GlobalThemeOverrides = {
  common: {
    primaryColor: '#42a5ff',
    primaryColorHover: '#71bdff',
    primaryColorPressed: '#2687df',
    primaryColorSuppl: '#22d3ee',
    bodyColor: '#101d33',
    cardColor: '#142542',
    modalColor: '#172b49',
    popoverColor: '#172b49',
    textColorBase: '#eef6ff',
    textColor1: '#eef6ff',
    textColor2: '#c3d4e8',
    textColor3: '#8ea8c3',
    borderColor: 'rgba(126, 174, 219, 0.2)',
  },
  Button: {
    colorPrimary: '#2687df',
    colorHoverPrimary: '#42a5ff',
    colorPressedPrimary: '#1f70bb',
    colorFocusPrimary: '#2687df',
    textColorPrimary: '#f7fbff',
    fontWeight: '600',
    borderRadiusMedium: '8px'
  },
  Card: {
    color: '#142542',
    borderColor: 'rgba(126, 174, 219, 0.2)',
    borderRadius: '12px',
    textColor: '#eef6ff'
  },
  Input: {
    color: '#101f37',
    border: '1px solid rgba(126, 174, 219, 0.22)',
    borderHover: '1px solid #42a5ff',
    borderFocus: '1px solid #42a5ff',
    boxShadowFocus: '0 0 0 3px rgba(66, 165, 255, 0.14)',
    textColor: '#eef6ff'
  },
  Modal: {
    color: '#172b49',
    textColor: '#eef6ff',
    borderRadius: '16px'
  },
  Layout: {
    color: '#101d33',
    siderColor: '#12233d',
    headerColor: '#12233d',
    siderBorderColor: 'rgba(126, 174, 219, 0.18)',
    headerBorderColor: 'rgba(126, 174, 219, 0.18)',
  },
  Tag: {
    colorBordered: 'rgba(37, 99, 235, 0.06)',
    textColorBordered: '#2563eb',
    borderColorBordered: 'rgba(37, 99, 235, 0.2)',
    borderRadius: '6px'
  },
  Dropdown: {
    color: '#172b49',
    optionColorHover: 'rgba(66, 165, 255, 0.12)',
    optionTextColor: '#c3d4e8',
    optionTextColorHover: '#71bdff',
    optionIconColorHover: '#71bdff'
  },
  Dialog: {
    color: '#172b49',
    textColor: '#eef6ff',
    borderRadius: '16px'
  },
  Message: {
    color: '#172b49',
    textColor: '#eef6ff'
  },
  Notification: {
    color: '#172b49',
    textColor: '#eef6ff'
  },
  DataTable: {
    color: '#142542',
    headerColor: '#19304f',
    borderColor: 'rgba(126, 174, 219, 0.18)',
    thColor: '#19304f',
    tdColor: 'transparent',
    tdColorHover: 'rgba(66, 165, 255, 0.08)'
  },
  Pagination: {
    itemColor: '#142542',
    itemColorHover: 'rgba(66, 165, 255, 0.1)',
    itemColorActive: 'rgba(66, 165, 255, 0.16)',
    itemTextColor: '#c3d4e8',
    itemTextColorHover: '#71bdff',
    itemTextColorActive: '#71bdff'
  },
  Tabs: {
    tabTextColorLine: '#8ea8c3',
    tabTextColorActiveLine: '#71bdff',
    tabTextColorHoverLine: '#71bdff',
    barColor: '#42a5ff'
  },
  Switch: {
    railColorActive: '#2687df'
  }
}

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
  <n-config-provider :theme="darkTheme" :theme-overrides="themeOverrides">
    <n-message-provider>
      <n-dialog-provider>
        <n-notification-provider>
          <div class="app-wrapper">
            <AppHeader v-if="showHeader" />
            <main class="app-main">
              <router-view />
            </main>
            <AppFooter />
          </div>
          <LoginModal />
          <VipModal />
          <ProfileModal />
        </n-notification-provider>
      </n-dialog-provider>
    </n-message-provider>
  </n-config-provider>
</template>

<style>
html {
  overflow-y: scroll;
  scrollbar-gutter: stable;
}

body {
  margin: 0;
  padding: 0;
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Microsoft YaHei", sans-serif;
  background-color: #101d33;
  color: #eef6ff;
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
