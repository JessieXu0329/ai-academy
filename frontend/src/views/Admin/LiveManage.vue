<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useMessage } from 'naive-ui'
import { adminApi, formatImageUrl } from '../../api/backend'


const message = useMessage()

interface LiveForm {
  title: string
  speaker: string
  status: string
  startTime: string
  joinUrl: string
  description: string
  liveImages: string[]
  workshopTitle: string
  workshopTime: string
  workshopLocation: string
  workshopDescription: string
  workshopImages: string[]
  heroVideoUrl: string
  communityQrCode: string
}

const liveForm = ref<LiveForm>({
  title: '',
  speaker: '',
  status: 'upcoming',
  startTime: '',
  joinUrl: '',
  description: '',
  liveImages: [],
  workshopTitle: '',
  workshopTime: '',
  workshopLocation: '',
  workshopDescription: '',
  workshopImages: [],
  heroVideoUrl: '',
  communityQrCode: ''
})

const saving = ref(false)
const uploadingLive = ref(false)
const uploadingWorkshop = ref(false)
const uploadingVideo = ref(false)
const uploadingQrCode = ref(false)
const videoProgress = ref(0)



// Input for direct URL addition
const newLiveImageUrl = ref('')
const newWorkshopImageUrl = ref('')

// Lightbox modal for image preview
const previewModalUrl = ref('')
const showPreviewModal = ref(false)

function openPreview(url: string) {
  previewModalUrl.value = formatImageUrl(url)
  showPreviewModal.value = true
}


async function loadSettings() {
  try {
    const res = await adminApi.getLiveSettings()
    if (res.data) {
      liveForm.value = {
        ...liveForm.value,
        ...res.data,
        liveImages: Array.isArray(res.data.liveImages) ? res.data.liveImages : [],
        workshopImages: Array.isArray(res.data.workshopImages) ? res.data.workshopImages : []
      }
      return
    }
  } catch (e) {
    console.warn('Failed to load settings from server, checking localStorage fallback', e)
  }

  const saved = localStorage.getItem('admin_live_settings')
  if (saved) {
    try {
      const parsed = JSON.parse(saved)
      liveForm.value = {
        ...liveForm.value,
        ...parsed,
        liveImages: Array.isArray(parsed.liveImages) ? parsed.liveImages : [],
        workshopImages: Array.isArray(parsed.workshopImages) ? parsed.workshopImages : []
      }
    } catch (e) {
      // use default
    }
  }
}

async function handleSave() {
  saving.value = true
  try {
    await adminApi.updateLiveSettings(liveForm.value)
    localStorage.setItem('admin_live_settings', JSON.stringify(liveForm.value))
    message.success('直播与活动排程保存成功！')
  } catch (e) {
    localStorage.setItem('admin_live_settings', JSON.stringify(liveForm.value))
    message.warning('服务器未响应，数据已保存在本地。')
  } finally {
    saving.value = false
  }
}

// ─── Live Stream Image Operations ─────────────────────────────
async function handleLiveFileUpload(e: Event) {
  const target = e.target as HTMLInputElement
  if (!target.files || target.files.length === 0) return

  const files = Array.from(target.files)
  uploadingLive.value = true

  try {
    const res = await adminApi.uploadImages(files)
    if (res.data && Array.isArray(res.data.urls)) {
      liveForm.value.liveImages.push(...res.data.urls)
      message.success(`成功上传 ${res.data.urls.length} 张图片`)
    }
  } catch (err: any) {
    // Fallback: upload one by one using uploadImage
    let count = 0
    for (const file of files) {
      try {
        const singleRes = await adminApi.uploadImage(file)
        if (singleRes.data?.url) {
          liveForm.value.liveImages.push(singleRes.data.url)
          count++
        }
      } catch (e) {
        console.error('Failed to upload', file.name)
      }
    }
    if (count > 0) {
      message.success(`成功上传 ${count} 张图片`)
    } else {
      message.error(err?.response?.data?.error || '图片上传失败')
    }
  } finally {
    uploadingLive.value = false
    target.value = ''
  }
}

function addLiveUrl() {
  if (!newLiveImageUrl.value.trim()) return
  liveForm.value.liveImages.push(newLiveImageUrl.value.trim())
  newLiveImageUrl.value = ''
  message.success('图片链接已添加')
}

