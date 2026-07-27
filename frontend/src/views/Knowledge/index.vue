<script setup lang="ts">
import { computed, onMounted, ref, watch, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { marked } from 'marked'
import { backendApi } from '../../api/backend'

interface Tag {
  id: string
  name: string
  type: string
  category?: string
}

interface TutorialTag {
  tag: Tag
}

interface DocItem {
  id: string
  title: string
  description: string | null
  content: string | null
  category?: string
  duration: number
  difficulty: string
  status: string
  viewCount: number
  createdAt: string
  tags?: TutorialTag[]
}

interface TocItem {
  id: string
  text: string
  level: number
}

const route = useRoute()
const router = useRouter()

const docs = ref<DocItem[]>([])
const loading = ref(false)
const searchQuery = ref('')
const activeCategory = ref('全部')
const activeDocId = ref<string>('')
const tocList = ref<TocItem[]>([])

// ─── Fetch Docs Strictly from DB ───────────────────────────────
async function fetchDocs() {
  loading.value = true
  try {
    const { data } = await backendApi.get('/api/knowledge')
    docs.value = (data ?? []).map((d: any) => ({
      ...d,
      duration: d.duration || 5,
      difficulty: d.difficulty || 'L1',
      tags: Array.isArray(d.tags)
        ? d.tags.map((t: any) => (typeof t === 'string' ? { tag: { id: t, name: t, type: 'tool' } } : t))
        : []
    }))
    
    // Set active doc from route parameter or first doc
    const routeId = route.params.id as string
    if (routeId && docs.value.some((d) => d.id === routeId)) {
      activeDocId.value = routeId
    } else if (docs.value.length > 0) {
      activeDocId.value = docs.value[0].id
    } else {
      activeDocId.value = ''
    }
  } catch (err) {
    console.error('Failed to fetch knowledge docs:', err)
    docs.value = []
  } finally {
    loading.value = false
  }
}

// ─── Filtered Docs List ────────────────────────────────────────
const filteredDocs = computed(() => {
  let list = docs.value

  if (activeCategory.value !== '全部') {
    const cat = activeCategory.value.toLowerCase()
    list = list.filter(
      (d) =>
        d.title.toLowerCase().includes(cat) ||
        (d.description && d.description.toLowerCase().includes(cat)) ||
        d.tags?.some((t) => t.tag.name.toLowerCase().includes(cat))
    )
  }

  const q = searchQuery.value.trim().toLowerCase()
  if (q) {
    list = list.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        (d.description && d.description.toLowerCase().includes(q)) ||
        (d.content && d.content.toLowerCase().includes(q))
    )
  }

  return list
})

// Current Active Doc
const currentDoc = computed(() => {
  return docs.value.find((d) => d.id === activeDocId.value) || filteredDocs.value[0] || null
})

// ─── Obsidian Callouts & Markdown Parsing ──────────────────────
function processObsidianCallouts(markdown: string): string {
  if (!markdown) return ''

  // Process Callouts: > [!NOTE], > [!TIP], > [!WARNING], > [!IMPORTANT], > [!CAUTION]
  const calloutRegex = /^>\s*\[\!(NOTE|TIP|WARNING|IMPORTANT|CAUTION)\]\s*(.*)$/gim

  let processed = markdown.replace(calloutRegex, (_match, type, title) => {
    const lowerType = type.toLowerCase()
    const icons: Record<string, string> = {
      note: 'ℹ️',
      tip: '💡',
      warning: '⚠️',
      important: '📌',
      caution: '🚨',
    }
    const titles: Record<string, string> = {
      note: 'Note',
      tip: 'Tip',
      warning: 'Warning',
      important: 'Important',
      caution: 'Caution',
    }
    const displayTitle = title.trim() || titles[lowerType] || type
    const icon = icons[lowerType] || '📝'

    return `<div class="obsidian-callout callout-${lowerType}"><div class="callout-title"><span class="callout-icon">${icon}</span> <span class="callout-text">${displayTitle}</span></div><div class="callout-body">`
  })

  // Close callout divs on blank line or non-quote line
  const lines = processed.split('\n')
  let inCallout = false
  const resultLines: string[] = []

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (line.includes('class="obsidian-callout')) {
      inCallout = true
      resultLines.push(line)
    } else if (inCallout) {
      if (line.startsWith('>')) {
        resultLines.push(line.replace(/^>\s?/, ''))
      } else {
        resultLines.push('</div></div>')
        inCallout = false
        resultLines.push(line)
      }
    } else {
      resultLines.push(line)
    }
  }
  if (inCallout) {
    resultLines.push('</div></div>')
  }

  return resultLines.join('\n')
}

