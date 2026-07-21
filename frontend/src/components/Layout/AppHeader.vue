<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useUserStore } from '../../stores/user'

const router = useRouter()
const route = useRoute()
const userStore = useUserStore()
const defaultAvatarUrl = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="32" height="32" fill="%236328bd"><circle cx="12" cy="12" r="12" fill="%23f0e6ff"/><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" fill="%236328bd"/></svg>'

const activeTab = computed(() => {
  const path = route.path
  const type = route.query.type
  if (path === '/') return 'home'
  if (path === '/browse' && type === 'role') return 'role'
  if (path === '/browse') return 'scene'
  if (path === '/tools') return 'tools'
  if (path === '/coach') return 'coach'
  return ''
})

const userMenuOptions = computed(() => {
  const options = [
    {
      label: '👤 个人信息',
      key: 'profile',
    },
    {
      label: userStore.user?.isSubscribed ? '👑 会员中心 (VIP已开通)' : '👑 会员中心',
      key: 'vip',
    },
  ]
  if (userStore.user?.role === 'admin') {
    options.push({
      label: '🛠️ 管理后台',
      key: 'admin',
    })
  }
  options.push({
    label: '🚪 退出登录',
    key: 'logout',
  })
  return options
})

const showConfirmLogout = ref(false)

const userDisplayName = computed(() => {
  const u = userStore.user
  if (!u) return ''
  if (u.nickname) return u.nickname
  if (u.phone && u.phone.length >= 4) {
    return `AI学员#${u.phone.slice(-4)}`
  }
  return 'AI学员'
})

function handleUserMenuSelect(key: string) {
  if (key === 'profile') {
    if (typeof userStore.openProfile === 'function') {
      userStore.openProfile()
    } else {
      userStore.showProfileModal = true
    }
  } else if (key === 'vip') {
    if (typeof userStore.openVip === 'function') {
      userStore.openVip()
    } else {
      userStore.showVipModal = true
    }
  } else if (key === 'admin') {
    router.push('/admin')
  } else if (key === 'logout') {
    showConfirmLogout.value = true
  }
}

function handleLogoutConfirm() {
  userStore.clear()
  showConfirmLogout.value = false
}
</script>

<template>
  <header class="main-header">
    <nav class="nav">
      <div class="nav-left">
        <div class="brand" @click="router.push('/')">
          <svg class="logo-icon" viewBox="0 0 24 24" width="28" height="28">
            <path fill="currentColor" d="M12 3L1 9l11 6l9-4.91V17h2V9L12 3z M5.47 18.5C6.73 20 8.53 21 12 21s5.27-1 6.53-2.5c-.26-.91-1.04-1.5-2.03-1.5H7.5c-.99 0-1.77.59-2.03 1.5z"/>
          </svg>
          <span>AI 学堂</span>
        </div>
        <div class="nav-menu">
          <n-button text class="nav-tab" :class="{ active: activeTab === 'home' }" @click="router.push('/')">首页</n-button>
          <n-button text class="nav-tab" :class="{ active: activeTab === 'scene' }" @click="router.push('/browse?type=scene')">AI 案例库</n-button>
          <n-button text class="nav-tab" :class="{ active: activeTab === 'tools' }" @click="router.push('/tools')">AI 工具库</n-button>
          <n-button text class="nav-tab" :class="{ active: activeTab === 'coach' }" @click="router.push('/coach')">AI 教练场</n-button>
          <n-button text class="nav-tab" :class="{ active: activeTab === 'role' }" @click="router.push('/browse?type=role')">AI 知识库</n-button>
        </div>
      </div>

      <div class="nav-right">
        <div v-if="userStore.isAuthenticated" class="user-profile-menu">
          <!-- VIP Button -->
          <button v-if="!userStore.user?.isSubscribed" class="vip-center-btn" @click="userStore.openVip()">
            <span class="vip-crown">👑</span>
            <span class="vip-text">会员中心</span>
          </button>

          <n-dropdown :options="userMenuOptions" @select="handleUserMenuSelect">
            <div class="user-trigger" :class="{ 'is-vip-user': userStore.user?.isSubscribed }">
              <n-avatar 
                round 
                size="medium" 
                :src="userStore.user?.avatar || defaultAvatarUrl"
                class="user-avatar"
              />
              <span class="user-nickname">
                {{ userDisplayName }}
                <span v-if="userStore.user?.isSubscribed" class="vip-crown-badge">👑</span>
              </span>
            </div>
          </n-dropdown>

          <!-- Logout Confirmation Dialog -->
          <n-modal
            v-model:show="showConfirmLogout"
            preset="dialog"
            title="确认提示"
            content="你确定退出登录吗？"
            positive-text="确定"
            negative-text="取消"
            @positive-click="handleLogoutConfirm"
            @negative-click="showConfirmLogout = false"
          />
        </div>
        <n-button v-else type="primary" round class="login-button" @click="userStore.openLogin()">登录</n-button>
      </div>
    </nav>
  </header>
