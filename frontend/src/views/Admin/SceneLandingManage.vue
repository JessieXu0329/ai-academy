<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useMessage } from 'naive-ui'
import { adminApi, formatImageUrl } from '../../api/backend'
import TutorialManage from './TutorialManage.vue'

interface SceneImage {
  id: string
  title: string
  url: string
  sortOrder: number
}

const message = useMessage()
const images = ref<SceneImage[]>([])
const loading = ref(false)
const uploading = ref(false)
const saving = ref(false)

async function loadImages() {
  loading.value = true
  try {
    const { data } = await adminApi.listSceneGallery()
    images.value = Array.isArray(data) ? data : []
  } catch {
    images.value = []
    message.error('场景图片加载失败')
  } finally {
    loading.value = false
  }
}

async function uploadImages(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files || [])
  input.value = ''
  if (!files.length) return
  uploading.value = true
  try {
    const { data } = await adminApi.uploadImages(files)
    const urls = Array.isArray(data?.urls) ? data.urls : []
    const stamp = Date.now()
    images.value.push(...urls.map((url: string, index: number) => ({
      id: `${stamp}-${index}`,
      title: files[index]?.name.replace(/\.[^.]+$/, '') || '',
      url,
      sortOrder: images.value.length + index,
    })))
    message.success(`已上传 ${urls.length} 张图片，请保存发布`)
  } catch (err: any) {
    message.error(err?.response?.data?.error || '图片上传失败')
  } finally {
    uploading.value = false
  }
}

function moveImage(index: number, offset: number) {
  const target = index + offset
  if (target < 0 || target >= images.value.length) return
  const next = [...images.value]
  ;[next[index], next[target]] = [next[target], next[index]]
  images.value = next
}

function removeImage(index: number) {
  images.value.splice(index, 1)
}

async function saveImages() {
  saving.value = true
  try {
    const payload = images.value.map((item, index) => ({ ...item, sortOrder: index }))
    const { data } = await adminApi.updateSceneGallery(payload)
    images.value = data
    message.success('场景图片库已发布')
  } catch (err: any) {
    message.error(err?.response?.data?.error || '保存失败')
  } finally {
    saving.value = false
  }
}

onMounted(loadImages)
</script>

<template>
  <div class="scene-landing-manage">
    <div class="panel-heading">
      <div>
        <h2>AI 场景落地编辑</h2>
        <p>场景图片与教程内容相互独立，分别上传和发布。</p>
      </div>
    </div>

    <n-tabs type="segment" animated>
      <n-tab-pane name="gallery" tab="上传场景图片">
        <div class="gallery-toolbar">
          <div>
            <strong>场景图片库</strong>
            <p>推荐上传 3:4 竖图，前台仅展示这里发布的图片。</p>
          </div>
          <div class="toolbar-actions">
            <label class="upload-button">
              <input type="file" accept="image/*" multiple hidden :disabled="uploading" @change="uploadImages" />
              {{ uploading ? '上传中...' : '批量上传图片' }}
            </label>
            <n-button type="primary" :loading="saving" @click="saveImages">保存并发布</n-button>
          </div>
        </div>

        <n-spin :show="loading">
          <n-empty v-if="!loading && !images.length" description="尚未上传场景图片" class="gallery-empty" />
          <div v-else class="admin-gallery-grid">
            <article v-for="(image, index) in images" :key="image.id" class="admin-gallery-card">
              <img :src="formatImageUrl(image.url)" :alt="image.title || `场景图片 ${index + 1}`" />
              <n-input v-model:value="image.title" placeholder="图片标题（可选）" />
              <div class="image-actions">
                <n-button size="small" :disabled="index === 0" @click="moveImage(index, -1)">上移</n-button>
                <n-button size="small" :disabled="index === images.length - 1" @click="moveImage(index, 1)">下移</n-button>
                <n-button size="small" type="error" secondary @click="removeImage(index)">删除</n-button>
              </div>
            </article>
          </div>
        </n-spin>
      </n-tab-pane>

      <n-tab-pane name="tutorials" tab="上传教程">
        <TutorialManage />
      </n-tab-pane>
    </n-tabs>
  </div>
</template>

<style scoped>
.scene-landing-manage { color: var(--tech-text-primary); }
.panel-heading { display: flex; justify-content: space-between; margin-bottom: 22px; }
.panel-heading h2 { margin: 0 0 7px; font-size: 24px; }
.panel-heading p, .gallery-toolbar p { margin: 0; color: var(--tech-text-muted); font-size: 13px; }
.gallery-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 20px; margin: 20px 0; padding: 18px; background: var(--tech-surface); border: 1px solid rgba(126, 174, 219, .2); border-radius: 8px; }
.gallery-toolbar strong { display: block; margin-bottom: 6px; }
.toolbar-actions { display: flex; gap: 10px; }
.upload-button { display: inline-flex; align-items: center; min-height: 34px; padding: 0 15px; color: #eaf7ff; background: rgba(66, 165, 255, .14); border: 1px solid rgba(113, 189, 255, .34); border-radius: 7px; cursor: pointer; font-size: 14px; }
.gallery-empty { margin: 64px 0; }
.admin-gallery-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
.admin-gallery-card { display: flex; flex-direction: column; gap: 10px; padding: 12px; background: var(--tech-surface); border: 1px solid rgba(126, 174, 219, .2); border-radius: 8px; }
.admin-gallery-card > img { width: 100%; aspect-ratio: 3 / 4; object-fit: cover; border-radius: 6px; background: #0d1c31; }
.image-actions { display: flex; gap: 7px; }
@media (max-width: 1000px) { .admin-gallery-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 640px) { .gallery-toolbar { align-items: stretch; flex-direction: column; } .toolbar-actions { flex-wrap: wrap; } .admin-gallery-grid { grid-template-columns: 1fr; } }
</style>
