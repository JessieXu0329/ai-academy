<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { backendApi, formatImageUrl, sceneGalleryApi } from '../../api/backend'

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
  imageUrl?: string | null
  tags?: TutorialTag[]
}

interface SceneImage {
  id: string
  title: string
  url: string
  sortOrder: number
}

const props = defineProps<{ tag?: string; type?: string; q?: string }>()
const router = useRouter()
const route = useRoute()

const tutorials = ref<Tutorial[]>([])
const galleryImages = ref<SceneImage[]>([])
const loading = ref(false)
const galleryLoading = ref(false)
const loadError = ref('')

const searchQuery = ref('')
const activeRoleTag = ref('全部')
const activeSceneTag = ref('全部')
const activeMode = ref<'all' | 'role' | 'scene'>('all')
const previewImageUrl = ref('')
const showImagePreview = ref(false)
const roleCategories = ['市场营销', '产品经理', '程序员', 'HR & 行政', '内容运营', '其它']
const sceneCategories = ['办公应用', '创意设计', '影音制作', '数据分析', '客服与支持', '其它']

function selectMode(mode: 'all' | 'role' | 'scene') {
  activeMode.value = mode
  if (mode !== 'role') activeRoleTag.value = '全部'
  if (mode !== 'scene') activeSceneTag.value = '全部'
}

function selectRoleTag(role: string) {
  activeMode.value = 'role'
  activeSceneTag.value = '全部'
  activeRoleTag.value = role
}

function selectSceneTag(cat: string) {
  activeMode.value = 'scene'
  activeRoleTag.value = '全部'
  activeSceneTag.value = cat
}

