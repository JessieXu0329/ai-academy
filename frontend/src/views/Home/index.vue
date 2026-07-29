<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { backendApi, liveApi, formatImageUrl, tagApi } from '../../api/backend'
import { TOOL_CATEGORIES } from '../../utils/tools'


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
const knowledgePreview = ref<Array<{ id: string; title: string; description?: string | null }>>([])
const toolPreview = ref<Array<{ id: string; name: string; description?: string | null; icon?: string | null; category?: string | null }>>([])
const toolCategories = TOOL_CATEGORIES.filter((category) => category.key !== '全部')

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

async function fetchKnowledgePreview() {
  try {
    const { data } = await backendApi.get('/api/knowledge')
    knowledgePreview.value = Array.isArray(data) ? data.slice(0, 6) : []
  } catch {
    knowledgePreview.value = []
  }
}

async function fetchToolPreview() {
  try {
    const { data } = await tagApi.list({ type: 'tool' })
    toolPreview.value = Array.isArray(data) ? data.slice(0, 9) : []
  } catch {
    toolPreview.value = []
  }
}

function handleInitialKeydown(event: KeyboardEvent) {
  if (event.key !== 'Enter' || event.ctrlKey || event.shiftKey) return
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
  fetchToolPreview()
  fetchKnowledgePreview()
})

</script>

<template>
  <n-layout class="home">
    <div class="landing-page">
      <section class="hero-section">
        <div class="hero-container">
          <div class="hero-info">
            <h1 class="brand-manifesto webfont">
              <strong>AI应用学堂</strong>
              <span>陪伴非技术背景伙伴，从「用AI」到「用好AI」，学以致用，做AI创变者！</span>
            </h1>
            
            <div class="hero-search-box">
              <n-input
                v-model:value="prompt"
                type="textarea"
                :resizable="false"
                placeholder="描述你的需求，例如：整理一份 AI 趋势报告..."
                @keydown="handleInitialKeydown"
              />
              <div class="hero-search-footer">
                <span class="search-mode"><span class="search-mode-icon">✦</span> AI 学友</span>
                <button class="box-submit-btn" :disabled="!prompt.trim()" aria-label="发送" @click="submitPrompt">
                  <span class="arrow-icon">↑</span>
                </button>
              </div>
            </div>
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

        <section class="home-library-section" aria-labelledby="tool-library-title">
          <div class="section-title-wrapper library-title-row">
            <div>
              <h2 id="tool-library-title">AI 工具库</h2>
              <p>发现管理员精选的实用 AI 工具</p>
            </div>
            <button class="library-more-btn" type="button" @click="router.push('/tools')">查看更多 <span>→</span></button>
          </div>
          <div class="tool-category-strip" aria-label="工具分类">
            <button
              v-for="category in toolCategories"
              :key="category.key"
              class="tool-category-chip"
              type="button"
              @click="router.push({ path: '/tools', query: { category: category.key } })"
            >
              <span class="tool-category-icon">{{ category.icon }}</span>{{ category.label }}
            </button>
          </div>
          <div v-if="toolPreview.length" class="scenarios-grid tool-preview-grid">
            <article v-for="tool in toolPreview" :key="tool.id" class="scenario-card tool-preview-card" @click="router.push('/tools')">
              <div class="scenario-icon-box library-item-icon">
                <img v-if="tool.icon" :src="formatImageUrl(tool.icon)" :alt="tool.name" />
                <span v-else>✦</span>
              </div>
              <div class="scenario-content">
                <span class="scenario-name">{{ tool.name }}</span>
                <span class="scenario-desc">{{ tool.description || '管理员精选 AI 工具' }}</span>
                <div v-if="tool.category" class="tool-card-categories">
                  <span v-for="category in tool.category.split(',').map((item) => item.trim()).filter(Boolean).slice(0, 2)" :key="category">{{ category }}</span>
                </div>
              </div>
              <div class="scenario-chevron"><span>&gt;</span></div>
            </article>
          </div>
          <div v-else class="library-empty">管理员暂未上传工具</div>
        </section>

        <section class="home-library-section knowledge-library-section" aria-labelledby="knowledge-library-title">
          <div class="section-title-wrapper library-title-row">
            <div>
              <h2 id="knowledge-library-title">AI 知识库</h2>
              <p>阅读管理员整理的 AI 知识与实践内容</p>
            </div>
            <button class="library-more-btn" type="button" @click="router.push('/knowledge')">查看更多 <span>→</span></button>
          </div>
          <div v-if="knowledgePreview.length" class="scenarios-grid">
            <article v-for="doc in knowledgePreview" :key="doc.id" class="scenario-card" @click="router.push(`/knowledge/${doc.id}`)">
              <div class="scenario-icon-box library-item-icon knowledge-icon"><span>⌘</span></div>
              <div class="scenario-content">
                <span class="scenario-name">{{ doc.title }}</span>
                <span class="scenario-desc">{{ doc.description || '查看完整知识内容与实践方法' }}</span>
              </div>
              <div class="scenario-chevron"><span>&gt;</span></div>
            </article>
          </div>
          <div v-else class="library-empty">管理员暂未上传知识内容</div>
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
@font-face {
  font-family: "Source Han Sans Heavy";
  font-weight: 900;
  src: url("//at.alicdn.com/wf/webfont/oXzOhubSQzvz/v8CGGa4gAhtd.woff2") format("woff2"),
       url("//at.alicdn.com/wf/webfont/oXzOhubSQzvz/8jJ8exC28mZm.woff") format("woff");
  font-variation-settings: normal;
  font-display: swap;
}

