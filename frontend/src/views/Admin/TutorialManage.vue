<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { adminApi } from '../../api/backend'
import type { Tag, Tutorial } from '../../api/types'
import { useMessage } from 'naive-ui'

const BASE_URL = import.meta.env.VITE_BACKEND_URL || ''
const message = useMessage()

// ─── Template refs for file inputs ────────────────────────────
const createImageInput = ref<HTMLInputElement | null>(null)
const createVideoInput = ref<HTMLInputElement | null>(null)

// ─── State ─────────────────────────────────────────────────────
const tutorials = ref<Tutorial[]>([])
const tags = ref<Tag[]>([])
const loading = ref(false)

const draggingTutorialId = ref<string | null>(null)
const dragOverTutorialId = ref<string | null>(null)
const orderDirty = ref(false)
const orderSaving = ref(false)

// Combined Create/Edit form
const formModalVisible = ref(false)
const isEdit = ref(false)
const activeTutorialId = ref('')
const formSubmitLoading = ref(false)
const formError = ref('')

const form = ref({
  title: '',
  description: '',
  content: '',
  duration: 5,
  difficulty: 'L1',
  toolName: '',
  status: 'draft', // draft / published
  tagIds: [] as string[],
  imageUrl: '',
  videoUrl: '',
})

// Upload progress states
const imageUploading = ref(false)
const imageProgress = ref(0)
const videoUploading = ref(false)
const videoProgress = ref(0)

// Filters & Pagination
const sceneFilter = ref('全部')
const roleFilter = ref('全部')
const currentPage = ref(1)
const pageSize = 7

const roleCategories = ['市场营销', '产品经理', '程序员', 'HR & 行政', '内容运营', '其它']
const sceneCategories = ['办公应用', '创意设计', '影音制作', '数据分析', '客服与支持', '其它']

// ─── Computed mappings ─────────────────────────────────────────
const tagMap = computed(() => {
  const map: Record<string, string> = {}
  tags.value.forEach(t => { map[t.id] = t.name })
  return map
})



// Dropdown options
const sceneOptions = computed(() => {
  return [
    { label: '全部', value: '全部' },
    ...sceneCategories.map(name => ({ label: name, value: name }))
  ]
})

const roleOptions = computed(() => {
  return [
    { label: '全部', value: '全部' },
    ...roleCategories.map(name => ({ label: name, value: name }))
  ]
})

// Data loading
async function loadTutorials() {
  loading.value = true
  try {
    const { data } = await adminApi.listTutorials()
    tutorials.value = data || []
    orderDirty.value = false
  } catch {
    tutorials.value = []
  }
  loading.value = false
}

async function loadTags() {
  try {
    const { data } = await adminApi.listTags()
    tags.value = data || []
  } catch {
    tags.value = []
  }
}

// ─── Filter & Search Logic ─────────────────────────────────────
const filteredTutorials = computed(() => {
  return tutorials.value.filter(t => {
    const tTagNames = t.tags?.map(tt => tagMap.value[tt.tagId]) || []
    
    const matchesScene = sceneFilter.value === '全部' || tTagNames.includes(sceneFilter.value)
    const matchesRole = roleFilter.value === '全部' || tTagNames.includes(roleFilter.value)
    
    return matchesScene && matchesRole
  })
})

const paginatedTutorials = computed(() => {
  const start = (currentPage.value - 1) * pageSize
  return filteredTutorials.value.slice(start, start + pageSize)
})

const totalPages = computed(() => {
  return Math.ceil(filteredTutorials.value.length / pageSize)
})

function handleReset() {
  sceneFilter.value = '全部'
  roleFilter.value = '全部'
  currentPage.value = 1
}

// ─── Modal Openers ─────────────────────────────────────────────
function openCreate() {
  isEdit.value = false
  formError.value = ''
  form.value = {
    title: '',
    description: '',
    content: '',
    duration: 5,
    difficulty: 'L1',
    toolName: '',
    status: 'draft',
    tagIds: [],
    imageUrl: '',
    videoUrl: '',
  }
  formModalVisible.value = true
}

