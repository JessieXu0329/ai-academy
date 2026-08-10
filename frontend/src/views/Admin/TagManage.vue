<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { adminApi } from '../../api/backend'
import type { Tag } from '../../api/types'

const tags = ref<Tag[]>([])
const loading = ref(false)
const categoryFilter = ref('')
const searchQuery = ref('')

// ─── AI Tool Modal State ─────────────────────────────────────
const showToolModal = ref(false)
const isEditTool = ref(false)
const currentToolId = ref<string | null>(null)
const toolForm = ref({
  name: '',
  categories: ['对话助手'],
  icon: '',
  description: '',
  url: '',
  sortOrder: 0,
})
const modalLoading = ref(false)
const uploadLoading = ref(false)
const orderSaving = ref(false)
const orderDirty = ref(false)
const draggingToolId = ref<string | null>(null)
const dragOverToolId = ref<string | null>(null)

const CATEGORY_OPTIONS = [
  { label: '对话助手', value: '对话助手' },
  { label: 'AI搜索', value: 'AI搜索' },
  { label: '智能体', value: '智能体' },
  { label: 'AI知识库', value: 'AI知识库' },
  { label: 'AI视频', value: 'AI视频' },
  { label: '视频剪辑', value: '视频剪辑' },
  { label: 'AI音乐', value: 'AI音乐' },
  { label: 'AI生图', value: 'AI生图' },
  { label: 'AI设计', value: 'AI设计' },
  { label: 'AI编程', value: 'AI编程' },
  { label: 'AI做PPT', value: 'AI做PPT' },
  { label: 'AI数据分析', value: 'AI数据分析' },
  { label: 'AI教辅', value: 'AI教辅' },
  { label: 'AI健康', value: 'AI健康' },
  { label: 'AI数字人', value: 'AI数字人' },
  { label: '海外', value: '海外' },
  { label: '其它', value: '其它' },
]

// Filter tags by type
const toolList = computed(() => tags.value.filter(t => t.type === 'tool'))
const filterCategoryOptions = computed(() => [
  { label: '全部分类', value: '' },
  ...CATEGORY_OPTIONS,
])
const filteredToolList = computed(() => {
  const keyword = searchQuery.value.trim().toLowerCase()

  return toolList.value.filter((tool) => {
    const categories = (tool.category || '')
      .split(',')
      .map((category) => category.trim())
      .filter(Boolean)
    const matchesCategory = !categoryFilter.value || categories.includes(categoryFilter.value)
    const matchesKeyword = !keyword || [tool.name, tool.description, tool.url, tool.category]
      .some((value) => value?.toLowerCase().includes(keyword))

    return matchesCategory && matchesKeyword
  })
})
const canReorderTools = computed(() => !categoryFilter.value && !searchQuery.value.trim())

function resetFilters() {
  categoryFilter.value = ''
  searchQuery.value = ''
}

function toolPosition(id: string) {
  return toolList.value.findIndex((tool) => tool.id === id) + 1
}

async function loadTags() {
  loading.value = true
  try {
    const { data } = await adminApi.listTags()
    tags.value = data || []
    orderDirty.value = false
  } catch {
    tags.value = []
  }
  loading.value = false
}

// ─── Tool Modal Handlers ─────────────────────────────────────
function openCreateTool() {
  isEditTool.value = false
  currentToolId.value = null
  toolForm.value = {
    name: '',
    categories: ['对话助手'],
    icon: '',
    description: '',
    url: '',
    sortOrder: toolList.value.length + 1,
  }
  showToolModal.value = true
}

function openEditTool(tool: Tag) {
  isEditTool.value = true
  currentToolId.value = tool.id
  toolForm.value = {
    name: tool.name,
    categories: (tool.category || '').split(',').filter(Boolean),
    icon: tool.icon || '',
    description: tool.description || '',
    url: tool.url || '',
    sortOrder: tool.sortOrder || 0,
  }
  showToolModal.value = true
}

