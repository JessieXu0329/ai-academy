<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { backendApi, adminApi } from '../../api/backend'
import { useMessage } from 'naive-ui'

interface KnowledgeDoc {
  id: string
  title: string
  description: string | null
  content: string | null
  category: string
  tags: string[]
  viewCount: number
  status: string
  createdAt: string
  updatedAt: string
}

const message = useMessage()

const docs = ref<KnowledgeDoc[]>([])
const loading = ref(false)
const searchQuery = ref('')
const categoryFilter = ref('全部')

const draggingId = ref<string | null>(null)
const dragOverId = ref<string | null>(null)
const orderDirty = ref(false)
const orderSaving = ref(false)

const categorySelectOptions = [
  { label: '通用', value: '通用' },
  { label: '对话助手', value: '对话助手' },
  { label: 'AI编程', value: 'AI编程' },
  { label: 'AI数据分析', value: 'AI数据分析' },
  { label: '影音与设计', value: '影音与设计' },
  { label: '提示词框架', value: '提示词框架' },
  { label: '智能体', value: '智能体' },
]

const filterCategoryOptions = [
  { label: '全部分类', value: '全部' },
  ...categorySelectOptions,
]

// Modal & Form State
const modalVisible = ref(false)
const isEdit = ref(false)
const activeDocId = ref('')
const submitLoading = ref(false)

const form = ref({
  title: '',
  description: '',
  content: '',
  category: '通用',
  tags: [] as string[],
  status: 'published',
})

const tagInputText = ref('')
const mdFileInput = ref<HTMLInputElement | null>(null)

// Load Knowledge Docs from Admin API
async function loadDocs() {
  loading.value = true
  try {
    const { data } = await backendApi.get('/api/admin/knowledge')
    docs.value = data || []
    orderDirty.value = false
  } catch (err: any) {
    message.error(err.response?.data?.error || '加载知识库列表失败')
    docs.value = []
  }
  loading.value = false
}