function openEdit(tutorial: Tutorial) {
  isEdit.value = true
  formError.value = ''
  activeTutorialId.value = tutorial.id
  form.value = {
    title: tutorial.title,
    description: tutorial.description || '',
    content: (tutorial as any).content || '',
    duration: tutorial.duration,
    difficulty: tutorial.difficulty,
    toolName: tutorial.toolName || '',
    status: tutorial.status || 'draft',
    tagIds: tutorial.tags?.map(tt => tt.tagId) || [],
    imageUrl: tutorial.imageUrl || '',
    videoUrl: tutorial.videoUrl || '',
  }
  formModalVisible.value = true
}

// ─── Submit Form ───────────────────────────────────────────────
async function handleSubmit() {
  if (!form.value.title.trim()) {
    formError.value = '标题为必填项'
    return
  }
  formSubmitLoading.value = true
  formError.value = ''
  try {
    if (isEdit.value) {
      await adminApi.updateTutorial(activeTutorialId.value, {
        title: form.value.title,
        description: form.value.description,
        content: form.value.content || undefined,
        duration: form.value.duration,
        difficulty: form.value.difficulty,
        status: form.value.status,
        toolName: form.value.toolName,
        imageUrl: form.value.imageUrl || undefined,
        videoUrl: form.value.videoUrl || undefined,
        tagIds: form.value.tagIds,
      })
      message.success('案例更新成功')
    } else {
      await adminApi.createTutorial({
        title: form.value.title,
        description: form.value.description,
        content: form.value.content || undefined,
        duration: form.value.duration,
        difficulty: form.value.difficulty,
        status: form.value.status,
        toolName: form.value.toolName,
        imageUrl: form.value.imageUrl || undefined,
        videoUrl: form.value.videoUrl || undefined,
        tagIds: form.value.tagIds,
      })
      message.success('案例创建成功')
    }
    formModalVisible.value = false
    await loadTutorials()
  } catch (err: any) {
    formError.value = err.response?.data?.error || '操作失败'
  }
  formSubmitLoading.value = false
}

// ─── Delete ────────────────────────────────────────────────────
async function handleDelete(id: string) {
  try {
    await adminApi.deleteTutorial(id)
    message.success('案例已删除')
    await loadTutorials()
  } catch {
    message.error('删除案例失败')
  }
}

// ─── Tag Selection Helper ──────────────────────────────────────
function toggleTag(id: string) {
  const idx = form.value.tagIds.indexOf(id)
  if (idx > -1) {
    form.value.tagIds.splice(idx, 1)
  } else {
    form.value.tagIds.push(id)
  }
}

// ─── File Upload Helpers ───────────────────────────────────────
async function uploadFile(
  file: File,
  uploadFn: (f: File, cb?: (pct: number) => void) => Promise<any>,
  setUrl: (url: string) => void,
  setUploading: (v: boolean) => void,
  setProgress: (v: number) => void,
) {
  setUploading(true)
  setProgress(0)
  try {
    const { data } = await uploadFn(file, (pct) => setProgress(pct))
    setUrl(BASE_URL + data.url)
  } catch (err: any) {
    message.error('上传失败')
  }
  setUploading(false)
}

function onFileSelect(event: Event, handler: (file: File) => void) {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (file) handler(file)
  target.value = ''
}

const mdFileInput = ref<HTMLInputElement | null>(null)

