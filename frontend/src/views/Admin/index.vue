<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { authApi } from '../../api/backend'

import Overview from './Overview.vue'
import SceneLandingManage from './SceneLandingManage.vue'
import KnowledgeManage from './KnowledgeManage.vue'
import TagManage from './TagManage.vue'
import LiveManage from './LiveManage.vue'
import PodcastManage from './PodcastManage.vue'
import UserManage from './UserManage.vue'
import DemandList from './DemandList.vue'
import FeedbackList from './FeedbackList.vue'

const router = useRouter()

// ─── Auth state ──────────────────────────────────────────────
const adminUser = ref<any>(null)
const username = ref('admin')
const password = ref('')
const loginLoading = ref(false)
const loginError = ref('')

// ─── Dashboard tabs ──────────────────────────────────────────
const activeTab = ref<'overview' | 'tutorials' | 'tags' | 'live' | 'podcasts' | 'knowledge' | 'users' | 'settings'>('overview')

// ─── Login ───────────────────────────────────────────────────
async function handleLogin() {
  loginError.value = ''
  loginLoading.value = true
  try {
    const { data } = await authApi.adminLogin(username.value, password.value)
    localStorage.setItem('accessToken', data.accessToken)
    localStorage.setItem('refreshToken', data.refreshToken)
    adminUser.value = data.user
  } catch (err: any) {
    loginError.value = err.response?.data?.error || '登录失败'
  }
  loginLoading.value = false
}

function logout() {
  localStorage.removeItem('accessToken')
  localStorage.removeItem('refreshToken')
  adminUser.value = null
}

// ─── Init ────────────────────────────────────────────────────
const isAdmin = computed(() => !!adminUser.value)

onMounted(async () => {
  const token = localStorage.getItem('accessToken')
  if (token) {
    try {
      const { data } = await authApi.getMe()
      if (data.role === 'admin') {
        adminUser.value = data
        return
      }
    } catch { /* not admin */ }
    // Clear non-admin token
    localStorage.removeItem('accessToken')
    localStorage.removeItem('refreshToken')
  }
})
</script>