const filteredDocs = computed(() => {
  let list = docs.value

  if (categoryFilter.value !== '全部') {
    list = list.filter((d) => d.category === categoryFilter.value)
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

// Modal Open Handlers
function openCreate() {
  isEdit.value = false
  activeDocId.value = ''
  form.value = {
    title: '',
    description: '',
    content: '',
    category: '通用',
    tags: [],
    status: 'published',
  }
  tagInputText.value = ''
  modalVisible.value = true
}

function openEdit(doc: KnowledgeDoc) {
  isEdit.value = true
  activeDocId.value = doc.id
  form.value = {
    title: doc.title || '',
    description: doc.description || '',
    content: doc.content || '',
    category: doc.category || '通用',
    tags: Array.isArray(doc.tags) ? [...doc.tags] : [],
    status: doc.status || 'published',
  }
  tagInputText.value = form.value.tags.join(', ')
  modalVisible.value = true
}

// Upload .md File Handler
function handleMdFileUpload(event: Event) {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (!file) return

  const reader = new FileReader()
  reader.onload = (e) => {
    const text = e.target?.result as string
    if (!text) return

    // Auto extract title from first # heading or filename
    const titleMatch = text.match(/^#\s+(.+)$/m)
    const extractedTitle = titleMatch ? titleMatch[1].trim() : file.name.replace(/\.md$/i, '')

    // Auto extract first non-heading paragraph for description
    const paragraphs = text.split(/\n\s*\n/).filter((p) => !p.trim().startsWith('#'))
    const extractedDesc =
      paragraphs.length > 0 ? paragraphs[0].replace(/[\#\*\_`]/g, '').trim().slice(0, 150) : ''

    openCreate()
    form.value.title = extractedTitle
    form.value.content = text
    if (extractedDesc) {
      form.value.description = extractedDesc
    }
    message.success(`已成功自动解析 Markdown 文件: ${file.name}`)
  }
  reader.readAsText(file)
  target.value = ''
}

// Drag & Drop File into Content Textarea
function handleDropFile(event: DragEvent) {
  event.preventDefault()
  const file = event.dataTransfer?.files?.[0]
  if (!file) return

  if (!file.name.endsWith('.md') && !file.name.endsWith('.txt') && !file.name.endsWith('.markdown')) {
    message.warning('请拖入 .md 或 .txt 格式的文本文件')
    return
  }

  const reader = new FileReader()
  reader.onload = (e) => {
    const text = e.target?.result as string
    if (text) {
      form.value.content = text
      message.success(`已自动填充 Markdown 文本内容: ${file.name}`)
    }
  }
  reader.readAsText(file)
}

// Save Doc Handler
async function handleSaveDoc() {
  if (!form.value.title.trim()) {
    message.warning('请输入知识文档标题')
    return
  }

  submitLoading.value = true
  try {
    // Parse tags from input text
    const tagsArr = tagInputText.value
      .split(/[,，\s]+/)
      .map((t) => t.trim())
      .filter(Boolean)
    form.value.tags = tagsArr

    const payload = { ...form.value }

    if (isEdit.value) {
      await backendApi.put(`/api/admin/knowledge/${activeDocId.value}`, payload)
      message.success('知识文档更新成功')
    } else {
      await backendApi.post('/api/admin/knowledge', payload)
      message.success('知识文档创建成功')
    }

    modalVisible.value = false
    await loadDocs()
  } catch (err: any) {
    message.error(err.response?.data?.error || '保存知识文档失败')
  }
  submitLoading.value = false
}

// Delete Doc Handler
async function handleDeleteDoc(id: string) {
  try {
    await backendApi.delete(`/api/admin/knowledge/${id}`)
    message.success('文档已删除')
    await loadDocs()
  } catch {
    message.error('删除文档失败')
  }
}

const canReorderDocs = computed(() => categoryFilter.value === '全部' && !searchQuery.value.trim())

function startDrag(event: DragEvent, id: string) {
  if (!canReorderDocs.value) {
    event.preventDefault()
    return
  }
  draggingId.value = id
  dragOverId.value = id
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', id)
  }
}

function dragInto(targetId: string) {
  if (!canReorderDocs.value || !draggingId.value || draggingId.value === targetId) return
  const list = [...docs.value]
  const from = list.findIndex(d => d.id === draggingId.value)
  const target = list.findIndex(d => d.id === targetId)
  if (from < 0 || target < 0) return

  const [dragged] = list.splice(from, 1)
  list.splice(target, 0, dragged)
  docs.value = list.map((d, idx) => ({ ...d, sortOrder: idx }))
  orderDirty.value = true
  dragOverId.value = targetId
}

function finishDrag() {
  draggingId.value = null
  dragOverId.value = null
}

async function saveDocOrder() {
  orderSaving.value = true
  try {
    await adminApi.reorderKnowledge(docs.value.map(d => d.id))
    orderDirty.value = false
    message.success('知识库排序保存成功')
    await loadDocs()
  } catch (err: any) {
    message.error(err.response?.data?.error || '知识库排序保存失败')
  } finally {
    orderSaving.value = false
  }
}

onMounted(() => {
  loadDocs()
})
</script>

<template>
  <div class="knowledge-panel">
    <!-- Panel Header -->
    <div class="panel-header">
      <div class="header-left">
        <div class="header-title-group">
          <h2>📚 AI 知识库管理</h2>
          <n-tag type="info" size="small" round class="header-badge">Obsidian Markdown 独立分类</n-tag>
        </div>
        <p class="header-sub">轻松上传与编辑专供前端展示的 Markdown 文章与架构笔记，完全独立于教程系统。</p>
      </div>
      <div class="header-right" style="display: flex; gap: 12px; align-items: center;">
        <n-button secondary size="medium" :loading="orderSaving" :disabled="!orderDirty" @click="saveDocOrder">保存排序</n-button>
        <input
          ref="mdFileInput"
          type="file"
          accept=".md,.markdown,.txt"
          style="display: none"
          @change="handleMdFileUpload"
        />
        <n-button secondary type="info" size="medium" class="btn-import-md" @click="mdFileInput?.click()">
          <template #icon>📄</template>
          导入 .md 文件
        </n-button>
        <n-button type="primary" size="medium" class="btn-new-doc" @click="openCreate">
          <template #icon>⊕</template>
          新建知识文档
        </n-button>
      </div>
    </div>

    <!-- Filter Card Toolbar -->
    <n-card class="filter-card" :bordered="false">
      <div class="filter-toolbar">
        <div class="filter-item">
          <span class="filter-label">文档分类：</span>
          <n-select
            v-model:value="categoryFilter"
            :options="filterCategoryOptions"
            style="width: 180px"
            size="medium"
          />
        </div>

        <div class="filter-item search-item">
          <span class="filter-label">搜索笔记：</span>
          <n-input
            v-model:value="searchQuery"
            clearable
            placeholder="搜索文档标题、摘要或 Markdown 内容..."
            style="width: 320px"
            size="medium"
          >
            <template #prefix>🔍</template>
          </n-input>
        </div>

        <div class="filter-stats">
          共找到 <strong>{{ filteredDocs.length }}</strong> 篇知识笔记
        </div>
      </div>
    </n-card>

    <!-- Knowledge Docs Card List / Table -->
    <n-card class="table-card" :bordered="false" :loading="loading">
      <div v-if="!filteredDocs.length" class="empty-box">
        <n-empty description="暂无知识库文档，点击右上角“导入 .md 文件”或“新建知识文档”即可开始发布。">
          <template #extra>
            <n-button type="primary" secondary @click="mdFileInput?.click()">
              📄 选择本地 .md 文件上传
            </n-button>
          </template>
        </n-empty>
      </div>

      <div v-else class="docs-table-wrapper">
        <table class="doc-styled-table">
          <thead>
            <tr>
              <th style="width: 60px">排序</th>
              <th style="width: 260px">文档标题</th>
              <th style="width: 120px">所属分类</th>
              <th>关联标签</th>
              <th style="width: 100px">翻阅次数</th>
              <th style="width: 100px">发布状态</th>
              <th style="width: 130px">创建时间</th>
              <th style="width: 140px; text-align: right">操作选项</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="doc in filteredDocs"
              :key="doc.id"
              :class="{ dragging: draggingId === doc.id, 'drag-over': dragOverId === doc.id }"
              @dragenter.prevent="dragInto(doc.id)"
              @dragover.prevent
              @drop.prevent="finishDrag"
            >
              <!-- 0. Drag Handle -->
              <td>
                <button
                  class="row-drag-handle"
                  type="button"
                  :draggable="canReorderDocs"
                  :disabled="!canReorderDocs"
                  :aria-label="`拖拽调整 ${doc.title} 的顺序`"
                  title="按住拖拽调整顺序"
                  @click.stop
                  @dragstart="startDrag($event, doc.id)"
                  @dragend="finishDrag"
                >
                  <span aria-hidden="true">⠿</span>
                </button>
              </td>
              <td class="td-title">
                <div class="title-flex">
                  <span class="doc-icon">📄</span>
                  <span class="doc-title-text">{{ doc.title }}</span>
                </div>
              </td>
              <td>
                <n-tag size="small" type="primary" secondary round class="cat-tag">
                  {{ doc.category }}
                </n-tag>
              </td>
              <td>
                <div class="tags-flex">
                  <span v-for="t in doc.tags" :key="t" class="tag-badge">#{{ t }}</span>
                </div>
              </td>
              <td class="td-views">👁️ {{ doc.viewCount || 0 }}</td>
              <td>
                <n-tag
                  size="small"
                  :type="doc.status === 'published' ? 'success' : 'default'"
                  round
                >
                  {{ doc.status === 'published' ? '已发布' : '草稿' }}
                </n-tag>
              </td>
              <td class="td-date">{{ new Date(doc.createdAt).toLocaleDateString() }}</td>
              <td class="td-actions">
                <div class="action-btn-group">
                  <n-button size="small" secondary type="info" @click="openEdit(doc)">
                    编辑
                  </n-button>
                  <n-popconfirm @positive-click="handleDeleteDoc(doc.id)">
                    <template #trigger>
                      <n-button size="small" secondary type="error">
                        删除
                      </n-button>
                    </template>
                    确定要删除该知识文档吗？
                  </n-popconfirm>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </n-card>

    <!-- Create / Edit Knowledge Doc Modal (Polished Naive UI Modal) -->
    <n-modal
      v-model:show="modalVisible"
      preset="card"
      :title="isEdit ? '✏️ 编辑 AI 知识库文档' : '✨ 新建 AI 知识库文档'"
      style="width: 780px; max-width: 92vw;"
      class="polished-knowledge-modal"
    >
      <n-form label-placement="top" size="medium" class="modal-naive-form">
        <!-- Title Input -->
        <n-form-item label="文档标题 *" required>
          <n-input
            v-model:value="form.title"
            placeholder="如: DeepSeek 高级 Prompt 架构框架解析"
            size="medium"
          />
        </n-form-item>

        <!-- Category & Tags Grid -->
        <n-grid cols="1 m:2" :x-gap="16" responsive="screen">
          <n-form-item-gi label="文档分类">
            <n-select
              v-model:value="form.category"
              :options="categorySelectOptions"
              size="medium"
            />
          </n-form-item-gi>

          <n-form-item-gi label="自定义标签 (英文/中文逗号分隔)">
            <n-input
              v-model:value="tagInputText"
              placeholder="如: Prompt, DeepSeek, 编程"
              size="medium"
            />
          </n-form-item-gi>
        </n-grid>

        <!-- Summary Input -->
        <n-form-item label="内容摘要 / 简述">
          <n-input
            v-model:value="form.description"
            placeholder="简要概括本文核心干货内容..."
            size="medium"
          />
        </n-form-item>

        <!-- Markdown Editor Textarea -->
        <n-form-item>
          <template #label>
            <div class="md-label-group">
              <span>Markdown 正文内容 *</span>
              <span class="md-tip-text">(支持拖入 .md 文件至输入框自动解析填充)</span>
            </div>
          </template>
          <n-input
            v-model:value="form.content"
            type="textarea"
            placeholder="请输入 Markdown 格式文本，支持 > [!NOTE] 提示框与代码块高亮..."
            :rows="12"
            class="markdown-textarea"
            @dragover.prevent
            @drop="handleDropFile"
          />
        </n-form-item>

        <!-- Status Radio -->
        <n-form-item label="发布状态">
          <n-radio-group v-model:value="form.status" name="status-radio-group">
            <n-space>
              <n-radio value="published">✅ 已发布</n-radio>
              <n-radio value="draft">📝 保存为草稿</n-radio>
            </n-space>
          </n-radio-group>
        </n-form-item>
      </n-form>

      <template #footer>
        <div class="modal-custom-footer">
          <n-button @click="modalVisible = false" size="medium">取消</n-button>          <n-button
            type="primary"
            size="medium"
            :loading="submitLoading"
            class="btn-save-doc"
            @click="handleSaveDoc"
          >
            保存知识文档
          </n-button>
        </div>
      </template>
    </n-modal>
  </div>
</template>

<style scoped>
.knowledge-panel {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

/* Header */
.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: var(--tech-surface);
  padding: 24px;
  border-radius: 16px;
  box-shadow: 0 2px 12px rgba(15, 23, 42, 0.03);
  border: 1px solid rgba(126, 174, 219, 0.20);
}
.header-title-group {
  display: flex;
  align-items: center;
  gap: 12px;
}
.header-title-group h2 {
  font-size: 22px;
  font-weight: 800;
  color: var(--tech-text-primary);
  margin: 0;
}
.header-sub {
  font-size: 13px;
  color: var(--tech-text-muted);
  margin: 6px 0 0 0;
}
.header-right {
  display: flex;
  gap: 12px;
}
.btn-new-doc {
  font-weight: 700;
  background: linear-gradient(135deg, #2563eb 0%, #38bdf8 100%) !important;
  color: #ffffff !important;
}

/* Filter Card */
.filter-card {
  border-radius: 12px;
  background: var(--tech-surface);
  border: 1px solid rgba(126, 174, 219, 0.20);
}
.filter-toolbar {
  display: flex;
  align-items: center;
  gap: 24px;
}
.filter-item {
  display: flex;
  align-items: center;
  gap: 8px;
}
.filter-label {
  font-size: 13px;
  font-weight: 700;
  color: var(--tech-text-secondary);
  white-space: nowrap;
}
.filter-stats {
  margin-left: auto;
  font-size: 13px;
  color: var(--tech-text-muted);
}

/* Table Card */
.table-card {
  border-radius: 12px;
  background: var(--tech-surface);
  border: 1px solid rgba(126, 174, 219, 0.20);
}
.empty-box {
  padding: 48px 0;
}

.docs-table-wrapper {
  overflow-x: auto;
}
.doc-styled-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}
.doc-styled-table th, .doc-styled-table td {
  padding: 14px 16px;
  border-bottom: 1px solid rgba(126, 174, 219, 0.18);
  vertical-align: middle;
}
.doc-styled-table th {
  background: rgba(25, 48, 79, 0.92);
  color: var(--tech-text-primary);
  font-weight: 700;
  text-align: left;
}

.td-title {
  font-weight: 700;
  color: var(--tech-text-primary);
}
.title-flex {
  display: flex;
  align-items: center;
  gap: 8px;
}
.doc-icon { font-size: 16px; }
.doc-title-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 220px;
}

.tags-flex {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.tag-badge {
  font-size: 11px;
  color: var(--tech-primary-light);
  background: rgba(37, 99, 235, 0.06);
  padding: 2px 6px;
  border-radius: 4px;
}

.td-views {
  color: var(--tech-text-muted);
}
.td-date {
  color: var(--tech-text-muted);
}

.td-actions {
  text-align: right;
}
.action-btn-group {
  display: inline-flex;
  gap: 8px;
}

/* Modal Styling */
.md-label-group {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 700;
}
.md-tip-text {
  font-size: 12px;
  font-weight: normal;
  color: var(--tech-primary-light);
}

.markdown-textarea :deep(textarea) {
  font-family: "Fira Code", monospace;
  font-size: 13px;
  line-height: 1.6;
}

.modal-custom-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.btn-save-doc {
  background: linear-gradient(135deg, #2563eb 0%, #38bdf8 100%) !important;
  color: #ffffff !important;
  font-weight: 700;
}

@media (max-width: 820px) {
  .panel-header {
    align-items: stretch;
    flex-direction: column;
    gap: 18px;
    padding: 20px;
  }

  .header-title-group {
    align-items: flex-start;
    flex-direction: column;
  }

  .header-right {
    flex-wrap: wrap;
  }

  .filter-toolbar {
    align-items: stretch;
    flex-wrap: wrap;
    gap: 14px;
  }

  .filter-item {
    flex: 1 1 260px;
  }

  .filter-item :deep(.n-select),
  .filter-item :deep(.n-input) {
    width: 100% !important;
  }

  .filter-stats {
    width: 100%;
    margin-left: 0;
  }

  .doc-styled-table {
    min-width: 850px;
  }
}

@media (max-width: 520px) {
  .header-title-group h2 {
    font-size: 20px;
  }

  .header-right > * {
    flex: 1 1 100%;
  }

  .filter-item {
    align-items: stretch;
    flex-direction: column;
  }

  .modal-custom-footer > * {
    flex: 1;
  }
}

/* Drag and Drop Reordering */
.doc-styled-table tr.dragging {
  opacity: 0.45;
  background: rgba(37, 99, 235, 0.04);
}
.doc-styled-table tr.drag-over {
  border-bottom: 2px solid rgba(92, 235, 212, 0.72) !important;
  background: rgba(92, 235, 212, 0.04);
}
.row-drag-handle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  color: #55baff;
  background: transparent;
  border: 0;
  border-radius: 6px;
  cursor: grab;
  font-size: 18px;
  transition: color 0.16s ease, background-color 0.16s ease;
}
.row-drag-handle:hover:not(:disabled) {
  color: #65ead5;
  background: rgba(92, 235, 212, 0.08);
}
.row-drag-handle:active {
  cursor: grabbing;
}
.row-drag-handle:disabled {
  opacity: 0.25;
  color: var(--tech-text-muted);
  cursor: not-allowed;
}
</style>
