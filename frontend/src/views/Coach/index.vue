<script setup lang="ts">
import { computed, onMounted, ref, nextTick } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import DOMPurify from 'dompurify'
import { marked } from 'marked'

const router = useRouter()
const route = useRoute()
const backendUrl = import.meta.env.VITE_BACKEND_URL || ''

interface MessageFile {
  name: string
  size?: string
  type: 'image' | 'document'
  previewUrl?: string
}

interface Message {
  id: string
  sender: 'user' | 'coach'
  text: string
  status?: 'loading' | 'streaming' | 'done' | 'error'
  files?: MessageFile[]
}

interface ChatSession {
  id: string
  title: string
  messages: Message[]
}

interface UploadedFileItem {
  id: string
  file: File
  name: string
  size: string
  type: 'image' | 'document'
  previewUrl?: string
}

const sessions = ref<ChatSession[]>([])
const activeSessionId = ref('')
const chatPrompt = ref('')
const isStreaming = ref(false)
const chatContainerRef = ref<HTMLElement | null>(null)
const chatInputRef = ref<HTMLTextAreaElement | null>(null)
const fileInputRef = ref<HTMLInputElement | null>(null)
const pendingFiles = ref<UploadedFileItem[]>([])
const showMobileSidebar = ref(false)
let activeAbortController: AbortController | null = null

function renderCoachMarkdown(text: string): string {
  const html = marked.parse(text, {
    async: false,
    breaks: true,
    gfm: true,
  }) as string

  return DOMPurify.sanitize(html)
}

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
  showMobileSidebar.value = false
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

function deleteSession(id: string, event: Event) {
  event.stopPropagation()
  const idx = sessions.value.findIndex((s) => s.id === id)
  if (idx !== -1) {
    sessions.value.splice(idx, 1)
    saveSessionsToStorage()

    if (activeSessionId.value === id) {
      if (sessions.value.length > 0) {
        const nextActiveIdx = Math.min(idx, sessions.value.length - 1)
        activeSessionId.value = sessions.value[nextActiveIdx].id
      } else {
        createNewSession()
      }
    }

    if (currentPage.value > totalPages.value && totalPages.value > 0) {
      currentPage.value = totalPages.value
    }
  }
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
}

function scrollToBottom() {
  nextTick(() => {
    if (chatContainerRef.value) {
      chatContainerRef.value.scrollTop = chatContainerRef.value.scrollHeight
    }
  })
}

// File Upload Handler Functions
function formatFileSize(bytes: number): string {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}

function triggerFileUpload() {
  if (fileInputRef.value) {
    fileInputRef.value.click()
  }
}

