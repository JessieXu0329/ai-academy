<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useMessage } from 'naive-ui'
import { liveApi, formatImageUrl } from '../../api/backend'

const router = useRouter()
const message = useMessage()

const loading = ref(true)
const liveSettings = ref({
  title: '暂未发布直播主题',
  speaker: '管理员暂未设置讲师信息',
  status: 'upcoming',
  startTime: '时间待定',
  joinUrl: '',
  description: '暂无直播大纲，请在后台发布排程与宣发长图。',
  liveImages: []
})

// Active image for lightbox modal
const previewImageUrl = ref('')
const showLightbox = ref(false)

function openLightbox(url: string) {
  previewImageUrl.value = formatImageUrl(url)
  showLightbox.value = true
}


async function loadLiveSettings() {
  loading.value = true
  try {
    const res = await liveApi.getSettings()
    if (res.data) {
      liveSettings.value = {
        ...liveSettings.value,
        ...res.data,
        liveImages: Array.isArray(res.data.liveImages) && res.data.liveImages.length > 0
          ? res.data.liveImages
          : liveSettings.value.liveImages
      }
    }
  } catch (e) {
    const saved = localStorage.getItem('admin_live_settings')
    if (saved) {
      try {
        const parsed = JSON.parse(saved)
        liveSettings.value = { ...liveSettings.value, ...parsed }
      } catch (err) {
        // use default
      }
    }
  } finally {
    loading.value = false
  }
}

function handleJoinLive() {
  if (liveSettings.value.joinUrl) {
    window.open(liveSettings.value.joinUrl, '_blank')
  } else {
    message.warning('直播链接暂未开放，请留意开始时间')
  }
}

onMounted(() => {
  loadLiveSettings()
})
</script>

<template>
  <div class="live-page-wrapper">
    <!-- Top Header / Navigation -->
    <header class="live-header">
      <div class="header-container">
        <div class="brand" @click="router.push('/')">
          <span class="logo-icon">⚡</span>
          <span class="logo-text">AI 学堂</span>
        </div>
        <div class="nav-links">
          <n-button text @click="router.push('/')">首页</n-button>
          <n-button text @click="router.push('/browse')">探索教程</n-button>
          <n-button text class="active-nav">直播课堂</n-button>
          <n-button text @click="router.push('/coach')">AI 陪练教练</n-button>
        </div>
      </div>
    </header>

    <!-- Main Content Container -->
    <main class="live-main-content">
      <!-- Live Status & Hero Banner -->
      <section class="live-hero-card">
        <div class="hero-header-row">
          <div class="status-pill" :class="liveSettings.status">
            <span class="pulse-dot" v-if="liveSettings.status === 'live'"></span>
            <span>
              {{
                liveSettings.status === 'live'
                  ? '🔴 直播进行中'
                  : liveSettings.status === 'upcoming'
                  ? '📅 直播预告中'
                  : '🏁 直播已结束'
              }}
            </span>
          </div>
          <span class="time-badge">⏰ {{ liveSettings.startTime }}</span>
        </div>

        <h1 class="live-title">{{ liveSettings.title }}</h1>
        <div class="speaker-info">
          <span class="speaker-avatar">🎙️</span>
          <span class="speaker-name">{{ liveSettings.speaker }}</span>
        </div>

        <p class="live-description">{{ liveSettings.description }}</p>

        <div class="hero-actions">
          <n-button
            type="primary"
            size="large"
            round
            class="action-btn purple-btn"
            @click="handleJoinLive"
          >
            {{ liveSettings.status === 'live' ? '立即进入直播间 🚀' : '预约 / 复制直播链接' }}
          </n-button>
          <n-button size="large" round class="action-btn secondary-btn" @click="router.push('/')">
            返回主页
          </n-button>
        </div>
      </section>

      <!-- Live Stream Promotional Images Gallery (Natural Long Poster Flow Support) -->
      <section class="gallery-section">
        <div class="section-title-wrapper">
          <h2>📜 课程宣发海报与详细图解</h2>
          <p>官方宣发详情长图（完整自适应展示，点击可放大查看高清原图）</p>
        </div>


        <div v-if="liveSettings.liveImages && liveSettings.liveImages.length > 0" class="poster-flow-container">
          <div
            v-for="(imgUrl, idx) in liveSettings.liveImages"
            :key="idx"
            class="poster-card"
            @click="openLightbox(imgUrl)"
          >
            <div class="poster-img-wrapper">
              <img :src="formatImageUrl(imgUrl)" :alt="`宣发海报长图 ${idx + 1}`" class="poster-img" loading="lazy" />
              <div class="poster-overlay">

                <span class="zoom-icon">🔍 点击查看高清原图</span>
              </div>
            </div>
            <div class="card-caption">
              <span>宣发长图 / 详情页 #{{ idx + 1 }}</span>
              <n-tag size="small" type="primary" round ghost>点击放大</n-tag>
            </div>
          </div>
        </div>

        <div v-else class="empty-gallery-box">
          <span class="empty-icon">🖼️</span>
          <p>暂无直播宣发海报长图</p>
        </div>
      </section>

    </main>

    <!-- Fullscreen Lightbox Modal (Scaled for comfortable preview) -->
    <n-modal v-model:show="showLightbox" preset="card" style="width: min(85vw, 560px); background: var(--tech-bg-deep);" title="海报大图预览">
      <div class="lightbox-content">
        <img :src="previewImageUrl" alt="直播海报全屏预览" class="lightbox-img" />
      </div>
    </n-modal>

  </div>
