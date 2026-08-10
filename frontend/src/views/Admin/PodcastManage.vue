<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useMessage } from 'naive-ui'
import { adminApi, formatImageUrl } from '../../api/backend'

interface PodcastItem {
  id: string
  title: string
  description: string
  audioUrl: string
  createdAt: string
  sortOrder: number
}

const message = useMessage()
const podcasts = ref<PodcastItem[]>([])
const loading = ref(false)
const saving = ref(false)
const uploading = ref(false)
const uploadProgress = ref(0)
const newTitle = ref('')
const newDescription = ref('')
const selectedFile = ref<File | null>(null)
const draggingId = ref<string | null>(null)
const dragOverId = ref<string | null>(null)
const selectedFileName = computed(() => selectedFile.value?.name || '选择 MP3 文件')

async function loadPodcasts() {
  loading.value = true
  try {
    const { data } = await adminApi.listPodcasts()
    podcasts.value = Array.isArray(data) ? data : []
  } catch (err: any) {
    podcasts.value = []
    message.error(err?.response?.data?.error || '播客列表加载失败')
  } finally {
    loading.value = false
  }
}

function chooseFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0] || null
  input.value = ''
  if (!file) return
  if (!file.name.toLowerCase().endsWith('.mp3')) {
    message.warning('请选择 MP3 格式的音频文件')
    return
  }
  selectedFile.value = file
}

async function persist(items = podcasts.value) {
  const payload = items.map((item, index) => ({ ...item, sortOrder: index }))
  const { data } = await adminApi.updatePodcasts(payload)
  podcasts.value = Array.isArray(data) ? data : []
}

async function publishPodcast() {
  if (!newTitle.value.trim()) {
    message.warning('请填写播客标题')
    return
  }
  if (!selectedFile.value) {
    message.warning('请选择要上传的 MP3 文件')
    return
  }

  uploading.value = true
  uploadProgress.value = 0
  try {
    const { data } = await adminApi.uploadAudio(selectedFile.value, (value) => { uploadProgress.value = value })
    const next: PodcastItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      title: newTitle.value.trim(),
      description: newDescription.value.trim(),
      audioUrl: data.url,
      createdAt: new Date().toISOString(),
      sortOrder: 0,
    }
    await persist([next, ...podcasts.value])
    newTitle.value = ''
    newDescription.value = ''
    selectedFile.value = null
    message.success('播客节目已上传并发布')
  } catch (err: any) {
    message.error(err?.response?.data?.error || '播客上传失败')
  } finally {
    uploading.value = false
    uploadProgress.value = 0
  }
}

async function saveChanges() {
  if (podcasts.value.some((item) => !item.title.trim())) {
    message.warning('节目标题不能为空')
    return
  }
  saving.value = true
  try {
    await persist()
    message.success('播客内容已保存')
  } catch (err: any) {
    message.error(err?.response?.data?.error || '保存失败')
  } finally {
    saving.value = false
  }
}

function startDrag(event: DragEvent, id: string) {
  draggingId.value = id
  dragOverId.value = id
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', id)
  }
}

function dragInto(targetId: string) {
  if (!draggingId.value || draggingId.value === targetId) return
  const from = podcasts.value.findIndex((item) => item.id === draggingId.value)
  const target = podcasts.value.findIndex((item) => item.id === targetId)
  if (from < 0 || target < 0) return
  const next = [...podcasts.value]
  const [dragged] = next.splice(from, 1)
  next.splice(target, 0, dragged)
  podcasts.value = next.map((item, index) => ({ ...item, sortOrder: index }))
  dragOverId.value = targetId
}

function finishDrag() {
  draggingId.value = null
  dragOverId.value = null
}

function removeItem(index: number) {
  podcasts.value.splice(index, 1)
}

onMounted(loadPodcasts)
</script>