function removeLiveImage(index: number) {
  liveForm.value.liveImages.splice(index, 1)
  message.info('已移除该图片')
}

// ─── Workshop Image Operations ────────────────────────────────
async function handleWorkshopFileUpload(e: Event) {
  const target = e.target as HTMLInputElement
  if (!target.files || target.files.length === 0) return

  const files = Array.from(target.files)
  uploadingWorkshop.value = true

  try {
    const res = await adminApi.uploadImages(files)
    if (res.data && Array.isArray(res.data.urls)) {
      liveForm.value.workshopImages.push(...res.data.urls)
      message.success(`成功上传 ${res.data.urls.length} 张图片`)
    }
  } catch (err: any) {
    let count = 0
    for (const file of files) {
      try {
        const singleRes = await adminApi.uploadImage(file)
        if (singleRes.data?.url) {
          liveForm.value.workshopImages.push(singleRes.data.url)
          count++
        }
      } catch (e) {
        console.error('Failed to upload', file.name)
      }
    }
    if (count > 0) {
      message.success(`成功上传 ${count} 张图片`)
    } else {
      message.error(err?.response?.data?.error || '图片上传失败')
    }
  } finally {
    uploadingWorkshop.value = false
    target.value = ''
  }
}

function addWorkshopUrl() {
  if (!newWorkshopImageUrl.value.trim()) return
  liveForm.value.workshopImages.push(newWorkshopImageUrl.value.trim())
  newWorkshopImageUrl.value = ''
  message.success('图片链接已添加')
}

function removeWorkshopImage(index: number) {
  liveForm.value.workshopImages.splice(index, 1)
  message.info('已移除该图片')
}

// ─── Video Operations ─────────────────────────────────────────
async function handleVideoFileUpload(e: Event) {
  const target = e.target as HTMLInputElement
  if (!target.files || target.files.length === 0) return

  const file = target.files[0]
  uploadingVideo.value = true
  videoProgress.value = 0

  try {
    const res = await adminApi.uploadVideo(file, (pct) => {
      videoProgress.value = pct
    })
    if (res.data?.url) {
      liveForm.value.heroVideoUrl = res.data.url
      message.success('首页视频上传成功！')
    }
  } catch (err: any) {
    message.error(err?.response?.data?.error || '视频上传失败')
  } finally {
    uploadingVideo.value = false
    target.value = ''
  }
}

function removeVideo() {
  liveForm.value.heroVideoUrl = ''
  message.info('已清除首页视频')
}

// ─── Community QR Code Operations ──────────────────────────────────
async function handleQrCodeUpload(e: Event) {
  const target = e.target as HTMLInputElement
  if (!target.files || target.files.length === 0) return

  const file = target.files[0]
  uploadingQrCode.value = true

  try {
    const res = await adminApi.uploadImage(file)
    if (res.data?.url) {
      liveForm.value.communityQrCode = res.data.url
      message.success('社群二维码上传成功！')
    }
  } catch (err: any) {
    message.error(err?.response?.data?.error || '二维码上传失败')
  } finally {
    uploadingQrCode.value = false
    target.value = ''
  }
}

function removeQrCode() {
  liveForm.value.communityQrCode = ''
  message.info('已移除社群二维码')
}

onMounted(() => {
  loadSettings()
})


</script>