async function handleFileUpload(options: { file: { file?: File } }) {
  const fileObj = options.file.file
  if (!fileObj) return
  uploadLoading.value = true
  try {
    const { data } = await adminApi.uploadImage(fileObj)
    const backendUrl = import.meta.env.VITE_BACKEND_URL || ''
    toolForm.value.icon = data.url.startsWith('http') ? data.url : `${backendUrl}${data.url}`
  } catch (err: any) {
    alert(err.response?.data?.error || '上传图片失败')
  }
  uploadLoading.value = false
}

async function handleSaveTool() {
  if (!toolForm.value.name.trim()) {
    alert('请填写 AI 名称')
    return
  }
  modalLoading.value = true
  try {
    const payload = {
      name: toolForm.value.name.trim(),
      type: 'tool',
      category: toolForm.value.categories.join(','),
      icon: toolForm.value.icon || undefined,
      description: toolForm.value.description || undefined,
      url: toolForm.value.url || undefined,
      sortOrder: toolForm.value.sortOrder,
    }

    if (isEditTool.value && currentToolId.value) {
      await adminApi.updateTag(currentToolId.value, payload)
    } else {
      await adminApi.createTag(payload)
    }

    showToolModal.value = false
    await loadTags()
  } catch (err: any) {
    alert(err.response?.data?.error || '保存工具失败')
  }
  modalLoading.value = false
}

async function handleDeleteTool(id: string) {
  if (!confirm('确定删除该 AI 工具吗？')) return
  try {
    await adminApi.deleteTag(id)
    await loadTags()
  } catch {
    /* ignore */
  }
}

function startToolDrag(event: DragEvent, id: string) {
  if (!canReorderTools.value) {
    event.preventDefault()
    return
  }
  draggingToolId.value = id
  dragOverToolId.value = id
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', id)
  }
}

function dragToolInto(targetId: string) {
  if (!canReorderTools.value || !draggingToolId.value || draggingToolId.value === targetId) return
  const tools = [...toolList.value]
  const from = tools.findIndex((tool) => tool.id === draggingToolId.value)
  const target = tools.findIndex((tool) => tool.id === targetId)
  if (from < 0 || target < 0) return

  const [dragged] = tools.splice(from, 1)
  tools.splice(target, 0, dragged)
  const reordered = tools.map((tool, index) => ({ ...tool, sortOrder: index }))
  let toolIndex = 0
  tags.value = tags.value.map((tag) => tag.type === 'tool' ? reordered[toolIndex++] : tag)
  orderDirty.value = true
  dragOverToolId.value = targetId
}

function finishToolDrag() {
  draggingToolId.value = null
  dragOverToolId.value = null
}

async function saveToolOrder() {
  orderSaving.value = true
  try {
    await adminApi.reorderTags(toolList.value.map((tool) => tool.id))
    orderDirty.value = false
    await loadTags()
  } catch (err: any) {
    alert(err.response?.data?.error || 'AI 工具排序保存失败')
  } finally {
    orderSaving.value = false
  }
}



onMounted(() => {
  loadTags()
})
</script>

