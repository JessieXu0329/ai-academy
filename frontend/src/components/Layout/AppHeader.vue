<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useUserStore } from '../../stores/user'

const router = useRouter()
const route = useRoute()
const userStore = useUserStore()
const defaultAvatarUrl = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="32" height="32" fill="%2300f2fe"><circle cx="12" cy="12" r="12" fill="%230f172a"/><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" fill="%2300f2fe"/></svg>'

const activeTab = computed(() => {
  const path = route.path
  if (path === '/') return 'home'
  if (path.startsWith('/knowledge')) return 'knowledge'
  if (path === '/browse') return 'scene'
  if (path === '/tools') return 'tools'
  if (path === '/podcast') return 'podcast'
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
const showMobileMenu = ref(false)

watch(() => route.fullPath, () => {
  showMobileMenu.value = false
})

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

function navigateTo(path: string) {
  showMobileMenu.value = false
  router.push(path)
}
</script>

<template>
  <header class="main-header">
    <nav class="nav">
      <div class="nav-left">
        <div class="brand" @click="router.push('/')">
          <div class="brand-icon-box">
            <img class="logo-icon" src="../../images/logo.png" alt="AI 学堂" />
          </div>
          <span>AI 学堂</span>
        </div>
        <div class="nav-menu">
          <n-button text class="nav-tab" :class="{ active: activeTab === 'home' }" @click="router.push('/')">首页</n-button>
          <n-button text class="nav-tab" :class="{ active: activeTab === 'scene' }" @click="router.push('/browse?type=scene')">AI 场景落地空间</n-button>
          <n-button text class="nav-tab" :class="{ active: activeTab === 'knowledge' }" @click="router.push('/knowledge')">AI 知识库</n-button>
          <n-button text class="nav-tab" :class="{ active: activeTab === 'tools' }" @click="router.push('/tools')">AI 工具库</n-button>
          <n-button text class="nav-tab" :class="{ active: activeTab === 'podcast' }" @click="router.push('/podcast')">北辰AI播客</n-button>
          <n-button text class="nav-tab" :class="{ active: activeTab === 'coach' }" @click="router.push('/coach')">AI 学友</n-button>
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
        <button
          class="mobile-menu-toggle"
          type="button"
          :aria-expanded="showMobileMenu"
          aria-label="打开导航菜单"
          @click="showMobileMenu = !showMobileMenu"
        >
          <span></span><span></span><span></span>
        </button>
      </div>
    </nav>
    <div v-if="showMobileMenu" class="mobile-menu-panel">
      <button :class="{ active: activeTab === 'home' }" @click="navigateTo('/')">首页</button>
      <button :class="{ active: activeTab === 'scene' }" @click="navigateTo('/browse?type=scene')">AI 场景落地空间</button>
      <button :class="{ active: activeTab === 'knowledge' }" @click="navigateTo('/knowledge')">AI 知识库</button>
      <button :class="{ active: activeTab === 'tools' }" @click="navigateTo('/tools')">AI 工具库</button>
      <button :class="{ active: activeTab === 'podcast' }" @click="navigateTo('/podcast')">北辰AI播客</button>
      <button :class="{ active: activeTab === 'coach' }" @click="navigateTo('/coach')">AI 学友</button>
    </div>
  </header>
</template>

<style scoped>
.main-header {
  width: 100%;
  height: 72px;
  background: rgba(18, 35, 61, 0.95);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border-bottom: 1px solid rgba(126, 174, 219, 0.18);
  box-shadow: 0 2px 12px rgba(15, 23, 42, 0.04);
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
  gap: 10px;
  font-size: 20px;
  font-weight: 800;
  color: var(--tech-primary-light);
  cursor: pointer;
  user-select: none;
  flex-shrink: 0;
  letter-spacing: 0.5px;
}

.brand-icon-box {
  width: 40px;
  height: 40px;
  border-radius: 8px;
  background: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 8px rgba(37, 99, 235, 0.25);
}

.logo-icon {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 7px;
}

.nav-menu {
  display: flex;
  gap: 20px;
}

.nav-tab {
  height: 72px;
  padding: 0 4px;
  font-size: 15px;
  color: var(--tech-text-secondary);
  font-weight: 500;
  position: relative;
  transition: all 0.25s ease;
}

.nav-tab:hover {
  color: var(--tech-primary-light);
}

.nav-tab.active {
  color: var(--tech-primary-light);
  font-weight: 700;
}

.nav-tab.active::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 3px;
  background: linear-gradient(90deg, #2563eb 0%, #38bdf8 100%);
  border-radius: 3px 3px 0 0;
  box-shadow: 0 0 8px rgba(37, 99, 235, 0.3);
}

.nav-right {
  gap: 16px;
}

.mobile-menu-toggle,
.mobile-menu-panel {
  display: none;
}

.login-button {
  min-width: 84px;
  height: 38px;
  background: linear-gradient(135deg, #2563eb 0%, #38bdf8 100%);
  border: none;
  font-weight: 600;
  color: #ffffff !important;
  box-shadow: 0 3px 10px rgba(37, 99, 235, 0.25);
  transition: all 0.25s ease;
}

.login-button:hover {
  background: linear-gradient(135deg, #1d4ed8 0%, #2563eb 100%);
  box-shadow: 0 4px 14px rgba(37, 99, 235, 0.35);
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
  background: linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%);
  border: 1px solid #f59e0b;
  border-radius: 20px;
  color: #b45309;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(245, 158, 11, 0.15);
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  user-select: none;
}

.vip-center-btn:hover {
  transform: translateY(-1px) scale(1.04);
  box-shadow: 0 4px 12px rgba(245, 158, 11, 0.25);
}

.vip-crown {
  font-size: 14px;
}

.vip-crown-badge {
  font-size: 15px;
  margin-right: 3px;
  display: inline-block;
  vertical-align: middle;
}

.user-trigger {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  padding: 4px 12px 4px 6px;
  border-radius: 20px;
  transition: background-color 0.2s;
  border: 1px solid transparent;
}

.user-trigger:hover {
  background-color: rgba(37, 99, 235, 0.05);
  border-color: rgba(37, 99, 235, 0.15);
}

.user-avatar {
  border: 1.5px solid #2563eb;
  box-shadow: 0 2px 6px rgba(37, 99, 235, 0.2);
  flex-shrink: 0;
}

.user-nickname {
  font-size: 13px;
  font-weight: 700;
  color: var(--tech-text-primary);
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
}

.user-trigger.is-vip-user .user-nickname {
  color: #b45309;
  font-weight: 700;
}

@media (max-width: 640px) {
  .main-header,
  .nav {
    height: 60px;
  }
  .nav {
    padding: 0 16px;
  }
  .nav-menu {
    display: none;
  }
  .nav-right {
    gap: 10px;
  }
  .login-button {
    min-width: 68px;
    height: 36px;
  }
  .mobile-menu-toggle {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    width: 40px;
    height: 40px;
    padding: 0;
    color: var(--tech-text-primary);
    background: rgba(66, 165, 255, 0.08);
    border: 1px solid rgba(113, 189, 255, 0.24);
    border-radius: 8px;
    cursor: pointer;
  }
  .mobile-menu-toggle span {
    display: block;
    width: 18px;
    height: 2px;
    background: currentColor;
    border-radius: 2px;
  }
  .mobile-menu-panel {
    position: absolute;
    top: 60px;
    left: 0;
    right: 0;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    padding: 12px 16px 16px;
    background: rgba(16, 29, 51, 0.98);
    border-bottom: 1px solid rgba(113, 189, 255, 0.22);
    box-shadow: 0 18px 30px rgba(3, 17, 35, 0.34);
    backdrop-filter: blur(16px);
  }
  .mobile-menu-panel button {
    min-height: 44px;
    padding: 10px 12px;
    color: var(--tech-text-secondary);
    background: rgba(126, 174, 219, 0.06);
    border: 1px solid rgba(126, 174, 219, 0.12);
    border-radius: 7px;
    font: inherit;
    font-size: 14px;
    text-align: left;
    cursor: pointer;
  }
  .mobile-menu-panel button.active {
    color: #eaf7ff;
    background: rgba(66, 165, 255, 0.16);
    border-color: rgba(113, 189, 255, 0.38);
  }
  .vip-center-btn,
  .user-nickname {
    display: none;
  }
}
</style>
