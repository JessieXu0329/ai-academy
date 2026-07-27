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
  heroVideoUrl: '',
  communityQrCode: ''
})

const showOfflineModal = ref(false)
const showLightboxModal = ref(false)
const showCommunityModal = ref(false)
const lightboxImgUrl = ref('')

function openCommunityModal() {
  showCommunityModal.value = true
}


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

            <!-- Card 3: 加入社群 -->
            <div class="highlight-card community-card">
              <div class="card-left">
                <div class="card-tag">
                  <div class="tag-icon cyan-bg">
                    <img src="../../images/chat-svgrepo-com.svg" class="card-icon-svg" />
                  </div>
                  <div class="tag-text">
                    <h3>加入社群</h3>
                    <p>官方 AI 学员交流群</p>
                    <p class="sub-desc">实时答疑、资料分享、同行交流</p>
                  </div>
                </div>
                <div class="card-time">
                  <img src="../../images/bell-svgrepo-com.svg" class="desc-icon-svg" /> 微信扫码加入官方交流群
                </div>
                <n-button type="primary" round class="action-btn cyan-btn" @click="openCommunityModal">扫码加入社群</n-button>
              </div>
              <div class="card-right">
                <img src="../../images/community_illustration.png" alt="社群交流" class="card-3d-img" />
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
      <n-modal v-model:show="showLightboxModal" preset="card" style="width: min(85vw, 560px); background: var(--tech-bg-deep);" title="海报详情大图查看">
        <div style="display: flex; justify-content: center; align-items: center; padding: 10px 0;">
          <img :src="lightboxImgUrl" alt="活动风采" style="max-width: 100%; max-height: 70vh; object-fit: contain; border-radius: 8px; box-shadow: 0 8px 30px rgba(0,0,0,0.5);" />
        </div>
      </n-modal>

      <!-- Community QR Code Modal -->
      <n-modal v-model:show="showCommunityModal" preset="card" class="community-qr-modal" :bordered="false">
        <div class="community-qr-content">
          <div v-if="liveSettings.communityQrCode" class="community-qr-frame">
            <img :src="formatImageUrl(liveSettings.communityQrCode)" alt="微信群聊二维码" class="community-qr-image" />
          </div>
          <div v-if="liveSettings.communityQrCode" class="community-qr-copy">
            <p class="community-qr-title">📱 请打开微信“扫一扫”</p>
            <p class="community-qr-description">加入官方 AI 学员社群，实时获取最新课程通知、直播提醒与专属学习资料。</p>
          </div>
          <div v-else style="padding: 36px 16px; text-align: center; background: rgba(15, 23, 42, 0.8); border-radius: 16px; border: 1px dashed rgba(0, 242, 254, 0.3); width: 100%;">
            <span style="font-size: 42px; display: block; margin-bottom: 12px;">💬</span>
            <p style="font-weight: 700; color: var(--tech-text-primary); margin: 0 0 6px 0; font-size: 16px;">暂未上传社群二维码</p>
            <p style="font-size: 13px; color: var(--tech-text-secondary); margin: 0;">请管理员登录后台系统（/admin）在"活动与直播管理"中上传微信群二维码。</p>
          </div>
        </div>
      </n-modal>


    </div>
  </n-layout>
</template>