<template>
  <div class="tool-manage-container">
    <!-- Header banner -->
    <div class="section-header">
      <div>
        <h2 class="title">AI 工具库管理</h2>
        <p class="subtitle">在这里统一管理全站 AI 工具，包括上传图标、配置 AI 名称、描述及官网链接。</p>
      </div>
      <div class="header-actions">
        <n-button secondary size="large" :loading="orderSaving" :disabled="!orderDirty" @click="saveToolOrder">保存排序</n-button>
        <n-button type="primary" size="large" round class="add-btn" @click="openCreateTool">
          + 新增 AI 工具
        </n-button>
      </div>
    </div>

    <div class="tool-filter-bar">
      <div class="filter-controls">
        <n-select
          v-model:value="categoryFilter"
          :options="filterCategoryOptions"
          class="category-filter"
          placeholder="全部分类"
        />
        <n-input
          v-model:value="searchQuery"
          clearable
          class="tool-search"
          placeholder="搜索工具名称、描述、分类或网址"
        >
          <template #prefix>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.35-4.35" />
            </svg>
          </template>
        </n-input>
        <n-button v-if="categoryFilter || searchQuery" secondary @click="resetFilters">
          清除筛选
        </n-button>
      </div>
      <span class="filter-summary">{{ canReorderTools ? '拖拽左侧手柄调整顺序' : '清除筛选后可拖拽排序' }} · 共 {{ toolList.length }} 个工具，当前显示 {{ filteredToolList.length }} 个</span>
    </div>

    <!-- AI Tools Card Table -->
    <n-card class="table-card" :loading="loading">
      <div v-if="filteredToolList.length === 0" class="empty-state">
        <n-empty :description="toolList.length ? '没有找到符合条件的 AI 工具' : '暂无 AI 工具，点击右上角按钮添加'">
          <template v-if="toolList.length" #extra>
            <n-button secondary type="primary" @click="resetFilters">查看全部工具</n-button>
          </template>
        </n-empty>
      </div>
      <div v-else class="tool-grid">
        <div
          v-for="tool in filteredToolList"
          :key="tool.id"
          class="tool-manage-item"
          :class="{ dragging: draggingToolId === tool.id, 'drag-over': dragOverToolId === tool.id }"
          @dragenter.prevent="dragToolInto(tool.id)"
          @dragover.prevent
          @drop.prevent="finishToolDrag"
        >
          <button
            class="tool-drag-handle"
            type="button"
            :draggable="canReorderTools"
            :disabled="!canReorderTools"
            :aria-label="`拖拽调整 ${tool.name} 的顺序`"
            title="按住拖拽调整顺序"
            @click.stop
            @dragstart="startToolDrag($event, tool.id)"
            @dragend="finishToolDrag"
          ><span aria-hidden="true">⠿</span>{{ toolPosition(tool.id) }}</button>
          <div class="item-left">
            <div class="icon-wrapper">
              <img v-if="tool.icon" :src="tool.icon" class="icon-img" />
              <div v-else class="icon-fallback">
                <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="#00f2fe" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="4" y="4" width="16" height="16" rx="4"/>
                  <rect x="9" y="9" width="6" height="6" rx="1"/>
                  <path d="M9 2v2M15 2v2M9 20v2M15 20v2M2 9h2M2 15h2M20 9h2M20 15h2"/>
                </svg>
              </div>
            </div>
          </div>
          <div class="item-body">
            <div class="title-row">
              <span class="tool-name">{{ tool.name }}</span>
              <n-tag v-for="cat in (tool.category || '').split(',')" :key="cat" size="small" type="primary" round class="cat-badge">
                {{ cat.trim() }}
              </n-tag>
              <span class="sort-tag">#{{ toolPosition(tool.id) }}</span>
            </div>
            <p class="tool-desc">{{ tool.description || '暂无详细描述' }}</p>
            <div v-if="tool.url" class="url-row">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
              </svg>
              <a :href="tool.url" target="_blank" rel="noopener noreferrer" class="link-text">{{ tool.url }}</a>
            </div>
          </div>
          <div class="item-actions">
            <n-button size="small" secondary type="info" @click="openEditTool(tool)">
              编辑
            </n-button>
            <n-button size="small" secondary type="error" @click="handleDeleteTool(tool.id)">
              删除
            </n-button>
          </div>
        </div>
      </div>
    </n-card>

    <!-- Modal for Adding / Editing AI Tool -->
    <n-modal
      v-model:show="showToolModal"
      preset="card"
      :title="isEditTool ? '编辑 AI 工具' : '新增 AI 工具'"
      style="width: 580px; max-width: calc(100vw - 24px); max-height: calc(100vh - 24px); border-radius: 16px;"
    >
      <n-form label-placement="left" label-width="90" class="tool-form">
        <!-- 1. 上传图标图片 -->
        <n-form-item label="图标图片">
          <div class="upload-preview-block">
            <div class="icon-preview-box">
              <img v-if="toolForm.icon" :src="toolForm.icon" class="preview-img" />
              <div v-else class="preview-placeholder">图标</div>
            </div>
            <div class="upload-controls">
              <n-upload
                :show-file-list="false"
                :custom-request="handleFileUpload"
                accept="image/*"
              >
                <n-button size="small" type="primary" secondary :loading="uploadLoading">
                  上传图标图片
                </n-button>
              </n-upload>
              <n-input
                v-model:value="toolForm.icon"
                size="small"
                placeholder="或输入图片 URL 地址"
                style="margin-top: 8px;"
              />
            </div>
          </div>
        </n-form-item>

        <!-- 2. AI 名称 -->
        <n-form-item label="AI 名称" required>
          <n-input v-model:value="toolForm.name" placeholder="例如：Kimi, ChatGPT, Midjourney" />
        </n-form-item>

        <!-- 3. 工具分类 -->
        <n-form-item label="工具分类">
          <n-select v-model:value="toolForm.categories" :options="CATEGORY_OPTIONS" multiple />
        </n-form-item>

        <!-- 4. 官网链接 -->
        <n-form-item label="官网链接">
          <n-input v-model:value="toolForm.url" placeholder="例如：https://kimi.moonshot.cn/" />
        </n-form-item>

        <!-- 5. AI 描述 -->
        <n-form-item label="AI 描述">
          <n-input
            v-model:value="toolForm.description"
            type="textarea"
            :rows="3"
            placeholder="请输入该 AI 工具的主要功能与特色描述..."
          />
        </n-form-item>

      </n-form>

      <template #footer>
        <div style="display: flex; justify-content: flex-end; gap: 12px;">
          <n-button @click="showToolModal = false">取消</n-button>
          <n-button type="primary" :loading="modalLoading" @click="handleSaveTool">
            保存提交
          </n-button>
        </div>
      </template>
    </n-modal>
  </div>
