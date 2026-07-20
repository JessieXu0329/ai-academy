<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { toolCatalog, type ToolItem } from '../../utils/tools'
import { useUserStore } from '../../stores/user'
import { tagApi } from '../../api/backend'

const router = useRouter()
const userStore = useUserStore()
const defaultAvatarUrl = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="32" height="32" fill="%236328bd"><circle cx="12" cy="12" r="12" fill="%23f0e6ff"/><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" fill="%236328bd"/></svg>'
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
const dbTools = ref<ToolItem[]>([])

onMounted(async () => {
  try {
    const { data } = await tagApi.list({ type: 'tool' })
    if (Array.isArray(data) && data.length > 0) {
      dbTools.value = data.map((tag: any) => ({
        id: tag.id,
        name: tag.name,
        url: tag.url || '#',
        category: tag.category || '其它',
        roleTag: '推荐工具',
        description: tag.description || '全能 AI 工具助手',
        icon: tag.icon || undefined,
      }))
    }
  } catch (err) {
    console.warn('Load DB tools failed, using fallback catalog:', err)
  }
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

const searchQuery = ref('')
const headerSearch = ref('')
const activeCategory = ref('全部')
const categoryExpanded = ref(true)

const categories = ['对话AI', '图像生成', '视频制作', '写作助手', '数据分析', '其它']

function toggleCategoryExpand() {
  categoryExpanded.value = !categoryExpanded.value
}

function selectCategory(cat: string) {
  if (activeCategory.value === cat) {
    activeCategory.value = '全部' // Deselect on click again
  } else {
    activeCategory.value = cat
  }
}

function resetAllFilters() {
  activeCategory.value = '全部'
  searchQuery.value = ''
  headerSearch.value = ''
}

function handleHeaderSearch() {
  searchQuery.value = headerSearch.value
}

const filteredTools = computed(() => {
  let list = dbTools.value.length > 0 ? dbTools.value : toolCatalog

  // 1. Category filter
  if (activeCategory.value !== '全部') {
    list = list.filter((tool) => tool.category === activeCategory.value)
  }

  // 2. Search query filter
  const q = searchQuery.value.trim().toLowerCase()
  if (q) {
    list = list.filter((tool) => 
      tool.name.toLowerCase().includes(q) || 
      tool.description.toLowerCase().includes(q) ||
      tool.category.toLowerCase().includes(q) ||
      tool.roleTag.toLowerCase().includes(q)
    )
  }

  return list
})

function openTool(url: string) {
  window.open(url, '_blank', 'noopener,noreferrer')
}

// White background style for default tool logo background
function getLogoBgStyle(_name?: string): Record<string, string> {
  return { backgroundColor: '#ffffff', border: '1px solid rgba(229, 226, 232, 0.8)' }
}
</script>

<template>
  <n-layout class="tools-page">
    <!-- Navbar (same premium navbar as homepage) -->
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
            <n-button text class="nav-tab" @click="router.push('/')">首页</n-button>
            <n-button text class="nav-tab" @click="router.push('/browse?type=scene')">AI 案例库</n-button>
            <n-button text class="nav-tab active" @click="router.push('/tools')">AI 工具库</n-button>
            <n-button text class="nav-tab" @click="router.push('/coach')">AI 教练场</n-button>
            <n-button text class="nav-tab" @click="router.push('/browse?type=role')">AI 知识库</n-button>
          </div>
        </div>
        <div class="nav-right">
          <div class="search-wrapper">
            <n-input
              v-model:value="headerSearch"
              round
              clearable
              class="nav-search"
              placeholder="搜索教程、工具、教程..."
              @keyup.enter="handleHeaderSearch"
            >
              <template #prefix>
                <img src="../../images/magnifying-glass-svgrepo-com.svg" class="search-icon-svg" />
              </template>
            </n-input>
          </div>
            <div v-if="userStore.isAuthenticated" class="user-profile-menu">
              <!-- Golden VIP Center Button (Hidden for VIP users) -->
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

    <div class="tools-layout">
      <!-- Left Sidebar -->
      <aside class="sidebar">
        <!-- Search Input -->
        <div class="sidebar-search">
          <n-input
            v-model:value="searchQuery"
            clearable
            placeholder="搜索入选的工具"
            class="search-input"
          >
            <template #prefix>
              <img src="../../images/magnifying-glass-svgrepo-com.svg" class="sidebar-search-icon-svg" />
            </template>
          </n-input>
        </div>

        <!-- Standalone "全部" Button (Placed above "工具分类" and made bold) -->
        <div
          class="standalone-all-btn"
          :class="{ active: activeCategory === '全部' }"
          @click="resetAllFilters"
        >
          全部
        </div>

        <!-- Accordion: 工具分类 -->
        <div class="filter-group">
          <div class="filter-header" @click="toggleCategoryExpand">
            <span>工具分类</span>
            <span class="arrow-chevron" :class="{ collapsed: !categoryExpanded }">▲</span>
          </div>
          <div v-show="categoryExpanded" class="filter-options">
            <div
              v-for="cat in categories"
              :key="cat"
              class="filter-item"
              :class="{ active: activeCategory === cat }"
              @click="selectCategory(cat)"
            >
              {{ cat }}
            </div>
          </div>
        </div>
      </aside>

      <!-- Right Main Content Area -->
      <main class="main-area">
        <h1 class="main-title">AI 工具库</h1>

        <div class="tools-grid">
          <div
            v-for="tool in filteredTools"
            :key="tool.id"
            class="tool-card"
            @click="openTool(tool.url)"
          >
            <!-- Card Left: Icon Block -->
            <div class="tool-card-left">
              <div class="tool-icon-bg" :style="getLogoBgStyle(tool.name)">
                <!-- Custom Uploaded Icon Image -->
                <img v-if="tool.icon" :src="tool.icon" alt="icon" style="width: 100%; height: 100%; object-fit: cover; border-radius: 12px;" />

                <!-- Unified Default AI Tool Icon -->
                <svg v-else viewBox="0 0 24 24" class="logo-vector-svg" fill="none" stroke="#6328bd" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="4" y="4" width="16" height="16" rx="4"/>
                  <rect x="9" y="9" width="6" height="6" rx="1"/>
                  <path d="M9 2v2M15 2v2M9 20v2M15 20v2M2 9h2M2 15h2M20 9h2M20 15h2"/>
                </svg>
              </div>
            </div>

            <!-- Card Right: Content Block -->
            <div class="tool-card-right">
              <div class="tool-tags">
                <span class="tool-tag-badge cat-badge">{{ tool.category }}</span>
                <span class="tool-tag-badge role-badge">{{ tool.roleTag }}</span>
              </div>
              <h3 class="tool-card-title">{{ tool.name }}</h3>
              <p class="tool-card-desc">{{ tool.description }}</p>
              <div class="tool-action-btn">
                访问官网
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  </n-layout>
</template>

<style scoped>
:global(*) { box-sizing: border-box; }
:global(body) { margin: 0; font-family: Lato, "Microsoft YaHei", sans-serif; color: #252230; background: #f8f7fb; }

.tools-page {
  min-height: 100vh;
  background-color: #f8f7fb;
}

/* Header & Navigation Styles */
.main-header {
  width: 100%;
  background: rgba(255, 255, 255, 0.85);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid rgba(229, 226, 232, 0.6);
  position: sticky;
  top: 0;
  z-index: 100;
}
.nav {
  max-width: 1360px;
  height: 72px;
  margin: 0 auto;
  padding: 0 40px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.nav-left, .nav-right {
  display: flex;
  align-items: center;
}
.nav-left {
  gap: 40px;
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
  gap: 20px;
}
.search-wrapper {
  width: 240px;
}
.nav-search {
  --n-color: #f6f5f8 !important;
  --n-border: 1px solid rgba(217, 213, 222, 0.8) !important;
  --n-border-hover: 1px solid #6328bd !important;
  --n-border-focus: 1px solid #6328bd !important;
  --n-box-shadow-focus: 0 0 0 2px rgba(99, 40, 189, 0.1) !important;
  border-radius: 20px;
}
.search-icon {
  font-size: 14px;
  color: #888;
}
.search-icon-svg {
  width: 16px;
  height: 16px;
  opacity: 0.65;
  vertical-align: middle;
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

.user-trigger.is-vip-user .user-nickname {
  color: #8A5A00;
  font-weight: 700;
}

/* Page Layout */
.tools-layout {
  max-width: 1360px;
  margin: 0 auto;
  padding: 32px 40px 60px 40px;
  display: grid;
  grid-template-columns: 240px 1fr;
  gap: 32px;
}

/* Sidebar Styles */
.sidebar {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.sidebar-search {
  width: 100%;
}
.search-input {
  --n-border: 1px solid rgba(217, 213, 222, 0.8) !important;
  --n-border-hover: 1px solid #6328bd !important;
  --n-border-focus: 1px solid #6328bd !important;
  border-radius: 8px;
}
.sidebar-search-icon {
  font-size: 14px;
  color: #888;
}
.sidebar-search-icon-svg {
  width: 16px;
  height: 16px;
  opacity: 0.65;
  vertical-align: middle;
}
.standalone-all-btn {
  font-size: 15px;
  font-weight: 700;
  color: #1a1523;
  padding: 12px 16px;
  background: #ffffff;
  border: 1px solid rgba(229, 226, 232, 0.6);
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s ease;
  user-select: none;
  box-shadow: 0 4px 16px rgba(36, 24, 48, 0.01);
  text-align: left;
}
.standalone-all-btn:hover {
  background-color: #f3f0f9;
  color: #6328bd;
  border-color: rgba(99, 40, 189, 0.2);
}
.standalone-all-btn.active {
  background-color: #f0e6ff;
  color: #6328bd;
  border-color: rgba(99, 40, 189, 0.25);
}
.filter-group {
  background: #ffffff;
  border: 1px solid rgba(229, 226, 232, 0.6);
  border-radius: 12px;
  padding: 16px 8px;
  box-shadow: 0 4px 16px rgba(36, 24, 48, 0.01);
}
.filter-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 15px;
  font-weight: 700;
  color: #1a1523;
  padding: 0 8px 12px 8px;
  border-bottom: 1px solid rgba(240, 238, 243, 0.8);
  margin-bottom: 8px;
  cursor: pointer;
  user-select: none;
}
.arrow-chevron {
  font-size: 10px;
  color: #9a95a2;
  transition: transform 0.2s;
}
.arrow-chevron.collapsed {
  transform: rotate(180deg);
}
.filter-options {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.filter-item {
  font-size: 14px;
  color: #5a5463;
  padding: 8px 12px;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s ease;
  font-weight: 500;
}
.filter-item:hover {
  background-color: #f3f0f9;
  color: #6328bd;
}
.filter-item.active {
  background-color: #f0e6ff;
  color: #6328bd;
  font-weight: 700;
}

/* Main Area Styles */
.main-area {
  display: flex;
  flex-direction: column;
}
.main-title {
  font-size: 26px;
  font-weight: 800;
  color: #1a1523;
  margin: 0 0 24px 0;
}
.tools-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 20px;
}
.tool-card {
  background: #ffffff;
  border: 1px solid rgba(229, 226, 232, 0.6);
  border-radius: 16px;
  padding: 18px;
  display: flex;
  gap: 16px;
  box-shadow: 0 4px 16px rgba(36, 24, 48, 0.01);
  transition: transform 0.25s, box-shadow 0.25s, border-color 0.25s;
  cursor: pointer;
}
.tool-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 24px rgba(99, 40, 189, 0.06);
  border-color: rgba(99, 40, 189, 0.2);
}

/* Tool Card Left Block */
.tool-card-left {
  flex-shrink: 0;
}
.tool-icon-bg {
  width: 72px;
  height: 72px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.2s ease;
}
.tool-card:hover .tool-icon-bg {
  transform: scale(1.03);
}
.logo-vector-svg {
  width: 36px;
  height: 36px;
}

/* Tool Card Right Block */
.tool-card-right {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.tool-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 10px;
}
.tool-tag-badge {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 4px;
  font-weight: 600;
}
.cat-badge {
  background-color: #e8f0fe;
  color: #1a73e8;
}
.role-badge {
  background-color: #fef0f0;
  color: #f56c6c;
}
.tool-card-title {
  font-size: 15px;
  font-weight: 700;
  color: #1a1523;
  margin: 0 0 6px 0;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tool-card-desc {
  font-size: 12px;
  color: #7c7685;
  margin: 0 0 16px 0;
  line-height: 1.6;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  flex-grow: 1;
}
.tool-action-btn {
  align-self: flex-start;
  font-size: 12px;
  color: #6328bd;
  background-color: #ffffff;
  border: 1px solid rgba(99, 40, 189, 0.4);
  border-radius: 16px;
  padding: 6px 16px;
  cursor: pointer;
  font-weight: 600;
  transition: all 0.2s ease;
}
.tool-card:hover .tool-action-btn {
  background-color: #6328bd;
  color: #ffffff;
  border-color: #6328bd;
}

/* Responsive Overrides */
@media (max-width: 1200px) {
  .tools-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}
@media (max-width: 960px) {
  .tools-layout {
    grid-template-columns: 1fr;
    gap: 24px;
    padding: 24px 20px;
  }
}
@media (max-width: 640px) {
  .nav {
    padding: 0 16px;
  }
  .nav-menu, .search-wrapper {
    display: none;
  }
  .tools-grid {
    grid-template-columns: 1fr;
  }
}

.user-profile-menu {
  display: flex;
  align-items: center;
}
.user-trigger {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 20px;
  transition: background-color 0.2s;
}
.user-trigger:hover {
  background-color: #f3f0f9;
}
.user-avatar {
  background-color: #f0e6ff;
  border: 1px solid rgba(99, 40, 189, 0.1);
}
.user-nickname {
  font-size: 14px;
  font-weight: 600;
  color: #4a4553;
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
</style>
