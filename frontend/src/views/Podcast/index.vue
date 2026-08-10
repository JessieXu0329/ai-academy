<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { formatImageUrl, podcastApi } from '../../api/backend'

interface PodcastItem {
  id: string
  title: string
  description: string
  audioUrl: string
  createdAt: string
  sortOrder: number
}

const podcasts = ref<PodcastItem[]>([])
const loading = ref(false)
const loadError = ref('')
const query = ref('')
const activeAudioId = ref('')
const playingAudioId = ref('')
const currentTimes = ref<Record<string, number>>({})
const durations = ref<Record<string, number>>({})
const playbackRates = ref<Record<string, number>>({})
const speedMenuId = ref('')
const audioElements = new Map<string, HTMLAudioElement>()
const speedOptions = [0.75, 1, 1.25, 1.5, 2]

const filteredPodcasts = computed(() => {
  const keyword = query.value.trim().toLowerCase()
  if (!keyword) return podcasts.value
  return podcasts.value.filter((item) =>
    item.title.toLowerCase().includes(keyword) || item.description.toLowerCase().includes(keyword),
  )
})

const latestPodcastDate = computed(() => {
  const timestamps = podcasts.value
    .map((item) => new Date(item.createdAt).getTime())
    .filter((value) => Number.isFinite(value))
  return timestamps.length ? formatDate(new Date(Math.max(...timestamps)).toISOString()) : ''
})

function formatDate(value: string) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
}

function setAudioRef(element: unknown, id: string) {
  if (element instanceof HTMLAudioElement) {
    audioElements.set(id, element)
    element.playbackRate = playbackRates.value[id] || 1
  }
  else audioElements.delete(id)
}

function toggleSpeedMenu(id: string) {
  speedMenuId.value = speedMenuId.value === id ? '' : id
}

function setPlaybackRate(id: string, rate: number) {
  playbackRates.value[id] = rate
  const audio = audioElements.get(id)
  if (audio) audio.playbackRate = rate
  speedMenuId.value = ''
}