<template>
  <div class="podcast-manage">
    <div class="panel-heading">
      <div>
        <h2>北辰AI播客管理</h2>
        <p>上传 MP3 音频并编辑节目标题与简介，发布后将在前台播客页面展示。</p>
      </div>
    </div>

    <section class="publish-panel">
      <div class="section-heading">
        <div>
          <strong>发布新节目</strong>
          <p>仅支持 MP3，单个文件不超过 200MB。</p>
        </div>
        <span class="step-mark">NEW EPISODE</span>
      </div>

      <div class="publish-form">
        <div class="field-group">
          <label>节目标题</label>
          <n-input v-model:value="newTitle" maxlength="100" show-count placeholder="请输入播客标题" />
        </div>
        <div class="field-group full-width">
          <label>节目简介</label>
          <n-input v-model:value="newDescription" type="textarea" :rows="4" maxlength="1000" show-count placeholder="介绍本期主题、嘉宾或主要内容" />
        </div>
        <div class="audio-upload-row full-width">
          <label class="file-picker" :class="{ selected: selectedFile }">
            <input type="file" accept="audio/mpeg,.mp3" hidden :disabled="uploading" @change="chooseFile" />
            <span class="file-icon">♪</span>
            <span class="file-copy">
              <strong>{{ selectedFileName }}</strong>
              <small>{{ selectedFile ? '点击可重新选择文件' : '点击选择本地音频' }}</small>
            </span>
          </label>
          <n-button type="primary" size="large" :loading="uploading" @click="publishPodcast">
            {{ uploading && uploadProgress ? `上传中 ${uploadProgress}%` : '上传并发布' }}
          </n-button>
        </div>
        <n-progress v-if="uploading" class="upload-progress" type="line" :percentage="uploadProgress" :show-indicator="false" />
      </div>
    </section>

    <section class="episodes-panel">
      <div class="section-heading list-heading">
        <div>
          <strong>已发布节目</strong>
          <p>共 {{ podcasts.length }} 期，拖拽左侧手柄调整顺序，修改后统一保存。</p>
        </div>
        <n-button type="primary" :loading="saving" :disabled="!podcasts.length" @click="saveChanges">保存修改</n-button>
      </div>

      <n-spin :show="loading">
        <n-empty v-if="!loading && !podcasts.length" description="尚未发布播客节目" class="empty-list" />
        <div v-else class="episode-admin-list">
          <article
            v-for="(item, index) in podcasts"
            :key="item.id"
            class="episode-admin-row"
            :class="{ dragging: draggingId === item.id, 'drag-over': dragOverId === item.id }"
            @dragenter.prevent="dragInto(item.id)"
            @dragover.prevent
            @drop.prevent="finishDrag"
          >
            <button
              class="drag-handle"
              type="button"
              draggable="true"
              :aria-label="`拖拽调整第 ${index + 1} 期节目顺序`"
              title="按住拖拽调整顺序"
              @click.stop
              @dragstart="startDrag($event, item.id)"
              @dragend="finishDrag"
            >
              <span class="grip" aria-hidden="true">⠿</span>
              <span>{{ String(index + 1).padStart(2, '0') }}</span>
            </button>
            <div class="episode-editor">
              <n-input v-model:value="item.title" maxlength="100" placeholder="节目标题" class="title-input" />
              <n-input v-model:value="item.description" type="textarea" autosize maxlength="1000" placeholder="节目简介（可选）" />
              <audio :src="formatImageUrl(item.audioUrl)" controls preload="metadata">您的浏览器不支持音频播放。</audio>
            </div>
            <div class="row-actions">
              <n-popconfirm positive-text="删除" negative-text="取消" @positive-click="removeItem(index)">
                <template #trigger><n-button size="small" type="error" secondary>删除</n-button></template>
                删除后需点击“保存修改”才会从前台移除。
              </n-popconfirm>
            </div>
          </article>
        </div>
      </n-spin>
    </section>
  </div>
</template>