function openImagePreview(url: string | null | undefined) {
  if (!url) return
  previewImageUrl.value = formatImageUrl(url)
  showImagePreview.value = true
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

async function fetchGallery() {
  galleryLoading.value = true
  try {
    const { data } = await sceneGalleryApi.list()
    galleryImages.value = Array.isArray(data) ? data : []
  } catch {
    galleryImages.value = []
  } finally {
    galleryLoading.value = false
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

  // 2. Role category filter
  if (activeRoleTag.value !== '全部') {
    list = list.filter((t) =>
      t.tags?.some((rt) => rt.tag.name === activeRoleTag.value && rt.tag.type === 'role')
    )
  }

  // 3. Scene category filter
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
    if (route.query.type === 'role' || route.query.type === 'roleTag') {
      activeMode.value = 'role'
      activeRoleTag.value = tagVal
    } else if (route.query.type === 'scene' || route.query.type === 'sceneTag') {
      activeMode.value = 'scene'
      activeSceneTag.value = tagVal
    } else {
      if (roleCategories.includes(tagVal)) {
        activeMode.value = 'role'
        activeRoleTag.value = tagVal
      } else if (sceneCategories.includes(tagVal)) {
        activeMode.value = 'scene'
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
  fetchGallery()
  initFromRoute()
})
</script>

<template>
  <n-layout class="browse-page">
    <div class="browse-layout">
      <!-- Left Sidebar -->
      <aside class="sidebar">
        <button class="space-nav-item" :class="{ active: activeMode === 'all' }" @click="selectMode('all')">
          <span>AI 场景落地空间</span><span class="space-nav-arrow">›</span>
        </button>
        <button class="space-nav-item" :class="{ active: activeMode === 'role' }" @click="selectMode('role')">
          <span>按岗位找教程</span><span class="space-nav-arrow">›</span>
        </button>
        <button class="space-nav-item" :class="{ active: activeMode === 'scene' }" @click="selectMode('scene')">
          <span>按场景找教程</span><span class="space-nav-arrow">›</span>
        </button>
      </aside>

      <!-- Right Main Content Area -->
      <main class="main-area">
        <div class="header-bar">
          <div>
            <h1 class="main-title">AI 场景落地空间</h1>
            <span class="results-count">
              {{ activeMode === 'all' ? `共 ${galleryImages.length} 张场景图片` : `共 ${filteredTutorials.length} 门教程` }}
            </span>
          </div>
          <n-input v-if="activeMode !== 'all'" v-model:value="searchQuery" clearable placeholder="搜索教程" class="content-search" />
        </div>

        <div v-if="activeMode === 'role'" class="category-row" aria-label="岗位分类">
          <button :class="{ active: activeRoleTag === '全部' }" @click="selectRoleTag('全部')">全部岗位</button>
          <button v-for="role in roleCategories" :key="role" :class="{ active: activeRoleTag === role }" @click="selectRoleTag(role)">{{ role }}</button>
        </div>
        <div v-else-if="activeMode === 'scene'" class="category-row" aria-label="场景分类">
          <button :class="{ active: activeSceneTag === '全部' }" @click="selectSceneTag('全部')">全部场景</button>
          <button v-for="scene in sceneCategories" :key="scene" :class="{ active: activeSceneTag === scene }" @click="selectSceneTag(scene)">{{ scene }}</button>
        </div>

        <n-spin v-if="activeMode === 'all'" :show="galleryLoading">
          <n-empty v-if="!galleryLoading && !galleryImages.length" description="管理员尚未上传场景图片" class="empty-view" />
          <div v-else class="scene-gallery-grid">
            <button v-for="image in galleryImages" :key="image.id" class="scene-gallery-card" type="button" @click="openImagePreview(image.url)">
              <img :src="formatImageUrl(image.url)" :alt="image.title || 'AI 场景图片'" />
              <span v-if="image.title">{{ image.title }}</span>
              <i>点击放大</i>
            </button>
          </div>
        </n-spin>

        <n-spin v-else :show="loading">
          <n-empty
            v-if="!loading && !filteredTutorials.length"
            description="暂时没有找到相关教程，请更换筛选条件或搜索词试试"
            class="empty-view"
          />

          <div v-else class="cases-grid tutorials-grid">
            <div
              v-for="item in filteredTutorials"
              :key="item.id"
              class="case-card tutorial-card"
              @click="router.push(`/tutorial/${item.id}`)"
            >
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
    <n-modal v-model:show="showImagePreview" class="poster-preview-modal">
      <div class="poster-preview-shell">
        <img :src="previewImageUrl" alt="场景大图预览" />
        <button type="button" aria-label="关闭预览" @click="showImagePreview = false">×</button>
      </div>
    </n-modal>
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
  gap: 10px;
  padding: 12px;
  align-self: start;
  background: var(--tech-surface);
  border: 1px solid rgba(126, 174, 219, 0.2);
  border-radius: 10px;
  position: sticky;
  top: 92px;
}
.space-nav-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  min-height: 48px;
  padding: 11px 13px;
  color: var(--tech-text-secondary);
  background: transparent;
  border: 1px solid transparent;
  border-radius: 7px;
  cursor: pointer;
  font: inherit;
  font-size: 14px;
  font-weight: 650;
  text-align: left;
  transition: all 180ms ease;
}
.space-nav-item:hover {
  color: var(--tech-primary-light);
  background: rgba(66, 165, 255, 0.08);
}
.space-nav-item.active {
  color: #f2f9ff;
  background: linear-gradient(135deg, rgba(37, 99, 235, 0.34), rgba(56, 189, 248, 0.14));
  border-color: rgba(113, 189, 255, 0.32);
}
.space-nav-arrow {
  color: var(--tech-primary-light);
  font-size: 20px;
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
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  margin-bottom: 24px;
}
.main-title {
  font-size: 24px;
  font-weight: 800;
  color: var(--tech-text-primary);
  margin: 0;
}
.results-count {
  display: block;
  margin-top: 6px;
  font-size: 13px;
  color: var(--tech-text-muted);
}
.content-search {
  width: min(300px, 100%);
}
.category-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  margin: -4px 0 24px;
  padding-bottom: 4px;
  overflow-x: auto;
  scrollbar-width: thin;
}
.category-row button {
  flex: 0 0 auto;
  min-height: 36px;
  padding: 7px 13px;
  color: var(--tech-text-muted);
  background: rgba(126, 174, 219, 0.06);
  border: 1px solid rgba(126, 174, 219, 0.16);
  border-radius: 6px;
  cursor: pointer;
  font: inherit;
  font-size: 13px;
}
.category-row button:hover,
.category-row button.active {
  color: #eef8ff;
  background: rgba(66, 165, 255, 0.16);
  border-color: rgba(113, 189, 255, 0.4);
}

.empty-view {
  margin-top: 60px;
}

