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
                <div class="tutorial-cover">
                  <img
                    v-if="item.imageUrl"
                    :src="formatImageUrl(item.imageUrl)"
                    :alt="`${item.title} 教程封面`"
                    class="tutorial-cover-image"
                    loading="lazy"
                    decoding="async"
                  />
                  <div v-else class="tutorial-cover-placeholder">
                    <div class="case-icon-bg">
                      <img :src="getIconUrl(getTutorialIcon(item.title))" class="case-icon-svg" alt="" />
                    </div>
                    <span>教程封面</span>
                  </div>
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
  background:
    radial-gradient(circle at 78% 5%, rgba(26, 137, 255, 0.08), transparent 30%),
    radial-gradient(circle at 12% 34%, rgba(56, 189, 248, 0.04), transparent 24%),
    var(--tech-bg-light);
}

.browse-layout {
  max-width: 1540px;
  margin: 0 auto;
  padding: 42px 44px 64px;
  display: grid;
  grid-template-columns: 260px minmax(0, 1fr);
  gap: 40px;
}

/* Left Sidebar */
.sidebar {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px;
  align-self: start;
  background:
    linear-gradient(145deg, rgba(32, 65, 108, 0.35), rgba(13, 34, 62, 0.72)),
    var(--tech-surface);
  border: 1px solid rgba(126, 174, 219, 0.22);
  border-radius: 18px;
  position: sticky;
  top: 104px;
  box-shadow: 0 18px 44px rgba(2, 15, 36, 0.18), inset 0 1px rgba(255, 255, 255, 0.025);
}
.space-nav-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  min-height: 62px;
  padding: 13px 14px;
  color: var(--tech-text-secondary);
  background: transparent;
  border: 1px solid transparent;
  border-radius: 12px;
  cursor: pointer;
  font: inherit;
  font-size: 15px;
  font-weight: 650;
  text-align: left;
  transition: all 180ms ease;
}
.space-nav-item > span:first-child {
  display: flex;
  align-items: center;
  gap: 11px;
}
.space-nav-item > span:first-child::before {
  content: '';
  flex: 0 0 auto;
  width: 5px;
  height: 22px;
  border-radius: 999px;
  background: rgba(126, 174, 219, 0.22);
  transition: background 180ms ease, box-shadow 180ms ease;
}
.space-nav-item:hover {
  color: var(--tech-primary-light);
  background: rgba(66, 165, 255, 0.09);
  border-color: rgba(113, 189, 255, 0.12);
}
.space-nav-item.active {
  color: #f2f9ff;
  background: linear-gradient(135deg, rgba(37, 99, 235, 0.42), rgba(56, 189, 248, 0.16));
  border-color: rgba(113, 189, 255, 0.38);
  box-shadow: 0 10px 26px rgba(18, 94, 188, 0.16), inset 0 1px rgba(255, 255, 255, 0.05);
}
.space-nav-item.active > span:first-child::before {
  background: linear-gradient(180deg, #7dd3fc, #2f8cff);
  box-shadow: 0 0 14px rgba(56, 189, 248, 0.6);
}
.space-nav-arrow {
  color: var(--tech-primary-light);
  font-size: 22px;
  line-height: 1;
  transition: transform 180ms ease;
}
.space-nav-item:hover .space-nav-arrow,
.space-nav-item.active .space-nav-arrow { transform: translateX(2px); }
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
  min-width: 0;
}
.header-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  margin-bottom: 18px;
  padding: 20px 22px;
  background: linear-gradient(135deg, rgba(24, 53, 91, 0.5), rgba(16, 39, 68, 0.28));
  border: 1px solid rgba(126, 174, 219, 0.17);
  border-radius: 16px;
  box-shadow: inset 0 1px rgba(255, 255, 255, 0.025);
}
.main-title {
  font-size: 26px;
  font-weight: 850;
  letter-spacing: -0.02em;
  color: var(--tech-text-primary);
  margin: 0;
}
.results-count {
  display: inline-flex;
  align-items: center;
  margin-top: 9px;
  padding: 3px 9px;
  font-size: 13px;
  color: var(--tech-text-muted);
  background: rgba(70, 154, 235, 0.08);
  border: 1px solid rgba(126, 174, 219, 0.1);
  border-radius: 999px;
}
.content-search {
  width: min(340px, 100%);
}
.content-search :deep(.n-input-wrapper) {
  min-height: 44px;
  padding: 0 14px;
}
.content-search :deep(.n-input) {
  background: rgba(7, 25, 48, 0.62);
  border-radius: 11px;
  box-shadow: inset 0 0 0 1px rgba(126, 174, 219, 0.14);
}
.content-search :deep(.n-input.n-input--focus) {
  box-shadow: inset 0 0 0 1px rgba(72, 172, 255, 0.55), 0 0 0 3px rgba(37, 139, 235, 0.09);
}
.category-row {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  margin: 0 0 22px;
  padding: 10px;
  overflow-x: auto;
  scrollbar-width: thin;
  background: rgba(18, 43, 75, 0.4);
  border: 1px solid rgba(126, 174, 219, 0.13);
  border-radius: 14px;
}
.category-row button {
  flex: 0 0 auto;
  min-height: 38px;
  padding: 8px 15px;
  color: var(--tech-text-muted);
  background: rgba(126, 174, 219, 0.06);
  border: 1px solid rgba(126, 174, 219, 0.16);
  border-radius: 9px;
  cursor: pointer;
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  transition: color 180ms ease, background 180ms ease, border-color 180ms ease, transform 180ms ease;
}
.category-row button:hover {
  color: #eef8ff;
  background: rgba(66, 165, 255, 0.12);
  border-color: rgba(113, 189, 255, 0.28);
  transform: translateY(-1px);
}
.category-row button.active {
  color: #eef8ff;
  background: linear-gradient(135deg, rgba(37, 99, 235, 0.46), rgba(56, 189, 248, 0.2));
  border-color: rgba(113, 189, 255, 0.46);
  box-shadow: 0 6px 16px rgba(20, 108, 204, 0.13);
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
  gap: 18px;
}