<template>
  <div class="live-manage-panel">
    <!-- Header -->
    <div class="panel-header">
      <h2>活动与直播管理</h2>
      <p class="subtitle">配置近期线上直播与线下闭门工作坊的排程信息及宣传图集（支持多图、任意比例自适应）。</p>
    </div>

    <div class="settings-grid">
      <!-- Left Form: Live Stream Settings -->
      <div class="settings-card">
        <h3 class="card-title">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#00f2fe" stroke-width="2" style="margin-right: 8px; vertical-align: middle;">
            <rect x="2" y="3" width="20" height="14" rx="2" ry="2"/>
            <path d="M8 21h8M12 17v4"/>
          </svg>
          线上直播配置
        </h3>
        
        <div class="form-group">
          <label>直播主题</label>
          <n-input v-model:value="liveForm.title" placeholder="请输入直播标题..." size="large" />
        </div>

        <div class="form-group">
          <label>主讲导师</label>
          <n-input v-model:value="liveForm.speaker" placeholder="请输入主讲导师名称及头衔..." size="large" />
        </div>

        <div class="form-row">
          <div class="form-group flex-1">
            <label>直播状态</label>
            <n-select
              v-model:value="liveForm.status"
              size="large"
              :options="[
                { label: '预告中 (Upcoming)', value: 'upcoming' },
                { label: '直播中 (LIVE NOW)', value: 'live' },
                { label: '已结束 (Ended)', value: 'ended' }
              ]"
            />
          </div>
          <div class="form-group flex-1">
            <label>开始时间</label>
            <n-input v-model:value="liveForm.startTime" placeholder="如：2026-07-25 20:00" size="large" />
          </div>
        </div>

        <div class="form-group">
          <label>直播预约/观看链接</label>
          <n-input v-model:value="liveForm.joinUrl" placeholder="请输入第三方直播间或视频源链接..." size="large" />
        </div>

        <div class="form-group">
          <label>直播大纲 / 简介</label>
          <n-input
            v-model:value="liveForm.description"
            type="textarea"
            placeholder="请输入直播详情或分享大纲..."
            :autosize="{ minRows: 3, maxRows: 5 }"
            size="large"
          />
        </div>

        <!-- Live Stream Images Upload -->
        <div class="form-group images-section">
          <div class="section-label">
            <span>直播宣传图集 (海报/大纲/讲师图，可上传多张，支持各种比例)</span>
            <span class="count-badge">{{ liveForm.liveImages.length }} 张</span>
          </div>

          <div class="image-uploader-box">
            <label class="upload-btn-label">
              <input type="file" multiple accept="image/*" class="file-input-hidden" @change="handleLiveFileUpload" :disabled="uploadingLive" />
              <div class="upload-trigger">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M17 8l-5-5-5 5M12 3v12"/>
                </svg>
                <span>{{ uploadingLive ? '正在上传中...' : '点击批量上传图片' }}</span>
              </div>
            </label>

            <div class="url-input-row">
              <n-input v-model:value="newLiveImageUrl" placeholder="或粘贴外链图片 URL..." size="medium" @keydown.enter.prevent="addLiveUrl" />
              <n-button @click="addLiveUrl" size="medium" type="primary" ghost>添加</n-button>
            </div>
          </div>

          <!-- Image Thumbnails Grid -->
          <div v-if="liveForm.liveImages.length > 0" class="image-grid">
            <div v-for="(img, idx) in liveForm.liveImages" :key="idx" class="image-thumb-card">
              <img :src="formatImageUrl(img)" alt="直播海报" class="thumb-img" @click="openPreview(img)" />
              <div class="thumb-overlay">
                <button class="icon-btn preview-btn" @click.stop="openPreview(img)" title="预览原图">👁️</button>
                <button class="icon-btn remove-btn" @click.stop="removeLiveImage(idx)" title="删除图片">🗑️</button>
              </div>
              <span class="image-idx">{{ idx + 1 }}</span>
            </div>
          </div>
          <div v-else class="empty-images">尚未添加直播图片</div>
        </div>
      </div>

      <!-- Right Form: Workshop Settings -->
      <div class="settings-card">
        <h3 class="card-title">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#00bcd4" stroke-width="2" style="margin-right: 8px; vertical-align: middle;">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
          </svg>
          线下工作坊配置
        </h3>

        <div class="form-group">
          <label>工作坊名称</label>
          <n-input v-model:value="liveForm.workshopTitle" placeholder="请输入线下沙龙或工作坊主题..." size="large" />
        </div>

        <div class="form-group">
          <label>举办时间</label>
          <n-input v-model:value="liveForm.workshopTime" placeholder="如：每周六 14:00 - 17:00" size="large" />
        </div>

        <div class="form-group">
          <label>举办地点</label>
          <n-input v-model:value="liveForm.workshopLocation" placeholder="请输入详细线下地址..." size="large" />
        </div>

        <div class="form-group">
          <label>活动介绍 / 简介</label>
          <n-input
            v-model:value="liveForm.workshopDescription"
            type="textarea"
            placeholder="请输入线下活动详细说明..."
            :autosize="{ minRows: 2, maxRows: 4 }"
            size="large"
          />
        </div>

        <!-- Workshop Images Upload -->
        <div class="form-group images-section">
          <div class="section-label">
            <span>线下活动照片 (场地实景/以往风采，可上传多张，自适应展示)</span>
            <span class="count-badge cyan-badge">{{ liveForm.workshopImages.length }} 张</span>
          </div>

          <div class="image-uploader-box">
            <label class="upload-btn-label">
              <input type="file" multiple accept="image/*" class="file-input-hidden" @change="handleWorkshopFileUpload" :disabled="uploadingWorkshop" />
              <div class="upload-trigger cyan-trigger">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M17 8l-5-5-5 5M12 3v12"/>
                </svg>
                <span>{{ uploadingWorkshop ? '正在上传中...' : '点击批量上传活动照片' }}</span>
              </div>
            </label>

            <div class="url-input-row">
              <n-input v-model:value="newWorkshopImageUrl" placeholder="或粘贴外链图片 URL..." size="medium" @keydown.enter.prevent="addWorkshopUrl" />
              <n-button @click="addWorkshopUrl" size="medium" type="primary" ghost>添加</n-button>
            </div>
          </div>

          <!-- Image Thumbnails Grid -->
          <div v-if="liveForm.workshopImages.length > 0" class="image-grid">
            <div v-for="(img, idx) in liveForm.workshopImages" :key="idx" class="image-thumb-card">
              <img :src="formatImageUrl(img)" alt="活动宣传图" class="thumb-img" @click="openPreview(img)" />
              <div class="thumb-overlay">
                <button class="icon-btn preview-btn" @click.stop="openPreview(img)" title="预览原图">👁️</button>
                <button class="icon-btn remove-btn" @click.stop="removeWorkshopImage(idx)" title="删除图片">🗑️</button>
              </div>
              <span class="image-idx cyan-idx">{{ idx + 1 }}</span>
            </div>
          </div>

          <div v-else class="empty-images">尚未添加线下活动照片</div>
        </div>

        <div class="info-alert">
          <span class="info-icon">💡</span>
          <p class="info-text">所有配置及图集保存后，将自动展示在学员首页“线下活动预约”模块与“直播课堂”页面中。</p>
        </div>
      </div>

      <!-- Third Form: Hero Video Settings -->
      <div class="settings-card video-settings-card">
        <h3 class="card-title">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#ff9800" stroke-width="2" style="margin-right: 8px; vertical-align: middle;">
            <polygon points="23 7 16 12 23 17 23 7"/>
            <rect x="1" y="5" width="15" height="14" rx="2" ry="2"/>
          </svg>
          首页顶栏视频配置 (替换右侧 3D 键盘区域)
        </h3>

        <div class="form-group">
          <label>上传本地 MP4/WebM 视频 (最大 200MB)</label>
          <div class="image-uploader-box">
            <label class="upload-btn-label">
              <input type="file" accept="video/mp4,video/webm,video/*" class="file-input-hidden" @change="handleVideoFileUpload" :disabled="uploadingVideo" />
              <div class="upload-trigger orange-trigger">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M17 8l-5-5-5 5M12 3v12"/>
                </svg>
                <span>{{ uploadingVideo ? `正在上传视频 (${videoProgress}%)...` : '点击选择上传视频文件 (.mp4)' }}</span>
              </div>
            </label>

            <div class="url-input-row">
              <n-input v-model:value="liveForm.heroVideoUrl" placeholder="或直接粘贴第三方/外链视频 URL (.mp4)" size="medium" />
              <n-button v-if="liveForm.heroVideoUrl" @click="removeVideo" type="error" ghost size="medium">清除视频</n-button>
            </div>
          </div>
        </div>

        <div v-if="liveForm.heroVideoUrl" class="video-preview-box">
          <label class="video-preview-label">视频预览：</label>
          <video :src="formatImageUrl(liveForm.heroVideoUrl)" controls style="width: 100%; max-height: 220px; border-radius: 12px; background: #000; display: block;"></video>
        </div>
        <div v-else class="empty-images">暂未设置视频（前台默认展示 3D AI 键盘图）</div>
      </div>

      <!-- Fourth Form: Community QR Code Settings -->
      <div class="settings-card video-settings-card">
        <h3 class="card-title">
          <span style="font-size: 20px; margin-right: 8px;">💬</span>
          首页“加入社群”二维码配置
        </h3>

        <div class="form-group">
          <label>上传微信群聊 / 官方社群二维码图片</label>
          <div class="image-uploader-box">
            <label class="upload-btn-label">
              <input type="file" accept="image/*" class="file-input-hidden" @change="handleQrCodeUpload" :disabled="uploadingQrCode" />
              <div class="upload-trigger green-trigger">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M17 8l-5-5-5 5M12 3v12"/>
                </svg>
                <span>{{ uploadingQrCode ? '正在上传二维码...' : '点击上传社群二维码图片' }}</span>
              </div>
            </label>

            <div class="url-input-row">
              <n-input v-model:value="liveForm.communityQrCode" placeholder="或直接粘贴社群二维码图片 URL" size="medium" />
              <n-button v-if="liveForm.communityQrCode" @click="removeQrCode" type="error" ghost size="medium">清除二维码</n-button>
            </div>
          </div>
        </div>

        <div v-if="liveForm.communityQrCode" class="video-preview-box">
          <label class="video-preview-label">当前社群二维码预览：</label>
          <div style="display: flex; align-items: center; gap: 16px; padding: 12px; background: var(--tech-surface-soft); border-radius: 12px; border: 1px solid var(--tech-card-border);">
            <img :src="formatImageUrl(liveForm.communityQrCode)" alt="社群二维码" style="width: 140px; height: 140px; object-fit: contain; border-radius: 8px; background: #fff; padding: 6px; box-shadow: 0 4px 12px rgba(0,0,0,0.08);" />
            <div>
              <p style="font-weight: 700; color: #1a1523; margin: 0 0 4px 0;">官方交流社群</p>
              <p style="font-size: 13px; color: #6b6375; margin: 0;">学员点击首页“加入社群”卡片即可扫码加入。</p>
            </div>
          </div>
        </div>
        <div v-else class="empty-images">暂未设置社群二维码（学员点击卡片将提醒“暂无有效社群二维码”）</div>
      </div>
    </div>


    <!-- Action Button -->
    <div class="actions-footer">
      <n-button type="primary" size="large" :loading="saving" @click="handleSave" class="save-btn">
        保存并发布配置
      </n-button>
    </div>


    <!-- Image Lightbox Modal -->
    <n-modal v-model:show="showPreviewModal" preset="card" style="width: min(90vw, 800px); background: #1a1825;" title="图片原图预览">
      <div style="display: flex; justify-content: center; align-items: center; min-height: 200px;">
        <img :src="previewModalUrl" alt="预览" style="max-width: 100%; max-height: 75vh; object-fit: contain; border-radius: 8px;" />
      </div>
    </n-modal>
  </div>