function handleMdFileUpload(event: Event) {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (!file) return

  const reader = new FileReader()
  reader.onload = (e) => {
    const text = e.target?.result as string
    if (!text) return

    const titleMatch = text.match(/^#\s+(.+)$/m)
    const extractedTitle = titleMatch ? titleMatch[1].trim() : file.name.replace(/\.md$/i, '')

    const paragraphs = text.split(/\n\s*\n/).filter((p) => !p.trim().startsWith('#'))
    const extractedDesc =
      paragraphs.length > 0 ? paragraphs[0].replace(/[\#\*\_`]/g, '').trim().slice(0, 150) : ''

    openCreate()
    form.value.title = extractedTitle
    form.value.content = text
    if (extractedDesc) {
      form.value.description = extractedDesc
    }
    message.success(`已成功解析 Markdown 文档: ${file.name}`)
  }
  reader.readAsText(file)
  target.value = ''
}

// ─── CSV Export Function ───────────────────────────────────────
function handleExport() {
  const headers = ['案例名称', '场景类别', '岗位适配', '发布日期', '状态']
  const rows = filteredTutorials.value.map(t => {
    const tTagNames = t.tags?.map(tt => tagMap.value[tt.tagId]) || []
    const sceneTags = tTagNames.filter(name => sceneCategories.includes(name))
    const roleTags = tTagNames.filter(name => roleCategories.includes(name))
    const date = t.createdAt ? new Date(t.createdAt).toLocaleDateString() : '-'
    const statusLabel = t.status === 'published' ? '已发布' : '草稿'
    return [
      t.title,
      sceneTags.join(';'),
      roleTags.join(';'),
      date,
      statusLabel
    ]
  })
  
  // UTF-8 BOM prefix for Chinese character display in Excel
  const csvContent = "\uFEFF" + [headers.join(','), ...rows.map(e => e.join(','))].join('\n')
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  
  const link = document.createElement("a")
  link.setAttribute("href", url)
  link.setAttribute("download", `AI案例数据_${new Date().toISOString().split('T')[0]}.csv`)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}

// Helper to determine first scene category for table icons
function getSceneType(tagsList: any[]) {
  const tTagNames = tagsList?.map(tt => tagMap.value[tt.tagId]) || []
  if (tTagNames.includes('数据分析')) return 'analysis'
  if (tTagNames.includes('影音制作')) return 'media'
  return 'default'
}

function getSceneTags(t: Tutorial) {
  if (!t.tags) return []
  return t.tags
    .map(tt => tagMap.value[tt.tagId])
    .filter(name => name && sceneCategories.includes(name))
}

function getRoleTags(t: Tutorial) {
  if (!t.tags) return []
  return t.tags
    .map(tt => tagMap.value[tt.tagId])
    .filter(name => name && roleCategories.includes(name))
}

const canReorderTutorials = computed(() => sceneFilter.value === '全部' && roleFilter.value === '全部')

function startTutorialDrag(event: DragEvent, id: string) {
  if (!canReorderTutorials.value) {
    event.preventDefault()
    return
  }
  draggingTutorialId.value = id
  dragOverTutorialId.value = id
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', id)
  }
}

function dragTutorialInto(targetId: string) {
  if (!canReorderTutorials.value || !draggingTutorialId.value || draggingTutorialId.value === targetId) return
  const list = [...tutorials.value]
  const from = list.findIndex(t => t.id === draggingTutorialId.value)
  const target = list.findIndex(t => t.id === targetId)
  if (from < 0 || target < 0) return

  const [dragged] = list.splice(from, 1)
  list.splice(target, 0, dragged)
  tutorials.value = list.map((t, idx) => ({ ...t, sortOrder: idx }))
  orderDirty.value = true
  dragOverTutorialId.value = targetId
}

function finishTutorialDrag() {
  draggingTutorialId.value = null
  dragOverTutorialId.value = null
}

async function saveTutorialOrder() {
  orderSaving.value = true
  try {
    await adminApi.reorderTutorials(tutorials.value.map(t => t.id))
    orderDirty.value = false
    message.success('教程排序保存成功')
    await loadTutorials()
  } catch (err: any) {
    message.error(err.response?.data?.error || '教程排序保存失败')
  } finally {
    orderSaving.value = false
  }
}

onMounted(() => {
  loadTutorials()
  loadTags()
})
</script>

<template>
  <div class="cases-panel">
    <!-- Panel Header -->
    <div class="panel-header">
      <div class="header-left">
        <h2>AI 场景内容管理</h2>
      </div>
      <div class="header-right" style="display: flex; gap: 12px; align-items: center;">
        <n-button secondary size="large" :loading="orderSaving" :disabled="!orderDirty" @click="saveTutorialOrder">保存排序</n-button>
        <input
          ref="mdFileInput"
          type="file"
          accept=".md,.markdown,.txt"
          style="display: none"
          @change="handleMdFileUpload"
        />
        <n-button type="info" secondary size="large" @click="mdFileInput?.click()">
          <template #icon>📄</template>
          导入 .md 文件
        </n-button>
        <n-button type="primary" size="large" @click="openCreate" class="new-case-btn">
          <template #icon>
            <span class="plus-icon">⊕</span>
          </template>
          新建教程
        </n-button>
      </div>
    </div>

    <!-- Filter Card Toolbar -->
    <div class="filter-card">
      <div class="filter-group">
        <span class="filter-label">场景类别</span>
        <n-select
          v-model:value="sceneFilter"
          :options="sceneOptions"
          class="filter-select"
          @update:value="currentPage = 1"
        />
      </div>

      <div class="filter-group">
        <span class="filter-label">岗位适配</span>
        <n-select
          v-model:value="roleFilter"
          :options="roleOptions"
          class="filter-select"
          @update:value="currentPage = 1"
        />
      </div>

      <div class="filter-actions">
        <button class="reset-btn" @click="handleReset">重置</button>
        <button class="export-btn" @click="handleExport" :disabled="filteredTutorials.length === 0">
          导出数据
        </button>
      </div>
    </div>

    <!-- Table Container -->
    <div class="table-wrapper">
      <table class="cases-table">
        <thead>
          <tr>
            <th style="width: 6%">排序</th>
            <th style="width: 32%">案例名称</th>
            <th style="width: 15%">场景类别</th>
            <th style="width: 15%">岗位适配</th>
            <th style="width: 12%">发布日期</th>
            <th style="width: 12%">状态</th>
            <th style="width: 8%; text-align: right;">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="t in paginatedTutorials"
            :key="t.id"
            :class="{ dragging: draggingTutorialId === t.id, 'drag-over': dragOverTutorialId === t.id }"
            @dragenter.prevent="dragTutorialInto(t.id)"
            @dragover.prevent
            @drop.prevent="finishTutorialDrag"
          >
            <!-- 0. Drag Handle -->
            <td>
              <button
                class="row-drag-handle"
                type="button"
                :draggable="canReorderTutorials"
                :disabled="!canReorderTutorials"
                :aria-label="`拖拽调整 ${t.title} 的顺序`"
                title="按住拖拽调整顺序"
                @click.stop
                @dragstart="startTutorialDrag($event, t.id)"
                @dragend="finishTutorialDrag"
              >
                <span aria-hidden="true">⠿</span>
              </button>
            </td>
            <!-- 1. 案例名称 (Icon + Title + Desc) -->
            <td>
              <div class="case-name-cell">
                <div class="case-icon-box" :class="getSceneType(t.tags || [])">
                  <!-- Analysis Icon -->
                  <svg v-if="getSceneType(t.tags || []) === 'analysis'" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
                    <line x1="18" y1="20" x2="18" y2="10"/>
                    <line x1="12" y1="20" x2="12" y2="4"/>
                    <line x1="6" y1="20" x2="6" y2="14"/>
                  </svg>
                  <!-- Media Icon -->
                  <svg v-else-if="getSceneType(t.tags || []) === 'media'" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M23 7l-7 5 7 5V7z"/>
                    <rect x="1" y="5" width="15" height="14" rx="2" ry="2"/>
                  </svg>
                  <!-- Default Grid Icon -->
                  <svg v-else viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
                    <rect x="3" y="3" width="7" height="7" rx="1"/>
                    <rect x="14" y="3" width="7" height="7" rx="1"/>
                    <rect x="14" y="14" width="7" height="7" rx="1"/>
                    <rect x="3" y="14" width="7" height="7" rx="1"/>
                  </svg>
                </div>
                <div class="case-info">
                  <span class="case-title">{{ t.title }}</span>
                  <span class="case-desc" :title="t.description || ''">{{ t.description || '暂无描述' }}</span>
                </div>
              </div>
            </td>

            <!-- 2. 场景类别 -->
            <td>
              <div class="tags-container">
                <span 
                  v-for="name in getSceneTags(t)" 
                  :key="name"
                  class="tag-badge scene-badge"
                >
                  {{ name }}
                </span>
                <span v-if="getSceneTags(t).length === 0" class="empty-txt">-</span>
              </div>
            </td>

            <!-- 3. 岗位适配 -->
            <td>
              <div class="tags-container">
                <span 
                  v-for="name in getRoleTags(t)" 
                  :key="name"
                  class="tag-badge role-badge"
                >
                  {{ name }}
                </span>
                <span v-if="getRoleTags(t).length === 0" class="empty-txt">-</span>
              </div>
            </td>

            <!-- 4. 发布日期 -->
            <td>
              <span class="date-txt">
                {{ t.createdAt ? new Date(t.createdAt).toISOString().split('T')[0] : '2023-10-25' }}
              </span>
            </td>

            <!-- 5. 状态 -->
            <td>
              <span class="status-badge" :class="t.status === 'published' ? 'published' : 'draft'">
                <span class="status-dot"></span>
                {{ t.status === 'published' ? '已发布' : '草稿' }}
              </span>
            </td>

            <!-- 6. 操作 (Edit & Delete) -->
            <td>
              <div class="action-cell">
                <button class="action-btn edit-btn" @click="openEdit(t)" title="编辑案例">
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5">
                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                    <path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                  </svg>
                </button>
                <n-popconfirm @positive-click="handleDelete(t.id)">
                  <template #trigger>
                    <button class="action-btn delete-btn" title="删除案例">
                      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5">
                        <polyline points="3 6 5 6 21 6"/>
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                      </svg>
                    </button>
                  </template>
                  确认删除该案例吗？
                </n-popconfirm>
              </div>
            </td>
          </tr>
          
          <tr v-if="paginatedTutorials.length === 0">
            <td colspan="6" class="table-empty">
              没有找到匹配的案例。
            </td>
          </tr>
        </tbody>
      </table>

      <!-- Table Footer / Pagination -->
      <div class="table-footer">
        <span class="footer-count">共 {{ filteredTutorials.length }} 个案例</span>
        <div class="footer-pagination">
          <n-pagination
            v-model:page="currentPage"
            :page-count="totalPages"
            size="medium"
          />
        </div>
      </div>
    </div>

    <!-- Create/Edit Modal -->
    <n-modal
      v-model:show="formModalVisible"
      preset="card"
      :title="isEdit ? '编辑案例' : '新建案例'"
      class="form-modal"
      :style="{ width: '800px', maxWidth: 'calc(100vw - 24px)', maxHeight: 'calc(100vh - 24px)' }"
    >
      <n-alert v-if="formError" type="error" closable @close="formError = ''" style="margin-bottom: 16px">
        {{ formError }}
      </n-alert>

      <n-grid cols="1 m:2" :x-gap="16" :y-gap="16" responsive="screen">
        <!-- 1. Title -->
        <n-grid-item>
          <div class="form-item">
            <label>案例标题 *</label>
            <n-input v-model:value="form.title" placeholder="请输入案例标题..." size="large" />
          </div>
        </n-grid-item>

        <!-- 2. Tool Name -->
        <n-grid-item>
          <div class="form-item">
            <label>推荐使用工具</label>
            <n-input v-model:value="form.toolName" placeholder="如：ChatGPT, Midjourney..." size="large" />
          </div>
        </n-grid-item>

        <!-- 3. Description -->
        <n-grid-item :span="2">
          <div class="form-item">
            <label>案例一句话描述</label>
            <n-input 
              v-model:value="form.description" 
              type="textarea" 
              :rows="2" 
              placeholder="请输入案例大纲简述..." 
              size="large" 
            />
          </div>
        </n-grid-item>

        <!-- 4. Duration & Difficulty -->
        <n-grid-item>
          <div class="form-row">
            <div class="form-item flex-1">
              <label>预计学时 (分钟)</label>
              <n-input-number v-model:value="form.duration" :min="1" :max="180" size="large" style="width: 100%;" />
            </div>
            <div class="form-item flex-1">
              <label>难度等级</label>
              <n-select
                v-model:value="form.difficulty"
                size="large"
                :options="[
                  { label: '入门 L1', value: 'L1' },
                  { label: '进阶 L2', value: 'L2' },
                  { label: '高级 L3', value: 'L3' },
                ]"
              />
            </div>
          </div>
        </n-grid-item>

        <!-- 5. Status -->
        <n-grid-item>
          <div class="form-item">
            <label>发布状态</label>
            <n-select
              v-model:value="form.status"
              size="large"
              :options="[
                { label: '草稿 (Draft)', value: 'draft' },
                { label: '已发布 (Published)', value: 'published' }
              ]"
            />
          </div>
        </n-grid-item>
      </n-grid>

      <!-- Tags Manager -->
      <div class="form-item" style="margin-top: 16px;">
        <label>选择绑定标签 (多选)</label>
        
        <div class="tags-group-wrapper">
          <!-- Scene tags -->
          <div class="tag-group-box">
            <span class="group-label">场景类别:</span>
            <div class="tag-chips">
              <span 
                v-for="t in tags.filter(t => t.type === 'scene')" 
                :key="t.id"
                class="tag-chip"
                :class="{ active: form.tagIds.includes(t.id) }"
                @click="toggleTag(t.id)"
              >
                {{ t.name }}
              </span>
            </div>
          </div>

          <!-- Role tags -->
          <div class="tag-group-box">
            <span class="group-label">岗位适配:</span>
            <div class="tag-chips">
              <span 
                v-for="t in tags.filter(t => t.type === 'role')" 
                :key="t.id"
                class="tag-chip"
                :class="{ active: form.tagIds.includes(t.id) }"
                @click="toggleTag(t.id)"
              >
                {{ t.name }}
              </span>
            </div>
          </div>
        </div>
      </div>

      <!-- Content text -->
      <div class="form-item" style="margin-top: 16px;">
        <label>案例详细图文内容 (支持换行 / 核心操作步骤)</label>
        <n-input
          v-model:value="form.content"
          type="textarea"
          :rows="5"
          placeholder="请输入详细的图文操作指南内容..."
          size="large"
        />
      </div>

      <!-- Media uploading -->
      <div class="media-upload-section">
        <!-- Image Upload -->
        <div class="upload-item">
          <label>教程封面图上传</label>
          <div class="upload-controls">
            <input
              ref="createImageInput"
              type="file"
              accept="image/*"
              hidden
              @change="onFileSelect($event, (f) => uploadFile(f, adminApi.uploadImage, (url) => form.imageUrl = url, (v) => imageUploading = v, (v) => imageProgress = v))"
            />
            <n-button secondary @click="createImageInput?.click()">选择教程封面</n-button>
            <n-progress v-if="imageUploading" type="line" :percentage="imageProgress" style="width: 120px" />
            <n-image v-if="form.imageUrl" :src="form.imageUrl" width="80" height="56" object-fit="cover" class="preview-img" />
          </div>
        </div>

        <!-- Video Upload -->
        <div class="upload-item">
          <label>配套视频上传</label>
          <div class="upload-controls">
            <input
              ref="createVideoInput"
              type="file"
              accept="video/*"
              hidden
              @change="onFileSelect($event, (f) => uploadFile(f, adminApi.uploadVideo, (url) => form.videoUrl = url, (v) => videoUploading = v, (v) => videoProgress = v))"
            />
            <n-button secondary @click="createVideoInput?.click()">选择视频</n-button>
            <n-progress v-if="videoUploading" type="line" :percentage="videoProgress" style="width: 120px" />
            <div v-if="form.videoUrl" class="video-preview-badge">已完成上传</div>
          </div>
        </div>
      </div>

      <!-- Action buttons -->
      <template #action>
        <div class="modal-footer">
          <n-button size="large" @click="formModalVisible = false" class="cancel-btn">取消</n-button>
          <n-button type="primary" size="large" :loading="formSubmitLoading" @click="handleSubmit" class="save-btn">
            提交并保存
          </n-button>
        </div>
      </template>
    </n-modal>
  </div>
