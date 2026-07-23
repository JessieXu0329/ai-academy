<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { backendApi, liveApi, formatImageUrl } from '../../api/backend'


type TagType = 'scene' | 'tool' | 'role'

interface Tag {
  id: string
  name: string
  type: TagType
  sort_order: number
  url: string | null
}

const router = useRouter()

const prompt = ref('')
const tags = ref<Tag[]>([])
const loading = ref(true)
const loadError = ref('')

// Live Stream & Offline Workshop Settings
const liveSettings = ref({
  title: '',
  speaker: '',
  status: 'upcoming',
  startTime: '',
  joinUrl: '',
  description: '',
  liveImages: [],
  workshopTitle: '线下 AI 实践工作坊',
  workshopTime: '时间待定',
  workshopLocation: '地点待定',
  workshopDescription: '暂无活动详情，请在后台配置线下活动与宣传海报长图。',
  workshopImages: [],
  heroVideoUrl: ''
})



const showOfflineModal = ref(false)
const showLightboxModal = ref(false)
const lightboxImgUrl = ref('')

async function fetchLiveSettings() {
  try {
    const res = await liveApi.getSettings()
    if (res.data) {
      liveSettings.value = {
        ...liveSettings.value,
        ...res.data,
        workshopImages: Array.isArray(res.data.workshopImages) && res.data.workshopImages.length > 0
          ? res.data.workshopImages
          : liveSettings.value.workshopImages
      }
    }
  } catch (err) {
    const saved = localStorage.getItem('admin_live_settings')
    if (saved) {
      try {
        const parsed = JSON.parse(saved)
        liveSettings.value = { ...liveSettings.value, ...parsed }
      } catch (e) {}
    }
  }
}

function openOfflineModal() {
  showOfflineModal.value = true
}

function openLightbox(url: string) {
  lightboxImgUrl.value = formatImageUrl(url)
  showLightboxModal.value = true
}



function goToBrowse(categoryName: string) {
  router.push({ path: '/browse', query: { tag: categoryName } })
}

async function fetchTags() {
  loading.value = true
  loadError.value = ''

  try {
    const { data } = await backendApi.get('/api/tags')
    tags.value = (data ?? []) as any[]
  } catch (err: any) {
    loadError.value = '分类加载失败，请稍后重试'
    console.error('Failed to fetch tags:', err)
  }

  loading.value = false
}

function handleInitialKeydown(event: KeyboardEvent) {
  if (event.key !== 'Enter' || event.ctrlKey) return
  event.preventDefault()
  submitPrompt()
}

function submitPrompt() {
  const query = prompt.value.trim()
  if (query) {
    router.push({ path: '/coach', query: { prompt: query } })
  }
}

function getIconUrl(name: string) {
  return new URL(`../../images/${name}`, import.meta.url).href
}

const scenarioCards = [
  { name: '办公应用', desc: 'PPT 制作、简历修改、商务邮件等日常办公提效应用', icon: 'label-svgrepo-com.svg', bgColor: '#f0e6ff', searchTerm: '办公应用' },
  { name: '创意设计', desc: '小红书文案生成、头脑风暴与 AI 创意绘图设计', icon: 'ai-gallery-svgrepo-com.svg', bgColor: '#e3f2fd', searchTerm: '创意设计' },
  { name: '影音制作', desc: '视频脚本创作、AI 剪辑、音频配音与人声生成', icon: 'video-camera-svgrepo-com.svg', bgColor: '#e8f5e9', searchTerm: '影音制作' },
  { name: '数据分析', desc: 'Excel 公式助手、智能报表统计与数据可视化分析', icon: 'ai-artificial-intelligence-computer-ai-svgrepo-com.svg', bgColor: '#fff3e0', searchTerm: '数据分析' },
  { name: '客服与支持', desc: '智能客服话术设计、日常会议纪要与在线业务支持', icon: 'chat-svgrepo-com.svg', bgColor: '#ffebee', searchTerm: '客服与支持' },
]

onMounted(() => {
  fetchTags()
  fetchLiveSettings()
})

</script>