<template>
  <div class="admin-container">
    <!-- Login screen -->
    <div v-if="!isAdmin" class="admin-login-wrapper">
      <div class="admin-login-card">
        <h1>管理员登录</h1>
        <n-alert v-if="loginError" type="error" closable @close="loginError = ''" style="margin-bottom: 16px">
          {{ loginError }}
        </n-alert>
        <n-space vertical :size="16">
          <n-input v-model:value="username" placeholder="用户名" size="large" />
          <n-input v-model:value="password" type="password" placeholder="密码" size="large"
            @keyup.enter="handleLogin" />
          <n-button type="primary" block size="large" :loading="loginLoading" @click="handleLogin">
            登录后台
          </n-button>
        </n-space>
        <div style="margin-top: 16px; text-align: center">
          <n-button text @click="router.push('/')">返回首页</n-button>
        </div>
      </div>
    </div>

    <!-- Dashboard Layout -->
    <div v-else class="admin-dashboard-layout">
      <!-- Sidebar Navigation -->
      <aside class="admin-sidebar">
        <!-- Logo Header -->
        <div class="sidebar-logo">
          <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="#00f2fe" stroke-width="2.5" class="logo-icon">
            <path d="M22 10v6M2 10l10-5 10 5-10 5z"/>
            <path d="M6 12v5c0 2 2.5 3 6 3s6-1 6-3v-5"/>
          </svg>
          <div class="logo-text-wrapper">
            <span class="logo-title">AI 学堂</span>
            <span class="logo-subtitle">管理后台</span>
          </div>
        </div>

        <!-- Navigation Menu -->
        <nav class="sidebar-menu">
          <!-- 1. 数据大盘 -->
          <div 
            class="menu-item" 
            :class="{ active: activeTab === 'overview' }"
            @click="activeTab = 'overview'"
          >
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" class="menu-icon">
              <rect x="3" y="3" width="7" height="7" rx="1.5"/>
              <rect x="14" y="3" width="7" height="7" rx="1.5"/>
              <rect x="14" y="14" width="7" height="7" rx="1.5"/>
              <rect x="3" y="14" width="7" height="7" rx="1.5"/>
            </svg>
            <span>数据大盘</span>
          </div>

          <!-- 2. AI教程管理 -->
          <div 
            class="menu-item" 
            :class="{ active: activeTab === 'tutorials' }"
            @click="activeTab = 'tutorials'"
          >
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" class="menu-icon">
              <path d="M4 19.5V15a2 2 0 0 1 2-2h14"/>
              <path d="M20 15v6H6a2 2 0 0 1-2-2"/>
              <path d="M20 3v12c0 1.1-.9 2-2 2H6a2 2 0 0 1-2-2V3c0-1.1.9-2 2-2h12a2 2 0 0 1 2 2z"/>
            </svg>
            <span>AI场景内容管理</span>
          </div>

          <!-- 3. AI工具管理 -->
          <div 
            class="menu-item" 
            :class="{ active: activeTab === 'tags' }"
            @click="activeTab = 'tags'"
          >
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" class="menu-icon">
              <rect x="3" y="11" width="18" height="10" rx="2"/>
              <circle cx="12" cy="5" r="2"/>
              <path d="M12 7v4M8 5h8M9 16h.01M15 16h.01"/>
            </svg>
            <span>AI工具管理</span>
          </div>

          <!-- 4. 活动与直播管理 -->
          <div 
            class="menu-item" 
            :class="{ active: activeTab === 'live' }"
            @click="activeTab = 'live'"
          >
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" class="menu-icon">
              <rect x="2" y="3" width="20" height="14" rx="2" ry="2"/>
              <path d="M8 21h8M12 17v4"/>
            </svg>
            <span>活动与直播管理</span>
          </div>

          <div
            class="menu-item"
            :class="{ active: activeTab === 'podcasts' }"
            @click="activeTab = 'podcasts'"
          >
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" class="menu-icon">
              <circle cx="12" cy="11" r="3"/>
              <path d="M8.5 15.5a6 6 0 1 1 7 0M6 18a9 9 0 1 1 12 0M12 14v7"/>
            </svg>
            <span>北辰AI播客管理</span>
          </div>

          <!-- 5. AI知识库管理 -->
          <div 
            class="menu-item" 
            :class="{ active: activeTab === 'knowledge' }"
            @click="activeTab = 'knowledge'"
          >
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" class="menu-icon">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
            </svg>
            <span>AI知识库管理</span>
          </div>

          <!-- 6. 用户与权限管理 -->
          <div 
            class="menu-item" 
            :class="{ active: activeTab === 'users' }"
            @click="activeTab = 'users'"
          >
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" class="menu-icon">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z"/>
              <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>
            </svg>
            <span>用户与权限管理</span>
          </div>
        </nav>

        <!-- Sidebar Footer -->
        <div class="sidebar-footer">
          <!-- 6. 设置 -->
          <div 
            class="menu-item footer-item" 
            :class="{ active: activeTab === 'settings' }"
            @click="activeTab = 'settings'"
          >
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" class="menu-icon">
              <circle cx="12" cy="12" r="3"/>
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
            </svg>
            <span>设置</span>
          </div>

          <!-- 7. 退出登录 -->
          <div class="menu-item footer-item logout-item" @click="logout">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" class="menu-icon">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>
            </svg>
            <span>退出登录</span>
          </div>
        </div>
      </aside>

      <!-- Main Content Area -->
      <main class="admin-content">
        <!-- Top Navbar -->
        <header class="admin-navbar">
          <div class="navbar-left">
            <n-tag type="primary" round size="medium" class="admin-tag">
              {{ adminUser?.nickname || adminUser?.username }} (系统管理员)
            </n-tag>
          </div>
          <div class="navbar-right">
            <n-button secondary round @click="router.push('/')" class="home-btn">
              返回前端首页
            </n-button>
          </div>
        </header>

        <!-- Dynamic Content Body -->
        <div class="admin-body">
          <transition name="fade" mode="out-in">
            <div :key="activeTab">
              <!-- 数据大盘 -->
              <Overview v-if="activeTab === 'overview'" />

              <!-- AI教程管理 -->
              <SceneLandingManage v-else-if="activeTab === 'tutorials'" />

              <!-- AI工具管理 -->
              <TagManage v-else-if="activeTab === 'tags'" />

              <!-- 活动与直播管理 -->
              <LiveManage v-else-if="activeTab === 'live'" />

              <PodcastManage v-else-if="activeTab === 'podcasts'" />

              <!-- AI知识库管理 -->
              <KnowledgeManage v-else-if="activeTab === 'knowledge'" />

              <!-- 用户与权限管理 -->
              <UserManage v-else-if="activeTab === 'users'" />

              <!-- 设置 (整合原有的 Feedback & Demand 表) -->
              <div v-else-if="activeTab === 'settings'">
                <div class="panel-header" style="margin-bottom: 24px;">
                  <h2>后台设置与数据看板</h2>
                  <p class="subtitle">管理系统缺口反馈、学习进度及全局高级属性配置。</p>
                </div>
                
                <n-tabs type="segment" animated class="settings-tabs">
                  <n-tab-pane name="feedback" tab="用户学习反馈">
                    <FeedbackList />
                  </n-tab-pane>
                  <n-tab-pane name="demands" tab="教程需求缺口">
                    <DemandList />
                  </n-tab-pane>
                </n-tabs>
              </div>
            </div>
          </transition>
        </div>
      </main>
    </div>
  </div>
