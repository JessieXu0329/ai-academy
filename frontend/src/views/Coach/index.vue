<script setup lang="ts">
import { computed, onMounted, ref, nextTick } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useUserStore } from '../../stores/user'

const router = useRouter()
const route = useRoute()
const userStore = useUserStore()
const backendUrl = import.meta.env.VITE_BACKEND_URL || ''

const defaultAvatarUrl = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="32" height="32" fill="%236328bd"><circle cx="12" cy="12" r="12" fill="%23f0e6ff"/><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" fill="%236328bd"/></svg>'
const userMenuOptions = computed(() => {
  const options = [
    {
      label: '👤 个人信息',
      key: 'profile',
    },
    {
      label: userStore.user?.isSubscribed ? '👑 会员中心 (VIP已开通)' : '👑 会员中心',
      key: 'vip',
    },
  ]
  if (userStore.user?.role === 'admin') {
    options.push({
      label: '🛠️ 管理后台',
      key: 'admin',
    })
  }
  options.push({
    label: '🚪 退出登录',
    key: 'logout',
  })
  return options
})

const showConfirmLogout = ref(false)

const userDisplayName = computed(() => {
  const u = userStore.user
  if (!u) return ''
  if (u.nickname) return u.nickname
  if (u.phone && u.phone.length >= 4) {
    return `AI学员#${u.phone.slice(-4)}`
  }
  return 'AI学员'
})

function handleUserMenuSelect(key: string) {
  if (key === 'profile') {
    if (typeof userStore.openProfile === 'function') {
      userStore.openProfile()
    } else {
      userStore.showProfileModal = true
    }
  } else if (key === 'vip') {
    if (typeof userStore.openVip === 'function') {
      userStore.openVip()
    } else {
      userStore.showVipModal = true
    }
  } else if (key === 'admin') {
    router.push('/admin')
  } else if (key === 'logout') {
    showConfirmLogout.value = true
  }
}

function handleLogoutConfirm() {
  userStore.clear()
  showConfirmLogout.value = false
}

interface Message {
  id: string
  sender: 'user' | 'coach'
  text: string
  status?: 'loading' | 'streaming' | 'done' | 'error'
}

interface ChatSession {
  id: string
  title: string
  messages: Message[]
}

const sessions = ref<ChatSession[]>([])
const activeSessionId = ref('')
const chatPrompt = ref('')
const isStreaming = ref(false)
const chatContainerRef = ref<HTMLElement | null>(null)
const chatInputRef = ref<HTMLTextAreaElement | null>(null)
let activeAbortController: AbortController | null = null

// Left panel pagination
const currentPage = ref(1)
const pageSize = 6

const totalPages = computed(() => Math.ceil(sessions.value.length / pageSize))
const paginatedSessions = computed(() => {
  const start = (currentPage.value - 1) * pageSize
  return sessions.value.slice(start, start + pageSize)
})

function prevPage() {
  if (currentPage.value > 1) currentPage.value--
}

function nextPage() {
  if (currentPage.value < totalPages.value) currentPage.value++
}

const activeSession = computed(() => {
  return sessions.value.find((s) => s.id === activeSessionId.value) || null
})

function selectSession(id: string) {
  activeSessionId.value = id
  scrollToBottom()
  nextTick(() => {
    if (chatInputRef.value) chatInputRef.value.focus()
  })
}

function createNewSession() {
  const newId = `session-${Date.now()}`
  const newSession: ChatSession = {
    id: newId,
    title: '对话：全新实战演练',
    messages: [
      {
        id: `msg-${Date.now()}-1`,
        sender: 'coach',
        text: '你好！我是你的 AI 学习教练。请在这里输入你想要学习的 AI 知识或想要演练的实战场景，我将为你进行针对性的模拟与指导。',
      },
    ],
  }
  sessions.value.unshift(newSession)
  activeSessionId.value = newId
  currentPage.value = 1
  saveSessionsToStorage()
  scrollToBottom()
}

function saveSessionsToStorage() {
  localStorage.setItem('coach_chat_sessions_v3', JSON.stringify(sessions.value))
}

function loadSessionsFromStorage() {
  const stored = localStorage.getItem('coach_chat_sessions_v3')
  if (stored) {
    try {
      sessions.value = JSON.parse(stored) as ChatSession[]
    } catch {
      sessions.value = []
    }
  } else {
    sessions.value = []
  }

  if (sessions.value.length > 0) {
    activeSessionId.value = sessions.value[0].id
  } else {
    activeSessionId.value = ''
  }
}

