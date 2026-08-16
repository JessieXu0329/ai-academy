import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', name: 'home', component: () => import('../views/Home/index.vue') },
    { path: '/tutorial/:id', name: 'tutorial', component: () => import('../views/Tutorial/index.vue') },
    { path: '/tools', name: 'tools', component: () => import('../views/Tools/index.vue') },
    { path: '/path', name: 'path', component: () => import('../views/Path/index.vue') },
    { path: '/live', name: 'live', component: () => import('../views/Live/index.vue') },
    { path: '/podcast', name: 'podcast', component: () => import('../views/Podcast/index.vue') },
    {
      path: '/browse',
      name: 'browse',
      component: () => import('../views/Browse/index.vue'),
      props: (route) => ({
        tag: typeof route.query.tag === 'string' ? route.query.tag : '',
        type: typeof route.query.type === 'string' ? route.query.type : 'scene',
        q: typeof route.query.q === 'string' ? route.query.q : '',
      }),
    },
    { path: '/coach', name: 'coach', component: () => import('../views/Coach/index.vue') },
    { path: '/knowledge', name: 'knowledge', component: () => import('../views/Knowledge/index.vue') },
    { path: '/knowledge/:id', name: 'knowledge-detail', component: () => import('../views/Knowledge/index.vue') },
    {
      path: '/auth/wechat/callback',
      name: 'wechat-login-callback',
      component: () => import('../views/Auth/WechatCallback.vue'),
      meta: { hideHeader: true },
    },
    { path: '/admin', name: 'admin', component: () => import('../views/Admin/index.vue') },
  ],
})

const CHUNK_RELOAD_KEY = 'ai-academy:chunk-reload'
const chunkLoadErrorPattern = /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Loading chunk [\d]+ failed|ChunkLoadError/i

function recoverFromStaleChunk(error: unknown, targetPath: string) {
  const message = error instanceof Error ? error.message : String(error)
  if (!chunkLoadErrorPattern.test(message)) return false

  // A hard navigation fetches the current index.html and its new asset hashes.
  // Keep a session marker so a proxy/CDN problem cannot cause an infinite loop.
  if (sessionStorage.getItem(CHUNK_RELOAD_KEY) !== targetPath) {
    sessionStorage.setItem(CHUNK_RELOAD_KEY, targetPath)
    window.location.assign(targetPath)
  } else {
    console.error('Chunk reload still failed after refreshing the application:', error)
  }
  return true
}

router.onError((error, to) => {
  recoverFromStaleChunk(error, to.fullPath || window.location.pathname + window.location.search)
})

router.afterEach((_to, _from, failure) => {
  if (!failure) sessionStorage.removeItem(CHUNK_RELOAD_KEY)
})

// Vite emits this event for preload failures that happen outside navigation.
window.addEventListener('vite:preloadError', (event) => {
  const preloadEvent = event as Event & { payload?: unknown }
  const targetPath = window.location.pathname + window.location.search + window.location.hash
  if (recoverFromStaleChunk(preloadEvent.payload, targetPath)) event.preventDefault()
})

export default router