function handleFileSelect(event: Event) {
  const target = event.target as HTMLInputElement
  if (!target.files || target.files.length === 0) return

  const selectedFiles = Array.from(target.files)
  for (const file of selectedFiles) {
    if (pendingFiles.value.length >= 5) {
      alert('单次最多允许上传 5 个文件')
      break
    }
    const isImage = file.type.startsWith('image/')
    let previewUrl: string | undefined = undefined
    if (isImage) {
      previewUrl = URL.createObjectURL(file)
    }
    pendingFiles.value.push({
      id: `file-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      file,
      name: file.name,
      size: formatFileSize(file.size),
      type: isImage ? 'image' : 'document',
      previewUrl,
    })
  }
  target.value = ''
}

function removePendingFile(id: string) {
  const index = pendingFiles.value.findIndex((f) => f.id === id)
  if (index !== -1) {
    if (pendingFiles.value[index].previewUrl) {
      URL.revokeObjectURL(pendingFiles.value[index].previewUrl!)
    }
    pendingFiles.value.splice(index, 1)
  }
}

async function handleSend() {
  const msg = chatPrompt.value.trim()
  if ((!msg && pendingFiles.value.length === 0) || isStreaming.value) return

  const currentFiles = [...pendingFiles.value]
  pendingFiles.value = []
  chatPrompt.value = ''
  isStreaming.value = true

  // If no active session exists, create one dynamically
  if (!activeSession.value) {
    createNewSession()
  }

  const session = activeSession.value
  if (!session) {
    isStreaming.value = false
    return
  }

  const userMsgId = `msg-user-${Date.now()}`
  const coachMsgId = `msg-coach-${Date.now()}`

  const isFirstUserMsg = session.messages.filter((m) => m.sender === 'user').length === 0

  const fileInfos: MessageFile[] = currentFiles.map((f) => ({
    name: f.name,
    size: f.size,
    type: f.type,
    previewUrl: f.previewUrl,
  }))

  // Append user message
  session.messages.push({
    id: userMsgId,
    sender: 'user',
    text: msg,
    files: fileInfos.length > 0 ? fileInfos : undefined,
  })

  // Append loading coach message
  session.messages.push({
    id: coachMsgId,
    sender: 'coach',
    text: '',
    status: 'loading',
  })

  scrollToBottom()

  // Dynamically update session title based on the user's first message or file name
  if (isFirstUserMsg) {
    const titleText = msg || (currentFiles[0] ? `上传文件: ${currentFiles[0].name}` : '新演练')
    session.title = `对话：${titleText.slice(0, 15)}${titleText.length > 15 ? '...' : ''}`
  }

  // Prep conversation history for backend
  const conversationHistory = session.messages
    .filter((m) => m.id !== coachMsgId && m.text)
    .map((m) => ({ sender: m.sender, text: m.text }))

  activeAbortController = new AbortController()

  try {
    let response: Response

    if (currentFiles.length > 0) {
      // Send via FormData if files attached
      const formData = new FormData()
      formData.append('message', msg)
      formData.append('history', JSON.stringify(conversationHistory))
      currentFiles.forEach((f) => {
        formData.append('files', f.file)
      })

      response = await fetch(`${backendUrl}/api/coach/chat`, {
        method: 'POST',
        body: formData,
        signal: activeAbortController.signal,
      })
    } else {
      // Send standard JSON request
      response = await fetch(`${backendUrl}/api/coach/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: msg, history: conversationHistory }),
        signal: activeAbortController.signal,
      })
    }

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

  // Check if top session is an unused empty fresh session
  const topSession = sessions.value[0]
  const isTopEmpty = topSession && topSession.messages.filter((m) => m.sender === 'user').length === 0

  if (isTopEmpty) {
    activeSessionId.value = topSession.id
  } else {
    // Automatically jump to a brand new session upon refresh / page load
    createNewSession()
  }

  scrollToBottom()

  // Capture prompt from homepage search/submit redirect
  const promptQuery = route.query.prompt
  if (typeof promptQuery === 'string' && promptQuery.trim()) {
    chatPrompt.value = promptQuery.trim()
    void router.replace({ path: '/coach' })
    nextTick(() => {
      void handleSend()
    })
  }
})
</script>