</template>

<style scoped>
.main-header {
  width: 100%;
  height: 72px;
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid rgba(229, 226, 232, 0.6);
  position: sticky;
  top: 0;
  z-index: 1000;
  box-sizing: border-box;
}

.nav {
  max-width: 1440px;
  height: 72px;
  margin: 0 auto;
  padding: 0 32px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  box-sizing: border-box;
}

.nav-left, .nav-right {
  display: flex;
  align-items: center;
}

.nav-left {
  gap: 36px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 20px;
  font-weight: 800;
  color: #6328bd;
  cursor: pointer;
  user-select: none;
  flex-shrink: 0;
}

.logo-icon {
  color: #6328bd;
}

.nav-menu {
  display: flex;
  gap: 28px;
}

.nav-tab {
  height: 72px;
  padding: 0 4px;
  font-size: 15px;
  color: #5a5463;
  font-weight: 500;
  position: relative;
  transition: color 0.25s;
}

.nav-tab:hover {
  color: #6328bd;
}

.nav-tab.active {
  color: #6328bd;
  font-weight: 700;
}

.nav-tab.active::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 3px;
  background-color: #6328bd;
  border-radius: 3px 3px 0 0;
}

.nav-right {
  gap: 16px;
}

.login-button {
  min-width: 80px;
  height: 38px;
  background-color: #6328bd;
  border: none;
  font-weight: 600;
  transition: background-color 0.25s, transform 0.15s;
}

.login-button:hover {
  background-color: #52209e;
  transform: translateY(-1px);
}

.user-profile-menu {
  display: flex;
  align-items: center;
  gap: 12px;
}

.vip-center-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 14px;
  background: linear-gradient(135deg, #FFF6D6 0%, #FFD700 45%, #FFA500 100%);
  border: 1px solid #FFC800;
  border-radius: 20px;
  color: #4A2800;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 2px 10px rgba(255, 185, 0, 0.35);
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  user-select: none;
}

.vip-center-btn:hover {
  transform: translateY(-1px) scale(1.04);
  box-shadow: 0 4px 16px rgba(255, 185, 0, 0.5);
  background: linear-gradient(135deg, #FFF9E6 0%, #FFE033 45%, #FF9900 100%);
}

.vip-crown {
  font-size: 14px;
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.15));
}

.vip-crown-badge {
  font-size: 15px;
  margin-right: 3px;
  display: inline-block;
  vertical-align: middle;
  filter: drop-shadow(0 1px 3px rgba(255, 185, 0, 0.6));
}

.user-trigger {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  padding: 4px 12px 4px 6px;
  border-radius: 20px;
  transition: background-color 0.2s;
}

.user-trigger:hover {
  background-color: rgba(99, 40, 189, 0.05);
}

.user-avatar {
  border: 1.5px solid #6328bd;
  flex-shrink: 0;
}

.user-nickname {
  font-size: 13px;
  font-weight: 700;
  color: #1a1523;
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
}

.user-trigger.is-vip-user .user-nickname {
  color: #8A5A00;
  font-weight: 700;
}

@media (max-width: 640px) {
  .nav {
    padding: 0 16px;
  }
  .nav-menu {
    display: none;
  }
}
</style>
