<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { tutorialApi } from '../../api/backend'
import { useUserStore } from '../../stores/user'
import { marked } from 'marked'

interface Tutorial {
  id: string
  title: string
  description: string | null
  duration: number
  difficulty: string
  status: string
  toolName: string | null
  toolUrl: string | null
  videoUrl: string | null
  pdfUrl: string | null
  content: string | null
  prompt: string | null
}

interface RelatedTutorial {
  id: string
  title: string
  duration: number
  difficulty: string
}

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const tutorial = ref<Tutorial | null>(null)
const relatedTutorials = ref<RelatedTutorial[]>([])
const loading = ref(true)
const loadError = ref('')
const feedback = ref<'done' | 'stuck' | null>(null)
const submittingFeedback = ref(false)
const copied = ref(false)
const sharing = ref(false)
const shareResult = ref<'idle' | 'copied' | 'shared' | 'error'>('idle')

const tutorialId = computed(() => String(route.params.id ?? ''))
const contentHtml = computed(() => {
  if (!tutorial.value?.content) return ''
  return marked(tutorial.value.content) as string
})

function difficultyLabel(difficulty: string) {
  const labels: Record<string, string> = { L1: '入门', L2: '进阶', L3: '高级' }
  return labels[difficulty] ?? difficulty
}

async function fetchRelatedTutorials() {
  try {
    const { data } = await tutorialApi.getRelated(tutorialId.value)
    relatedTutorials.value = (data ?? []) as RelatedTutorial[]
  } catch (err) {
    console.error('Failed to fetch related tutorials:', err)
  }
}

async function fetchTutorial() {
  loading.value = true
  loadError.value = ''

  try {
    const { data } = await tutorialApi.getById(tutorialId.value)
    tutorial.value = data as Tutorial
    if (tutorial.value) await fetchRelatedTutorials()
  } catch (err: any) {
    if (err.response?.data?.requireLogin || err.response?.status === 401) {
      loadError.value = '您需要登录后才能查看此教程'
      userStore.openLogin()
    } else if (err.response?.data?.limitReached || err.response?.status === 402) {
      loadError.value = err.response?.data?.error || '免费教程额度已用完，请开通年度 VIP'
      userStore.openVip()
    } else if (err.response?.status === 404) {
      tutorial.value = null
    } else {
      loadError.value = err.response?.data?.error || '教程加载失败，请稍后重试'
      console.error('Failed to fetch tutorial:', err)
    }
  }

  loading.value = false
}

// Watch user state. If user logs in, automatically reload tutorial data
watch(
  () => userStore.user,
  (newUser) => {
    if (newUser) {
      fetchTutorial()
    }
  }
)

function copyPrompt() {
  if (!tutorial.value?.prompt) return
  copied.value = true
  void navigator.clipboard.writeText(tutorial.value.prompt).catch((error: unknown) => {
    console.error('Failed to copy prompt:', error)
  })
  window.setTimeout(() => { copied.value = false }, 1600)
}

function setShareResult(result: 'copied' | 'shared' | 'error') {
  shareResult.value = result
  window.setTimeout(() => { shareResult.value = 'idle' }, 1800)
}

async function copyShareLink(url: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(url)
    return
  }

  const textarea = document.createElement('textarea')
  textarea.value = url
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)
  textarea.select()
  const copied = document.execCommand('copy')
  textarea.remove()
  if (!copied) throw new Error('Unable to copy share link')
}

async function shareTutorial() {
  if (!tutorial.value || sharing.value) return

  sharing.value = true
  const url = window.location.href
  const shareData = {
    title: tutorial.value.title,
    text: tutorial.value.description || `推荐你学习「${tutorial.value.title}」`,
    url,
  }

  try {
    if (navigator.share) {
      await navigator.share(shareData)
      setShareResult('shared')
    } else {
      await copyShareLink(url)
      setShareResult('copied')
    }
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return

    try {
      await copyShareLink(url)
      setShareResult('copied')
    } catch (copyError) {
      console.error('Failed to share tutorial:', copyError)
      setShareResult('error')
    }
  } finally {
    sharing.value = false
  }
}

const shareButtonLabel = computed(() => ({
  idle: '分享',
  copied: '链接已复制',
  shared: '已分享',
  error: '分享失败',
}[shareResult.value]))

async function submitFeedback(value: 'done' | 'stuck') {
  submittingFeedback.value = true
  try {
    await tutorialApi.submitFeedback(tutorialId.value, value)
    feedback.value = value
  } catch (err: any) {
    console.error('Failed to submit feedback:', err)
    loadError.value = '反馈提交失败，请稍后重试'
  }
  submittingFeedback.value = false
}

onMounted(fetchTutorial)
</script>