</template>

<style scoped>
.live-page-wrapper {
  min-height: 100vh;
  background: var(--tech-bg-light);
  color: var(--tech-text-primary);
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
}

.live-header {
  position: sticky;
  top: 0;
  z-index: 100;
  background: rgba(18, 35, 61, 0.95);
  backdrop-filter: blur(16px);
  border-bottom: 1px solid rgba(126, 174, 219, 0.18);
}

.header-container {
  max-width: 1200px;
  height: 68px;
  margin: 0 auto;
  padding: 0 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.brand {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  font-weight: 800;
  font-size: 20px;
  color: var(--tech-primary-light);
}

.nav-links {
  display: flex;
  gap: 20px;
}

.active-nav {
  color: var(--tech-primary-light) !important;
  font-weight: 700;
}

.live-main-content {
  max-width: 1000px;
  margin: 40px auto;
  padding: 0 24px 60px;
  display: flex;
  flex-direction: column;
  gap: 36px;
}

/* Hero Section */
.live-hero-card {
  background: var(--tech-surface);
  border: 1px solid rgba(126, 174, 219, 0.20);
  border-radius: 24px;
  padding: 40px;
  box-shadow: 0 4px 20px rgba(15, 23, 42, 0.04);
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.hero-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}

.status-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 16px;
  border-radius: 20px;
  font-size: 13px;
  font-weight: 700;
}

.status-pill.live {
  background: rgba(239, 68, 68, 0.1);
  color: #ef4444;
  border: 1px solid rgba(239, 68, 68, 0.3);
}

.status-pill.upcoming {
  background: rgba(37, 99, 235, 0.06);
  color: var(--tech-primary-light);
  border: 1px solid rgba(37, 99, 235, 0.2);
}

.status-pill.ended {
  background: rgba(100, 116, 139, 0.1);
  color: var(--tech-text-muted);
  border: 1px solid rgba(100, 116, 139, 0.2);
}

.pulse-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #ef4444;
  animation: pulse 1.5s infinite;
}

@keyframes pulse {
  0% { transform: scale(0.95); opacity: 1; }
  50% { transform: scale(1.3); opacity: 0.5; }
  100% { transform: scale(0.95); opacity: 1; }
}

.time-badge {
  font-size: 14px;
  font-weight: 600;
  color: var(--tech-primary-light);
  background: rgba(37, 99, 235, 0.06);
  padding: 6px 14px;
  border-radius: 16px;
}

.live-title {
  font-size: 32px;
  font-weight: 800;
  color: var(--tech-text-primary);
  margin: 0;
  line-height: 1.3;
}

.speaker-info {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 16px;
  font-weight: 700;
  color: var(--tech-text-secondary);
}

