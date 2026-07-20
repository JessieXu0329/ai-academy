<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { backendApi } from '../../api/backend'
import { useUserStore } from '../../stores/user'

interface Tag {
  id: string
  name: string
  type: string
}

interface TutorialTag {
  tag: Tag
}

interface Tutorial {
  id: string
  title: string
  description: string | null
  duration: number
  difficulty: string
  status: string
  tags?: TutorialTag[]
}

const props = defineProps<{ tag?: string; type?: string; q?: string }>()
const router = useRouter()
const route = useRoute()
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

const tutorials = ref<Tutorial[]>([])
const loading = ref(false)
const loadError = ref('')

const searchQuery = ref('')
const headerSearch = ref('')
const activeSceneTag = ref('全部')
const activeRoleTag = ref('全部')

const sceneExpanded = ref(true)
const roleExpanded = ref(true)

const sceneCategories = ['办公应用', '创意设计', '影音制作', '数据分析', '客服与支持']
const roleCategories = ['市场营销', '产品经理', '程序员', 'HR & 行政', '内容运营']

function toggleSceneExpand() {
  sceneExpanded.value = !sceneExpanded.value
}

function toggleRoleExpand() {
  roleExpanded.value = !roleExpanded.value
}

function selectSceneTag(cat: string) {
  if (activeSceneTag.value === cat) {
    activeSceneTag.value = '全部' // Deselect on click again
  } else {
    activeSceneTag.value = cat
  }
}

function selectRoleTag(role: string) {
  if (activeRoleTag.value === role) {
    activeRoleTag.value = '全部' // Deselect on click again
  } else {
    activeRoleTag.value = role
  }
}

function resetAllFilters() {
  activeSceneTag.value = '全部'
  activeRoleTag.value = '全部'
  searchQuery.value = ''
  headerSearch.value = ''
}

function handleHeaderSearch() {
  searchQuery.value = headerSearch.value
}

function getIconUrl(name: string) {
  return new URL(`../../images/${name}`, import.meta.url).href
}

function getTutorialIcon(title: string) {
  const t = title.toLowerCase()
  if (t.includes('会议')) return 'chat-svgrepo-com.svg'
  if (t.includes('midjourney')) return 'ai-gallery-svgrepo-com.svg'
  if (t.includes('客服')) return 'chat-svgrepo-com.svg'
  if (t.includes('视频')) return 'video-camera-svgrepo-com.svg'
  if (t.includes('数据')) return 'ai-artificial-intelligence-computer-ai-svgrepo-com.svg'
  return 'ai-platform-svgrepo-com.svg'
}

function getTutorialTags(tutorial: Tutorial) {
  if (!tutorial.tags) return []
  return tutorial.tags.map(t => t.tag)
}

async function fetchTutorials() {
  loading.value = true
  loadError.value = ''
  try {
    const { data } = await backendApi.get('/api/tutorials')
    tutorials.value = (data ?? []) as Tutorial[]
  } catch (err: any) {
    loadError.value = '案例加载失败，请稍后重试'
    console.error('Failed to fetch tutorials:', err)
  } finally {
    loading.value = false
  }
}

const filteredTutorials = computed(() => {
  let list = tutorials.value

  // 1. Search filter
  const q = searchQuery.value.trim().toLowerCase()
  if (q) {
    list = list.filter(t => 
      t.title.toLowerCase().includes(q) || 
      (t.description && t.description.toLowerCase().includes(q))
    )
  }

  // 2. Scene filter
  if (activeSceneTag.value !== '全部') {
    list = list.filter(t => 
      t.tags?.some((rt) => rt.tag.name === activeSceneTag.value && rt.tag.type === 'scene')
    )
  }

  // 3. Role filter
  if (activeRoleTag.value !== '全部') {
    list = list.filter(t => 
      t.tags?.some((rt) => rt.tag.name === activeRoleTag.value && rt.tag.type === 'role')
    )
  }

  return list
})

// Initialize from route query params
function initFromRoute() {
  if (route.query.q) {
    searchQuery.value = String(route.query.q)
    headerSearch.value = String(route.query.q)
  }
  if (route.query.tag) {
    const tagVal = String(route.query.tag)
    if (route.query.type === 'scene' || route.query.type === 'sceneTag') {
      activeSceneTag.value = tagVal
    } else if (route.query.type === 'role' || route.query.type === 'roleTag') {
      activeRoleTag.value = tagVal
    } else {
      // Fallback check
      if (sceneCategories.includes(tagVal)) {
        activeSceneTag.value = tagVal
      } else if (roleCategories.includes(tagVal)) {
        activeRoleTag.value = tagVal
      }
    }
  }
}

watch(() => route.query, () => {
  initFromRoute()
}, { deep: true })

onMounted(() => {
  fetchTutorials()
  initFromRoute()
})
</script>