// Rendered Markdown HTML
const renderedContent = computed(() => {
  if (!currentDoc.value || !currentDoc.value.content) {
    return '<p class="empty-doc-tip">目前暂无文档正文。管理员可在后台导入或编辑 Markdown 文本。</p>'
  }
  const preprocessed = processObsidianCallouts(currentDoc.value.content)
  return marked.parse(preprocessed) as string
})

// ─── Extract Table of Contents (TOC) ───────────────────────────
function extractToc() {
  if (!currentDoc.value || !currentDoc.value.content) {
    tocList.value = []
    return
  }
  const lines = currentDoc.value.content.split('\n')
  const toc: TocItem[] = []
  let index = 0

  lines.forEach((line) => {
    const match = line.match(/^(#{1,3})\s+(.+)$/)
    if (match) {
      const level = match[1].length
      const text = match[2].replace(/[\*\_`]/g, '').trim()
      const id = `toc-heading-${index++}`
      toc.push({ id, text, level })
    }
  })

  tocList.value = toc
}

function selectDoc(docId: string) {
  activeDocId.value = docId
  router.replace({ path: `/knowledge/${docId}` })
}

function scrollToHeading(idx: number) {
  const headings = document.querySelectorAll('.obsidian-rendered h1, .obsidian-rendered h2, .obsidian-rendered h3')
  if (headings[idx]) {
    headings[idx].scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
}

watch(
  () => activeDocId.value,
  () => {
    nextTick(() => {
      extractToc()
    })
  },
  { immediate: true }
)

onMounted(() => {
  fetchDocs()
})
</script>

<template>
  <div class="obsidian-app light-theme">
    <div class="obsidian-layout">
      <!-- ─── Left Sidebar: Obsidian Vault Explorer (Light Theme) ── -->
      <aside class="obsidian-sidebar">
        <!-- Document Tree List -->
        <div class="doc-tree-list">
          <div class="tree-section-header">
            <span>📄 笔记文件 ({{ filteredDocs.length }})</span>
          </div>

          <div v-if="loading" class="sidebar-loading">
            <span>加载中...</span>
          </div>

          <div v-else-if="!filteredDocs.length" class="sidebar-empty">
            <span>暂无内容</span>
          </div>

          <div
            v-for="doc in filteredDocs"
            :key="doc.id"
            class="doc-tree-item"
            :class="{ active: doc.id === currentDoc?.id }"
            @click="selectDoc(doc.id)"
          >
            <div class="doc-item-title-row">
              <span class="doc-file-icon">📄</span>
              <span class="doc-item-title">{{ doc.title }}</span>
            </div>
            <div class="doc-item-meta">
              <span class="doc-time" v-if="doc.duration">⏱️ {{ doc.duration }}min</span>
              <span class="doc-diff-badge" v-if="doc.difficulty" :class="(doc.difficulty || 'L1').toLowerCase()">{{ doc.difficulty }}</span>
            </div>
          </div>
        </div>
      </aside>

      <!-- ─── Center: Main Obsidian Markdown Reader (Light Theme) ─ -->
      <main class="obsidian-main-reader">
        <div v-if="currentDoc" class="reader-container">
          <!-- Top Breadcrumb Bar -->
          <div class="reader-breadcrumb">
            <span class="bc-vault">Vault</span>
            <span class="bc-sep">/</span>
            <span class="bc-cat">{{ currentDoc.tags?.[0]?.tag?.name || currentDoc.category || 'AI 知识笔记' }}</span>
            <span class="bc-sep">/</span>
            <span class="bc-file">{{ currentDoc.title }}.md</span>
          </div>

          <!-- Article Header -->
          <header class="doc-article-header">
            <h1 class="doc-main-title">{{ currentDoc.title }}</h1>
            <div class="doc-meta-bar">
              <span class="meta-pill difficulty" v-if="currentDoc.difficulty" :class="(currentDoc.difficulty || 'L1').toLowerCase()">
                难度 {{ currentDoc.difficulty }}
              </span>
              <span class="meta-pill duration" v-if="currentDoc.duration">⏱️ 阅读约 {{ currentDoc.duration }} 分钟</span>
              <span class="meta-pill views">👁️ {{ currentDoc.viewCount || 0 }} 次翻阅</span>
              <div class="doc-tags-group">
                <span v-for="t in currentDoc.tags" :key="t?.tag?.id || t?.tag?.name" class="doc-tag-badge">
                  #{{ t?.tag?.name || t }}
                </span>
              </div>
            </div>
          </header>

          <!-- Rendered Markdown Body -->
          <article class="obsidian-rendered markdown-body" v-html="renderedContent"></article>
        </div>

        <!-- Simple Clean Empty State -->
        <div v-else class="reader-empty">
          <div class="simple-empty-text">暂无内容</div>
        </div>
      </main>

      <!-- ─── Right Sidebar: Obsidian Outline / TOC (Light Theme) ─ -->
      <aside class="obsidian-toc-sidebar">
        <div class="toc-header">
          <span class="toc-icon">📌</span>
          <span class="toc-title">本文目录</span>
        </div>

        <div v-if="tocList.length > 0" class="toc-list">
          <div
            v-for="(item, idx) in tocList"
            :key="item.id"
            class="toc-item"
            :class="`level-${item.level}`"
            @click="scrollToHeading(idx)"
          >
            <span class="toc-bullet">•</span>
            <span class="toc-text">{{ item.text }}</span>
          </div>
        </div>

        <div v-else class="toc-empty">
          <span>暂无层级目录</span>
        </div>
      </aside>
    </div>
  </div>
</template>

<style scoped>
:global(*) { box-sizing: border-box; }

/* ─── Light Tech Blue Theme ──────────────────────────────── */
.obsidian-app.light-theme {
  min-height: 100vh;
  background-color: var(--tech-bg-light);
  color: var(--tech-text-primary);
  font-family: Inter, -apple-system, BlinkMacSystemFont, "Microsoft YaHei", sans-serif;
}

.obsidian-layout {
  display: grid;
  grid-template-columns: 280px 1fr 240px;
  min-height: calc(100vh - 64px);
  background-color: var(--tech-bg-light);
}

/* ─── Left Sidebar (Light Glass) ───────────────────────────────── */
.obsidian-sidebar {
  background-color: var(--tech-surface);
  border-right: 1px solid rgba(126, 174, 219, 0.20);
  display: flex;
  flex-direction: column;
  padding: 20px 16px;
  overflow-y: auto;
}

.vault-header {
  margin-bottom: 16px;
  padding-bottom: 14px;
  border-bottom: 1px solid rgba(126, 174, 219, 0.18);
}
.vault-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 800;
  color: var(--tech-text-primary);
}
.vault-icon { font-size: 18px; }
.vault-badge {
  font-size: 10px;
  background: linear-gradient(135deg, #2563eb, #38bdf8);
  color: #ffffff;
  padding: 2px 7px;
  border-radius: 6px;
  text-transform: uppercase;
  font-weight: 700;
}
.vault-subtitle {
  font-size: 12px;
  color: var(--tech-text-muted);
  margin: 4px 0 0 0;
}

.sidebar-search-box {
  margin-bottom: 14px;
}
.obsidian-search-input {
  width: 100%;
  padding: 9px 12px;
  background: var(--tech-surface);
  border: 1px solid rgba(126, 174, 219, 0.22);
  border-radius: 8px;
  color: var(--tech-text-primary);
  font-size: 13px;
  outline: none;
  transition: all 0.2s ease;
}
.obsidian-search-input:focus {
  border-color: var(--tech-primary-light);
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.1);
}

.sidebar-category-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 16px;
}
.cat-chip {
  font-size: 11px;
  padding: 4px 10px;
  background: rgba(25, 48, 79, 0.92);
  color: var(--tech-text-muted);
  border: 1px solid rgba(126, 174, 219, 0.20);
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s ease;
  font-weight: 600;
}
.cat-chip:hover {
  background: rgba(37, 99, 235, 0.06);
  color: var(--tech-primary-light);
  border-color: rgba(37, 99, 235, 0.3);
}
.cat-chip.active {
  background: linear-gradient(135deg, #2563eb, #38bdf8);
  color: #ffffff;
  border-color: transparent;
}

.doc-tree-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.tree-section-header {
  font-size: 12px;
  font-weight: 700;
  color: var(--tech-text-muted);
  text-transform: uppercase;
  letter-spacing: 0.5px;
  margin-bottom: 6px;
}

.sidebar-loading, .sidebar-empty {
  font-size: 12px;
  color: var(--tech-text-muted);
  padding: 16px;
  text-align: center;
}

.doc-tree-item {
  padding: 10px 12px;
  border-radius: 8px;
  cursor: pointer;
  background: var(--tech-surface);
  border: 1px solid rgba(126, 174, 219, 0.20);
  transition: all 0.2s ease;
}
.doc-tree-item:hover {
  background: rgba(37, 99, 235, 0.06);
  border-color: rgba(37, 99, 235, 0.3);
}
.doc-tree-item.active {
  background: rgba(37, 99, 235, 0.1);
  border-color: var(--tech-primary-light);
  box-shadow: inset 4px 0 0 #2563eb;
}

.doc-item-title-row {
  display: flex;
  align-items: center;
  gap: 6px;
}
.doc-file-icon { font-size: 14px; }
.doc-item-title {
  font-size: 13px;
  font-weight: 700;
  color: var(--tech-text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.doc-item-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 6px;
  font-size: 11px;
  color: var(--tech-text-muted);
}
.doc-diff-badge {
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 10px;
  font-weight: 700;
}
.doc-diff-badge.l1 { background: rgba(37, 99, 235, 0.1); color: var(--tech-primary-light); }
.doc-diff-badge.l2 { background: rgba(59, 130, 246, 0.15); color: #1d4ed8; }
.doc-diff-badge.l3 { background: rgba(239, 68, 68, 0.1); color: #ef4444; }

/* ─── Center Main Reader ──────────────────────────── */
.obsidian-main-reader {
  background-color: var(--tech-bg-light);
  padding: 32px 48px;
  overflow-y: auto;
  min-width: 0;
}

.reader-container {
  max-width: 860px;
  margin: 0 auto;
  background: var(--tech-surface);
  border: 1px solid rgba(126, 174, 219, 0.20);
  border-radius: 16px;
  padding: 36px 44px;
  box-shadow: 0 2px 12px rgba(15, 23, 42, 0.03);
}

.reader-breadcrumb {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--tech-text-muted);
  margin-bottom: 20px;
}
.bc-vault { color: var(--tech-primary-light); font-weight: 700; }
.bc-file { color: var(--tech-text-secondary); font-weight: 600; }

.doc-article-header {
  margin-bottom: 32px;
  padding-bottom: 20px;
  border-bottom: 1px solid rgba(126, 174, 219, 0.18);
}
.doc-main-title {
  font-size: 28px;
  font-weight: 800;
  color: var(--tech-text-primary);
  margin: 0 0 12px 0;
  line-height: 1.3;
}

.doc-meta-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  font-size: 12px;
}
.meta-pill {
  padding: 3px 10px;
  border-radius: 6px;
  background: var(--tech-bg-light);
  color: var(--tech-text-muted);
  font-weight: 500;
  border: 1px solid rgba(126, 174, 219, 0.20);
}
.meta-pill.difficulty.l1 { background: rgba(37, 99, 235, 0.1); color: var(--tech-primary-light); }
.meta-pill.difficulty.l2 { background: rgba(59, 130, 246, 0.15); color: #1d4ed8; }
.meta-pill.difficulty.l3 { background: rgba(239, 68, 68, 0.1); color: #ef4444; }

.doc-tags-group {
  display: flex;
  gap: 6px;
  margin-left: auto;
}
.doc-tag-badge {
  font-size: 11px;
  color: var(--tech-primary-light);
  background: rgba(37, 99, 235, 0.06);
  padding: 2px 8px;
  border-radius: 4px;
  font-weight: 600;
  border: 1px solid rgba(37, 99, 235, 0.18);
}

/* ─── Light Markdown Typography ───────────────────────────────── */
.markdown-body {
  font-size: 15px;
  line-height: 1.8;
  color: var(--tech-text-secondary);
}

:deep(.markdown-body h1) {
  font-size: 24px;
  font-weight: 800;
  color: var(--tech-text-primary);
  margin-top: 32px;
  margin-bottom: 16px;
  padding-bottom: 8px;
  border-bottom: 1px solid rgba(126, 174, 219, 0.18);
}
:deep(.markdown-body h2) {
  font-size: 20px;
  font-weight: 700;
  color: var(--tech-text-primary);
  margin-top: 28px;
  margin-bottom: 14px;
}
:deep(.markdown-body h3) {
  font-size: 17px;
  font-weight: 600;
  color: var(--tech-text-secondary);
  margin-top: 24px;
  margin-bottom: 12px;
}
:deep(.markdown-body p) {
  margin-bottom: 16px;
}
:deep(.markdown-body ul), :deep(.markdown-body ol) {
  padding-left: 24px;
  margin-bottom: 16px;
}
:deep(.markdown-body li) {
  margin-bottom: 6px;
}
:deep(.markdown-body blockquote) {
  margin: 16px 0;
  padding: 12px 18px;
  background: var(--tech-bg-light);
  border-left: 4px solid #2563eb;
  border-radius: 4px;
  color: var(--tech-text-secondary);
}

/* Light Callouts Styling */
:deep(.obsidian-callout) {
  margin: 18px 0;
  padding: 14px 18px;
  border-radius: 8px;
  border-left: 4px solid #2563eb;
  background: rgba(37, 99, 235, 0.05);
}
:deep(.callout-note) { border-left-color: var(--tech-primary-light); background: rgba(37, 99, 235, 0.06); }
:deep(.callout-tip) { border-left-color: #10b981; background: rgba(16, 185, 129, 0.06); }
:deep(.callout-warning) { border-left-color: #f59e0b; background: rgba(245, 158, 11, 0.06); }
:deep(.callout-important) { border-left-color: var(--tech-primary-light); background: rgba(37, 99, 235, 0.06); }
:deep(.callout-caution) { border-left-color: #ef4444; background: rgba(239, 68, 68, 0.06); }

:deep(.callout-title) {
  font-weight: 700;
  font-size: 14px;
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  color: var(--tech-text-primary);
}

:deep(.markdown-body pre) {
  background: #0f172a;
  color: #f8fafc;
  border-radius: 8px;
  padding: 16px;
  overflow-x: auto;
  font-family: "Fira Code", monospace;
  font-size: 13px;
  margin-bottom: 20px;
}
:deep(.markdown-body code) {
  font-family: "Fira Code", monospace;
  background: rgba(37, 99, 235, 0.06);
  color: var(--tech-primary-light);
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 13px;
  font-weight: 600;
  border: 1px solid rgba(37, 99, 235, 0.15);
}
:deep(.markdown-body table) {
  width: 100%;
  border-collapse: collapse;
  margin-bottom: 20px;
  font-size: 14px;
}
:deep(.markdown-body th), :deep(.markdown-body td) {
  border: 1px solid rgba(126, 174, 219, 0.20);
  padding: 10px 14px;
  text-align: left;
}
:deep(.markdown-body th) {
  background: var(--tech-bg-light);
  color: var(--tech-text-primary);
  font-weight: 700;
}

/* ─── Right TOC Sidebar ─────────────────────────── */
.obsidian-toc-sidebar {
  background-color: var(--tech-surface);
  border-left: 1px solid rgba(126, 174, 219, 0.20);
  padding: 24px 16px;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
}

.toc-header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 800;
  color: var(--tech-text-primary);
  margin-bottom: 16px;
}

.toc-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 24px;
}
.toc-item {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  font-size: 12px;
  color: var(--tech-text-muted);
  cursor: pointer;
  transition: all 0.2s ease;
  line-height: 1.4;
}
.toc-item:hover {
  color: var(--tech-primary-light);
  transform: translateX(2px);
}
.toc-item.level-1 { font-weight: 700; color: var(--tech-text-primary); }
.toc-item.level-2 { padding-left: 10px; }
.toc-item.level-3 { padding-left: 20px; font-size: 11px; }

.toc-bullet { color: var(--tech-primary-light); }

.toc-empty {
  font-size: 12px;
  color: var(--tech-text-muted);
}

/* Empty State */
.reader-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  min-height: 400px;
}
.simple-empty-text {
  font-size: 15px;
  color: var(--tech-text-muted);
  font-weight: 500;
}

@media (max-width: 1024px) {
  .obsidian-layout {
    grid-template-columns: 240px 1fr;
  }
  .obsidian-toc-sidebar {
    display: none;
  }
}

@media (max-width: 768px) {
  .obsidian-layout {
    grid-template-columns: 1fr;
  }
  .obsidian-sidebar {
    display: none;
  }
}
</style>
