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
    { path: '/admin', name: 'admin', component: () => import('../views/Admin/index.vue') },
  ],
})

export default router