<template>
  <n-layout class="browse-page">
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
            <n-button text class="nav-tab active" @click="router.push('/browse?type=scene')">AI 案例库</n-button>
            <n-button text class="nav-tab" @click="router.push('/tools')">AI 工具库</n-button>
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

    <div class="browse-layout">
      <!-- Left Sidebar -->
      <aside class="sidebar">
        <!-- Search Input -->
        <div class="sidebar-search">
          <n-input
            v-model:value="searchQuery"
            clearable
            placeholder="搜索入选的教程"
            class="search-input"
          >
            <template #prefix>
              <img src="../../images/magnifying-glass-svgrepo-com.svg" class="sidebar-search-icon-svg" />
            </template>
          </n-input>
        </div>

        <!-- Standalone "全部" Button (Placed above "场景类别" and made bold) -->
        <div
          class="standalone-all-btn"
          :class="{ active: activeSceneTag === '全部' && activeRoleTag === '全部' }"
          @click="resetAllFilters"
        >
          全部
        </div>

        <!-- Accordion: 场景类别 -->
        <div class="filter-group">
          <div class="filter-header" @click="toggleSceneExpand">
            <span>场景类别</span>
            <span class="arrow-chevron" :class="{ collapsed: !sceneExpanded }">▲</span>
          </div>
          <div v-show="sceneExpanded" class="filter-options">
            <div
              v-for="cat in sceneCategories"
              :key="cat"
              class="filter-item"
              :class="{ active: activeSceneTag === cat }"
              @click="selectSceneTag(cat)"
            >
              {{ cat }}
            </div>
          </div>
        </div>

        <!-- Accordion: 岗位适配 -->
        <div class="filter-group">
          <div class="filter-header" @click="toggleRoleExpand">
            <span>岗位适配</span>
            <span class="arrow-chevron" :class="{ collapsed: !roleExpanded }">▲</span>
          </div>
          <div v-show="roleExpanded" class="filter-options">
            <div
              v-for="role in roleCategories"
              :key="role"
              class="filter-item"
              :class="{ active: activeRoleTag === role }"
              @click="selectRoleTag(role)"
            >
              {{ role }}
            </div>
          </div>
        </div>
      </aside>

      <!-- Right Main Content Area -->
      <main class="main-area">
        <h1 class="main-title">AI 案例库</h1>

        <n-spin :show="loading">
          <n-empty
            v-if="!loading && !filteredTutorials.length"
            description="暂时没有找到相关案例，请更换筛选条件或搜索词试试"
            class="empty-view"
          />

          <div v-else class="cases-grid">
            <div
              v-for="item in filteredTutorials"
              :key="item.id"
              class="case-card"
              @click="router.push(`/tutorial/${item.id}`)"
            >
              <!-- Card Left: Icon Block -->
              <div class="case-card-left">
                <div class="case-icon-bg">
                  <img :src="getIconUrl(getTutorialIcon(item.title))" class="case-icon-svg" />
                </div>
              </div>

              <!-- Card Right: Content Block -->
              <div class="case-card-right">
                <div class="case-tags">
                  <span
                    v-for="tag in getTutorialTags(item)"
                    :key="tag.id"
                    class="case-tag-badge"
                    :class="tag.type === 'scene' ? 'scene-badge' : 'role-badge'"
                  >
                    {{ tag.name }}
                  </span>
                </div>
                <h3 class="case-card-title">{{ item.title }}</h3>
                <p class="case-card-desc">{{ item.description || '暂无详细描述，点击进入学习系统课程。' }}</p>
                <div class="case-action-btn">
                  查看教程
                </div>
              </div>
            </div>
          </div>
        </n-spin>
      </main>
    </div>
  </n-layout>
</template>

<style scoped>
:global(*) { box-sizing: border-box; }
:global(body) { margin: 0; font-family: Lato, "Microsoft YaHei", sans-serif; color: #252230; background: #f8f7fb; }

.browse-page {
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
.browse-layout {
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
.empty-view {
  background: white;
  border: 1px solid rgba(229, 226, 232, 0.6);
  border-radius: 12px;
  padding: 80px 20px;
  box-shadow: 0 4px 16px rgba(36, 24, 48, 0.01);
}
.cases-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 20px;
}
.case-card {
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
.case-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 24px rgba(99, 40, 189, 0.06);
  border-color: rgba(99, 40, 189, 0.2);
}

/* Case Card Left Block */
.case-card-left {
  flex-shrink: 0;
}
.case-icon-bg {
  width: 72px;
  height: 72px;
  background-color: #f0e6ff;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.2s ease;
}
.case-card:hover .case-icon-bg {
  transform: scale(1.03);
}
.case-icon-svg {
  width: 32px;
  height: 32px;
  object-fit: contain;
}

/* Case Card Right Block */
.case-card-right {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.case-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 10px;
}
.case-tag-badge {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 4px;
  font-weight: 600;
}
.scene-badge {
  background-color: #e8f0fe;
  color: #1a73e8;
}
.role-badge {
  background-color: #fef0f0;
  color: #f56c6c;
}
.case-card-title {
  font-size: 15px;
  font-weight: 700;
  color: #1a1523;
  margin: 0 0 6px 0;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.case-card-desc {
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
.case-action-btn {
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
.case-action-btn:hover {
  background-color: #6328bd;
  color: #ffffff;
  border-color: #6328bd;
}

/* Responsive Overrides */
@media (max-width: 1200px) {
  .cases-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}
@media (max-width: 960px) {
  .browse-layout {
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
  .cases-grid {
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
