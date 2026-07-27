<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { backendApi } from '../../api/backend'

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

const tutorials = ref<Tutorial[]>([])
const loading = ref(false)
const loadError = ref('')

const searchQuery = ref('')
const activeToolTag = ref('全部')
const activeRoleTag = ref('全部')
const activeSceneTag = ref('全部')

const toolExpanded = ref(true)
const roleExpanded = ref(true)
const sceneExpanded = ref(true)

const toolCategories = [
  '对话助手',
  'AI搜索',
  '智能体',
  'AI知识库',
  'AI视频',
  '视频剪辑',
  'AI音乐',
  'AI生图',
  'AI设计',
  'AI编程',
  'AI做PPT',
  'AI数据分析',
  'AI教辅',
  'AI健康',
  'AI数字人',
  'Claw',
  '其它',
]
const roleCategories = ['市场营销', '产品经理', '程序员', 'HR & 行政', '内容运营', '其它']
const sceneCategories = ['办公应用', '创意设计', '影音制作', '数据分析', '客服与支持', '其它']

function toggleToolExpand() {
  toolExpanded.value = !toolExpanded.value
}

function toggleRoleExpand() {
  roleExpanded.value = !roleExpanded.value
}

function toggleSceneExpand() {
  sceneExpanded.value = !sceneExpanded.value
}

function selectToolTag(tool: string) {
  if (activeToolTag.value === tool) {
    activeToolTag.value = '全部'
  } else {
    activeToolTag.value = tool
  }
}

function selectRoleTag(role: string) {
  if (activeRoleTag.value === role) {
    activeRoleTag.value = '全部'
  } else {
    activeRoleTag.value = role
  }
}

function selectSceneTag(cat: string) {
  if (activeSceneTag.value === cat) {
    activeSceneTag.value = '全部'
  } else {
    activeSceneTag.value = cat
  }
}

function resetAllFilters() {
  activeToolTag.value = '全部'
  activeRoleTag.value = '全部'
  activeSceneTag.value = '全部'
  searchQuery.value = ''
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
  return tutorial.tags.map((t) => t.tag)
}

async function fetchTutorials() {
  loading.value = true
  loadError.value = ''
  try {
    const { data } = await backendApi.get('/api/tutorials')
    tutorials.value = (data ?? []) as Tutorial[]
  } catch (err: any) {
    loadError.value = '教程加载失败，请稍后重试'
    console.error('Failed to fetch tutorials:', err)
  } finally {
    loading.value = false
  }
}

const filteredTutorials = computed(() => {
  let list = tutorials.value

  // 1. Search query filter
  const q = searchQuery.value.trim().toLowerCase()
  if (q) {
    list = list.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        (t.description && t.description.toLowerCase().includes(q))
    )
  }

  // 2. Tool category filter
  if (activeToolTag.value !== '全部') {
    const rawSel = activeToolTag.value.toLowerCase()
    const selected = rawSel === 'aippt' ? 'ppt' : rawSel
    list = list.filter(
      (t) =>
        t.title.toLowerCase().includes(selected) ||
        (t.description && t.description.toLowerCase().includes(selected)) ||
        t.tags?.some(
          (rt) =>
            rt.tag.name.toLowerCase().includes(selected) ||
            (rt.tag.type === 'tool' && rt.tag.name.toLowerCase().includes(selected))
        )
    )
  }

  // 3. Role category filter
  if (activeRoleTag.value !== '全部') {
    list = list.filter((t) =>
      t.tags?.some((rt) => rt.tag.name === activeRoleTag.value && rt.tag.type === 'role')
    )
  }

  // 4. Scene category filter
  if (activeSceneTag.value !== '全部') {
    list = list.filter((t) =>
      t.tags?.some((rt) => rt.tag.name === activeSceneTag.value && rt.tag.type === 'scene')
    )
  }

  return list
})

function initFromRoute() {
  if (route.query.q) {
    searchQuery.value = String(route.query.q)
  }
  if (route.query.tag) {
    const tagVal = String(route.query.tag)
    if (route.query.type === 'tool' || route.query.type === 'toolTag') {
      activeToolTag.value = tagVal
    } else if (route.query.type === 'role' || route.query.type === 'roleTag') {
      activeRoleTag.value = tagVal
    } else if (route.query.type === 'scene' || route.query.type === 'sceneTag') {
      activeSceneTag.value = tagVal
    } else {
      if (toolCategories.includes(tagVal)) {
        activeToolTag.value = tagVal
      } else if (roleCategories.includes(tagVal)) {
        activeRoleTag.value = tagVal
      } else if (sceneCategories.includes(tagVal)) {
        activeSceneTag.value = tagVal
      }
    }
  }
}

watch(
  () => route.query,
  () => {
    initFromRoute()
  },
  { deep: true }
)

onMounted(() => {
  fetchTutorials()
  initFromRoute()
})
</script>