function formatTime(value: number | undefined) {
  if (!value || !Number.isFinite(value)) return '00:00'
  const minutes = Math.floor(value / 60)
  const seconds = Math.floor(value % 60)
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

async function togglePlayback(item: PodcastItem) {
  activeAudioId.value = item.id
  const audio = audioElements.get(item.id)
  if (!audio) return

  if (playingAudioId.value === item.id) {
    audio.pause()
    playingAudioId.value = ''
    return
  }

  if (playingAudioId.value) audioElements.get(playingAudioId.value)?.pause()
  try {
    await audio.play()
    playingAudioId.value = item.id
  } catch {
    playingAudioId.value = ''
  }
}

function updateDuration(id: string, event: Event) {
  const audio = event.currentTarget as HTMLAudioElement
  durations.value[id] = Number.isFinite(audio.duration) ? audio.duration : 0
}

function updateTime(id: string, event: Event) {
  const audio = event.currentTarget as HTMLAudioElement
  currentTimes.value[id] = audio.currentTime
}

function seekAudio(id: string, event: Event) {
  const audio = audioElements.get(id)
  if (!audio) return
  const target = event.target as HTMLInputElement
  audio.currentTime = Number(target.value)
  currentTimes.value[id] = audio.currentTime
}

function finishAudio(id: string) {
  playingAudioId.value = ''
  currentTimes.value[id] = 0
}

async function loadPodcasts() {
  loading.value = true
  loadError.value = ''
  try {
    const { data } = await podcastApi.list()
    podcasts.value = Array.isArray(data) ? data : []
  } catch {
    podcasts.value = []
    loadError.value = '播客内容加载失败，请稍后重试'
  } finally {
    loading.value = false
  }
}

onMounted(loadPodcasts)
</script>

<template>
  <div class="podcast-page">
    <section class="podcast-hero">
      <div class="hero-inner">
        <div class="hero-copy">
          <span class="eyebrow">BEICHEN AI PODCAST</span>
          <h1>北辰AI播客</h1>
          <p>听见真实的 AI 实践经验，在通勤、休息和碎片时间里持续更新认知。</p>
        </div>
        <div class="signal-art" aria-hidden="true">
          <span v-for="height in [34, 62, 86, 52, 100, 72, 44, 78, 58]" :key="height" :style="{ height: `${height}%` }"></span>
        </div>
      </div>
    </section>

    <main class="podcast-content">
      <div class="content-heading">
        <div>
          <h2>全部节目</h2>
          <div v-if="podcasts.length" class="release-meta">
            <span>已发布 {{ podcasts.length }} 期</span>
            <i v-if="latestPodcastDate"></i>
            <small v-if="latestPodcastDate">最近更新于 {{ latestPodcastDate }}</small>
          </div>
          <p v-else>等待新节目上线</p>
        </div>
        <n-input v-if="podcasts.length" v-model:value="query" clearable placeholder="搜索标题或简介" class="podcast-search">
          <template #prefix>
            <svg class="search-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg>
          </template>
        </n-input>
      </div>

      <n-spin :show="loading">
        <n-alert v-if="loadError" type="error" class="load-alert">{{ loadError }}</n-alert>
        <n-empty v-else-if="!loading && !filteredPodcasts.length" :description="query ? '没有匹配的节目' : '管理员尚未发布播客节目'" class="empty-state" />

        <div v-else class="episode-list">
          <article
            v-for="(item, index) in filteredPodcasts"
            :key="item.id"
            class="episode-row"
            :class="{ active: activeAudioId === item.id }"
            role="button"
            tabindex="0"
            :aria-label="playingAudioId === item.id ? `暂停 ${item.title}` : `播放 ${item.title}`"
            @click="togglePlayback(item)"
            @keydown.enter.prevent="togglePlayback(item)"
            @keydown.space.prevent="togglePlayback(item)"
          >
            <button class="play-button" type="button" tabindex="-1" aria-hidden="true" @click.stop="togglePlayback(item)">
              <svg v-if="playingAudioId !== item.id" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.8v12.4L18.5 12 8 5.8Z" /></svg>
              <svg v-else viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="6" width="3.5" height="12" rx="1"/><rect x="13.5" y="6" width="3.5" height="12" rx="1"/></svg>
            </button>
            <div class="episode-main">
              <div class="episode-title-row">
                <div>
                  <div class="episode-meta-line">
                    <strong>{{ String(index + 1).padStart(2, '0') }}</strong>
                    <span v-if="formatDate(item.createdAt)">{{ formatDate(item.createdAt) }}</span>
                  </div>
                  <h3>{{ item.title }}</h3>
                </div>
              </div>
              <p v-if="item.description" class="episode-description">{{ item.description }}</p>
              <audio
                :ref="(element) => setAudioRef(element, item.id)"
                :src="formatImageUrl(item.audioUrl)"
                preload="metadata"
                @loadedmetadata="updateDuration(item.id, $event)"
                @timeupdate="updateTime(item.id, $event)"
                @ended="finishAudio(item.id)"
              />
            </div>
            <div class="episode-side">
              <div v-if="activeAudioId === item.id" class="progress-panel">
                <span>{{ formatTime(currentTimes[item.id]) }}</span>
                <span>{{ formatTime(durations[item.id]) }}</span>
                <input
                  type="range"
                  min="0"
                  :max="durations[item.id] || 0"
                  :value="currentTimes[item.id] || 0"
                  step="0.1"
                  aria-label="播放进度"
                  @click.stop
                  @input="seekAudio(item.id, $event)"
                />
              </div>
              <span v-else class="play-hint">点击播放</span>
            </div>
            <div class="speed-control">
              <button
                class="more-button"
                type="button"
                :aria-label="`设置 ${item.title} 播放倍速`"
                :aria-expanded="speedMenuId === item.id"
                @click.stop="toggleSpeedMenu(item.id)"
              >
                <span></span><span></span><span></span>
              </button>
              <div v-if="speedMenuId === item.id" class="speed-menu" role="menu" aria-label="播放倍速">
                <button
                  v-for="rate in speedOptions"
                  :key="rate"
                  type="button"
                  :class="{ active: (playbackRates[item.id] || 1) === rate }"
                  role="menuitem"
                  @click.stop="setPlaybackRate(item.id, rate)"
                >
                  {{ rate }}×
                </button>
              </div>
            </div>
          </article>
        </div>
      </n-spin>
    </main>
  </div>
</template>

<style scoped>
.podcast-page { min-height: calc(100vh - 72px); color: var(--tech-text-primary); background: var(--tech-bg); }
.podcast-hero { border-bottom: 1px solid rgba(126, 174, 219, .18); background: linear-gradient(120deg, #132948 0%, #193b63 58%, #12304f 100%); }
.hero-inner { display: flex; align-items: center; justify-content: space-between; gap: 48px; width: min(1100px, calc(100% - 40px)); min-height: 245px; margin: 0 auto; }
.hero-copy { max-width: 710px; }
.eyebrow { display: inline-block; margin-bottom: 16px; color: #67d9ff; font-size: 12px; font-weight: 800; letter-spacing: 1.6px; }
.hero-copy h1 { margin: 0; color: #f4f9ff; font-size: clamp(38px, 4vw, 52px); line-height: 1.12; letter-spacing: -.5px; }
.hero-copy p { max-width: 650px; margin: 17px 0 0; color: #bdd5ec; font-size: 16px; line-height: 1.75; }
.signal-art { display: flex; align-items: center; justify-content: center; gap: 8px; width: 215px; height: 126px; padding: 22px; border: 1px solid rgba(116, 211, 255, .24); border-radius: 10px; background: rgba(8, 29, 53, .34); box-sizing: border-box; }
.signal-art span { width: 8px; min-height: 18px; border-radius: 2px; background: linear-gradient(180deg, #64ddff, #348cff); box-shadow: 0 0 14px rgba(69, 178, 255, .32); }
.podcast-content { width: min(1060px, calc(100% - 40px)); margin: 0 auto; padding: 50px 0 80px; }
.content-heading { display: flex; align-items: center; justify-content: space-between; gap: 24px; margin-bottom: 46px; }
.content-heading h2 { margin: 0 0 7px; font-size: 28px; }
.content-heading p { margin: 0; color: var(--tech-text-muted); font-size: 13px; }
.release-meta { display: flex; align-items: center; gap: 11px; margin-top: 10px; }
.release-meta span { padding: 6px 13px; color: #54ebcf; background: rgba(36, 220, 190, .08); border-radius: 16px; font-size: 12px; }
.release-meta i { width: 4px; height: 4px; background: #7e9bb7; border-radius: 50%; }
.release-meta small { color: var(--tech-text-muted); font-size: 12px; }
.podcast-search { width: min(345px, 100%); }
.search-icon { width: 20px; height: 20px; fill: none; stroke: #8ea8c3; stroke-width: 2; }
.episode-list { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
.episode-row { position: relative; display: grid; grid-template-columns: 52px minmax(0, 1fr); align-content: start; align-items: center; gap: 16px; min-height: 210px; padding: 24px 20px 20px; border: 1px solid rgba(126, 174, 219, .15); border-radius: 14px; outline: none; background: linear-gradient(140deg, rgba(20, 43, 74, .94), rgba(17, 37, 65, .9)); box-shadow: 0 8px 24px rgba(3, 18, 39, .12); box-sizing: border-box; cursor: pointer; transition: border-color 180ms ease, transform 180ms ease, background-color 180ms ease; }
.episode-row:hover { transform: translateY(-2px); border-color: rgba(89, 178, 255, .36); }
.episode-row:focus-visible { border-color: #5cebd4; box-shadow: 0 0 0 3px rgba(92, 235, 212, .12); }
.episode-row.active { border-color: rgba(89, 178, 255, .42); background: linear-gradient(110deg, rgba(26, 54, 91, .9), rgba(19, 43, 74, .84)); }
.episode-main { min-width: 0; }
.episode-title-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; }
.episode-title-row > div { width: 100%; min-width: 0; }
.episode-meta-line { display: flex; align-items: center; gap: 10px; margin-bottom: 7px; }
.episode-meta-line strong { color: #4fd4c0; font-family: 'Fira Code', monospace; font-size: 17px; }
.episode-meta-line span { color: var(--tech-text-muted); font-family: 'Fira Code', monospace; font-size: 11px; font-weight: 650; }
.episode-title-row h3 { display: -webkit-box; flex: 1; min-width: 0; margin: 0; overflow: hidden; color: var(--tech-text-primary); font-size: 17px; line-height: 1.4; overflow-wrap: anywhere; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.episode-description { margin: 6px 0 0; overflow: hidden; color: var(--tech-text-secondary); font-size: 13px; line-height: 1.55; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.episode-main audio { display: none; }
.play-button { display: grid; place-items: center; width: 50px; height: 50px; padding: 0; color: #09273a; background: linear-gradient(145deg, #64f3d7, #45e8d3); border: 0; border-radius: 50%; cursor: pointer; box-shadow: 0 8px 22px rgba(64, 232, 208, .24); transition: transform 180ms ease, box-shadow 180ms ease; }
.play-button:hover { transform: scale(1.06); box-shadow: 0 10px 26px rgba(64, 232, 208, .32); }
.play-button svg { width: 23px; height: 23px; fill: currentColor; }
.episode-side { grid-column: 1 / -1; align-self: end; min-width: 0; margin-top: auto; padding-top: 18px; }
.play-hint { display: block; color: #6f8ca8; font-size: 11px; text-align: left; }
.progress-panel { display: grid; grid-template-columns: 1fr 1fr; align-items: center; gap: 8px; color: #8ea8c3; font-family: 'Fira Code', monospace; font-size: 10px; }
.progress-panel span:last-of-type { text-align: right; }
.progress-panel input { grid-column: 1 / -1; width: 100%; height: 4px; margin: 0; accent-color: #55ead2; cursor: pointer; }
.speed-control { position: absolute; top: 13px; right: 12px; }
.more-button { display: flex; align-items: center; justify-content: center; flex-direction: column; gap: 3px; width: 30px; height: 36px; padding: 0; color: #9bb1c8; background: transparent; border: 0; border-radius: 7px; cursor: pointer; transition: color 160ms ease, background-color 160ms ease; }
.more-button:hover, .more-button[aria-expanded="true"] { color: #5cebd4; background: rgba(92, 235, 212, .09); }
.more-button span { width: 3px; height: 3px; background: currentColor; border-radius: 50%; }
.speed-menu { position: absolute; z-index: 10; top: calc(100% + 7px); right: 0; display: grid; min-width: 92px; padding: 6px; background: #182d4b; border: 1px solid rgba(111, 184, 239, .25); border-radius: 9px; box-shadow: 0 14px 34px rgba(3, 14, 31, .42); }
.speed-menu button { padding: 8px 12px; color: #b9cee2; background: transparent; border: 0; border-radius: 6px; cursor: pointer; font: inherit; font-size: 12px; text-align: left; }
.speed-menu button:hover, .speed-menu button.active { color: #64efd9; background: rgba(92, 235, 212, .1); }
.empty-state { padding: 90px 0; }
.load-alert { margin: 30px 0; }
@media (max-width: 980px) {
  .episode-list { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 720px) {
  .hero-inner { min-height: 218px; }
  .signal-art { display: none; }
  .hero-copy h1 { font-size: 36px; }
  .hero-copy p { font-size: 16px; }
  .content-heading { align-items: stretch; flex-direction: column; }
  .podcast-search { width: 100%; }
  .content-heading { margin-bottom: 28px; }
  .release-meta { flex-wrap: wrap; }
  .episode-list { grid-template-columns: 1fr; }
  .episode-row { grid-template-columns: 50px minmax(0, 1fr); gap: 12px; min-height: 180px; padding: 20px 16px 16px; border-radius: 12px; }
  .episode-title-row h3 { font-size: 18px; }
  .play-button { width: 46px; height: 46px; }
  .episode-description { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
  .episode-side { grid-column: 1 / -1; width: 100%; }
  .speed-menu { top: 0; right: calc(100% + 7px); }
}
</style>