.tutorials-grid {
  grid-template-columns: repeat(auto-fill, minmax(330px, 1fr));
}
.case-card-left { flex-shrink: 0; }
.case-icon-bg {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 54px;
  height: 54px;
  background: linear-gradient(145deg, #2978ef, #35c2f4);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 15px;
  box-shadow: 0 10px 24px rgba(30, 119, 232, .22), inset 0 1px rgba(255, 255, 255, 0.2);
}
.case-card {
  position: relative;
  background: linear-gradient(145deg, rgba(25, 53, 90, 0.95), rgba(18, 42, 73, 0.98));
  border: 1px solid rgba(126, 174, 219, 0.20);
  border-radius: 17px;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0;
  min-width: 0;
  overflow: hidden;
  cursor: pointer;
  transition: transform 0.24s ease, box-shadow 0.24s ease, border-color 0.24s ease;
  box-shadow: 0 10px 28px rgba(2, 16, 36, 0.12), inset 0 1px rgba(255, 255, 255, 0.02);
}
.case-card::before {
  content: '';
  position: absolute;
  inset: 0 18px auto;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(91, 192, 255, 0.36), transparent);
  opacity: 0;
  transition: opacity 0.24s ease;
}
.case-card:hover {
  transform: translateY(-5px);
  box-shadow: 0 18px 38px rgba(2, 18, 44, 0.26), 0 0 0 1px rgba(54, 167, 255, 0.08);
  border-color: rgba(72, 172, 255, 0.42);
}
.case-card:hover::before { opacity: 1; }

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
  margin-bottom: 10px;
}
.tag-badge {
  font-size: 11px;
  padding: 3px 9px;
  border: 1px solid rgba(74, 164, 255, 0.1);
  border-radius: 6px;
  font-weight: 650;
  background-color: rgba(37, 99, 235, 0.11);
  color: var(--tech-primary-light);
}

.case-card-title {
  font-size: 17px;
  font-weight: 750;
  color: var(--tech-text-primary);
  margin: 0 0 8px 0;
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
  line-height: 1.65;
  margin: 0 0 14px 0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  height: 43px;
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
  min-height: 35px;
  padding-top: 11px;
  border-top: 1px solid rgba(126, 174, 219, 0.11);
  font-size: 12px;
}
.meta-item {
  color: var(--tech-text-muted);
}
.start-link {
  display: inline-flex;
  align-items: center;
  min-height: 28px;
  padding: 4px 10px;
  font-weight: 700;
  color: var(--tech-primary-light);
  background: rgba(47, 140, 255, 0.09);
  border-radius: 7px;
  transition: color 180ms ease, background 180ms ease, transform 180ms ease;
}
.case-card:hover .start-link {
  color: #eef9ff;
  background: rgba(47, 140, 255, 0.2);
  transform: translateX(2px);
}

/* Tutorial cards keep the original compact horizontal layout. */
.case-card.tutorial-card {
  flex-direction: row;
  align-items: flex-start;
  gap: 18px;
  min-height: 218px;
  padding: 22px;
  overflow: hidden;
}
.case-card.tutorial-card .case-card-left {
  display: flex;
  align-items: center;
  justify-content: center;
}
.tutorial-cover {
  width: 108px;
  height: 166px;
  overflow: hidden;
  background: #0d1c31;
  border: 1px solid rgba(126, 174, 219, .2);
  border-radius: 12px;
  box-shadow: 0 10px 24px rgba(2, 18, 44, .22);
}
.tutorial-cover-image {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 240ms ease;
}
.case-card.tutorial-card:hover .tutorial-cover-image { transform: scale(1.035); }
.tutorial-cover-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 10px;
  width: 100%;
  height: 100%;
  color: var(--tech-text-muted);
  background: linear-gradient(145deg, #152b49, #101f37);
  font-size: 11px;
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
    padding: 24px 20px 48px;
    gap: 24px;
  }
  .sidebar {
    position: static;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
    padding: 10px;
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
    min-height: 200px;
  }
  .tutorial-cover { width: 92px; height: 142px; }
  .header-bar { padding: 18px; }
  .main-title { font-size: 23px; }
  .category-row { padding: 8px; }
}
</style>