</template>

<style scoped>
.admin-container {
  min-height: 100vh;
  background: var(--tech-bg-light);
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  color: var(--tech-text-primary);
}

/* Login screen styling */
.admin-login-wrapper {
  min-height: 100vh;
  display: grid;
  place-items: center;
  background: var(--tech-bg-light);
}

.admin-login-card {
  width: min(400px, calc(100% - 48px));
  padding: 44px 36px;
  background: var(--tech-surface);
  border-radius: 20px;
  box-shadow: 0 4px 20px rgba(15, 23, 42, 0.06);
  border: 1px solid rgba(126, 174, 219, 0.20);
}

.admin-login-card h1 {
  margin: 0 0 28px;
  font-size: 26px;
  text-align: center;
  color: var(--tech-primary-light);
  font-weight: 800;
}

/* Dashboard Layout */
.admin-dashboard-layout {
  display: flex;
  min-height: 100vh;
}

/* Sidebar Styling */
.admin-sidebar {
  width: 260px;
  background: var(--tech-surface);
  border-right: 1px solid rgba(126, 174, 219, 0.20);
  display: flex;
  flex-direction: column;
  height: 100vh;
  position: sticky;
  top: 0;
  z-index: 100;
}

.sidebar-logo {
  height: 80px;
  padding: 0 24px;
  display: flex;
  align-items: center;
  gap: 12px;
  border-bottom: 1px solid rgba(126, 174, 219, 0.18);
}

.logo-icon {
  flex-shrink: 0;
}

.logo-text-wrapper {
  display: flex;
  flex-direction: column;
}

.logo-title {
  font-size: 18px;
  font-weight: 800;
  color: var(--tech-text-primary);
  line-height: 1.2;
}

.logo-subtitle {
  font-size: 12px;
  color: var(--tech-text-muted);
  font-weight: 600;
  margin-top: 1px;
}

.sidebar-menu {
  flex: 1;
  padding: 24px 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  overflow-y: auto;
}

.menu-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 20px;
  border-radius: 12px;
  color: var(--tech-text-muted);
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  position: relative;
}

.menu-icon {
  flex-shrink: 0;
  transition: transform 0.2s;
}

.menu-item:hover {
  background: rgba(37, 99, 235, 0.06);
  color: var(--tech-primary-light);
}

.menu-item:hover .menu-icon {
  transform: translateX(2px);
}

.menu-item.active {
  background: rgba(37, 99, 235, 0.1);
  color: var(--tech-primary-light);
}

.menu-item.active::before {
  content: "";
  position: absolute;
  left: 0;
  top: 12px;
  bottom: 12px;
  width: 4px;
  background: #2563eb;
  border-radius: 0 4px 4px 0;
}

.sidebar-footer {
  padding: 16px;
  border-top: 1px solid rgba(126, 174, 219, 0.18);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.footer-item {
  padding: 10px 20px;
}

.logout-item {
  color: #ef4444;
}

.logout-item:hover {
  background: rgba(239, 68, 68, 0.08);
  color: #dc2626;
}

/* Content Area */
.admin-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  background: var(--tech-bg-light);
}