function scrollToBottom() {
  nextTick(() => {
    if (chatContainerRef.value) {
      chatContainerRef.value.scrollTop = chatContainerRef.value.scrollHeight
    }
  })
}

async function handleSend() {
  const msg = chatPrompt.value.trim()
  if (!msg || isStreaming.value) return

  chatPrompt.value = ''
  isStreaming.value = true

  // If no session exists, create one dynamically
  if (!activeSession.value) {
    const newId = `session-${Date.now()}`
    const newSession: ChatSession = {
      id: newId,
      title: `对话：${msg.slice(0, 15)}${msg.length > 15 ? '...' : ''}`,
      messages: [
        {
          id: `msg-${Date.now()}-1`,
          sender: 'coach',
          text: '你好！我是你的 AI 学习教练。请在这里输入你想要学习的 AI 知识或想要演练的实战场景，我将为你进行针对性的模拟与指导。',
        },
      ],
    }
    sessions.value.unshift(newSession)
    activeSessionId.value = newId
    currentPage.value = 1
    saveSessionsToStorage()
  }

  const session = activeSession.value
  if (!session) {
    isStreaming.value = false
    return
  }

  const userMsgId = `msg-user-${Date.now()}`
  const coachMsgId = `msg-coach-${Date.now()}`

  const isFirstUserMsg = session.messages.filter((m) => m.sender === 'user').length === 0

  // Append user message
  session.messages.push({
    id: userMsgId,
    sender: 'user',
    text: msg,
  })

  // Append loading coach message
  session.messages.push({
    id: coachMsgId,
    sender: 'coach',
    text: '',
    status: 'loading',
  })

  scrollToBottom()

  // Dynamically update session title based on the user's first message
  if (isFirstUserMsg) {
    session.title = `对话：${msg.slice(0, 15)}${msg.length > 15 ? '...' : ''}`
  }

  // Prep conversation history for backend
  const conversationHistory = session.messages
    .filter((m) => m.id !== coachMsgId && m.text)
    .map((m) => ({ sender: m.sender, text: m.text }))

  activeAbortController = new AbortController()

  try {
    const response = await fetch(`${backendUrl}/api/coach/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: msg, history: conversationHistory }),
      signal: activeAbortController.signal,
    })

    if (!response.body) {
      throw new Error('ReadableStream not supported')
    }

    const reader = response.body.getReader()
    const decoder = new TextDecoder('utf-8')
    let currentReply = ''
    let buffer = ''

    // Find the loading message and convert to streaming
    const coachMsg = session.messages.find((m) => m.id === coachMsgId)
    if (coachMsg) coachMsg.status = 'streaming'

    while (true) {
      const { value, done } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      const parts = buffer.split('\n\n')
      buffer = parts.pop() || ''

      for (const event of parts) {
        const lines = event.split('\n')
        for (const line of lines) {
          const trimmed = line.trim()
          if (trimmed.startsWith('data: ')) {
            try {
              const parsed = JSON.parse(trimmed.substring(6).trim())
              if (parsed.type === 'chunk' && coachMsg) {
                currentReply += parsed.content
                coachMsg.text = currentReply
                scrollToBottom()
              } else if (parsed.type === 'end' && coachMsg) {
                coachMsg.status = 'done'
              } else if (parsed.type === 'error' && coachMsg) {
                coachMsg.text = parsed.message
                coachMsg.status = 'error'
              }
            } catch (e) {
              console.error('Failed to parse SSE event JSON:', e)
            }
          }
        }
      }
    }

    if (coachMsg && coachMsg.status === 'streaming') {
      coachMsg.status = 'done'
    }
  } catch (err: any) {
    if (err.name === 'AbortError') return
    console.error('Chat error:', err)
    const coachMsg = session.messages.find((m) => m.id === coachMsgId)
    if (coachMsg) {
      coachMsg.text = '网络连接异常，教练暂时离线了。'
      coachMsg.status = 'error'
    }
  } finally {
    isStreaming.value = false
    activeAbortController = null
    saveSessionsToStorage()
  }
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key !== 'Enter' || event.ctrlKey) return
  event.preventDefault()
  void handleSend()
}

onMounted(() => {
  loadSessionsFromStorage()
  scrollToBottom()

  // Capture prompt from homepage search/submit redirect
  const promptQuery = route.query.prompt
  if (typeof promptQuery === 'string' && promptQuery.trim()) {
    chatPrompt.value = promptQuery.trim()
    // Clear URL prompt query parameter without page reload
    void router.replace({ path: '/coach' })
    nextTick(() => {
      void handleSend()
    })
  }
})
</script>

<template>
  <n-layout class="coach-page">
    <!-- Navbar (same premium navbar as homepage) -->
    <header class="main-header">
      <nav class="nav">
        <div class="nav-left">
          <div class="brand" @click="router.push('/')">
            <svg class="logo-icon" viewBox="0 0 24 24" width="28" height="28">
              <path fill="currentColor" d="M12 3L1 9l11 6l9-4.91V17h2V9L12 3z M5.47 18.5C6.73 20 8.53 21 12 21s5.27-1 6.53-2.5c-.26-.91-1.04-1.5-2.03-1.5H7.5c-.99 0-1.77.59-2.03 1.5z"/>
            </svg>
            <span>AI 学堂</span>
          </div>
          <div class="nav-menu">
            <n-button text class="nav-tab" @click="router.push('/')">首页</n-button>
            <n-button text class="nav-tab" @click="router.push('/browse?type=scene')">AI 案例库</n-button>
            <n-button text class="nav-tab" @click="router.push('/tools')">AI 工具库</n-button>
            <n-button text class="nav-tab active" @click="router.push('/coach')">AI 教练场</n-button>
            <n-button text class="nav-tab" @click="router.push('/browse?type=role')">AI 知识库</n-button>
          </div>
        </div>
        <div class="nav-right">
          <div v-if="userStore.isAuthenticated" class="user-profile-menu">
            <!-- Golden VIP Center Button (Hidden for VIP users) -->
            <button v-if="!userStore.user?.isSubscribed" class="vip-center-btn" @click="userStore.openVip()">
              <span class="vip-crown">👑</span>
              <span class="vip-text">会员中心</span>
            </button>

            <n-dropdown :options="userMenuOptions" @select="handleUserMenuSelect">
              <div class="user-trigger" :class="{ 'is-vip-user': userStore.user?.isSubscribed }">
                <n-avatar 
                  round 
                  size="medium" 
                  :src="userStore.user?.avatar || defaultAvatarUrl"
                  class="user-avatar"
                />
                <span class="user-nickname">
                  {{ userDisplayName }}
                  <span v-if="userStore.user?.isSubscribed" class="vip-crown-badge">👑</span>
                </span>
              </div>
            </n-dropdown>
            
            <!-- Logout Confirmation Dialog -->
            <n-modal
              v-model:show="showConfirmLogout"
              preset="dialog"
              title="确认提示"
              content="你确定退出登录吗？"
              positive-text="确定"
              negative-text="取消"
              @positive-click="handleLogoutConfirm"
              @negative-click="showConfirmLogout = false"
            />
          </div>
          <n-button v-else type="primary" round class="login-button" @click="userStore.openLogin()">登录</n-button>
        </div>
      </nav>
    </header>

    <div class="coach-layout">
      <!-- Left Panel: 对话记录 (Conversation History) -->
      <aside class="left-panel">
        <div class="panel-header">
          <span class="panel-title">对话记录</span>
          <button class="new-chat-btn" @click="createNewSession">+ 新建对话</button>
        </div>
        
        <div class="history-list">
          <div
            v-for="session in paginatedSessions"
            :key="session.id"
            class="history-item"
            :class="{ active: activeSessionId === session.id }"
            @click="selectSession(session.id)"
          >
            <!-- Note: Stale conversations prefix icons removed per user request -->
            <span class="history-text">{{ session.title }}</span>
          </div>
        </div>

        <!-- Pagination Controls -->
        <div class="pagination-footer">
          <button class="pag-btn" :disabled="currentPage === 1" @click="prevPage">
            &lt; 上一页
          </button>
          <button class="pag-btn" :disabled="currentPage === totalPages || totalPages === 0" @click="nextPage">
            下一页 &gt;
          </button>
        </div>
      </aside>

      <!-- Middle Panel: Chat Panel -->
      <main class="middle-panel">
        <!-- Title bar -->
        <div class="chat-header">
          <div class="coach-logo-bg">
            <span class="coach-logo-text">C</span>
          </div>
          <span class="chat-title">{{ activeSession ? activeSession.title : '全能型对话教练' }}</span>
        </div>

        <!-- Message List -->
        <div ref="chatContainerRef" class="chat-messages">
          <template v-if="activeSession">
            <div
              v-for="msg in activeSession.messages"
              :key="msg.id"
              class="message-row"
              :class="msg.sender === 'user' ? 'user-row' : 'coach-row'"
            >
              <!-- Avatar for coach -->
              <div v-if="msg.sender === 'coach'" class="avatar coach-avatar">
                <span>C</span>
              </div>

              <!-- Message Bubble -->
              <div class="message-bubble">
                <n-spin v-if="msg.status === 'loading' && !msg.text" size="small" class="loading-spin" />
                <p v-else class="message-text">{{ msg.text }}</p>
              </div>

              <!-- Avatar for user -->
              <div v-if="msg.sender === 'user'" class="avatar user-avatar">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                  <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/>
                </svg>
              </div>
            </div>
          </template>
          <template v-else>
            <div class="welcome-zero-state">
              <div class="welcome-logo-bg">
                <span class="welcome-logo-text">C</span>
              </div>
              <h2 class="welcome-title">AI 教练场</h2>
              <p class="welcome-subtitle">你的专属 AI 对话学习与实战演练教练</p>
              <div class="welcome-card">
                <p class="welcome-desc">请在下方输入你想要学习的 AI 场景或实战需求，教练将为你进行针对性的模拟与指导。</p>
              </div>
            </div>
          </template>
        </div>

        <!-- Input Area -->
        <div class="chat-input-area">
          <div class="input-box-wrapper">
            <textarea
              ref="chatInputRef"
              v-model="chatPrompt"
              placeholder="请在这里输入你想要学习的 AI 场景或实战需求，教练将为你进行针对性的模拟与指导..."
              class="message-textarea"
              :disabled="isStreaming"
              @keydown="handleKeydown"
            ></textarea>
            <div class="button-row">
              <button
                class="send-btn"
                :disabled="!chatPrompt.trim() || isStreaming"
                @click="handleSend"
              >
                {{ isStreaming ? '发送中' : '发送' }}
              </button>
            </div>
          </div>
        </div>
      </main>

      <!-- Right Panel: 教练信息 (Coach Metadata) -->
      <aside class="right-panel">
        <h3 class="right-title">教练信息：模型 Minimax3.0</h3>

        <div class="meta-stack">
          <!-- Card 1: Model Version -->
          <div class="meta-card">
            <div class="meta-icon-bg">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#6328bd" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
            </div>
            <div class="meta-info">
              <span class="meta-label">模型版本：</span>
              <span class="meta-val">Minimax3.0</span>
            </div>
          </div>

          <!-- Card 2: Core Capability -->
          <div class="meta-card">
            <div class="meta-icon-bg">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#6328bd" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            </div>
            <div class="meta-info">
              <span class="meta-label">核心功能：</span>
              <span class="meta-val">支持文字生成</span>
            </div>
          </div>

          <!-- Card 3: Input Support -->
          <div class="meta-card">
            <div class="meta-icon-bg">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#6328bd" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <div class="meta-info">
              <span class="meta-label">输入支持：</span>
              <span class="meta-val">阅读docx、png等文件</span>
            </div>
          </div>

          <!-- Card 4: Output Support -->
          <div class="meta-card">
            <div class="meta-icon-bg">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#6328bd" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <div class="meta-info">
              <span class="meta-label">输出支持：</span>
              <span class="meta-val">生成图片</span>
            </div>
          </div>

          <!-- Card 5: More -->
          <div class="meta-card">
            <div class="meta-icon-bg">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#6328bd" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M8.684 10.742l5.076-2.538m0 7.584l-5.076-2.538m3.378-5.742c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm3.378 7.584c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm0-7.584c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2z" />
              </svg>
            </div>
            <div class="meta-info">
              <span class="meta-label">更多：</span>
              <span class="meta-val">提供定制化模拟对抗与指导</span>
            </div>
          </div>
        </div>
      </aside>
    </div>
  </n-layout>
</template>

<style scoped>
:global(*) { box-sizing: border-box; }
:global(body) { margin: 0; font-family: Lato, "Microsoft YaHei", sans-serif; color: #252230; background: #f8f7fb; }

.coach-page {
  min-height: 100vh;
  background-color: #f8f7fb;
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
  margin-right: 3px;
  display: inline-block;
  vertical-align: middle;
  filter: drop-shadow(0 1px 3px rgba(255, 185, 0, 0.6));
}

.user-trigger.is-vip-user .user-nickname {
  color: #8A5A00;
  font-weight: 700;
}

/* Page Layout */
.coach-layout {
  max-width: 1360px;
  margin: 0 auto;
  padding: 32px 40px 60px 40px;
  display: grid;
  grid-template-columns: 240px 1fr 280px;
  gap: 24px;
  height: calc(100vh - 72px - 92px); /* Fits exactly on screen with padding */
  min-height: 560px;
}

/* Left Sidebar (对话记录) */
.left-panel {
  background: #ffffff;
  border: 1px solid rgba(229, 226, 232, 0.6);
  border-radius: 12px;
  padding: 20px 16px;
  box-shadow: 0 4px 16px rgba(36, 24, 48, 0.01);
  display: flex;
  flex-direction: column;
}
.panel-header {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 16px;
  border-bottom: 1px solid rgba(240, 238, 243, 0.8);
  padding-bottom: 14px;
}
.panel-title {
  font-size: 15px;
  font-weight: 700;
  color: #1a1523;
}
.new-chat-btn {
  width: 100%;
  font-size: 13px;
  font-weight: 600;
  color: #6328bd;
  background: #f0e6ff;
  border: 1px solid rgba(99, 40, 189, 0.2);
  border-radius: 8px;
  padding: 8px;
  cursor: pointer;
  transition: all 0.2s ease;
}
.new-chat-btn:hover {
  background: #e6d5ff;
}
.history-list {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
  overflow-y: auto;
}
.history-item {
  font-size: 13px;
  color: #5a5463;
  padding: 10px 12px;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s ease;
  font-weight: 500;
}
.history-item:hover {
  background-color: #f3f0f9;
  color: #6328bd;
}
.history-item.active {
  background-color: #f0e6ff;
  color: #6328bd;
  font-weight: 700;
}
.history-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  display: block;
}
.pagination-footer {
  display: flex;
  justify-content: space-between;
  padding-top: 14px;
  border-top: 1px solid rgba(240, 238, 243, 0.8);
  margin-top: 10px;
}
.pag-btn {
  background: none;
  border: none;
  font-size: 12px;
  color: #6328bd;
  cursor: pointer;
  font-weight: 600;
  padding: 4px;
}
.pag-btn:disabled {
  color: #c4c1ca;
  cursor: not-allowed;
}

/* Middle Main Chat Panel */
.middle-panel {
  background: #ffffff;
  border: 1px solid rgba(229, 226, 232, 0.6);
  border-radius: 12px;
  box-shadow: 0 4px 16px rgba(36, 24, 48, 0.01);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.chat-header {
  height: 64px;
  border-bottom: 1px solid rgba(229, 226, 232, 0.6);
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 20px;
  flex-shrink: 0;
}
.coach-logo-bg {
  width: 32px;
  height: 32px;
  background-color: #1c1b3f;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.coach-logo-text {
  color: #ffffff;
  font-weight: 900;
  font-size: 16px;
}
.chat-title {
  font-size: 16px;
  font-weight: 800;
  color: #1a1523;
}
.chat-messages {
  flex: 1;
  padding: 24px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.message-row {
  display: flex;
  gap: 12px;
  max-width: 85%;
}
.coach-row {
  align-self: flex-start;
}
.user-row {
  align-self: flex-end;
  flex-direction: row;
  justify-content: flex-end;
}
.avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.coach-avatar {
  background-color: #1c1b3f;
  color: #ffffff;
  font-size: 13px;
  font-weight: 800;
}
.user-avatar {
  background-color: #d2e3fc;
  color: #1a73e8;
}
.message-bubble {
  padding: 12px 16px;
  border-radius: 12px;
  line-height: 1.6;
  font-size: 14px;
}
.coach-row .message-bubble {
  background-color: #f1f3f4;
  color: #202124;
  border-top-left-radius: 0;
}
.user-row .message-bubble {
  background-color: #e8f0fe;
  color: #1a73e8;
  border-top-right-radius: 0;
}
.message-text {
  margin: 0;
  white-space: pre-wrap;
}
.loading-spin {
  display: block;
}

/* Chat Input Area */
.chat-input-area {
  padding: 16px 20px 20px 20px;
  border-top: 1px solid rgba(229, 226, 232, 0.5);
  flex-shrink: 0;
}
.input-box-wrapper {
  border: 1px solid rgba(217, 213, 222, 0.8);
  border-radius: 10px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  background-color: #ffffff;
  transition: border-color 0.2s;
}
.input-box-wrapper:focus-within {
  border-color: #6328bd;
}
.message-textarea {
  border: none;
  outline: none;
  resize: none;
  font-size: 14px;
  line-height: 1.5;
  color: #202124;
  height: 60px;
  font-family: inherit;
}
.button-row {
  display: flex;
  justify-content: flex-end;
}
.send-btn {
  background-color: #6328bd;
  color: #ffffff;
  border: none;
  border-radius: 18px;
  padding: 6px 18px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.2s;
}
.send-btn:hover {
  background-color: #52209e;
}
.send-btn:disabled {
  background-color: #e3dfeb;
  color: #b0aabf;
  cursor: not-allowed;
}

/* Right Panel: 教练信息 (Coach Info) */
.right-panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.right-title {
  font-size: 15px;
  font-weight: 700;
  color: #1a1523;
  margin: 0;
}
.meta-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.meta-card {
  background: #ffffff;
  border: 1px solid rgba(229, 226, 232, 0.6);
  border-radius: 10px;
  padding: 14px;
  display: flex;
  align-items: center;
  gap: 12px;
  box-shadow: 0 4px 16px rgba(36, 24, 48, 0.01);
}
.meta-icon-bg {
  width: 36px;
  height: 36px;
  background-color: #f0e6ff;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.meta-info {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.meta-label {
  font-size: 11px;
  color: #7c7685;
  margin-bottom: 2px;
}
.meta-val {
  font-size: 13px;
  font-weight: 700;
  color: #1a1523;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Responsive Overrides */
@media (max-width: 1100px) {
  .coach-layout {
    grid-template-columns: 200px 1fr;
  }
  .right-panel {
    display: none;
  }
}
@media (max-width: 800px) {
  .coach-layout {
    grid-template-columns: 1fr;
  }
  .left-panel {
    display: none;
  }
}
@media (max-width: 640px) {
  .nav {
    padding: 0 16px;
  }
  .nav-menu {
    display: none;
  }
}

/* Welcome Zero-State Styles */
.welcome-zero-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex: 1;
  text-align: center;
  padding: 40px 20px;
}
.welcome-logo-bg {
  width: 64px;
  height: 64px;
  background-color: #1c1b3f;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 20px;
  box-shadow: 0 4px 20px rgba(28, 27, 63, 0.2);
  animation: float 3s ease-in-out infinite;
}
.welcome-logo-text {
  color: #ffffff;
  font-weight: 900;
  font-size: 32px;
}
.welcome-title {
  font-size: 24px;
  font-weight: 800;
  color: #1a1523;
  margin: 0 0 8px 0;
}
.welcome-subtitle {
  font-size: 14px;
  color: #7c7685;
  margin: 0 0 24px 0;
  font-weight: 500;
}
.welcome-card {
  background: #f8f7fb;
  border: 1px solid rgba(229, 226, 232, 0.6);
  border-radius: 12px;
  padding: 20px 24px;
  max-width: 440px;
}
.welcome-desc {
  font-size: 13px;
  color: #5a5463;
  line-height: 1.6;
  margin: 0;
}

@keyframes float {
  0% { transform: translateY(0px); }
  50% { transform: translateY(-6px); }
  100% { transform: translateY(0px); }
}

/* User Profile Menu in Header */
.user-profile-menu {
  display: flex;
  align-items: center;
}
.user-trigger {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  padding: 4px 12px 4px 6px;
  border-radius: 20px;
  transition: background-color 0.2s;
}
.user-trigger:hover {
  background-color: rgba(99, 40, 189, 0.05);
}
.user-avatar {
  border: 1.5px solid #6328bd;
  flex-shrink: 0;
}
.user-nickname {
  font-size: 13px;
  font-weight: 700;
  color: #1a1523;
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