<template>
  <n-layout class="home">
    <div class="landing-page">
      <section class="hero-section">
        <div class="hero-container">
          <div class="hero-info">
            <div class="eyebrow-badge">
              <span class="badge-dot">●</span> 你的专用智能学习导师
            </div>
            <h1>今天想搞定什么？</h1>
            <p class="subtitle">无论是需要写报告还是处理数据，AI 教练随时为你提供支持。</p>
            
            <div class="hero-search-box">
              <img src="../../images/magnifying-glass-svgrepo-com.svg" class="box-search-icon-svg" />
              <n-input
                v-model:value="prompt"
                placeholder="描述你的需求，例如：整理一份 AI 趋势报告..."
                @keydown="handleInitialKeydown"
              />
              <button class="box-submit-btn" :disabled="!prompt.trim()" @click="submitPrompt">
                <span class="arrow-icon">→</span>
              </button>
            </div>
          </div>
          <div class="hero-image-wrapper">
            <video
              v-if="liveSettings.heroVideoUrl"
              :src="formatImageUrl(liveSettings.heroVideoUrl)"
              controls
              autoplay
              loop
              muted
              playsinline
              webkit-playsinline="true"
              x5-playsinline="true"
              x5-video-player-type="h5"
              preload="metadata"
              class="hero-video-player"
            ></video>

            <img v-else src="../../images/hero_illustration.png" alt="AI 学习" class="hero-3d-img" />
          </div>

        </div>
      </section>

      <main class="main-content">
        <!-- Highlight Cards Section -->
        <section class="highlight-cards">
          <div class="highlight-grid">
            <!-- Card 1: 线上直播 -->
            <div class="highlight-card live-card">
              <div class="card-left">
                <div class="card-tag">
                  <div class="tag-icon purple-bg">
                    <img src="../../images/video-camera-svgrepo-com.svg" class="card-icon-svg" />
                  </div>
                  <div class="tag-text">
                    <h3>线上直播</h3>
                    <p>每周都会 AI 主题直播</p>
                    <p class="sub-desc">带您了解时下耳熟、能详的 AI 应用场景</p>
                  </div>
                </div>
                <div class="card-time">
                  <img src="../../images/bell-svgrepo-com.svg" class="desc-icon-svg" /> 下次教程：6月20日 (周日) 20:00
                </div>
                <n-button type="primary" round class="action-btn purple-btn" @click="router.push('/live')">查看直播详情</n-button>
              </div>
              <div class="card-right">
                <img src="../../images/live_illustration.png" alt="线上直播" class="card-3d-img" />
              </div>
            </div>

            <!-- Card 2: 线下活动预约 -->
            <div class="highlight-card booking-card">
              <div class="card-left">
                <div class="card-tag">
                  <div class="tag-icon green-bg">
                    <img src="../../images/notifications-svgrepo-com.svg" class="card-icon-svg" />
                  </div>
                  <div class="tag-text">
                    <h3>线下活动预约</h3>
                    <p>参与 AI 实践工作坊</p>
                    <p class="sub-desc">面对面交流，动手搞定 25+ AI 应用场景</p>
                  </div>
                </div>
                <div class="card-time">
                  <img src="../../images/bell-svgrepo-com.svg" class="desc-icon-svg" /> 近期活动：{{ liveSettings.workshopTitle }}
                </div>
                <n-button type="primary" round class="action-btn green-btn" @click="openOfflineModal">查阅活动与预约</n-button>
              </div>
              <div class="card-right">
                <img src="../../images/offline_illustration.png" alt="线下活动" class="card-3d-img" />
              </div>
            </div>
          </div>
        </section>

        <!-- Common Office Scenarios Section -->
        <section class="office-scenarios-section">
          <div class="section-title-wrapper">
            <h2>常用办公场景</h2>
            <p>迅速达到高水平的 AI 应用场景</p>
          </div>

          <div class="scenarios-grid">
            <div 
              v-for="card in scenarioCards" 
              :key="card.name" 
              class="scenario-card"
              @click="goToBrowse(card.searchTerm)"
            >
              <div class="scenario-icon-box" :style="{ backgroundColor: card.bgColor }">
                <img :src="getIconUrl(card.icon)" class="scenario-icon-svg" :alt="card.name" />
              </div>
              <div class="scenario-content">
                <span class="scenario-name">{{ card.name }}</span>
                <span class="scenario-desc">{{ card.desc }}</span>
              </div>
              <div class="scenario-chevron">
                <span>&gt;</span>
              </div>
            </div>
          </div>
        </section>
      </main>

      <!-- Offline Workshop Details & Multi-Image Gallery Modal -->
      <n-modal
        v-model:show="showOfflineModal"
        preset="card"
        style="width: min(90vw, 640px); border-radius: 20px;"
        :title="liveSettings.workshopTitle || '线下活动预约详情'"
      >
        <div class="modal-workshop-body">
          <!-- Workshop Info Badges -->
          <div class="workshop-meta-row" v-if="liveSettings.workshopTime || liveSettings.workshopLocation">
            <div class="meta-item" v-if="liveSettings.workshopTime">
              <span class="meta-icon">⏰</span>
              <div>
                <span class="meta-label">举办时间</span>
                <span class="meta-val">{{ liveSettings.workshopTime }}</span>
              </div>
            </div>
            <div class="meta-item" v-if="liveSettings.workshopLocation">
              <span class="meta-icon">📍</span>
              <div>
                <span class="meta-label">活动地点</span>
                <span class="meta-val">{{ liveSettings.workshopLocation }}</span>
              </div>
            </div>
          </div>

          <p class="workshop-desc-text" v-if="liveSettings.workshopDescription">{{ liveSettings.workshopDescription }}</p>

          <!-- Workshop Multi-Images Gallery Section (Supports Vertical Long Posters) -->
          <div class="workshop-gallery-box">
            <h4 class="gallery-title">📜 活动宣传海报与详细图解（支持大图预览，扫描海报二维码报名）</h4>
            <div v-if="liveSettings.workshopImages && liveSettings.workshopImages.length > 0" class="workshop-poster-flow">
              <div
                v-for="(img, idx) in liveSettings.workshopImages"
                :key="idx"
                class="workshop-poster-card"
                @click="openLightbox(img)"
              >
                <img :src="formatImageUrl(img)" :alt="`线下活动宣传长图 ${idx + 1}`" class="workshop-poster-img" loading="lazy" />
                <div class="workshop-poster-hover">🔍 点击放大查看</div>
              </div>
            </div>
            <div v-else class="empty-images-placeholder">暂无宣传长图海报</div>
          </div>
        </div>
      </n-modal>

      <!-- Lightbox Image Modal (Scaled for comfortable preview) -->
      <n-modal v-model:show="showLightboxModal" preset="card" style="width: min(85vw, 560px); background: #161322;" title="海报详情大图查看">
        <div style="display: flex; justify-content: center; align-items: center; padding: 10px 0;">
          <img :src="lightboxImgUrl" alt="活动风采" style="max-width: 100%; max-height: 70vh; object-fit: contain; border-radius: 8px; box-shadow: 0 8px 30px rgba(0,0,0,0.5);" />
        </div>
      </n-modal>

    </div>
  </n-layout>