<template>
  <n-layout class="tutorial-page">
    <header class="topbar">
      <n-button quaternary @click="router.back()">返回</n-button>
      <strong>AI Academy</strong>
      <n-button text @click="router.push('/')">首页</n-button>
    </header>

    <main class="tutorial-content">
      <n-spin :show="loading">
        <n-result v-if="loadError && !tutorial" status="error" title="加载失败" :description="loadError">
          <template #footer><n-button @click="fetchTutorial">重新加载</n-button></template>
        </n-result>

        <n-result v-else-if="!loading && !tutorial" status="404" title="教程不存在" description="该教程可能已下线或链接有误。">
          <template #footer><n-button type="primary" @click="router.push('/')">返回首页</n-button></template>
        </n-result>

        <template v-else-if="tutorial">
          <section class="tutorial-heading">
            <n-tag type="primary" :bordered="false">{{ difficultyLabel(tutorial.difficulty) }}</n-tag>
            <div class="title-row">
              <h1>{{ tutorial.title }}</h1>
              <n-button class="share-button" secondary :loading="sharing" @click="shareTutorial">
                <template #icon>
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M18 8a3 3 0 1 0-2.83-4 3 3 0 0 0 .08.67L8.91 8.34a3 3 0 1 0 0 7.32l6.34 3.67A3 3 0 1 0 16 18l-6.34-3.67a3 3 0 0 0 0-4.66L16 6a3 3 0 0 0 2 2Z" />
                  </svg>
                </template>
                {{ shareButtonLabel }}
              </n-button>
            </div>
            <p>{{ tutorial.description }}</p>
          </section>

          <section class="player-band">
            <video
              v-if="tutorial.videoUrl"
              controls
              controlslist="nodownload"
              playsinline
              :src="tutorial.videoUrl"
              @contextmenu.prevent
            />
            <n-result v-else status="info" title="图文实操教程" :description="`预计 ${tutorial.duration} 分钟完成。`" />
          </section>

          <!-- Text content section below video -->
          <section v-if="tutorial.content" class="content-section">
            <div class="content-body" v-html="contentHtml" />
          </section>

          <!-- Prompt section -->
          <section v-if="tutorial.prompt" class="prompt-section">
            <div class="section-title"><n-tag size="small" type="info">提示词</n-tag><h2>复制后直接使用</h2></div>
            <n-code :code="tutorial.prompt" language="text" word-wrap />
            <n-button type="primary" class="copy-button" @click="copyPrompt">{{ copied ? '已复制' : '复制提示词' }}</n-button>
          </section>

          <section class="feedback-section">
            <template v-if="!feedback">
              <h2>这个场景搞定了吗？</h2>
              <p>你的反馈会帮助我们改进教程。</p>
              <n-space justify="center">
                <n-button type="primary" size="large" :loading="submittingFeedback" @click="submitFeedback('done')">搞定了</n-button>
                <n-button size="large" :loading="submittingFeedback" @click="submitFeedback('stuck')">还不行</n-button>
              </n-space>
            </template>

            <n-result v-else-if="feedback === 'done'" status="success" title="完成了一个场景" description="继续尝试相邻场景，把方法变成真正的生产力。" />

            <div v-else class="help-panel">
              <n-tag type="warning" :bordered="false">继续帮你解决</n-tag>
              <h2>具体卡在哪一步？</h2>
              <p>可以提交到本周直播答疑池，由教练针对你的问题演示；也可以先重新检查步骤和提示词。</p>
              <n-space>
                <n-button type="primary">提交直播答疑</n-button>
                <n-button @click="feedback = null">返回教程重试</n-button>
              </n-space>
            </div>
          </section>

          <section v-if="feedback === 'done' && relatedTutorials.length" class="related-section">
            <h2>接下来可以学</h2>
            <n-grid cols="1 m:3" responsive="screen" :x-gap="16" :y-gap="16">
              <n-grid-item v-for="item in relatedTutorials" :key="item.id">
                <n-card :title="item.title" hoverable>
                  <n-space><n-tag size="small">{{ item.duration }} 分钟</n-tag><n-tag size="small">{{ difficultyLabel(item.difficulty) }}</n-tag></n-space>
                  <template #action><n-button text type="primary" @click="router.push(`/tutorial/${item.id}`).then(() => router.go(0))">开始学习</n-button></template>
                </n-card>
              </n-grid-item>
            </n-grid>
          </section>
        </template>
      </n-spin>
    </main>
  </n-layout>
</template>

