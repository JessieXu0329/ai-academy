<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { TOOL_CATEGORIES, type ToolItem } from '../../utils/tools'
import { tagApi } from '../../api/backend'

const dbTools = ref<ToolItem[]>([])
const route = useRoute()

onMounted(async () => {
  syncCategoryFromRoute()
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

const searchQuery = ref('')
const activeCategory = ref('全部')
const categoryExpanded = ref(true)

const categories = TOOL_CATEGORIES.filter((c) => c.key !== '全部').map((c) => c.key)
const categoryAliases: Record<string, string[]> = {
  对话助手: ['对话助手', '对话AI'],
  AI搜索: ['AI搜索'],
  智能体: ['智能体'],
  AI知识库: ['AI知识库'],
  AI视频: ['AI视频'],
  视频剪辑: ['视频剪辑', '视频制作'],
  AI音乐: ['AI音乐'],
  AI生图: ['AI生图', '图像生成'],
  AI设计: ['AI设计'],
  AI编程: ['AI编程'],
  AI做PPT: ['AI做PPT'],
  AI数据分析: ['AI数据分析', '数据分析'],
  AI教辅: ['AI教辅'],
  AI健康: ['AI健康'],
  AI数字人: ['AI数字人'],
  Claw: ['Claw'],
  海外: ['海外'],
}

function syncCategoryFromRoute() {
  const category = typeof route.query.category === 'string' ? route.query.category : ''
  activeCategory.value = categories.includes(category) ? category : '全部'
}

watch(() => route.query.category, syncCategoryFromRoute)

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
}

const filteredTools = computed(() => {
  let list = [...dbTools.value]

  // 1. Category filter
  if (activeCategory.value !== '全部') {
    list = list.filter((tool) => {
      const cats = (tool.category || '').split(',').filter(Boolean).map((s) => s.trim())
      const acceptedCategories = categoryAliases[activeCategory.value] || [activeCategory.value]
      return cats.some((category) => acceptedCategories.includes(category))
    })
  }

  // 2. Search query filter
  const q = searchQuery.value.trim().toLowerCase()
  if (q) {
    list = list.filter(
      (tool) =>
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

function getLogoBgStyle(_name?: string): Record<string, string> {
  return { backgroundColor: '#142542', border: '1px solid rgba(126, 174, 219, 0.20)' }
}
</script>

<template>
  <n-layout class="tools-page">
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

        <!-- Standalone "全部" Button -->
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
        <div class="section-header-bar">
          <h1 class="main-title">AI 工具库</h1>
          <span class="results-count">共 {{ filteredTools.length }} 款工具</span>
        </div>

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
                <img v-if="tool.icon" :src="tool.icon" alt="icon" style="width: 100%; height: 100%; object-fit: cover; border-radius: 12px;" />
                <svg v-else viewBox="0 0 24 24" class="logo-vector-svg" fill="none" stroke="var(--tech-primary)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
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
:global(body) { margin: 0; font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Microsoft YaHei", sans-serif; color: var(--tech-text-primary); background: var(--tech-bg-light); }

.tools-page {
  min-height: 100vh;
  background-color: var(--tech-bg-light);
}

.tools-layout {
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

.section-header-bar {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 20px;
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

/* Tools Grid */
.tools-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 20px;
}

.tool-card {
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
.tool-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 6px 20px rgba(37, 99, 235, 0.1);
  border-color: rgba(37, 99, 235, 0.3);
}

.tool-card-left {
  flex-shrink: 0;
}
.tool-icon-bg {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #2563eb 0%, #38bdf8 100%) !important;
  box-shadow: 0 3px 10px rgba(37, 99, 235, 0.2);
}
.logo-vector-svg {
  width: 24px;
  height: 24px;
  filter: brightness(0) invert(1) !important;
}

.tool-card-right {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
}
.tool-tags {
  display: flex;
  gap: 6px;
  margin-bottom: 6px;
}
.tool-tag-badge {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 4px;
  font-weight: 600;
}
.cat-badge {
  background-color: rgba(37, 99, 235, 0.06);
  color: var(--tech-primary-light);
}
.role-badge {
  background-color: rgba(100, 116, 139, 0.1);
  color: var(--tech-text-muted);
}

.tool-card-title {
  font-size: 16px;
  font-weight: 700;
  color: var(--tech-text-primary);
  margin: 0 0 6px 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tool-card-desc {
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
.tool-action-btn {
  font-size: 12px;
  font-weight: 700;
  color: var(--tech-primary-light);
  margin-top: auto;
  display: inline-flex;
  align-items: center;
}

@media (max-width: 900px) {
  .tools-layout {
    grid-template-columns: 1fr;
    padding: 20px 16px;
  }
  .sidebar {
    display: none;
  }
}
</style>