</template>


<style scoped>
:global(*) { box-sizing: border-box; }
:global(body) { margin: 0; font-family: Lato, "Microsoft YaHei", sans-serif; color: #252230; background: #fff; }

/* General Landing Page Layout */
.landing-page {
  min-height: 100vh;
  background-color: #ffffff;
  color: #252230;
}

/* Header & Navigation Styles */
.main-header {
  width: 100%;
  background: rgba(255, 255, 255, 0.85);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid rgba(229, 226, 232, 0.6);
  position: sticky;
  top: 0;
  z-index: 100;
}
.nav {
  max-width: 1360px;
  height: 72px;
  margin: 0 auto;
  padding: 0 40px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.nav-left, .nav-right {
  display: flex;
  align-items: center;
}
.nav-left {
  gap: 40px;
}
.brand {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 20px;
  font-weight: 800;
  color: #6328bd;
  cursor: pointer;
  user-select: none;
}
.logo-icon {
  color: #6328bd;
}
.nav-menu {
  display: flex;
  gap: 28px;
}
.nav-tab {
  height: 72px;
  padding: 0 4px;
  font-size: 15px;
  color: #5a5463;
  font-weight: 500;
  position: relative;
  transition: color 0.25s;
}
.nav-tab:hover {
  color: #6328bd;
}
.nav-tab.active {
  color: #6328bd;
  font-weight: 700;
}
.nav-tab.active::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 3px;
  background-color: #6328bd;
  border-radius: 3px 3px 0 0;
}
.nav-right {
  gap: 20px;
}
.search-wrapper {
  width: 240px;
}
.nav-search {
  --n-color: #f6f5f8 !important;
  --n-border: 1px solid rgba(217, 213, 222, 0.8) !important;
  --n-border-hover: 1px solid #6328bd !important;
  --n-border-focus: 1px solid #6328bd !important;
  --n-box-shadow-focus: 0 0 0 2px rgba(99, 40, 189, 0.1) !important;
  border-radius: 20px;
}
.search-icon {
  font-size: 14px;
  color: #888;
}
.login-button {
  min-width: 80px;
  height: 38px;
  background-color: #6328bd;
  border: none;
  font-weight: 600;
  transition: background-color 0.25s, transform 0.15s;
}
.login-button:hover {
  background-color: #52209e;
  transform: translateY(-1px);
}

.user-profile-menu {
  display: flex;
  align-items: center;
  gap: 12px;
}

.vip-center-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 14px;
  background: linear-gradient(135deg, #FFF6D6 0%, #FFD700 45%, #FFA500 100%);
  border: 1px solid #FFC800;
  border-radius: 20px;
  color: #4A2800;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 2px 10px rgba(255, 185, 0, 0.35);
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  user-select: none;
}

.vip-center-btn:hover {
  transform: translateY(-1px) scale(1.04);
  box-shadow: 0 4px 16px rgba(255, 185, 0, 0.5);
  background: linear-gradient(135deg, #FFF9E6 0%, #FFE033 45%, #FF9900 100%);
}

.vip-crown {
  font-size: 14px;
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.15));
}