<template>
  <n-layout class="coach-page">
    <div class="coach-layout">
      <!-- Mobile Backdrop Overlay -->
      <div 
        v-if="showMobileSidebar" 
        class="mobile-backdrop" 
        @click="showMobileSidebar = false"
      ></div>

      <!-- Left Panel: 对话记录 (Conversation History) -->
      <aside class="left-panel" :class="{ 'show-mobile': showMobileSidebar }">
        <div class="panel-header">
          <div class="panel-header-top">
            <span class="panel-title">对话记录</span>
            <button class="mobile-close-btn" @click="showMobileSidebar = false">✕</button>
          </div>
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
            <span class="history-text">{{ session.title }}</span>
            <button 
              class="delete-session-btn" 
              title="删除对话" 
              @click.stop="deleteSession(session.id, $event)"
            >
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
          </div>
        </div>

        <div class="pagination-footer">
          <button class="pag-btn" :disabled="currentPage === 1" @click="prevPage">
            &lt; 上一页
          </button>
          <button class="pag-btn" :disabled="currentPage === totalPages || totalPages === 0" @click="nextPage">
            下一页 &gt;
          </button>
        </div>
      </aside>

      <!-- Main Chat Panel (Takes full width, responsive) -->
      <main class="middle-panel">
        <!-- Title bar with mobile sidebar toggle -->
        <div class="chat-header">
          <button class="mobile-toggle-btn" @click="showMobileSidebar = true" title="查看历史对话">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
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
                <!-- Render Attached Files if present -->
                <div v-if="msg.files && msg.files.length > 0" class="message-files-list">
                  <div 
                    v-for="(f, i) in msg.files" 
                    :key="i" 
                    class="msg-file-card"
                  >
                    <img v-if="f.type === 'image' && f.previewUrl" :src="f.previewUrl" class="msg-img-preview" />
                    <div class="msg-file-info">
                      <span class="msg-file-icon">{{ f.type === 'image' ? '🖼️' : '📄' }}</span>
                      <span class="msg-file-name">{{ f.name }}</span>
                      <span v-if="f.size" class="msg-file-size">{{ f.size }}</span>
                    </div>
                  </div>
                </div>

                <div
                  v-if="msg.sender === 'coach' && !msg.text && (msg.status === 'loading' || msg.status === 'streaming')"
                  class="thinking-indicator"
                  role="status"
                  aria-live="polite"
                  aria-label="AI 教练正在思考"
                >
                  <span aria-hidden="true"></span>
                  <span aria-hidden="true"></span>
                  <span aria-hidden="true"></span>
                </div>
                <div
                  v-else-if="msg.sender === 'coach' && msg.text"
                  class="message-text markdown-body"
                  v-html="renderCoachMarkdown(msg.text)"
                ></div>
                <p v-else-if="msg.text" class="message-text">{{ msg.text }}</p>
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
              <h2 class="welcome-title">AI 学友</h2>
              <p class="welcome-subtitle">你的专属 AI 对话学习与实战演练教练</p>
              <div class="welcome-card">
                <p class="welcome-desc">请在下方输入你想要学习的 AI 场景或选择文件/图片上传，教练将为你进行针对性的模拟与指导。</p>
              </div>
            </div>
          </template>
        </div>

        <!-- Input Area -->
        <div class="chat-input-area">
          <div class="input-box-wrapper">
            <!-- Uploaded Files Preview Chips -->
            <div v-if="pendingFiles.length > 0" class="pending-files-bar">
              <div 
                v-for="file in pendingFiles" 
                :key="file.id" 
                class="file-chip"
              >
                <img v-if="file.type === 'image' && file.previewUrl" :src="file.previewUrl" class="chip-thumb" />
                <span v-else class="chip-icon">📄</span>
                <div class="chip-text">
                  <span class="chip-name">{{ file.name }}</span>
                  <span class="chip-size">{{ file.size }}</span>
                </div>
                <button class="chip-remove" @click="removePendingFile(file.id)" title="删除附件">✕</button>
              </div>
            </div>

            <!-- Text Area -->
            <textarea
              ref="chatInputRef"
              v-model="chatPrompt"
              placeholder="请输入你想学习的 AI 场景，或选择文件/图片上传，教练将为你进行指导..."
              class="message-textarea"
              :disabled="isStreaming"
              @keydown="handleKeydown"
            ></textarea>

            <!-- Hidden File Input -->
            <input 
              ref="fileInputRef"
              type="file"
              multiple
              accept="image/*,.pdf,.docx,.txt,.md"
              class="hidden-file-input"
              @change="handleFileSelect"
            />

            <!-- Bottom Action Row: Upload Button + Send Button -->
            <div class="button-row">
              <button 
                class="upload-btn"
                :disabled="isStreaming"
                @click="triggerFileUpload"
                title="上传图片或文档（支持 png, jpg, pdf, docx, txt 等）"
              >
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                </svg>
                <span>上传文件</span>
              </button>

              <button
                class="send-btn"
                :disabled="(!chatPrompt.trim() && pendingFiles.length === 0) || isStreaming"
                @click="handleSend"
              >
                {{ isStreaming ? '发送中' : '发送' }}
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  </n-layout>
</template>