<style scoped>
.podcast-manage { color: var(--tech-text-primary); }
.panel-heading { margin-bottom: 22px; }
.panel-heading h2 { margin: 0 0 7px; font-size: 24px; }
.panel-heading p, .section-heading p { margin: 0; color: var(--tech-text-muted); font-size: 13px; line-height: 1.6; }
.publish-panel, .episodes-panel { padding: 22px; background: var(--tech-surface); border: 1px solid rgba(126, 174, 219, .2); border-radius: 8px; }
.episodes-panel { margin-top: 20px; }
.section-heading { display: flex; align-items: center; justify-content: space-between; gap: 20px; margin-bottom: 20px; }
.section-heading strong { display: block; margin-bottom: 5px; font-size: 17px; }
.step-mark { color: #67d9ff; font-family: 'Fira Code', monospace; font-size: 11px; font-weight: 700; }
.publish-form { display: grid; grid-template-columns: 1fr; gap: 17px; }
.field-group { display: flex; flex-direction: column; gap: 7px; }
.field-group label { color: var(--tech-text-secondary); font-size: 13px; font-weight: 650; }
.full-width { grid-column: 1 / -1; }
.audio-upload-row { display: flex; align-items: stretch; gap: 12px; }
.file-picker { display: flex; align-items: center; flex: 1; min-width: 0; min-height: 62px; padding: 10px 14px; border: 1px dashed rgba(113, 189, 255, .36); border-radius: 7px; background: rgba(66, 165, 255, .05); cursor: pointer; box-sizing: border-box; }
.file-picker:hover, .file-picker.selected { border-color: #42a5ff; background: rgba(66, 165, 255, .09); }
.file-icon { display: grid; place-items: center; flex: 0 0 38px; height: 38px; margin-right: 11px; color: #eaf8ff; background: linear-gradient(135deg, #2578dc, #2fb6df); border-radius: 6px; font-size: 22px; }
.file-copy { min-width: 0; }
.file-copy strong, .file-copy small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.file-copy strong { color: var(--tech-text-primary); font-size: 13px; }
.file-copy small { margin-top: 4px; color: var(--tech-text-muted); font-size: 11px; }
.upload-progress { grid-column: 1 / -1; }
.episode-admin-list { border-top: 1px solid rgba(126, 174, 219, .17); }
.episode-admin-row { display: grid; grid-template-columns: 42px minmax(0, 1fr) auto; gap: 14px; padding: 18px 0; border-bottom: 1px solid rgba(126, 174, 219, .17); }
.drag-handle { display: flex; align-items: center; flex-direction: column; gap: 3px; align-self: start; padding: 5px 3px; color: #55baff; background: transparent; border: 0; border-radius: 6px; cursor: grab; font-family: 'Fira Code', monospace; font-size: 12px; font-weight: 700; }
.drag-handle:hover { color: #65ead5; background: rgba(92, 235, 212, .08); }
.drag-handle:active { cursor: grabbing; }
.grip { font-family: sans-serif; font-size: 20px; line-height: .8; }
.episode-admin-row.dragging { opacity: .45; }
.episode-admin-row.drag-over { border-color: rgba(92, 235, 212, .65); background: rgba(92, 235, 212, .04); }
.episode-editor { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
.episode-editor audio { width: 100%; height: 38px; color-scheme: dark; }
.title-input { font-weight: 700; }
.row-actions { display: flex; align-items: flex-start; gap: 7px; }
.empty-list { padding: 64px 0; }
@media (max-width: 760px) {
  .publish-panel, .episodes-panel { padding: 16px; }
  .audio-upload-row { align-items: stretch; flex-direction: column; }
  .episode-admin-row { grid-template-columns: 32px minmax(0, 1fr); }
  .row-actions { grid-column: 2; flex-wrap: wrap; }
  .list-heading { align-items: stretch; flex-direction: column; }
}
</style>