.vip-crown-badge {
  font-size: 15px;
  margin-left: 3px;
  display: inline-block;
  vertical-align: middle;
  filter: drop-shadow(0 1px 3px rgba(255, 185, 0, 0.6));
}

.user-nickname {
  font-size: 14px;
  font-weight: 600;
  color: #4a4553;
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
}
.hero-section {
  background: radial-gradient(circle at 85% 30%, rgba(220, 204, 255, 0.45) 0%, rgba(246, 243, 255, 0.45) 45%, #ffffff 100%);
  padding: 60px 0;
  border-bottom: 1px solid rgba(240, 235, 245, 0.6);
}
.hero-container {
  max-width: 1360px;
  margin: 0 auto;
  padding: 0 40px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  align-items: center;
  gap: 48px;
}

.hero-info {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}
.eyebrow-badge {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 14px;
  background: rgba(99, 40, 189, 0.08);
  border: 1px solid rgba(99, 40, 189, 0.15);
  border-radius: 20px;
  color: #6328bd;
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 24px;
}
.badge-dot {
  font-size: 10px;
  animation: pulse 2s infinite;
}
@keyframes pulse {
  0% { opacity: 0.5; }
  50% { opacity: 1; }
  100% { opacity: 0.5; }
}
.hero-info h1 {
  font-size: 42px;
  font-weight: 800;
  color: #1a1523;
  margin: 0 0 16px 0;
  letter-spacing: -0.5px;
}
.hero-info .subtitle {
  font-size: 16px;
  color: #615a6b;
  margin: 0 0 32px 0;
  line-height: 1.6;
}
.hero-search-box {
  width: min(540px, 100%);
  height: 56px;
  background: #ffffff;
  border: 1px solid rgba(220, 215, 225, 0.9);
  border-radius: 28px;
  display: flex;
  align-items: center;
  padding: 4px 6px 4px 20px;
  box-shadow: 0 10px 25px rgba(99, 40, 189, 0.05);
  transition: border-color 0.25s, box-shadow 0.25s;
}
.hero-search-box:focus-within {
  border-color: #6328bd;
  box-shadow: 0 10px 25px rgba(99, 40, 189, 0.1);
}
.box-search-icon {
  font-size: 18px;
  color: #8a8394;
  margin-right: 12px;
}
.hero-search-box :deep(.n-input) {
  flex: 1;
  --n-border: none !important;
  --n-border-hover: none !important;
  --n-border-focus: none !important;
  --n-box-shadow-focus: none !important;
  font-size: 15px;
  background-color: transparent !important;
}
.box-submit-btn {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background-color: #6328bd;
  border: none;
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 0.25s, transform 0.15s;
}
.box-submit-btn:hover:not(:disabled) {
  background-color: #52209e;
  transform: scale(1.05);
}
.box-submit-btn:disabled {
  background-color: #ccc;
  cursor: not-allowed;
  opacity: 0.6;
}
.arrow-icon {
  font-size: 20px;
  font-weight: bold;
}
.hero-image-wrapper {
  display: flex;
  justify-content: center;
  align-items: center;
  position: relative;
}
.hero-3d-img {
  max-width: 520px;
  width: 100%;
  height: auto;
  animation: float 6s ease-in-out infinite;
}
.hero-video-player {
  max-width: 580px;
  width: 100%;
  height: auto;
  border-radius: 20px;
  box-shadow: 0 16px 40px rgba(99, 40, 189, 0.2);
  border: 2px solid rgba(99, 40, 189, 0.15);
  background: #000;
  display: block;
  transition: transform 0.3s ease, box-shadow 0.3s ease;
}
.hero-video-player:hover {
  transform: scale(1.02);
  box-shadow: 0 20px 48px rgba(99, 40, 189, 0.28);
}

@keyframes float {
  0% { transform: translateY(0px); }
  50% { transform: translateY(-10px); }
  100% { transform: translateY(0px); }
}

/* Main Content Styles */
.main-content {
  max-width: 1360px;
  margin: 0 auto;
  padding: 48px 40px 80px 40px;
}

/* Highlight Cards Styles */
.highlight-cards {
  margin-bottom: 56px;
}
.highlight-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 24px;
}
.highlight-card {
  background: #ffffff;
  border: 1px solid rgba(229, 226, 232, 0.7);
  border-radius: 16px;
  padding: 28px;
  display: flex;
  justify-content: space-between;
  box-shadow: 0 4px 20px rgba(36, 24, 48, 0.02);
  transition: transform 0.25s, box-shadow 0.25s, border-color 0.25s;
  overflow: hidden;
}
.highlight-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 10px 30px rgba(99, 40, 189, 0.08);
  border-color: rgba(99, 40, 189, 0.2);
}
.card-left {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  z-index: 2;
}
.card-tag {
  display: flex;
  gap: 16px;
  align-items: flex-start;
}
.tag-icon {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22px;
  flex-shrink: 0;
}
.purple-bg {
  background-color: #eee5ff;
}
.green-bg {
  background-color: #e2f8f0;
}
.tag-text h3 {
  font-size: 18px;
  font-weight: 700;
  color: #1a1523;
  margin: 0 0 6px 0;
}
.tag-text p {
  font-size: 14px;
  color: #312b3b;
  font-weight: 500;
  margin: 0 0 4px 0;
}
.tag-text .sub-desc {
  font-size: 13px;
  color: #8c8594;
  margin: 0;
}
.card-time {
  font-size: 13px;
  color: #716a7a;
  margin: 18px 0;
}
.action-btn {
  align-self: flex-start;
  height: 36px;
  font-weight: 600;
  font-size: 13px;
  transition: transform 0.15s;
}
.action-btn:hover {
  transform: translateY(-1px);
}
.purple-btn {
  background-color: #6328bd;
  border: none;
}
.purple-btn:hover {
  background-color: #52209e;
}
.green-btn {
  background-color: #00bfa5;
  border: none;
}
.green-btn:hover {
  background-color: #009688;
}
.card-right {
  width: 140px;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
}
.card-3d-img {
  max-width: 100%;
  height: auto;
  max-height: 120px;
  filter: drop-shadow(0 8px 16px rgba(0,0,0,0.06));
}