</template>

<style scoped>
.tutorial-manage-panel {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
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

.new-case-btn {
  border-radius: 12px;
  padding-left: 20px;
  padding-right: 20px;
  font-weight: 700;
  background: linear-gradient(135deg, #2563eb 0%, #38bdf8 100%) !important;
  color: #ffffff !important;
}

.plus-icon {
  font-size: 16px;
  margin-right: 4px;
  font-weight: 700;
}

/* Filter Card */
.filter-card {
  background: var(--tech-surface);
  border: 1px solid rgba(126, 174, 219, 0.20);
  border-radius: 20px;
  padding: 20px 24px;
  display: flex;
  gap: 24px;
  align-items: center;
  box-shadow: 0 2px 12px rgba(15, 23, 42, 0.03);
}

.filter-group {
  display: flex;
  align-items: center;
  gap: 12px;
}

.filter-label {
  font-size: 14px;
  font-weight: 700;
  color: var(--tech-text-secondary);
  white-space: nowrap;
}

.filter-select {
  width: 200px;
}

:deep(.n-select .n-base-selection) {
  border-radius: 10px;
}

.filter-actions {
  margin-left: auto;
  display: flex;
  gap: 12px;
}

.reset-btn {
  background: var(--tech-surface);
  border: 1.5px solid rgba(126, 174, 219, 0.22);
  color: var(--tech-primary-light);
  padding: 8px 20px;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s;
}

.reset-btn:hover {
  background: rgba(37, 99, 235, 0.06);
  border-color: var(--tech-primary-light);
}

.export-btn {
  background: rgba(25, 48, 79, 0.92);
  border: none;
  color: var(--tech-text-muted);
  padding: 8px 20px;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 700;
  cursor: not-allowed;
  transition: all 0.2s;
}

.export-btn:not(:disabled) {
  background: rgba(37, 99, 235, 0.06);
  color: var(--tech-primary-light);
  cursor: pointer;
}

.export-btn:not(:disabled):hover {
  background: rgba(37, 99, 235, 0.12);
}

/* Custom Table styling */
.table-wrapper {
  background: var(--tech-surface);
  border: 1px solid rgba(126, 174, 219, 0.20);
  border-radius: 20px;
  box-shadow: 0 2px 12px rgba(15, 23, 42, 0.03);
  overflow: hidden;
}

.cases-table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  text-align: left;
}

.cases-table th {
  background: rgba(25, 48, 79, 0.92);
  font-size: 13px;
  font-weight: 700;
  color: var(--tech-text-primary);
  padding: 16px 24px;
  border-bottom: 1.5px solid rgba(126, 174, 219, 0.20);
}

.cases-table td {
  padding: 18px 24px;
  border-bottom: 1px solid rgba(126, 174, 219, 0.18);
  vertical-align: middle;
  overflow: hidden;
}

.cases-table tr:hover td {
  background: rgba(37, 99, 235, 0.04);
}

/* Case Name Cell */
.case-name-cell {
  display: flex;
  align-items: center;
  gap: 16px;
  min-width: 0;
}

.case-icon-box {
  width: 42px;
  height: 42px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  background: linear-gradient(135deg, #2563eb 0%, #38bdf8 100%);
  color: #ffffff;
}

.case-info {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.case-title {
  font-size: 14px;
  font-weight: 700;
  color: var(--tech-text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.case-desc {
  font-size: 12px;
  color: var(--tech-text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Badges styling */
.tags-container {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.tag-badge {
  display: inline-block;
  max-width: 100%;
  padding: 4px 10px;
  overflow: hidden;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.scene-badge {
  background: rgba(37, 99, 235, 0.06);
  color: var(--tech-primary-light);
}

.role-badge {
  background: rgba(239, 68, 68, 0.08);
  color: #ef4444;
}

.empty-txt {
  color: var(--tech-text-muted);
  font-size: 14px;
}

.date-txt {
  font-size: 13px;
  color: var(--tech-text-muted);
  font-weight: 600;
  white-space: nowrap;
}

/* Status dots */
.status-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 20px;
  font-size: 12px;
  font-weight: 700;
  white-space: nowrap;
}

.status-badge.published {
  background: rgba(37, 99, 235, 0.08);
  color: var(--tech-primary-light);
}

.status-badge.draft {
  background: rgba(148, 163, 184, 0.1);
  color: var(--tech-text-muted);
}

.status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.published .status-dot {
  background: #2563eb;
}

.draft .status-dot {
  background: #94a3b8;
}

/* Actions Cell */
.action-cell {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  white-space: nowrap;
}

.action-btn {
  background: none;
  border: none;
  cursor: pointer;
  padding: 6px;
  border-radius: 8px;
  color: var(--tech-text-muted);
  transition: all 0.2s;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.action-btn:hover {
  background: rgba(37, 99, 235, 0.06);
}

.edit-btn:hover {
  color: var(--tech-primary-light);
}

.delete-btn:hover {
  color: #ef4444;
}

.table-empty {
  text-align: center;
  padding: 48px;
  color: var(--tech-text-muted);
  font-size: 14px;
}

/* Table Footer / Pagination */
.table-footer {
  padding: 16px 24px;
  border-top: 1.5px solid rgba(126, 174, 219, 0.20);
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.footer-count {
  font-size: 13px;
  font-weight: 700;
  color: var(--tech-text-muted);
}

/* Form Modal styling */
.form-modal {
  border-radius: 20px;
  overflow: hidden;
}

.form-item {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.form-item label {
  font-size: 13px;
  font-weight: 700;
  color: var(--tech-text-secondary);
}

.form-row {
  display: flex;
  gap: 16px;
}

.flex-1 {
  flex: 1;
}

/* Tags group selector in form */
.tags-group-wrapper {
  background: var(--tech-bg-light);
  border: 1px solid rgba(126, 174, 219, 0.20);
  border-radius: 12px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.tag-group-box {
  display: flex;
  align-items: center;
  gap: 12px;
}

.group-label {
  font-size: 12px;
  font-weight: 700;
  color: var(--tech-text-muted);
  width: 70px;
  flex-shrink: 0;
}

.tag-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.tag-chip {
  padding: 6px 14px;
  background: var(--tech-surface);
  border: 1.5px solid rgba(126, 174, 219, 0.22);
  border-radius: 20px;
  font-size: 12px;
  font-weight: 700;
  color: var(--tech-text-muted);
  cursor: pointer;
  transition: all 0.2s;
}

.tag-chip:hover {
  border-color: #00f2fe;
  color: #00f2fe;
  background: rgba(0, 242, 254, 0.08);
}

.tag-chip.active {
  background: rgba(37, 99, 235, 0.1);
  border-color: var(--tech-primary-light);
  color: var(--tech-primary-light);
}

/* Media upload */
.media-upload-section {
  margin-top: 16px;
  border-top: 1px dashed rgba(126, 174, 219, 0.20);
  padding-top: 16px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
}

.upload-item {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.upload-item label {
  font-size: 13px;
  font-weight: 700;
  color: var(--tech-text-secondary);
}

.upload-controls {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.preview-img {
  border-radius: 8px;
  border: 1px solid rgba(126, 174, 219, 0.20);
  object-fit: cover;
}

.video-preview-badge {
  background: rgba(37, 99, 235, 0.08);
  color: var(--tech-primary-light);
  font-size: 12px;
  font-weight: 700;
  padding: 6px 12px;
  border-radius: 20px;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  width: 100%;
}

.cancel-btn {
  border-radius: 10px;
}

.save-btn {
  border-radius: 10px;
  font-weight: 700;
  background: linear-gradient(135deg, #2563eb 0%, #38bdf8 100%) !important;
  color: #ffffff !important;
}

:deep(.n-input), :deep(.n-input-number), :deep(.n-select) {
  border-radius: 10px;
}

@media (max-width: 900px) {
  .panel-header {
    align-items: stretch;
    flex-direction: column;
    gap: 16px;
  }

  .panel-header .header-right {
    flex-wrap: wrap;
  }

  .filter-card {
    align-items: stretch;
    flex-wrap: wrap;
    gap: 16px;
    padding: 18px;
  }

  .filter-group {
    flex: 1 1 240px;
  }

  .filter-select {
    width: 100%;
  }

  .filter-actions {
    width: 100%;
    margin-left: 0;
  }

  .table-wrapper {
    overflow-x: auto;
  }

  .cases-table {
    min-width: 900px;
  }
}

@media (max-width: 600px) {
  .panel-header h2 {
    font-size: 23px;
  }

  .panel-header .header-right > * {
    flex: 1 1 auto;
  }

  .filter-group {
    align-items: stretch;
    flex-direction: column;
    gap: 7px;
  }

  .filter-actions > * {
    flex: 1;
  }

  .table-footer {
    align-items: flex-start;
    flex-direction: column;
    gap: 12px;
  }

  .form-row,
  .tag-group-box {
    align-items: stretch;
    flex-direction: column;
  }

  .group-label {
    width: auto;
  }

  .media-upload-section {
    grid-template-columns: 1fr;
  }

  .modal-footer > * {
    flex: 1;
  }
}

/* Drag and Drop Reordering */
.cases-table tr.dragging {
  opacity: 0.45;
  background: rgba(37, 99, 235, 0.04);
}
.cases-table tr.drag-over {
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