</template>

<style scoped>
.tool-manage-container {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.section-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
}

.title {
  font-size: 26px;
  font-weight: 800;
  color: var(--tech-text-primary);
  margin: 0 0 6px 0;
}

.subtitle {
  font-size: 14px;
  color: var(--tech-text-muted);
  margin: 0;
}

.add-btn {
  font-weight: 700;
  background: linear-gradient(135deg, #2563eb 0%, #38bdf8 100%) !important;
  color: #ffffff !important;
  box-shadow: 0 3px 10px rgba(37, 99, 235, 0.25);
}
.header-actions { display: flex; align-items: center; gap: 10px; }

.tool-filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 18px;
  background: var(--tech-surface);
  border: 1px solid rgba(126, 174, 219, 0.20);
  border-radius: 14px;
}

.filter-controls {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.category-filter {
  width: 190px;
}

.tool-search {
  width: min(360px, 36vw);
}

.filter-summary {
  flex-shrink: 0;
  color: var(--tech-text-muted);
  font-size: 13px;
}

.table-card {
  border-radius: 16px;
  border: 1px solid rgba(126, 174, 219, 0.20);
  box-shadow: 0 2px 12px rgba(15, 23, 42, 0.03);
  background: var(--tech-surface);
}

.empty-state {
  padding: 40px 0;
}

.tool-grid {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.tool-manage-item {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 18px 20px;
  background: var(--tech-surface);
  border: 1px solid rgba(126, 174, 219, 0.20);
  border-radius: 14px;
  transition: all 0.2s ease;
}

.tool-manage-item:hover {
  border-color: rgba(37, 99, 235, 0.3);
  box-shadow: 0 4px 16px rgba(37, 99, 235, 0.08);
}
.tool-manage-item.dragging { opacity: .45; }
.tool-manage-item.drag-over { border-color: rgba(92, 235, 212, .72); }
.tool-drag-handle { display: flex; align-items: center; flex-direction: column; gap: 2px; flex: 0 0 36px; padding: 5px 2px; color: #55baff; background: transparent; border: 0; border-radius: 7px; cursor: grab; font: 700 11px 'Fira Code', monospace; }
.tool-drag-handle span { font-family: sans-serif; font-size: 21px; line-height: .8; }
.tool-drag-handle:hover:not(:disabled) { color: #65ead5; background: rgba(92, 235, 212, .08); }
.tool-drag-handle:active { cursor: grabbing; }
.tool-drag-handle:disabled { opacity: .35; cursor: not-allowed; }

.icon-wrapper {
  width: 56px;
  height: 56px;
  border-radius: 12px;
  overflow: hidden;
  background: rgba(37, 99, 235, 0.06);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border: 1px solid rgba(126, 174, 219, 0.20);
}

.icon-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.icon-fallback {
  width: 100%;
  height: 100%;
  background: var(--tech-bg-light);
  border: 1px solid rgba(126, 174, 219, 0.20);
  display: flex;
  align-items: center;
  justify-content: center;
}

.item-body {
  flex: 1;
  min-width: 0;
}

.title-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 6px;
}

.tool-name {
  font-size: 16px;
  font-weight: 700;
  color: var(--tech-text-primary);
}

.sort-tag {
  font-size: 12px;
  color: var(--tech-text-muted);
}

.tool-desc {
  font-size: 13px;
  color: var(--tech-text-muted);
  margin: 0 0 6px 0;
  line-height: 1.4;
}

.url-row {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--tech-primary-light);
}

.link-text {
  color: var(--tech-primary-light);
  text-decoration: none;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.link-text:hover {
  text-decoration: underline;
}

.item-actions {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
}

/* Upload Preview Box */
.upload-preview-block {
  display: flex;
  align-items: center;
  gap: 16px;
  width: 100%;
}

.icon-preview-box {
  width: 60px;
  height: 60px;
  border-radius: 12px;
  border: 2px dashed rgba(126, 174, 219, 0.22);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: rgba(25, 48, 79, 0.92);
  flex-shrink: 0;
}

.preview-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.preview-placeholder {
  font-size: 12px;
  color: var(--tech-text-muted);
}

.upload-controls {
  flex: 1;
}

@media (max-width: 800px) {
  .section-header,
  .tool-filter-bar {
    align-items: stretch;
    flex-direction: column;
  }

  .add-btn {
    align-self: flex-start;
  }

  .header-actions { align-items: stretch; flex-wrap: wrap; }

  .filter-controls {
    flex-wrap: wrap;
  }

  .category-filter,
  .tool-search {
    width: 100%;
  }

  .tool-manage-item {
    align-items: flex-start;
    flex-wrap: wrap;
  }

  .item-body {
    flex-basis: calc(100% - 76px);
  }

  .item-actions {
    width: 100%;
    justify-content: flex-end;
  }
}

@media (max-width: 520px) {
  .title {
    font-size: 22px;
  }

  .tool-filter-bar,
  .tool-manage-item {
    padding: 14px;
  }

  .filter-controls :deep(.n-button) {
    width: 100%;
  }

  .icon-wrapper {
    width: 48px;
    height: 48px;
  }

  .item-body {
    flex-basis: calc(100% - 68px);
  }

  .upload-preview-block {
    align-items: flex-start;
    flex-direction: column;
  }

  :deep(.tool-form .n-form-item) {
    grid-template-columns: 1fr !important;
  }

  :deep(.tool-form .n-form-item-label) {
    text-align: left;
  }
}
</style>