<style scoped>
:global(body) { margin: 0; font-family: Lato, "Microsoft YaHei", sans-serif; background: var(--tech-bg-light); color: var(--tech-text-primary); }
.tutorial-page { min-height: 100vh; background: var(--tech-bg-light); }
.topbar { height: 64px; padding: 0 max(20px, calc((100% - 1040px) / 2)); display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; background: rgba(18, 35, 61, 0.95); backdrop-filter: blur(16px); border-bottom: 1px solid rgba(126, 174, 219, 0.18); }
.topbar > :last-child { justify-self: end; }
.tutorial-content { width: min(1040px, calc(100% - 40px)); min-height: calc(100vh - 64px); margin: 0 auto; padding: 48px 0 80px; }
.tutorial-heading { max-width: 760px; margin-bottom: 30px; }
.title-row { display: flex; align-items: flex-start; gap: 16px; margin: 16px 0 10px; }
.tutorial-heading h1 { flex: 1; min-width: 0; margin: 0; font-size: 36px; line-height: 1.2; letter-spacing: 0; color: var(--tech-text-primary); }
.share-button { flex: none; margin-top: 3px; }
.share-button svg { width: 18px; height: 18px; fill: currentColor; }
.tutorial-heading p { margin: 0; color: var(--tech-text-secondary); font-size: 17px; }
.player-band { min-height: 260px; display: grid; place-items: center; overflow: hidden; border-radius: 12px; background: var(--tech-surface); border: 1px solid rgba(126, 174, 219, 0.20); box-shadow: 0 2px 12px rgba(15, 23, 42, 0.03); }
.player-band video { width: 100%; max-height: 580px; background: #000000; }

/* Content section */
.content-section {
  margin-top: 24px;
  padding: 28px;
  background: var(--tech-surface);
  border: 1px solid rgba(126, 174, 219, 0.20);
  border-radius: 12px;
  box-shadow: 0 2px 12px rgba(15, 23, 42, 0.03);
}
.content-body {
  font-size: 16px;
  line-height: 1.8;
  color: var(--tech-text-secondary);
  word-break: break-word;
}
.content-body :deep(h1) { font-size: 24px; margin: 24px 0 12px; color: var(--tech-text-primary); }
.content-body :deep(h2) { font-size: 20px; margin: 20px 0 10px; color: var(--tech-text-primary); }
.content-body :deep(h3) { font-size: 17px; margin: 16px 0 8px; color: var(--tech-text-primary); }
.content-body :deep(p) { margin: 0 0 12px; }
.content-body :deep(ul), .content-body :deep(ol) { margin: 0 0 12px; padding-left: 24px; }
.content-body :deep(li) { margin-bottom: 4px; }
.content-body :deep(code) {
  padding: 2px 6px;
  background: rgba(37, 99, 235, 0.06);
  border-radius: 4px;
  font-size: 14px;
  font-family: "Fira Code", monospace;
  color: var(--tech-primary-light);
  border: 1px solid rgba(37, 99, 235, 0.15);
}
.content-body :deep(pre) {
  padding: 16px;
  background: #0f172a;
  color: #f8fafc;
  border-radius: 8px;
  overflow-x: auto;
  margin: 0 0 12px;
}
.content-body :deep(pre code) {
  padding: 0;
  background: none;
  color: #f8fafc;
  border: none;
}
.content-body :deep(blockquote) {
  margin: 0 0 12px;
  padding: 8px 16px;
  border-left: 4px solid #2563eb;
  background: var(--tech-bg-light);
  color: var(--tech-text-secondary);
}
.content-body :deep(a) { color: var(--tech-primary-light); }
.content-body :deep(img) { max-width: 100%; border-radius: 6px; }

/* Prompt section */
.prompt-section {
  margin-top: 24px;
  padding: 28px;
  background: var(--tech-surface);
  border: 1px solid rgba(126, 174, 219, 0.20);
  border-radius: 12px;
  box-shadow: 0 2px 12px rgba(15, 23, 42, 0.03);
}
.section-title { display: flex; align-items: center; gap: 10px; margin-bottom: 24px; }
.section-title h2 { margin: 0; font-size: 21px; color: var(--tech-text-primary); }
.prompt-section :deep(.n-code) { display: block; padding: 18px; background: var(--tech-bg-light); border-radius: 8px; border: 1px solid rgba(126, 174, 219, 0.20); color: var(--tech-primary-light); }
.copy-button { margin-top: 16px; }

/* Feedback */
.feedback-section { margin-top: 32px; padding: 28px; background: var(--tech-surface); border: 1px solid rgba(126, 174, 219, 0.20); border-radius: 12px; box-shadow: 0 2px 12px rgba(15, 23, 42, 0.03); text-align: center; }
.feedback-section h2 { margin: 8px 0; font-size: 24px; color: var(--tech-text-primary); }
.feedback-section > p, .help-panel p { color: var(--tech-text-muted); }
.help-panel { text-align: left; }

/* Related */
.related-section { margin-top: 24px; padding: 28px; background: var(--tech-surface); border: 1px solid rgba(126, 174, 219, 0.20); border-radius: 12px; box-shadow: 0 2px 12px rgba(15, 23, 42, 0.03); }
.related-section > h2 { margin: 0 0 20px; color: var(--tech-text-primary); }

@media (max-width: 640px) {
  .tutorial-content { width: calc(100% - 28px); padding-top: 32px; }
  .tutorial-heading h1 { font-size: 29px; }
  .title-row { align-items: center; }
  .player-band { min-height: 210px; }
  .content-section, .prompt-section, .feedback-section, .related-section { padding: 20px; }
}
</style>