</template>

<style scoped>
.live-manage-panel {
  display: flex;
  flex-direction: column;
  gap: 28px;
}

.panel-header h2 {
  font-size: 28px;
  font-weight: 800;
  color: #f0f9ff;
  margin: 0 0 6px 0;
}

.subtitle {
  font-size: 14px;
  color: var(--tech-text-muted);
  margin: 0;
}

.settings-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 24px;
}

@media (max-width: 1100px) {
  .settings-grid {
    grid-template-columns: 1fr;
  }
}

.settings-card {
  background: var(--tech-surface);
  border: 1px solid rgba(126, 174, 219, 0.20);
  border-radius: 20px;
  padding: 28px;
  display: flex;
  flex-direction: column;
  gap: 20px;
  box-shadow: 0 2px 12px rgba(15, 23, 42, 0.03);
}

.card-title {
  font-size: 18px;
  font-weight: 800;
  color: var(--tech-text-primary);
  margin: 0 0 10px 0;
  display: flex;
  align-items: center;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.form-group label {
  font-size: 13px;
  font-weight: 700;
  color: var(--tech-text-secondary);
}

.form-row {
  display: flex;
  gap: 20px;
}

.flex-1 {
  flex: 1;
}

.images-section {
  background: var(--tech-bg-light);
  border: 1px dashed rgba(126, 174, 219, 0.22);
  border-radius: 14px;
  padding: 16px;
  gap: 12px;
}

.section-label {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
  font-weight: 700;
  color: var(--tech-text-secondary);
}

.count-badge {
  background: rgba(37, 99, 235, 0.08);
  color: var(--tech-primary-light);
  padding: 2px 10px;
  border-radius: 12px;
  font-size: 12px;
}

.cyan-badge {
  background: rgba(37, 99, 235, 0.08);
  color: var(--tech-primary-light);
}

.image-uploader-box {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.file-input-hidden {
  display: none;
}

.upload-trigger {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 12px;
  border-radius: 10px;
  background: rgba(37, 99, 235, 0.06);
  color: var(--tech-primary-light);
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s ease;
  border: 1px solid rgba(37, 99, 235, 0.2);
}

.upload-trigger:hover {
  background: rgba(37, 99, 235, 0.12);
  border-color: var(--tech-primary-light);
}

.cyan-trigger {
  background: rgba(37, 99, 235, 0.06);
  color: var(--tech-primary-light);
  border-color: rgba(37, 99, 235, 0.2);
}

.cyan-trigger:hover {
  background: rgba(37, 99, 235, 0.12);
}

.orange-trigger {
  background: rgba(245, 158, 11, 0.08);
  color: #d97706;
  border-color: rgba(245, 158, 11, 0.2);
}

.orange-trigger:hover {
  background: rgba(245, 158, 11, 0.15);
}

.green-trigger {
  background: rgba(16, 185, 129, 0.08);
  color: #059669;
  border-color: rgba(16, 185, 129, 0.2);
}

.green-trigger:hover {
  background: rgba(16, 185, 129, 0.15);
}

.video-settings-card {
  grid-column: 1 / -1;
}

.video-preview-box {
  margin-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.video-preview-label {
  font-size: 13px;
  font-weight: 700;
  color: var(--tech-text-secondary);
}

.url-input-row {
  display: flex;
  gap: 8px;
}

.image-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(90px, 1fr));
  gap: 12px;
  margin-top: 6px;
}

.image-thumb-card {
  position: relative;
  aspect-ratio: 1;
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid rgba(126, 174, 219, 0.20);
  background: var(--tech-bg-light);
}

.thumb-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  cursor: pointer;
  transition: transform 0.2s ease;
}