.live-description {
  font-size: 15px;
  color: var(--tech-text-muted);
  line-height: 1.6;
  margin: 0;
}

.hero-actions {
  display: flex;
  gap: 16px;
  margin-top: 10px;
}

.purple-btn {
  background: linear-gradient(135deg, #2563eb 0%, #38bdf8 100%);
  border: none;
  font-weight: 700;
  color: #ffffff !important;
  box-shadow: 0 3px 10px rgba(37, 99, 235, 0.25);
}

.secondary-btn {
  background: var(--tech-surface);
  border: 1px solid rgba(126, 174, 219, 0.22);
  color: var(--tech-primary-light);
  font-weight: 700;
}

/* Gallery Section */
.gallery-section {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.section-title-wrapper h2 {
  font-size: 22px;
  font-weight: 800;
  color: var(--tech-text-primary);
  margin: 0 0 6px 0;
}

.section-title-wrapper p {
  font-size: 14px;
  color: var(--tech-text-muted);
  margin: 0;
}

.poster-flow-container {
  display: flex;
  flex-direction: column;
  gap: 24px;
  width: 100%;
}

.poster-card {
  background: var(--tech-surface);
  border-radius: 16px;
  overflow: hidden;
  box-shadow: 0 4px 20px rgba(15, 23, 42, 0.04);
  border: 1px solid rgba(126, 174, 219, 0.20);
  position: relative;
  cursor: pointer;
  transition: all 0.25s ease;
}

.poster-card:hover {
  transform: translateY(-2px);
  border-color: rgba(37, 99, 235, 0.3);
  box-shadow: 0 8px 24px rgba(37, 99, 235, 0.1);
}

.poster-img-wrapper {
  position: relative;
  width: 100%;
  background: var(--tech-bg-light);
  display: flex;
  justify-content: center;
}

.poster-img {
  width: 100%;
  height: auto;
  display: block;
  object-fit: contain;
}

.poster-overlay {
  position: absolute;
  top: 16px;
  right: 16px;
  background: rgba(37, 99, 235, 0.9);
  backdrop-filter: blur(8px);
  padding: 6px 14px;
  border-radius: 20px;
  opacity: 0.85;
  transition: opacity 0.2s ease;
}

.poster-card:hover .poster-overlay {
  opacity: 1;
}

.zoom-icon {
  color: #ffffff;
  font-size: 12px;
  font-weight: 700;
}

.card-caption {
  padding: 14px 20px;
  font-size: 14px;
  font-weight: 700;
  color: var(--tech-text-primary);
  background: var(--tech-surface);
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.empty-gallery-box {
  background: var(--tech-surface);
  border: 2px dashed rgba(126, 174, 219, 0.22);
  border-radius: 16px;
  padding: 40px;
  text-align: center;
  color: var(--tech-text-muted);
}

.empty-icon {
  font-size: 36px;
  display: block;
  margin-bottom: 8px;
}

.lightbox-content {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 10px 0;
}

.lightbox-img {
  max-width: 100%;
  max-height: 70vh;
  object-fit: contain;
  border-radius: 8px;
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.2);
}

/* 📱 Mobile Responsive Adaptation for Live Page */
@media (max-width: 768px) {
  .header-container {
    height: 60px;
    padding: 0 16px;
  }
  .brand {
    font-size: 17px;
  }
  .nav-links {
    gap: 10px;
  }
  .live-main-content {
    margin: 16px auto;
    padding: 0 12px 40px;
    gap: 24px;
  }
  .live-hero-card {
    padding: 24px 16px;
    border-radius: 18px;
    gap: 14px;
  }
  .live-title {
    font-size: 22px;
  }
  .speaker-info {
    font-size: 14px;
  }
  .live-description {
    font-size: 13px;
  }
  .hero-actions {
    flex-direction: column;
    width: 100%;
    gap: 10px;
  }
  .action-btn {
    width: 100%;
  }
  .section-title-wrapper h2 {
    font-size: 18px;
  }
  .section-title-wrapper p {
    font-size: 12px;
  }
  .card-caption {
    padding: 10px 14px;
    font-size: 12px;
  }
}
</style>