.scene-gallery-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
}
.scene-gallery-card {
  position: relative;
  display: block;
  width: 100%;
  padding: 0;
  overflow: hidden;
  aspect-ratio: 3 / 4;
  color: #fff;
  background: #0d1c31;
  border: 1px solid rgba(126, 174, 219, .22);
  border-radius: 9px;
  cursor: zoom-in;
  box-shadow: 0 10px 28px rgba(3, 25, 56, .2);
}
.scene-gallery-card img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 240ms ease;
}
.scene-gallery-card:hover img { transform: scale(1.025); }
.scene-gallery-card span {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 30px 14px 14px;
  background: linear-gradient(transparent, rgba(4, 14, 27, .86));
  font-size: 14px;
  font-weight: 700;
  text-align: left;
}
.scene-gallery-card i {
  position: absolute;
  top: 10px;
  right: 10px;
  padding: 5px 8px;
  color: #eef9ff;
  background: rgba(4, 14, 27, .72);
  border-radius: 5px;
  font-size: 11px;
  font-style: normal;
  opacity: 0;
  transition: opacity 180ms ease;
}
.scene-gallery-card:hover i { opacity: 1; }

.cases-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
}

.tutorials-grid {
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
}
.case-card-left { flex-shrink: 0; }
.case-icon-bg {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  background: linear-gradient(135deg, #2563eb, #38bdf8);
  border-radius: 12px;
  box-shadow: 0 3px 10px rgba(37, 99, 235, .2);
}
.case-card {
  background: var(--tech-surface);
  border: 1px solid rgba(126, 174, 219, 0.20);
  border-radius: 12px;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0;
  min-width: 0;
  overflow: hidden;
  cursor: pointer;
  transition: all 0.25s ease;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.03);
}
.case-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 6px 20px rgba(37, 99, 235, 0.1);
  border-color: rgba(37, 99, 235, 0.3);
}

.case-poster {
  position: relative;
  width: 100%;
  aspect-ratio: 3 / 4;
  overflow: hidden;
  background: #0d1c31;
}
.case-poster > img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 260ms ease;
}
.case-card:hover .case-poster > img {
  transform: scale(1.025);
}
.case-poster-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  width: 100%;
  height: 100%;
  color: var(--tech-text-muted);
  background: linear-gradient(145deg, #152b49, #101f37);
  font-size: 13px;
}
.poster-zoom {
  position: absolute;
  right: 10px;
  bottom: 10px;
  padding: 5px 9px;
  color: #f5fbff;
  background: rgba(7, 20, 36, 0.74);
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 5px;
  font-size: 11px;
  opacity: 0;
  transition: opacity 180ms ease;
}
.case-poster:hover .poster-zoom {
  opacity: 1;
}
.case-icon-svg {
  width: 42px;
  height: 42px;
  filter: brightness(0) invert(1) !important;
}

.case-card-right {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  min-height: 180px;
  padding: 16px;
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
  white-space: normal;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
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

.poster-preview-shell {
  position: relative;
  width: min(82vw, 620px);
  max-height: 90vh;
}
.poster-preview-shell img {
  display: block;
  width: 100%;
  max-height: 90vh;
  object-fit: contain;
  border-radius: 8px;
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.5);
}
.poster-preview-shell button {
  position: absolute;
  top: 10px;
  right: 10px;
  width: 38px;
  height: 38px;
  color: #fff;
  background: rgba(5, 15, 28, 0.76);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 50%;
  cursor: pointer;
  font-size: 24px;
  line-height: 1;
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

/* Tutorial cards keep the original compact horizontal layout. */
.case-card.tutorial-card {
  flex-direction: row;
  align-items: flex-start;
  gap: 16px;
  min-height: 0;
  padding: 18px;
  overflow: visible;
}
.case-card.tutorial-card .case-card-left {
  display: flex;
  align-items: center;
  justify-content: center;
}
.case-card.tutorial-card .case-icon-svg {
  width: 24px;
  height: 24px;
}
.case-card.tutorial-card .case-card-right {
  min-height: 0;
  padding: 0;
}

@media (max-width: 900px) {
  .browse-layout {
    grid-template-columns: 1fr;
    padding: 20px 16px;
  }
  .sidebar {
    position: static;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }
  .space-nav-item {
    min-height: 44px;
    padding: 9px 10px;
    font-size: 13px;
  }
  .space-nav-arrow { display: none; }
  .cases-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .scene-gallery-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 560px) {
  .browse-layout { padding: 16px; gap: 20px; }
  .sidebar { grid-template-columns: 1fr; }
  .header-bar { align-items: stretch; flex-direction: column; gap: 14px; }
  .content-search { width: 100%; }
  .cases-grid { grid-template-columns: 1fr; }
  .scene-gallery-grid { grid-template-columns: 1fr; }
  .case-card.tutorial-card {
    gap: 12px;
    padding: 16px;
  }
}
</style>