.admin-navbar {
  height: 60px;
  background: var(--tech-surface);
  border-bottom: 1px solid rgba(126, 174, 219, 0.18);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 40px;
}

.admin-tag {
  font-weight: 700;
}

.home-btn {
  font-weight: 700;
}

.admin-body {
  flex: 1;
  padding: 40px;
  overflow-y: auto;
  max-width: 1300px;
  width: 100%;
  margin: 0 auto;
}

/* Settings view tab header overrides */
.settings-tabs {
  background: var(--tech-surface);
  border: 1px solid rgba(126, 174, 219, 0.18);
  border-radius: 20px;
  padding: 24px;
  box-shadow: 0 2px 12px rgba(15, 23, 42, 0.03);
}

/* Transitions */
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

.panel-header h2 {
  font-size: 28px;
  font-weight: 800;
  color: var(--tech-text-primary);
  margin: 0 0 6px 0;
}

.subtitle {
  font-size: 14px;
  color: var(--tech-text-muted);
  margin: 0;
}

@media (max-width: 1100px) {
  .admin-sidebar {
    width: 220px;
  }

  .sidebar-logo {
    padding: 0 18px;
  }

  .sidebar-menu,
  .sidebar-footer {
    padding-left: 10px;
    padding-right: 10px;
  }

  .menu-item {
    padding-left: 14px;
    padding-right: 14px;
  }

  .admin-navbar {
    padding: 0 24px;
  }

  .admin-body {
    padding: 28px 24px;
  }
}

@media (max-width: 800px) {
  .admin-dashboard-layout {
    flex-direction: column;
  }

  .admin-sidebar {
    width: 100%;
    height: auto;
    min-height: 58px;
    position: sticky;
    top: 0;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    border-right: 0;
    border-bottom: 1px solid rgba(126, 174, 219, 0.20);
  }

  .sidebar-logo {
    width: 58px;
    height: 58px;
    padding: 0 14px;
    border-right: 1px solid rgba(126, 174, 219, 0.18);
    border-bottom: 0;
  }

  .logo-text-wrapper {
    display: none;
  }

  .sidebar-menu {
    flex-direction: row;
    gap: 4px;
    padding: 7px 8px;
    overflow-x: auto;
    overflow-y: hidden;
    scrollbar-width: thin;
  }

  .menu-item {
    flex: 0 0 auto;
    padding: 10px 12px;
    white-space: nowrap;
  }

  .menu-item.active::before {
    top: auto;
    right: 12px;
    bottom: 1px;
    left: 12px;
    width: auto;
    height: 3px;
    border-radius: 3px 3px 0 0;
  }

  .sidebar-footer {
    flex-direction: row;
    gap: 2px;
    padding: 7px 8px;
    border-top: 0;
    border-left: 1px solid rgba(126, 174, 219, 0.18);
  }

  .sidebar-footer .menu-item span {
    display: none;
  }

  .admin-navbar {
    min-height: 56px;
    height: auto;
    gap: 12px;
    padding: 8px 16px;
  }

  .navbar-left {
    min-width: 0;
  }

  .admin-tag {
    max-width: 48vw;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .admin-body {
    padding: 22px 16px;
  }

  .settings-tabs {
    padding: 16px;
  }

  :deep(.n-modal) {
    max-width: calc(100vw - 24px) !important;
    max-height: calc(100vh - 24px);
  }

  :deep(.n-card > .n-card__content) {
    min-width: 0;
  }
}

@media (max-width: 560px) {
  .admin-sidebar {
    grid-template-columns: minmax(0, 1fr) auto;
  }

  .sidebar-logo {
    display: none;
  }

  .sidebar-menu .menu-item span {
    display: none;
  }

  .sidebar-menu .menu-item,
  .sidebar-footer .menu-item {
    padding: 10px 13px;
  }

  .admin-navbar {
    align-items: stretch;
  }

  .navbar-left,
  .navbar-right,
  .home-btn {
    display: flex;
    align-items: center;
  }

  .admin-tag {
    max-width: calc(100vw - 160px);
  }

  .admin-body {
    padding: 16px 10px 24px;
  }

  .admin-login-card {
    width: calc(100% - 24px);
    padding: 32px 20px;
  }

  .settings-tabs {
    padding: 10px;
  }
}
</style>