<style scoped>
:global(*) { box-sizing: border-box; }
:global(body) { margin: 0; font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Microsoft YaHei", sans-serif; color: var(--tech-text-primary); background: var(--tech-bg-light); }

/* General Landing Page Layout */
.landing-page {
  min-height: 100vh;
  background-color: var(--tech-bg-light);
  color: var(--tech-text-primary);
}

:global(.community-qr-modal) {
  width: min(90vw, 360px) !important;
  border-radius: 8px !important;
}

.community-qr-content {
  display: grid;
  place-items: center;
  width: 100%;
}

.community-qr-frame {
  width: 100%;
  aspect-ratio: 1;
  overflow: hidden;
  background: #ffffff;
  border: 1px solid rgba(113, 189, 255, 0.28);
  border-radius: 8px;
}

.community-qr-image {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
}

.community-qr-copy {
  width: 100%;
  margin-top: 20px;
  text-align: center;
}

.community-qr-title {
  margin: 0 0 6px;
  color: var(--tech-text-primary);
  font-size: 15px;
  font-weight: 700;
}

.community-qr-description {
  margin: 0;
  color: var(--tech-text-secondary);
  font-size: 13px;
  line-height: 1.5;
}

.hero-section {
  background:
    radial-gradient(ellipse at 50% 0%, rgba(59, 130, 246, 0.08) 0%, transparent 60%),
    radial-gradient(ellipse at 80% 60%, rgba(37, 99, 235, 0.05) 0%, transparent 40%),
    var(--tech-bg-light);
  padding: 60px 0;
  border-bottom: 1px solid rgba(126, 174, 219, 0.18);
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
  background: rgba(37, 99, 235, 0.06);
  border: 1px solid rgba(37, 99, 235, 0.18);
  border-radius: 20px;
  color: var(--tech-primary-light);
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 24px;
}
.badge-dot {
  font-size: 10px;
  color: var(--tech-primary-light);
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
  color: var(--tech-text-primary);
  margin: 0 0 16px 0;
  letter-spacing: -0.5px;
}
.hero-info .subtitle {
  font-size: 16px;
  color: var(--tech-text-secondary);
  margin: 0 0 32px 0;
  line-height: 1.6;
}
.hero-search-box {
  width: min(540px, 100%);
  height: 56px;
  background: var(--tech-surface);
  border: 1px solid rgba(126, 174, 219, 0.22);
  border-radius: 28px;
  display: flex;
  align-items: center;
  padding: 4px 6px 4px 20px;
  box-shadow: 0 4px 16px rgba(15, 23, 42, 0.04);
  backdrop-filter: blur(10px);
  transition: border-color 0.25s, box-shadow 0.25s;
}
.hero-search-box:focus-within {
  border-color: var(--tech-primary-light);
  box-shadow: 0 4px 20px rgba(37, 99, 235, 0.15);
}
.box-search-icon {
  font-size: 18px;
  color: var(--tech-text-muted);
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
  --n-placeholder-color: var(--tech-text-muted) !important;
  color: var(--tech-text-primary) !important;
}
.box-submit-btn {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: linear-gradient(135deg, #2563eb 0%, #38bdf8 100%);
  border: none;
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.25s;
  box-shadow: 0 3px 10px rgba(37, 99, 235, 0.25);
}
.box-submit-btn:hover:not(:disabled) {
  background: linear-gradient(135deg, #1d4ed8 0%, #2563eb 100%);
  transform: scale(1.05);
  box-shadow: 0 5px 16px rgba(37, 99, 235, 0.35);
}
.box-submit-btn:disabled {
  background: rgba(148, 163, 184, 0.3);
  cursor: not-allowed;
  opacity: 0.6;
  box-shadow: none;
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
  box-shadow: 0 10px 30px rgba(15, 23, 42, 0.08);
  border: 2px solid rgba(126, 174, 219, 0.18);
  background: #000;
  display: block;
  transition: transform 0.3s ease, box-shadow 0.3s ease;
}
.hero-video-player:hover {
  transform: scale(1.02);
  box-shadow: 0 14px 36px rgba(37, 99, 235, 0.15);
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
  grid-template-columns: repeat(3, 1fr);
  gap: 24px;
}
@media (max-width: 1100px) {
  .highlight-grid {
    grid-template-columns: 1fr;
  }
}
.highlight-card {
  background: var(--tech-surface);
  border: 1px solid rgba(126, 174, 219, 0.20);
  border-radius: 16px;
  padding: 24px;
  display: flex;
  justify-content: space-between;
  box-shadow: 0 3px 12px rgba(15, 23, 42, 0.03);
  backdrop-filter: blur(12px);
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  overflow: hidden;
}
.highlight-card:hover {
  transform: translateY(-3px);
  border-color: rgba(37, 99, 235, 0.3);
  box-shadow: 0 8px 24px rgba(37, 99, 235, 0.1);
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
  gap: 14px;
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
  background: linear-gradient(135deg, #2563eb 0%, #38bdf8 100%) !important;
  box-shadow: 0 3px 10px rgba(37, 99, 235, 0.2);
}
.tag-text h3 {
  font-size: 18px;
  font-weight: 700;
  color: var(--tech-text-primary);
  margin: 0 0 6px 0;
}
.tag-text p {
  font-size: 14px;
  color: var(--tech-text-secondary);
  font-weight: 500;
  margin: 0 0 4px 0;
}
.tag-text .sub-desc {
  font-size: 13px;
  color: var(--tech-text-muted);
  margin: 0;
}
.card-time {
  font-size: 13px;
  color: var(--tech-text-muted);
  margin: 16px 0;
  display: flex;
  align-items: center;
  gap: 6px;
}
.action-btn {
  align-self: flex-start;
  height: 36px;
  font-weight: 600;
  font-size: 13px;
  color: #ffffff !important;
  transition: all 0.25s;
}
.action-btn:hover {
  transform: translateY(-1px);
}
.purple-btn, .green-btn, .cyan-btn {
  background: linear-gradient(135deg, #2563eb 0%, #38bdf8 100%) !important;
  border: none !important;
  box-shadow: 0 3px 10px rgba(37, 99, 235, 0.2) !important;
}

.purple-btn:hover, .green-btn:hover, .cyan-btn:hover {
  background: linear-gradient(135deg, #1d4ed8 0%, #2563eb 100%) !important;
  box-shadow: 0 5px 14px rgba(37, 99, 235, 0.3) !important;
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
  max-height: 110px;
  border-radius: 14px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.3), 0 0 15px rgba(56, 189, 248, 0.12);
  transition: transform 0.3s ease;
}

.highlight-card:hover .card-3d-img {
  transform: scale(1.05);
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
  color: var(--tech-text-primary);
  margin: 0 0 6px 0;
}
.section-title-wrapper p {
  font-size: 14px;
  color: var(--tech-text-muted);
  margin: 0;
}
.scenarios-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}
.scenario-card {
  background: var(--tech-surface);
  border: 1px solid rgba(126, 174, 219, 0.20);
  border-radius: 12px;
  padding: 16px;
  display: flex;
  align-items: center;
  gap: 14px;
  cursor: pointer;
  transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.03);
}
.scenario-card:hover {
  transform: translateY(-2px);
  border-color: rgba(37, 99, 235, 0.3);
  box-shadow: 0 6px 20px rgba(37, 99, 235, 0.1);
}
.scenario-icon-box {
  width: 42px;
  height: 42px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  background: linear-gradient(135deg, #2563eb 0%, #38bdf8 100%) !important;
  box-shadow: 0 3px 10px rgba(37, 99, 235, 0.2);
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
  color: var(--tech-text-primary);
  margin-bottom: 4px;
}
.scenario-desc {
  font-size: 12px;
  color: var(--tech-text-muted);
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
  color: var(--tech-text-muted);
  font-weight: bold;
  padding-left: 4px;
  transition: transform 0.2s, color 0.2s;
}
.scenario-card:hover .scenario-chevron {
  transform: translateX(3px);
  color: var(--tech-primary-light);
}

/* SVG Icon Styles - Pure White Icons */
.search-icon-svg {
  width: 16px;
  height: 16px;
  opacity: 0.75;
  vertical-align: middle;
}
.box-search-icon-svg {
  width: 20px;
  height: 20px;
  opacity: 0.75;
  margin-right: 12px;
}
.card-icon-svg {
  width: 22px;
  height: 22px;
  object-fit: contain;
  filter: brightness(0) invert(1) !important;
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
  filter: brightness(0) invert(1) !important;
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
  color: var(--tech-text-primary);
  background: var(--tech-bg-dark);
  overflow: hidden;
}

.chat-header {
  height: 60px;
  flex: 0 0 64px;
  border-bottom: 1px solid var(--tech-card-border);
  display: flex;
  align-items: center;
  padding: 0 max(20px, calc((100% - 960px) / 2));
  gap: 16px;
  background: var(--tech-surface);
}

.back-btn {
  color: var(--tech-text-secondary);
}
.back-btn:hover {
  color: var(--tech-primary);
}

.chat-title {
  font-size: 18px;
  font-weight: 700;
  color: var(--tech-text-primary);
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
  color: var(--tech-primary);
  background: rgba(0, 242, 254, 0.15);
  display: grid;
  place-items: center;
  font-size: 20px;
  flex-shrink: 0;
  border: 1px solid rgba(0, 242, 254, 0.3);
}

.chat-bubble-row.user .avatar {
  color: white;
  background: linear-gradient(135deg, #00c6ff 0%, #0072ff 100%);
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
  background: linear-gradient(135deg, #00c6ff 0%, #0072ff 100%);
  color: white;
  border-top-right-radius: 2px;
}

.chat-bubble-row.coach .bubble-text {
  background: var(--tech-surface);
  border: 1px solid var(--tech-card-border);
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
  background: linear-gradient(135deg, #00f2fe 0%, #0072ff 55%, #38bdf8 100%);
  border-radius: 50%;
  display: inline-block;
  box-shadow: 0 2px 8px rgba(0, 242, 254, 0.4);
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
  background: var(--tech-surface-soft);
  border-radius: 8px;
  border: 1px solid var(--tech-card-border);
}

.matched-title {
  font-size: 15px;
  font-weight: 700;
  margin-bottom: 12px;
  color: #5b2b9e;
}

.match-card {
  height: 100%;
  background: var(--tech-surface);
  border-color: var(--tech-card-border);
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
  border-top: 1px solid rgba(56, 189, 248, 0.15);
  background: rgba(15, 23, 42, 0.9);
  box-shadow: 0 -8px 24px rgba(0, 0, 0, 0.3);
  transition: background 0.15s;
}
.chat-input-bar.drag-over {
  background: rgba(0, 242, 254, 0.08);
  border-color: var(--tech-primary);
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
  background: rgba(0, 242, 254, 0.08);
  border: 1px solid rgba(0, 242, 254, 0.2);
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
  border: 2px solid rgba(0, 242, 254, 0.3);
  box-shadow: 0 4px 16px rgba(0, 242, 254, 0.15);
  cursor: pointer;
  transition: transform 0.15s, box-shadow 0.15s;
}
.msg-attachment-img.floating:hover {
  transform: scale(1.03);
  box-shadow: 0 6px 20px rgba(0, 242, 254, 0.25);
}
.msg-attachment-img {
  max-width: 200px;
  max-height: 150px;
  object-fit: cover;
  border-radius: 8px;
  border: 1px solid rgba(0, 242, 254, 0.2);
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
  border: 1px solid var(--tech-card-border);
  display: block;
}
.img-zoom-btn {
  position: absolute;
  bottom: 8px;
  right: 8px;
  background: rgba(18,35,61,0.92);
  border-radius: 50%;
  width: 32px;
  height: 32px;
  display: grid;
  place-items: center;
  font-size: 14px;
  text-decoration: none;
  box-shadow: 0 2px 8px rgba(0,0,0,0.15);
}
.img-zoom-btn:hover { background: var(--tech-surface); }

/* AI generated audio */
.msg-audio {
  margin-top: 10px;
}
.msg-audio audio {
  height: 36px;
  border-radius: 18px;
  background: var(--tech-surface-soft);
}

.chat-input-inner {
  width: min(960px, 100%);
  margin: 0 auto;
  display: flex;
  gap: 12px;
  align-items: flex-end;
}

.chat-input-bar :deep(.n-input) {
  background: var(--tech-surface);
  border-color: var(--tech-card-border);
  color: #28242d;
}

.chat-input-bar :deep(.n-input__placeholder) {
  color: #99939e;
}

.chat-send-btn {
  min-width: 80px;
  --n-color: #00f2fe !important;
  --n-color-hover: #38bdf8 !important;
  --n-color-pressed: #0072ff !important;
  --n-border: 1px solid #00f2fe !important;
  --n-border-hover: 1px solid #38bdf8 !important;
}

.match-start-btn {
  --n-color: #00f2fe !important;
  --n-color-hover: #38bdf8 !important;
  --n-color-pressed: #0072ff !important;
  --n-border: 1px solid #00f2fe !important;
  --n-border-hover: 1px solid #38bdf8 !important;
}

/* Markdown Rendering Custom Styles */
.markdown-body :deep(h1),
.markdown-body :deep(h2),
.markdown-body :deep(h3) {
  color: var(--tech-text-primary);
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
  background: var(--tech-surface-soft);
  border: 1px solid var(--tech-card-border);
  padding: 12px;
  border-radius: 6px;
  overflow-x: auto;
  margin: 10px 0;
  font-family: Fira Code, Courier, monospace;
}
.markdown-body :deep(code) {
  font-family: Fira Code, Courier, monospace;
  font-size: 13px;
  background: var(--tech-surface-soft);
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
  color: var(--tech-primary);
  text-decoration: underline;
}
.markdown-body :deep(a:hover) {
  color: var(--tech-accent);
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
  background: rgba(15, 23, 42, 0.6);
  border: 1px solid rgba(0, 242, 254, 0.15);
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
  color: var(--tech-text-muted);
}

.meta-val {
  font-size: 14px;
  font-weight: 700;
  color: var(--tech-text-primary);
}

.workshop-desc-text {
  font-size: 14px;
  line-height: 1.6;
  color: var(--tech-text-secondary);
  margin: 0;
}

.workshop-gallery-box {
  background: rgba(15, 23, 42, 0.6);
  border: 1px solid rgba(0, 242, 254, 0.15);
  border-radius: 14px;
  padding: 16px;
}

.gallery-title {
  font-size: 14px;
  font-weight: 700;
  color: var(--tech-text-primary);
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
  border: 1px solid rgba(0, 242, 254, 0.2);
  background: #111018;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.3);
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
  background: rgba(0, 242, 254, 0.8);
  color: #070b14;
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
  border-top: 1px solid var(--tech-card-border);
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
  background-color: var(--tech-surface-soft);
}
.user-avatar {
  background-color: var(--tech-surface-soft);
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

/* 📱 Mobile Responsive Adaptation (手机比例响应式适配) */
@media (max-width: 900px) {
  .hero-container {
    grid-template-columns: 1fr;
    gap: 32px;
    padding: 0 20px;
  }
  .hero-info h1 {
    font-size: 32px;
  }
  .hero-image-wrapper {
    width: 100%;
    max-width: 100%;
  }
  .hero-video-player {
    max-width: 100%;
  }
}

@media (max-width: 768px) {
  .nav {
    height: 60px;
    padding: 0 16px;
  }
  .nav-left {
    gap: 12px;
  }
  .main-content {
    padding: 24px 16px 60px 16px;
  }
  .hero-section {
    padding: 32px 0;
  }
  .hero-info h1 {
    font-size: 26px;
    margin-bottom: 12px;
  }
  .hero-info .subtitle {
    font-size: 14px;
    margin-bottom: 20px;
  }
  .eyebrow-badge {
    font-size: 12px;
    padding: 4px 10px;
    margin-bottom: 16px;
  }
  .hero-search-box {
    height: 48px;
    padding: 4px 6px 4px 14px;
  }
  .highlight-grid {
    grid-template-columns: 1fr;
    gap: 16px;
  }
  .highlight-card {
    padding: 20px;
    flex-direction: column;
    gap: 16px;
  }
  .card-right {
    display: none;
  }
  .scenarios-grid {
    grid-template-columns: 1fr;
    gap: 12px;
  }
  .scenario-card {
    padding: 14px 16px;
  }
  .workshop-meta-row {
    flex-direction: column;
    gap: 10px;
    padding: 12px;
  }
  .meta-item {
    min-width: auto;
  }
}

@media (max-width: 480px) {
  .hero-info h1 {
    font-size: 24px;
  }
  .action-btn {
    width: 100%;
  }
  .workshop-poster-hover {
    font-size: 11px;
    padding: 3px 8px;
  }
}
</style>