/* Office Scenarios Styles */
.office-scenarios-section {
  width: 100%;
}
.section-title-wrapper {
  margin-bottom: 24px;
}
.section-title-wrapper h2 {
  font-size: 22px;
  font-weight: 700;
  color: #1a1523;
  margin: 0 0 6px 0;
}
.section-title-wrapper p {
  font-size: 14px;
  color: #7c7685;
  margin: 0;
}
.scenarios-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}
.scenario-card {
  background: #ffffff;
  border: 1px solid rgba(229, 226, 232, 0.6);
  border-radius: 12px;
  padding: 16px;
  display: flex;
  align-items: center;
  gap: 14px;
  cursor: pointer;
  transition: transform 0.2s, box-shadow 0.2s, border-color 0.2s;
}
.scenario-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 20px rgba(99, 40, 189, 0.06);
  border-color: rgba(99, 40, 189, 0.25);
}
.scenario-icon-box {
  width: 42px;
  height: 42px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.scenario-icon {
  font-size: 20px;
}
.scenario-content {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.scenario-name {
  font-size: 15px;
  font-weight: 700;
  color: #252230;
  margin-bottom: 4px;
}
.scenario-desc {
  font-size: 12px;
  color: #8c8594;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 1.4;
  min-height: 33.6px;
}
.scenario-chevron {
  font-size: 16px;
  color: #b3aebc;
  font-weight: bold;
  padding-left: 4px;
  transition: transform 0.2s, color 0.2s;
}
.scenario-card:hover .scenario-chevron {
  transform: translateX(2px);
  color: #6328bd;
}

/* SVG Icon Styles */
.search-icon-svg {
  width: 16px;
  height: 16px;
  opacity: 0.65;
  vertical-align: middle;
}
.box-search-icon-svg {
  width: 20px;
  height: 20px;
  opacity: 0.65;
  margin-right: 12px;
}
.card-icon-svg {
  width: 22px;
  height: 22px;
  object-fit: contain;
}
.desc-icon-svg {
  width: 14px;
  height: 14px;
  vertical-align: text-bottom;
  margin-right: 4px;
  opacity: 0.7;
}
.scenario-icon-svg {
  width: 22px;
  height: 22px;
  object-fit: contain;
  transition: transform 0.25s ease;
}
.scenario-card:hover .scenario-icon-svg {
  transform: scale(1.1);
}

/* Responsive Overrides */
@media (max-width: 1024px) {
  .scenarios-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}
@media (max-width: 860px) {
  .hero-container {
    grid-template-columns: 1fr;
    text-align: center;
    gap: 32px;
  }
  .hero-info {
    align-items: center;
  }
  .hero-search-box {
    margin: 0 auto;
  }
  .highlight-grid {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 600px) {
  .nav {
    padding: 0 16px;
  }
  .nav-menu {
    display: none;
  }
  .search-wrapper {
    display: none;
  }
  .main-content {
    padding: 24px 16px 48px 16px;
  }
  .scenarios-grid {
    grid-template-columns: 1fr;
  }
  .hero-info h1 {
    font-size: 32px;
  }
  .highlight-card {
    flex-direction: column;
    gap: 20px;
  }
  .card-right {
    width: 100%;
    justify-content: flex-start;
  }
  .card-3d-img {
    max-height: 100px;
  }
}

/* Chat Interface Styles */
.chat-container {
  display: flex;
  flex-direction: column;
  height: 100svh;
  min-height: 560px;
  color: #24212a;
  background: #f5f6f8;
  overflow: hidden;
}

.chat-header {
  height: 60px;
  flex: 0 0 64px;
  border-bottom: 1px solid #e5e3e8;
  display: flex;
  align-items: center;
  padding: 0 max(20px, calc((100% - 960px) / 2));
  gap: 16px;
  background: white;
}

.back-btn {
  color: #625c69;
}
.back-btn:hover {
  color: #6328bd;
}

.chat-title {
  font-size: 18px;
  font-weight: 700;
}

.chat-messages-area {
  flex: 1;
  width: min(960px, 100%);
  margin: 0 auto;
  overflow-y: auto;
  padding: 32px 24px 40px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.chat-bubble-row {
  display: flex;
  gap: 12px;
  max-width: 85%;
}

.chat-bubble-row.user {
  align-self: flex-end;
  flex-direction: row-reverse;
}

.chat-bubble-row.coach {
  align-self: flex-start;
}

.avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  color: #5c2ca7;
  background: #ece5f7;
  display: grid;
  place-items: center;
  font-size: 20px;
  flex-shrink: 0;
  border: 1px solid #dfd4ef;
}

.chat-bubble-row.user .avatar {
  color: white;
  background: #6328bd;
}

.bubble-content {
  display: flex;
  flex-direction: column;
}

.bubble-sender-name {
  font-size: 12px;
  color: #8a8490;
  margin-bottom: 4px;
  margin-left: 2px;
}

.chat-bubble-row.user .bubble-sender-name {
  text-align: right;
  margin-right: 2px;
}

.bubble-text {
  padding: 12px 16px;
  border-radius: 12px;
  font-size: 15px;
  line-height: 1.6;
}

.chat-bubble-row.user .bubble-text {
  background: #6328bd;
  color: white;
  border-top-right-radius: 2px;
}

.chat-bubble-row.coach .bubble-text {
  background: white;
  border: 1px solid #e5e2e9;
  color: #302c35;
  box-shadow: 0 4px 16px rgba(36, 24, 48, .05);
  border-top-left-radius: 2px;
}

/* Loading Dots */
.loading-dots {
  display: flex;
  align-items: center;
  gap: 7px;
  width: 48px;
  height: 22px;
  padding: 4px 5px;
}

.loading-dots span {
  width: 8px;
  height: 8px;
  background: linear-gradient(135deg, #9b6de3 0%, #5c27b8 55%, #cb78d8 100%);
  border-radius: 50%;
  display: inline-block;
  box-shadow: 0 2px 8px rgba(98, 40, 189, .24);
  animation: thinking-flow 1.15s infinite ease-in-out both;
}

.loading-dots span:nth-child(1) { animation-delay: -0.3s; }
.loading-dots span:nth-child(2) { animation-delay: -0.15s; }
.loading-dots span:nth-child(3) { animation-delay: 0s; }

@keyframes thinking-flow {
  0%, 65%, 100% {
    opacity: .3;
    transform: translateY(2px) scale(.72);
    filter: saturate(.75);
  }
  32% {
    opacity: 1;
    transform: translateY(-3px) scale(1.08);
    filter: saturate(1.25);
  }
}

/* Matched Cards Container */
.matched-cards-container {
  margin: 16px 0;
  padding: 18px;
  background: #eeeaf4;
  border-radius: 8px;
  border: 1px solid #dfd8e8;
}

.matched-title {
  font-size: 15px;
  font-weight: 700;
  margin-bottom: 12px;
  color: #5b2b9e;
}

.match-card {
  height: 100%;
  background: white;
  border-color: #e1dde6;
  color: #28242d;
}

.match-card :deep(.n-card-header__main) {
  color: #28242d;
  font-size: 15px;
}

.match-desc {
  font-size: 13px;
  color: #77717d;
  margin-top: 0;
  margin-bottom: 12px;
  min-height: 36px;
  line-height: 1.5;
}

.match-meta {
  margin-bottom: 8px;
}

.chat-input-bar {
  flex: 0 0 auto;
  padding: 16px 20px 20px;
  border-top: 1px solid #e2dfe6;
  background: white;
  box-shadow: 0 -8px 24px rgba(30, 20, 40, .04);
  transition: background 0.15s;
}
.chat-input-bar.drag-over {
  background: #f0e9f9;
  border-color: #9a72d0;
}

/* Pending file previews */
.pending-files {
  width: min(960px, 100%);
  margin: 0 auto 8px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.pending-file {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px 4px 4px;
  background: #f0e9f9;
  border: 1px solid #dfd4ef;
  border-radius: 20px;
  font-size: 12px;
}
.pending-file img {
  width: 28px;
  height: 28px;
  object-fit: cover;
  border-radius: 4px;
}
.file-icon { font-size: 16px; }
.file-name { max-width: 100px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

/* Attach button */
.attach-btn {
  flex-shrink: 0;
  align-self: flex-end;
  margin-bottom: 2px;
  padding: 4px 8px;
  height: auto;
}
.attach-icon { font-size: 18px; }

/* Message attachments (user-uploaded images) */
.msg-attachments {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}
.msg-attachment-img.floating {
  max-width: 160px;
  max-height: 120px;
  border-radius: 12px;
  border: 2px solid #dfd4ef;
  box-shadow: 0 4px 16px rgba(99, 40, 189, 0.12);
  cursor: pointer;
  transition: transform 0.15s, box-shadow 0.15s;
}
.msg-attachment-img.floating:hover {
  transform: scale(1.03);
  box-shadow: 0 6px 20px rgba(99, 40, 189, 0.2);
}
.msg-attachment-img {
  max-width: 200px;
  max-height: 150px;
  object-fit: cover;
  border-radius: 8px;
  border: 1px solid #e5e2e9;
  cursor: pointer;
}

/* AI generated image */
.msg-generated-image {
  position: relative;
  display: inline-block;
  margin-top: 10px;
}
.msg-generated-image img {
  max-width: 320px;
  max-height: 240px;
  object-fit: cover;
  border-radius: 10px;
  border: 1px solid #dfd8e8;
  display: block;
}
.img-zoom-btn {
  position: absolute;
  bottom: 8px;
  right: 8px;
  background: rgba(255,255,255,0.9);
  border-radius: 50%;
  width: 32px;
  height: 32px;
  display: grid;
  place-items: center;
  font-size: 14px;
  text-decoration: none;
  box-shadow: 0 2px 8px rgba(0,0,0,0.15);
}
.img-zoom-btn:hover { background: white; }

/* AI generated audio */
.msg-audio {
  margin-top: 10px;
}
.msg-audio audio {
  height: 36px;
  border-radius: 18px;
  background: #f0e9f9;
}

.chat-input-inner {
  width: min(960px, 100%);
  margin: 0 auto;
  display: flex;
  gap: 12px;
  align-items: flex-end;
}

.chat-input-bar :deep(.n-input) {
  background: #faf9fb;
  border-color: #d9d5de;
  color: #28242d;
}

.chat-input-bar :deep(.n-input__placeholder) {
  color: #99939e;
}

.chat-send-btn {
  min-width: 80px;
  --n-color: #6328bd !important;
  --n-color-hover: #7339c8 !important;
  --n-color-pressed: #52209e !important;
  --n-border: 1px solid #6328bd !important;
  --n-border-hover: 1px solid #7339c8 !important;
}

.match-start-btn {
  --n-color: #6328bd !important;
  --n-color-hover: #7339c8 !important;
  --n-color-pressed: #52209e !important;
  --n-border: 1px solid #6328bd !important;
  --n-border-hover: 1px solid #7339c8 !important;
}

/* Markdown Rendering Custom Styles */
.markdown-body :deep(h1),
.markdown-body :deep(h2),
.markdown-body :deep(h3) {
  color: #28242d;
  margin-top: 12px;
  margin-bottom: 6px;
}
.markdown-body :deep(h3) { font-size: 16px; font-weight: 700; }
.markdown-body :deep(p) {
  margin-top: 0;
  margin-bottom: 8px;
}
.markdown-body :deep(ul),
.markdown-body :deep(ol) {
  margin-top: 0;
  margin-bottom: 8px;
  padding-left: 20px;
}
.markdown-body :deep(li) {
  margin-bottom: 4px;
}
.markdown-body :deep(pre) {
  background: #f3f0f6;
  border: 1px solid #dfd9e6;
  padding: 12px;
  border-radius: 6px;
  overflow-x: auto;
  margin: 10px 0;
  font-family: Fira Code, Courier, monospace;
}
.markdown-body :deep(code) {
  font-family: Fira Code, Courier, monospace;
  font-size: 13px;
  background: #f0ebf5;
  padding: 2px 4px;
  border-radius: 3px;
  color: #6626a8;
}
.markdown-body :deep(pre code) {
  background: transparent;
  padding: 0;
  border-radius: 0;
  color: #3e3348;
}
.markdown-body :deep(a) {
  color: #6328bd;
  text-decoration: underline;
}
.markdown-body :deep(a:hover) {
  color: #4e1695;
}

@media (max-width: 640px) {
  .chat-header { padding: 0 14px; }
  .chat-messages-area { padding: 24px 14px 28px; }
  .chat-bubble-row { max-width: 94%; }
  .chat-input-bar { padding: 12px 14px 14px; }
  .chat-input-inner { gap: 8px; }
  .chat-send-btn { min-width: 64px; }
}

/* Workshop Modal Styles */
.modal-workshop-body {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 4px 0;
}

.workshop-meta-row {
  display: flex;
  gap: 16px;
  flex-wrap: wrap;
  background: #f7f4fc;
  border-radius: 14px;
  padding: 16px;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 1;
  min-width: 220px;
}

.meta-icon {
  font-size: 24px;
}

.meta-label {
  display: block;
  font-size: 12px;
  color: #787085;
}

.meta-val {
  font-size: 14px;
  font-weight: 700;
  color: #2b2535;
}

.workshop-desc-text {
  font-size: 14px;
  line-height: 1.6;
  color: #4a4455;
  margin: 0;
}

.workshop-gallery-box {
  background: #faf8fd;
  border: 1px solid #e9e3f3;
  border-radius: 14px;
  padding: 16px;
}

.gallery-title {
  font-size: 14px;
  font-weight: 700;
  color: #2b2535;
  margin: 0 0 12px 0;
}

.workshop-poster-flow {
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
}

.workshop-poster-card {
  position: relative;
  width: 100%;
  border-radius: 12px;
  overflow: hidden;
  cursor: pointer;
  border: 1px solid #dfd7eb;
  background: #111018;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08);
}

.workshop-poster-img {
  width: 100%;
  height: auto;
  display: block;
  object-fit: contain;
}

.workshop-poster-hover {
  position: absolute;
  top: 12px;
  right: 12px;
  background: rgba(99, 40, 189, 0.85);
  color: white;
  font-size: 12px;
  font-weight: 700;
  padding: 4px 12px;
  border-radius: 16px;
  backdrop-filter: blur(4px);
  opacity: 0.85;
  transition: opacity 0.2s ease;
}

.workshop-poster-card:hover .workshop-poster-hover {
  opacity: 1;
}


.empty-images-placeholder {
  font-size: 13px;
  color: #9c94a6;
  text-align: center;
  padding: 16px;
}

.booking-form-box {
  border-top: 1px solid #eae5f2;
  padding-top: 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.form-title {
  font-size: 15px;
  font-weight: 700;
  color: #2b2535;
  margin: 0;
}

.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}

@media (max-width: 600px) {
  .form-grid {
    grid-template-columns: 1fr;
  }
}

.form-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.form-field label {
  font-size: 12px;
  font-weight: 700;
  color: #554e60;
}

.form-action-row {
  display: flex;
  justify-content: flex-end;
  margin-top: 8px;
}

.modal-submit-btn {
  padding-left: 32px;
  padding-right: 32px;
  font-weight: 700;
  background: linear-gradient(135deg, #00bfa5 0%, #00897b 100%);
  border: none;
}

.user-profile-menu {
  display: flex;
  align-items: center;
}
.user-trigger {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 20px;
  transition: background-color 0.2s;
}
.user-trigger:hover {
  background-color: #f3f0f9;
}
.user-avatar {
  background-color: #f0e6ff;
  border: 1px solid rgba(99, 40, 189, 0.1);
}
.user-nickname {
  font-size: 14px;
  font-weight: 600;
  color: #4a4553;
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
}
.user-trigger.is-vip-user .user-nickname {
  color: #8A5A00;
  font-weight: 700;
}
</style>