<style scoped>
:global(*) { box-sizing: border-box; }
:global(body) { margin: 0; font-family: Lato, "Microsoft YaHei", sans-serif; color: var(--tech-text-primary); background: var(--tech-bg-light); }

.coach-page {
  min-height: 100vh;
  background-color: var(--tech-bg-light);
}

/* Header & Navigation Styles */
.main-header {
  width: 100%;
  background: rgba(18, 35, 61, 0.95);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid rgba(126, 174, 219, 0.18);
  position: sticky;
  top: 0;
  z-index: 100;
}
.nav {
  max-width: 1440px;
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
  color: var(--tech-primary-light);
  cursor: pointer;
  user-select: none;
}
.logo-icon {
  color: var(--tech-primary-light);
}
.nav-menu {
  display: flex;
  gap: 28px;
}
.nav-tab {
  height: 72px;
  padding: 0 4px;
  font-size: 15px;
  color: var(--tech-text-muted);
  font-weight: 500;
  position: relative;
  transition: color 0.25s;
}
.nav-tab:hover {
  color: var(--tech-primary-light);
}
.nav-tab.active {
  color: var(--tech-primary-light);
  font-weight: 700;
}
.nav-tab.active::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 3px;
  background-color: var(--tech-primary-light);
  border-radius: 3px 3px 0 0;
}
.login-button {
  min-width: 80px;
  height: 38px;
  background: linear-gradient(135deg, #2563eb 0%, #38bdf8 100%);
  border: none;
  font-weight: 600;
  transition: all 0.25s, transform 0.15s;
  color: #ffffff;
}
.login-button:hover {
  box-shadow: 0 4px 14px rgba(37, 99, 235, 0.35);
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

/* Page Layout: Left history sidebar (260px) + Main chat area (1fr) */
.coach-layout {
  max-width: 1440px;
  margin: 0 auto;
  padding: 24px 32px 32px 32px;
  display: grid;
  grid-template-columns: 260px 1fr;
  gap: 20px;
  height: calc(100vh - 72px - 32px);
  min-height: 560px;
}

/* Left Sidebar (对话记录) */
.left-panel {
  background: var(--tech-surface);
  border: 1px solid rgba(126, 174, 219, 0.20);
  border-radius: 12px;
  padding: 20px 16px;
  box-shadow: 0 2px 12px rgba(15, 23, 42, 0.03);
  display: flex;
  flex-direction: column;
  transition: transform 0.3s ease;
}
.panel-header {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 16px;
  border-bottom: 1px solid rgba(126, 174, 219, 0.18);
  padding-bottom: 14px;
}
.panel-header-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.panel-title {
  font-size: 15px;
  font-weight: 700;
  color: var(--tech-text-primary);
}
.mobile-close-btn {
  display: none;
  background: none;
  border: none;
  font-size: 16px;
  color: var(--tech-text-muted);
  cursor: pointer;
  padding: 4px;
}
.new-chat-btn {
  width: 100%;
  font-size: 13px;
  font-weight: 600;
  color: var(--tech-primary-light);
  background: rgba(37, 99, 235, 0.06);
  border: 1px solid rgba(37, 99, 235, 0.2);
  border-radius: 8px;
  padding: 8px;
  cursor: pointer;
  transition: all 0.2s ease;
}
.new-chat-btn:hover {
  background: rgba(37, 99, 235, 0.12);
  box-shadow: 0 2px 8px rgba(37, 99, 235, 0.15);
}
.history-list {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
  overflow-y: auto;
}
.history-item {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 13px;
  color: var(--tech-text-muted);
  padding: 10px 12px;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s ease;
  font-weight: 500;
}
.history-item:hover {
  background-color: rgba(37, 99, 235, 0.06);
  color: var(--tech-primary-light);
}
.history-item.active {
  background-color: rgba(37, 99, 235, 0.1);
  color: var(--tech-primary-light);
  font-weight: 700;
  border: 1px solid rgba(37, 99, 235, 0.2);
}
.history-text {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.delete-session-btn {
  opacity: 0;
  visibility: hidden;
  background: none;
  border: none;
  color: var(--tech-text-muted);
  padding: 4px;
  border-radius: 4px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s ease;
  flex-shrink: 0;
}
.history-item:hover .delete-session-btn {
  opacity: 1;
  visibility: visible;
}
.delete-session-btn:hover {
  color: #ef4444;
  background-color: rgba(239, 68, 68, 0.12);
}
.pagination-footer {
  display: flex;
  justify-content: space-between;
  padding-top: 14px;
  border-top: 1px solid rgba(126, 174, 219, 0.18);
  margin-top: 10px;
}
.pag-btn {
  background: none;
  border: none;
  font-size: 12px;
  color: var(--tech-primary-light);
  cursor: pointer;
  font-weight: 600;
  padding: 4px;
}
.pag-btn:disabled {
  color: var(--tech-text-muted);
  cursor: not-allowed;
}

/* Middle Main Chat Panel (Fills page) */
.middle-panel {
  background: var(--tech-surface);
  border: 1px solid rgba(126, 174, 219, 0.20);
  border-radius: 12px;
  box-shadow: 0 2px 12px rgba(15, 23, 42, 0.03);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.chat-header {
  height: 64px;
  border-bottom: 1px solid rgba(126, 174, 219, 0.18);
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 20px;
  flex-shrink: 0;
}
.mobile-toggle-btn {
  display: none;
  background: none;
  border: none;
  color: var(--tech-primary-light);
  cursor: pointer;
  padding: 6px;
  border-radius: 6px;
}
.mobile-toggle-btn:hover {
  background-color: rgba(37, 99, 235, 0.06);
}
.coach-logo-bg {
  width: 32px;
  height: 32px;
  background: linear-gradient(135deg, #2563eb 0%, #38bdf8 100%);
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
  color: var(--tech-text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.chat-messages {
  flex: 1;
  padding: 24px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 20px;
  background: var(--tech-bg-light);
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
  background: linear-gradient(135deg, #2563eb 0%, #38bdf8 100%);
  color: #ffffff;
  font-size: 13px;
  font-weight: 800;
}
.user-avatar {
  background: linear-gradient(135deg, #2563eb 0%, #38bdf8 100%);
  color: #ffffff;
}
.message-bubble {
  padding: 12px 16px;
  border-radius: 12px;
  line-height: 1.6;
  font-size: 14px;
}
.coach-row .message-bubble {
  background: var(--tech-surface);
  color: var(--tech-text-primary);
  border: 1px solid rgba(126, 174, 219, 0.20);
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.03);
  border-top-left-radius: 0;
}
.user-row .message-bubble {
  background: linear-gradient(135deg, #2563eb 0%, #38bdf8 100%);
  color: #ffffff;
  border-top-right-radius: 0;
}
.message-text {
  margin: 0;
  white-space: pre-wrap;
}

.thinking-indicator {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 40px;
  min-height: 22px;
  padding: 2px 0;
}
.thinking-indicator span {
  width: 7px;
  height: 7px;
  background: var(--tech-primary-light);
  border-radius: 50%;
  animation: coach-thinking-dot 1.2s infinite ease-in-out;
}
.thinking-indicator span:nth-child(1) { animation-delay: -0.32s; }
.thinking-indicator span:nth-child(2) { animation-delay: -0.16s; }
.thinking-indicator span:nth-child(3) { animation-delay: 0s; }

@keyframes coach-thinking-dot {
  0%, 80%, 100% {
    opacity: 0.35;
    transform: translateY(0) scale(0.85);
  }
  40% {
    opacity: 1;
    transform: translateY(-5px) scale(1);
  }
}

.markdown-body {
  white-space: normal;
  overflow-wrap: anywhere;
}
.markdown-body :deep(p) {
  margin: 0 0 10px;
}
.markdown-body :deep(p:last-child) {
  margin-bottom: 0;
}
.markdown-body :deep(h1),
.markdown-body :deep(h2),
.markdown-body :deep(h3),
.markdown-body :deep(h4) {
  margin: 16px 0 8px;
  color: var(--tech-text-primary);
  line-height: 1.35;
}
.markdown-body :deep(h1:first-child),
.markdown-body :deep(h2:first-child),
.markdown-body :deep(h3:first-child),
.markdown-body :deep(h4:first-child) {
  margin-top: 0;
}
.markdown-body :deep(h1) { font-size: 20px; }
.markdown-body :deep(h2) { font-size: 18px; }
.markdown-body :deep(h3) { font-size: 16px; }
.markdown-body :deep(h4) { font-size: 15px; }
.markdown-body :deep(ul),
.markdown-body :deep(ol) {
  margin: 8px 0 10px;
  padding-left: 22px;
}
.markdown-body :deep(li) {
  margin: 4px 0;
}
.markdown-body :deep(blockquote) {
  margin: 10px 0;
  padding: 8px 12px;
  color: var(--tech-text-secondary);
  background: rgba(66, 165, 255, 0.08);
  border-left: 3px solid var(--tech-primary-light);
}
.markdown-body :deep(pre) {
  margin: 10px 0;
  padding: 12px;
  overflow-x: auto;
  background: #0b1729;
  border: 1px solid rgba(126, 174, 219, 0.2);
  border-radius: 8px;
}
.markdown-body :deep(code) {
  padding: 2px 5px;
  color: #b9e5ff;
  background: rgba(66, 165, 255, 0.12);
  border-radius: 4px;
  font-family: "Fira Code", Consolas, monospace;
  font-size: 0.92em;
}
.markdown-body :deep(pre code) {
  padding: 0;
  color: #d9ecff;
  background: transparent;
}
.markdown-body :deep(a) {
  color: var(--tech-primary-light);
  text-decoration: underline;
  text-underline-offset: 2px;
}
.markdown-body :deep(table) {
  display: block;
  width: max-content;
  max-width: 100%;
  margin: 10px 0;
  overflow-x: auto;
  border-collapse: collapse;
}
.markdown-body :deep(th),
.markdown-body :deep(td) {
  padding: 7px 10px;
  border: 1px solid rgba(126, 174, 219, 0.25);
  text-align: left;
}

/* Attached Files inside Message Bubble */
.message-files-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 8px;
}
.msg-file-card {
  display: flex;
  align-items: center;
  gap: 6px;
  background: var(--tech-surface);
  border: 1px solid rgba(126, 174, 219, 0.20);
  padding: 6px 10px;
  border-radius: 8px;
  font-size: 12px;
}
.msg-img-preview {
  width: 36px;
  height: 36px;
  object-fit: cover;
  border-radius: 6px;
}
.msg-file-info {
  display: flex;
  align-items: center;
  gap: 4px;
}
.msg-file-name {
  font-weight: 600;
  max-width: 140px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--tech-text-primary);
}
.msg-file-size {
  color: var(--tech-text-muted);
  font-size: 11px;
}

/* Chat Input Area */
.chat-input-area {
  padding: 16px 20px 20px 20px;
  border-top: 1px solid rgba(126, 174, 219, 0.18);
  flex-shrink: 0;
  background: var(--tech-surface);
}
.input-box-wrapper {
  border: 1px solid rgba(126, 174, 219, 0.22);
  border-radius: 12px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  background-color: var(--tech-surface);
  transition: border-color 0.2s, box-shadow 0.2s;
}
.input-box-wrapper:focus-within {
  border-color: var(--tech-primary-light);
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.1);
}
.message-textarea {
  border: none;
  outline: none;
  resize: none;
  font-size: 14px;
  line-height: 1.5;
  color: var(--tech-text-primary);
  height: 60px;
  font-family: inherit;
  background: transparent;
}
.message-textarea::placeholder {
  color: var(--tech-text-muted);
}
.hidden-file-input {
  display: none;
}

/* Pending File Preview Bar */
.pending-files-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding-bottom: 8px;
  border-bottom: 1px dashed rgba(126, 174, 219, 0.18);
}
.file-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: rgba(37, 99, 235, 0.06);
  border: 1px solid rgba(37, 99, 235, 0.2);
  border-radius: 8px;
  padding: 4px 8px;
  font-size: 12px;
  color: var(--tech-primary-light);
}
.chip-thumb {
  width: 24px;
  height: 24px;
  object-fit: cover;
  border-radius: 4px;
}
.chip-icon {
  font-size: 14px;
}
.chip-text {
  display: flex;
  flex-direction: column;
  line-height: 1.2;
}
.chip-name {
  font-weight: 600;
  max-width: 120px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.chip-size {
  font-size: 10px;
  color: var(--tech-text-muted);
}
.chip-remove {
  background: none;
  border: none;
  color: var(--tech-text-muted);
  font-size: 13px;
  cursor: pointer;
  padding: 0 2px;
  line-height: 1;
}
.chip-remove:hover {
  color: #ef4444;
}

/* Action Button Row */
.button-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.upload-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: rgba(37, 99, 235, 0.06);
  border: 1px solid rgba(37, 99, 235, 0.2);
  border-radius: 18px;
  padding: 6px 14px;
  font-size: 13px;
  font-weight: 600;
  color: var(--tech-primary-light);
  cursor: pointer;
  transition: all 0.2s ease;
}
.upload-btn:hover {
  background: rgba(37, 99, 235, 0.12);
  border-color: var(--tech-primary-light);
}
.upload-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.send-btn {
  background: linear-gradient(135deg, #2563eb 0%, #38bdf8 100%);
  color: #ffffff;
  border: none;
  border-radius: 18px;
  padding: 6px 20px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
  box-shadow: 0 3px 10px rgba(37, 99, 235, 0.25);
}
.send-btn:hover {
  box-shadow: 0 4px 14px rgba(37, 99, 235, 0.35);
  transform: translateY(-1px);
}
.send-btn:disabled {
  background: rgba(148, 163, 184, 0.3);
  color: var(--tech-text-muted);
  cursor: not-allowed;
  box-shadow: none;
}

/* Responsive & Mobile Adaptation */
@media (max-width: 800px) {
  .coach-layout {
    grid-template-columns: 1fr;
    padding: 12px;
    height: calc(100vh - 72px - 24px);
  }
  .mobile-toggle-btn {
    display: flex;
  }
  .mobile-close-btn {
    display: block;
  }
  .left-panel {
    display: none;
  }
  .left-panel.show-mobile {
    display: flex;
    position: fixed;
    top: 72px;
    left: 0;
    bottom: 0;
    width: 280px;
    z-index: 200;
    border-radius: 0 12px 12px 0;
    box-shadow: 4px 0 24px rgba(0, 0, 0, 0.1);
  }
  .mobile-backdrop {
    position: fixed;
    top: 72px;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0, 0, 0, 0.3);
    z-index: 150;
  }
  .message-row {
    max-width: 95%;
  }
  .chat-messages {
    padding: 16px 12px;
  }
  .chat-input-area {
    padding: 12px;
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
  background: linear-gradient(135deg, #2563eb 0%, #38bdf8 100%);
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 20px;
  box-shadow: 0 4px 16px rgba(37, 99, 235, 0.25);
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
  color: var(--tech-text-primary);
  margin: 0 0 8px 0;
}
.welcome-subtitle {
  font-size: 14px;
  color: var(--tech-text-muted);
  margin: 0 0 24px 0;
  font-weight: 500;
}
.welcome-card {
  background: var(--tech-surface);
  border: 1px solid rgba(126, 174, 219, 0.20);
  border-radius: 12px;
  padding: 20px 24px;
  max-width: 440px;
  box-shadow: 0 2px 10px rgba(15, 23, 42, 0.03);
}
.welcome-desc {
  font-size: 13px;
  color: var(--tech-text-muted);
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
  background-color: rgba(37, 99, 235, 0.06);
}
.user-avatar {
  border: 1.5px solid #2563eb;
  flex-shrink: 0;
}
.user-nickname {
  font-size: 13px;
  font-weight: 700;
  color: var(--tech-text-primary);
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
}
.user-trigger.is-vip-user .user-nickname {
  color: var(--tech-text-primary);
  font-weight: 700;
}
</style>