.webfont {
  font-family: "Source Han Sans Heavy", "Source Han Sans SC", "Noto Sans CJK SC", sans-serif;
  font-variation-settings: normal;
}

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
  padding: 38px 0 60px;
  border-bottom: 1px solid rgba(126, 174, 219, 0.18);
  position: relative;
  overflow: hidden;
}
.hero-section::before {
  content: '';
  position: absolute;
  width: 520px;
  height: 520px;
  right: -180px;
  top: -260px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(66, 165, 255, 0.16), transparent 68%);
  pointer-events: none;
}
.hero-section::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(66, 165, 255, 0.42), rgba(34, 211, 238, 0.26), transparent);
  pointer-events: none;
}
.hero-container {
  max-width: 1440px;
  margin: 0 auto;
  padding: 0 40px;
  position: relative;
  z-index: 1;
}

.hero-info {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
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
  text-shadow: 0 8px 32px rgba(66, 165, 255, 0.16);
}
.hero-info .subtitle {
  font-size: 16px;
  color: var(--tech-text-secondary);
  margin: 0 0 32px 0;
  line-height: 1.6;
}
.hero-info h1.brand-manifesto {
  max-width: 1360px;
  margin: 0 0 34px;
  padding: 0;
  color: var(--tech-text-primary);
  font-size: 36px;
  line-height: 1.6;
  letter-spacing: 0;
  text-wrap: balance;
}
.brand-manifesto strong {
  display: block;
  color: #71bdff;
  font-size: 92px;
  font-weight: 800;
  text-shadow: 0 0 28px rgba(66, 165, 255, 0.28);
}
.brand-manifesto span {
  display: block;
  max-width: none;
  margin: 12px auto 0;
  font-size: 30px;
  white-space: nowrap;
}
.hero-search-box {
  width: min(880px, 100%);
  height: 164px;
  background: linear-gradient(145deg, rgba(20, 37, 66, 0.98), rgba(17, 32, 56, 0.98));
  border: 1px solid rgba(126, 174, 219, 0.28);
  border-radius: 18px;
  display: flex;
  flex-direction: column;
  padding: 0;
  overflow: hidden;
  box-shadow: 0 16px 42px rgba(3, 25, 56, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.03);
  backdrop-filter: blur(10px);
  transition: border-color 0.25s, box-shadow 0.25s;
}
.hero-search-box:focus-within {
  border-color: var(--tech-primary-light);
  box-shadow: 0 18px 48px rgba(3, 25, 56, 0.34), 0 0 0 3px rgba(66, 165, 255, 0.1);
}
.box-search-icon {
  font-size: 18px;
  color: var(--tech-text-muted);
  margin-right: 12px;
}
.hero-search-box :deep(.n-input) {
  flex: 1;
  width: 100%;
  min-height: 0;
  --n-border: none !important;
  --n-border-hover: none !important;
  --n-border-focus: none !important;
  --n-box-shadow-focus: none !important;
  font-size: 18px;
  background-color: transparent !important;
  --n-placeholder-color: var(--tech-text-muted) !important;
  color: var(--tech-text-primary) !important;
}
.hero-search-box :deep(.n-input-wrapper) {
  padding: 0 !important;
}
.hero-search-box :deep(.n-input__textarea) {
  height: 100%;
}
.hero-search-box :deep(.n-input__textarea-el),
.hero-search-box :deep(.n-input__placeholder) {
  padding: 22px 24px 10px !important;
  line-height: 1.6;
}
.hero-search-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex: 0 0 58px;
  width: 100%;
  padding: 8px 10px 10px 22px;
}
.search-mode {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--tech-text-muted);
  font-size: 13px;
  font-weight: 600;
}
.search-mode-icon {
  color: var(--tech-accent);
  font-size: 16px;
}
.box-submit-btn {
  width: 42px;
  height: 42px;
  border-radius: 11px;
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
  filter: drop-shadow(0 24px 34px rgba(3, 25, 56, 0.28));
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
  min-height: 246px;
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
  letter-spacing: 0.2px;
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

.home-library-section {
  margin-top: 64px;
  padding-top: 32px;
  border-top: 1px solid rgba(126, 174, 219, 0.16);
}
.knowledge-library-section { margin-top: 48px; }
.library-title-row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
}
.library-item-icon {
  color: #eff9ff;
  font-size: 18px;
  overflow: hidden;
}
.library-item-icon img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.tool-category-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: -6px 0 20px;
}
.tool-category-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 11px;
  color: #9dd7ff;
  background: rgba(66, 165, 255, 0.08);
  border: 1px solid rgba(113, 189, 255, 0.2);
  border-radius: 6px;
  cursor: pointer;
  font-family: inherit;
  font-size: 12px;
  line-height: 1;
  transition: color 180ms ease, background 180ms ease, border-color 180ms ease, transform 180ms ease;
}
.tool-category-chip:hover {
  color: #e8f7ff;
  background: rgba(66, 165, 255, 0.18);
  border-color: rgba(113, 189, 255, 0.46);
  transform: translateY(-1px);
}
.tool-category-icon {
  font-size: 13px;
}
.tool-preview-grid {
  align-items: stretch;
}
.tool-preview-card {
  align-items: flex-start;
  min-height: 132px;
}
.tool-preview-card .scenario-content {
  align-self: stretch;
}
.tool-preview-card .scenario-desc {
  min-height: 34px;
}
.tool-card-categories {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: auto;
  padding-top: 10px;
}
.tool-card-categories span {
  padding: 3px 7px;
  color: var(--tech-text-secondary);
  background: rgba(126, 174, 219, 0.08);
  border: 1px solid rgba(126, 174, 219, 0.14);
  border-radius: 4px;
  font-size: 10px;
  line-height: 1.2;
}
.library-section-heading {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  margin-bottom: 22px;
}
.library-kicker {
  display: block;
  margin-bottom: 8px;
  color: var(--tech-accent);
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 1.8px;
}
.library-section-heading h2 {
  margin: 0 0 6px;
  color: var(--tech-text-primary);
  font-size: 24px;
  letter-spacing: .2px;
}
.library-section-heading p {
  margin: 0;
  color: var(--tech-text-muted);
  font-size: 14px;
}
.library-more-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;
  padding: 9px 14px;
  color: var(--tech-primary-light);
  background: rgba(66, 165, 255, 0.08);
  border: 1px solid rgba(66, 165, 255, 0.24);
  border-radius: 8px;
  cursor: pointer;
  font-size: 13px;
  font-weight: 700;
}
.library-more-btn span { transition: transform 180ms ease; }
.library-more-btn:hover { background: rgba(66, 165, 255, 0.16); border-color: rgba(113, 189, 255, 0.52); }
.library-more-btn:hover span { transform: translateX(3px); }
.library-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}
.library-card {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  min-width: 0;
  min-height: 126px;
  padding: 18px;
  overflow: hidden;
  background: linear-gradient(145deg, rgba(20, 37, 66, .96), rgba(23, 43, 73, .8));
  border: 1px solid var(--tech-card-border);
  border-radius: 10px;
  cursor: pointer;
  transition: transform 220ms ease, border-color 220ms ease, box-shadow 220ms ease;
}
.library-card::before {
  content: '';
  position: absolute;
  width: 110px;
  height: 110px;
  right: -48px;
  bottom: -60px;
  border-radius: 50%;
  background: rgba(66, 165, 255, .13);
  filter: blur(8px);
  transition: transform 220ms ease;
}
.library-card:hover { transform: translateY(-4px); border-color: rgba(113, 189, 255, .48); box-shadow: 0 16px 30px rgba(3, 25, 56, .28); }
.library-card:hover::before { transform: scale(1.8); }
.library-card-icon {
  display: grid;
  place-items: center;
  flex: 0 0 34px;
  width: 34px;
  height: 34px;
  color: #eaf7ff;
  background: linear-gradient(145deg, #257fcb, #175e9e);
  border: 1px solid rgba(113, 189, 255, .34);
  border-radius: 9px;
  font-size: 17px;
}
.knowledge-icon { background: linear-gradient(145deg, #087f9a, #155e8a); }
.library-card-body { min-width: 0; padding-right: 12px; }
.library-card-body h3 {
  margin: 1px 0 7px;
  color: var(--tech-text-primary);
  font-size: 15px;
  line-height: 1.3;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.library-card-body p {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  color: var(--tech-text-muted);
  font-size: 12px;
  line-height: 1.55;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
}
.library-card-arrow {
  position: absolute;
  top: 18px;
  right: 16px;
  color: var(--tech-text-muted);
  font-size: 16px;
  transition: color 180ms ease, transform 180ms ease;
}
.library-card:hover .library-card-arrow { color: var(--tech-primary-light); transform: translate(2px, -2px); }
.library-empty {
  padding: 22px;
  color: var(--tech-text-muted);
  background: var(--tech-surface);
  border: 1px dashed var(--tech-card-border);
  border-radius: 10px;
  text-align: center;
  font-size: 13px;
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
  .home-library-section { margin-top: 44px; padding-top: 24px; }
  .library-section-heading { align-items: flex-start; flex-direction: column; gap: 14px; }
  .library-section-heading h2 { font-size: 21px; }
  .library-more-btn { align-self: flex-start; }
  .library-grid { grid-template-columns: 1fr; gap: 12px; }
  .library-card { min-height: 108px; padding: 16px; }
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
  .brand-manifesto span {
    white-space: normal;
  }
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
  .hero-info h1.brand-manifesto {
    margin-bottom: 24px;
    font-size: 22px;
    line-height: 1.5;
  }
  .brand-manifesto strong {
    font-size: 42px;
  }
  .library-title-row {
    align-items: flex-start;
  }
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
    padding: 48px 0 44px;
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
    height: 138px;
    border-radius: 14px;
  }
  .hero-search-box :deep(.n-input) {
    font-size: 16px;
  }
  .hero-search-box :deep(.n-input__textarea-el),
  .hero-search-box :deep(.n-input__placeholder) {
    padding: 16px 16px 8px !important;
  }
  .hero-search-footer {
    flex-basis: 52px;
    padding: 6px 8px 8px 16px;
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
  .hero-info h1.brand-manifesto {
    font-size: 20px;
  }
  .brand-manifesto strong { font-size: 42px; }
  .action-btn {
    width: 100%;
  }
  .workshop-poster-hover {
    font-size: 11px;
    padding: 3px 8px;
  }
}
</style>