.thumb-img:hover {
  transform: scale(1.05);
}

.thumb-overlay {
  position: absolute;
  inset: 0;
  background: rgba(15, 23, 42, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  opacity: 0;
  transition: opacity 0.2s ease;
}

.image-thumb-card:hover .thumb-overlay {
  opacity: 1;
}

.icon-btn {
  background: rgba(18, 35, 61, 0.92);
  border: none;
  border-radius: 50%;
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  font-size: 13px;
  transition: background 0.2s ease;
}

.icon-btn:hover {
  background: var(--tech-surface);
}

.image-idx {
  position: absolute;
  bottom: 4px;
  left: 4px;
  background: #2563eb;
  color: #ffffff;
  font-size: 10px;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 6px;
}

.cyan-idx {
  background: #2563eb;
}

.empty-images {
  font-size: 12px;
  color: var(--tech-text-muted);
  text-align: center;
  padding: 12px;
}

.info-alert {
  background: rgba(37, 99, 235, 0.06);
  border: 1px solid rgba(37, 99, 235, 0.2);
  border-radius: 12px;
  padding: 16px;
  display: flex;
  gap: 12px;
  align-items: flex-start;
  margin-top: 10px;
}

.info-icon {
  font-size: 18px;
}

.info-text {
  font-size: 13px;
  color: var(--tech-primary-light);
  margin: 0;
  line-height: 1.5;
  font-weight: 600;
}

.actions-footer {
  display: flex;
  justify-content: flex-end;
  border-top: 1px solid rgba(126, 174, 219, 0.18);
  padding-top: 24px;
}

.save-btn {
  border-radius: 12px;
  padding-left: 32px;
  padding-right: 32px;
  font-weight: 700;
  background: linear-gradient(135deg, #2563eb 0%, #38bdf8 100%) !important;
  color: #ffffff !important;
}

:deep(.n-input), :deep(.n-select) {
  border-radius: 10px;
}

@media (max-width: 600px) {
  .panel-header h2 {
    font-size: 23px;
  }

  .live-manage-panel {
    gap: 20px;
  }

  .settings-card {
    padding: 18px 14px;
    border-radius: 16px;
  }
}
</style>