<template>
  <n-layout class="browse-page">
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

        <!-- Standalone "全部" Button -->
        <div
          class="standalone-all-btn"
          :class="{ active: activeToolTag === '全部' && activeRoleTag === '全部' && activeSceneTag === '全部' }"
          @click="resetAllFilters"
        >
          全部
        </div>

        <!-- Accordion 1: 岗位类别 -->
        <div class="filter-group">
          <div class="filter-header" @click="toggleRoleExpand">
            <span>岗位类别</span>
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

        <!-- Accordion 2: 场景类别 -->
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

        <!-- Accordion 3: 工具类别 -->
        <div class="filter-group">
          <div class="filter-header" @click="toggleToolExpand">
            <span>工具类别</span>
            <span class="arrow-chevron" :class="{ collapsed: !toolExpanded }">▲</span>
          </div>
          <div v-show="toolExpanded" class="filter-options">
            <div
              v-for="tool in toolCategories"
              :key="tool"
              class="filter-item"
              :class="{ active: activeToolTag === tool }"
              @click="selectToolTag(tool)"
            >
              {{ tool }}
            </div>
          </div>
        </div>
      </aside>

      <!-- Right Main Content Area -->
      <main class="main-area">
        <div class="header-bar">
          <h1 class="main-title">AI 教程库</h1>
          <span class="results-count">共 {{ filteredTutorials.length }} 门教程</span>
        </div>

        <n-spin :show="loading">
          <n-empty
            v-if="!loading && !filteredTutorials.length"
            description="暂时没有找到相关教程，请更换筛选条件或搜索词试试"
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
                    v-for="t in getTutorialTags(item)"
                    :key="t.id"
                    class="tag-badge"
                  >
                    {{ t.name }}
                  </span>
                </div>
                <h3 class="case-card-title">{{ item.title }}</h3>
                <p class="case-card-desc">{{ item.description }}</p>
                <div class="case-footer">
                  <span class="meta-item">⏱️ {{ item.duration }} 分钟</span>
                  <span class="start-link">开始学习 &gt;</span>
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
:global(body) { margin: 0; font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Microsoft YaHei", sans-serif; color: var(--tech-text-primary); background: var(--tech-bg-light); }

.browse-page {
  min-height: 100vh;
  background-color: var(--tech-bg-light);
}

.browse-layout {
  max-width: 1440px;
  margin: 0 auto;
  padding: 32px 40px;
  display: grid;
  grid-template-columns: 240px 1fr;
  gap: 32px;
}

/* Left Sidebar */
.sidebar {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.sidebar-search {
  margin-bottom: 4px;
}
.search-input {
  width: 100%;
}
.sidebar-search-icon-svg {
  width: 16px;
  height: 16px;
}

.standalone-all-btn {
  padding: 10px 16px;
  font-size: 14px;
  font-weight: 700;
  color: var(--tech-text-muted);
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s ease;
  user-select: none;
}
.standalone-all-btn:hover {
  background-color: rgba(37, 99, 235, 0.06);
  color: var(--tech-primary-light);
}
.standalone-all-btn.active {
  background: linear-gradient(135deg, #2563eb 0%, #38bdf8 100%);
  color: #ffffff;
}

.filter-group {
  background: var(--tech-surface);
  border: 1px solid rgba(126, 174, 219, 0.20);
  border-radius: 12px;
  padding: 16px;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.03);
}
.filter-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 14px;
  font-weight: 700;
  color: var(--tech-text-primary);
  cursor: pointer;
  user-select: none;
  margin-bottom: 12px;
}
.arrow-chevron {
  font-size: 10px;
  color: var(--tech-text-muted);
  transition: transform 0.2s ease;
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
  font-size: 13px;
  color: var(--tech-text-muted);
  padding: 8px 12px;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s ease;
  font-weight: 500;
}
.filter-item:hover {
  background-color: rgba(37, 99, 235, 0.06);
  color: var(--tech-primary-light);
}
.filter-item.active {
  background-color: rgba(37, 99, 235, 0.1);
  color: var(--tech-primary-light);
  font-weight: 700;
}

/* Main Content Area */
.main-area {
  display: flex;
  flex-direction: column;
}
.header-bar {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 24px;
}
.main-title {
  font-size: 24px;
  font-weight: 800;
  color: var(--tech-text-primary);
  margin: 0;
}
.results-count {
  font-size: 13px;
  color: var(--tech-text-muted);
}

.empty-view {
  margin-top: 60px;
}

.cases-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 20px;
}

.case-card {
  background: var(--tech-surface);
  border: 1px solid rgba(126, 174, 219, 0.20);
  border-radius: 12px;
  padding: 18px;
  display: flex;
  gap: 16px;
  cursor: pointer;
  transition: all 0.25s ease;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.03);
}
.case-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 6px 20px rgba(37, 99, 235, 0.1);
  border-color: rgba(37, 99, 235, 0.3);
}

.case-card-left {
  flex-shrink: 0;
}
.case-icon-bg {
  width: 48px;
  height: 48px;
  background: linear-gradient(135deg, #2563eb 0%, #38bdf8 100%);
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 3px 10px rgba(37, 99, 235, 0.2);
}
.case-icon-svg {
  width: 24px;
  height: 24px;
  filter: brightness(0) invert(1) !important;
}

.case-card-right {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
}
.case-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 6px;
}
.tag-badge {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 4px;
  font-weight: 600;
  background-color: rgba(37, 99, 235, 0.06);
  color: var(--tech-primary-light);
}

.case-card-title {
  font-size: 16px;
  font-weight: 700;
  color: var(--tech-text-primary);
  margin: 0 0 6px 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.case-card-desc {
  font-size: 13px;
  color: var(--tech-text-muted);
  line-height: 1.5;
  margin: 0 0 12px 0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  height: 38px;
}

.case-footer {
  margin-top: auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
}
.meta-item {
  color: var(--tech-text-muted);
}
.start-link {
  font-weight: 700;
  color: var(--tech-primary-light);
}

@media (max-width: 900px) {
  .browse-layout {
    grid-template-columns: 1fr;
    padding: 20px 16px;
  }
  .sidebar {
    display: none;
  }
}
</style>
