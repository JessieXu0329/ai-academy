<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { authApi } from '../api/backend'
import { useUserStore } from '../stores/user'

const store = useUserStore()

// Phone login fields
const phone = ref('')
const code = ref('')
const codeSent = ref(false)
const countdown = ref(0)

const loading = ref(false)
const error = ref('')
const qrLoading = ref(false)
const qrError = ref('')

let timer: any = null
let qrLoadId = 0

interface WxLoginOptions {
  self_redirect: boolean
  id: string
  appid: string
  scope: string
  redirect_uri: string
  state: string
  style: 'black' | 'white'
  href: string
}

declare global {
  interface Window {
    WxLogin?: new (options: WxLoginOptions) => unknown
  }
}

function loadWechatLoginScript(): Promise<void> {
  if (window.WxLogin) return Promise.resolve()

  return new Promise((resolve, reject) => {
    const existing = document.getElementById('wechat-login-sdk') as HTMLScriptElement | null
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true })
      existing.addEventListener('error', () => reject(new Error('微信登录组件加载失败')), { once: true })
      return
    }

    const script = document.createElement('script')
    script.id = 'wechat-login-sdk'
    script.src = 'https://res.wx.qq.com/connect/zh_CN/htmledition/js/wxLogin.js'
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('微信登录组件加载失败'))
    document.head.appendChild(script)
  })
}

async function renderWechatQr() {
  const currentLoadId = ++qrLoadId
  qrLoading.value = true
  qrError.value = ''

  try {
    await nextTick()
    const [{ data }] = await Promise.all([authApi.wechatQrConfig(), loadWechatLoginScript()])
    if (currentLoadId !== qrLoadId || !store.showLoginModal) return

    const container = document.getElementById('wechat-login-container')
    if (!container || !window.WxLogin) throw new Error('微信登录组件初始化失败')
    container.replaceChildren()
    new window.WxLogin({
      self_redirect: false,
      id: 'wechat-login-container',
      appid: data.appId,
      scope: data.scope,
      redirect_uri: encodeURIComponent(data.redirectUri),
      state: data.state,
      style: 'black',
      href: '',
    })
  } catch (err: any) {
    if (currentLoadId !== qrLoadId) return
    qrError.value = err.response?.data?.error || err.message || '二维码加载失败，请稍后重试'
  } finally {
    if (currentLoadId === qrLoadId) qrLoading.value = false
  }
}

watch(
  () => store.showLoginModal,
  (show) => {
    if (show) {
      const returnTo = `${window.location.pathname}${window.location.search}${window.location.hash}`
      sessionStorage.setItem('wechatLoginReturnTo', returnTo)
      void renderWechatQr()
      return
    }
    qrLoadId++
    qrError.value = ''
    document.getElementById('wechat-login-container')?.replaceChildren()
  },
)

function startCountdown() {
  countdown.value = 60
  timer = setInterval(() => {
    countdown.value--
    if (countdown.value <= 0) {
      if (timer) clearInterval(timer)
      timer = null
    }
  }, 1000)
}

onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})

async function handleSendCode() {
  error.value = ''
  if (!/^1[3-9]\d{9}$/.test(phone.value)) {
    error.value = '请输入正确的手机号'
    return
  }
  loading.value = true
  try {
    await authApi.phoneSendCode(phone.value)
    codeSent.value = true
    startCountdown()
  } catch (err: any) {
    error.value = err.response?.data?.error || '发送验证码失败'
  }
  loading.value = false
}

async function handlePhoneVerify() {
  error.value = ''
  if (!phone.value || !code.value) {
    error.value = '请输入手机号和验证码'
    return
  }
  loading.value = true
  try {
    const { data } = await authApi.phoneVerify(phone.value, code.value)
    localStorage.setItem('accessToken', data.accessToken)
    localStorage.setItem('refreshToken', data.refreshToken)
    store.setUser(data.user)
    resetState()
    store.closeLogin()
  } catch (err: any) {
    error.value = err.response?.data?.error || '验证失败'
  }
  loading.value = false
}

function resetState() {
  phone.value = ''
  code.value = ''
  codeSent.value = false
  countdown.value = 0
  error.value = ''
  if (timer) {
    clearInterval(timer)
    timer = null
  }
}

function handleClose() {
  resetState()
  store.closeLogin()
}
</script>

<template>
  <n-modal
    :show="store.showLoginModal"
    @update:show="handleClose"
    transform-origin="center"
    :mask-closable="true"
  >
    <div class="login-modal-card">
      <button class="close-btn" type="button" @click="handleClose" aria-label="关闭" title="关闭">
        <span aria-hidden="true">×</span>
      </button>

      <header class="login-head">
        <span class="login-brand-icon" aria-hidden="true">AI</span>
        <div class="login-head-text">
          <h1 class="login-title">欢迎登录</h1>
          <p class="login-subtitle">AI 应用学堂 · 开启你的 AI 学习之旅</p>
        </div>
      </header>

      <!-- Error Message -->
      <n-alert v-if="error" type="error" closable @close="error = ''" class="modal-error-alert">
        {{ error }}
      </n-alert>

      <div class="login-options">
        <section class="phone-panel" aria-labelledby="phone-login-title">
          <h2 id="phone-login-title" class="panel-title">
            <span class="panel-dot phone" aria-hidden="true"></span>手机号登录
          </h2>
          <p class="panel-desc">手机号 + 验证码，未注册自动创建账号</p>

          <div class="form-container">
            <div class="phone-input-group">
              <div class="country-prefix">
                <span class="prefix-text">+86</span>
              </div>
              <input
                type="text"
                v-model="phone"
                placeholder="请输入手机号"
                class="phone-text-input"
                :disabled="codeSent"
              />
            </div>

            <div class="code-input-group">
              <input
                type="text"
                v-model="code"
                placeholder="请输入验证码"
                class="code-text-input"
                @keyup.enter="handlePhoneVerify"
              />
              <button
                class="send-code-btn"
                :disabled="countdown > 0 || !phone.trim() || loading"
                @click="handleSendCode"
              >
                {{ countdown > 0 ? `重新获取(${countdown}s)` : '获取验证码' }}
              </button>
            </div>

            <button
              class="submit-login-btn"
              :disabled="loading"
              @click="codeSent ? handlePhoneVerify() : handleSendCode()"
            >
              <span v-if="loading">加载中...</span>
              <span v-else>{{ codeSent ? '登录' : '获取验证码' }}</span>
            </button>
          </div>
        </section>

        <div class="login-divider" aria-hidden="true"><span>或</span></div>

        <section class="wechat-panel" aria-labelledby="wechat-login-title">
          <h2 id="wechat-login-title" class="panel-title">
            <span class="panel-dot wechat" aria-hidden="true"></span>微信扫码登录
          </h2>
          <p class="panel-desc">打开微信「扫一扫」，扫码快速登录</p>
          <div class="wechat-qr-shell">
            <div v-if="qrLoading" class="qr-loading">正在加载二维码...</div>
            <div v-else-if="qrError" class="qr-error">
              <span>{{ qrError }}</span>
              <button type="button" @click="renderWechatQr">重新加载</button>
            </div>
            <div id="wechat-login-container" :class="{ hidden: qrLoading || qrError }"></div>
          </div>
        </section>
      </div>

      <div class="disclaimer-text">
        <p>登录即代表同意<a href="#" class="policy-link">用户协议</a>和<a href="#" class="policy-link">隐私政策</a></p>
      </div>
    </div>
  </n-modal>
</template>

<style scoped>
.login-modal-card {
  position: relative;
  width: min(820px, calc(100vw - 24px));
  max-height: calc(100vh - 32px);
  overflow-y: auto;
  padding: 34px 36px 26px;
  color: var(--tech-text-primary);
  background:
    radial-gradient(circle at 10% -10%, rgba(66, 165, 255, 0.16), transparent 42%),
    radial-gradient(circle at 100% 0%, rgba(34, 211, 238, 0.12), transparent 36%),
    linear-gradient(160deg, rgba(22, 41, 70, 0.97), rgba(12, 24, 44, 0.99));
  border: 1px solid rgba(126, 174, 219, 0.24);
  border-radius: 20px;
  box-shadow: 0 28px 72px rgba(2, 12, 28, 0.5), inset 0 1px rgba(255, 255, 255, 0.04);
  box-sizing: border-box;
}

.close-btn {
  position: absolute;
  top: 16px;
  right: 16px;
  width: 32px;
  height: 32px;
  border: 1px solid rgba(126, 174, 219, 0.18);
  border-radius: 50%;
  background: rgba(126, 174, 219, 0.06);
  color: var(--tech-text-muted);
  cursor: pointer;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22px;
  line-height: 1;
  transition: color 0.2s, border-color 0.2s, background 0.2s, transform 0.2s;
}

.close-btn:hover {
  color: #fff;
  border-color: rgba(66, 165, 255, 0.4);
  background: rgba(66, 165, 255, 0.12);
  transform: rotate(90deg);
}

/* ── Header ─────────────────────────────────────────────── */
.login-head {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 20px;
}

.login-brand-icon {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  flex: 0 0 46px;
  color: #eaf7ff;
  background: linear-gradient(145deg, #257fcb, #175e9e);
  border: 1px solid rgba(113, 189, 255, 0.32);
  border-radius: 12px;
  box-shadow: 0 8px 20px rgba(5, 68, 125, 0.28);
  font-size: 18px;
  font-weight: 800;
  letter-spacing: 0;
}

.login-title {
  margin: 0;
  font-size: 24px;
  font-weight: 800;
  letter-spacing: 0;
  color: var(--tech-primary-light);
  background: linear-gradient(110deg, #eef6ff 5%, #71bdff 55%, #22d3ee 100%);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
}

.login-subtitle {
  margin: 4px 0 0;
  color: var(--tech-text-muted);
  font-size: 12.5px;
}

/* ── Panels ─────────────────────────────────────────────── */
.modal-error-alert {
  margin-bottom: 16px;
}

.form-container {
  display: flex;
  flex-direction: column;
}

.login-options {
  display: grid;
  grid-template-columns: minmax(260px, 1fr) 1px 260px;
  gap: 28px;
  align-items: center;
}

.phone-panel,
.wechat-panel {
  min-width: 0;
}

.panel-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 4px;
  color: var(--tech-text-primary);
  font-size: 17px;
  font-weight: 700;
  line-height: 1.4;
  letter-spacing: 0;
}

.panel-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex: 0 0 8px;
  box-shadow: 0 0 8px currentColor;
}

.panel-dot.phone {
  color: #42a5ff;
  background: #42a5ff;
}

.panel-dot.wechat {
  color: #07c160;
  background: #07c160;
}

.panel-desc {
  margin: 0 0 16px;
  color: var(--tech-text-muted);
  font-size: 12.5px;
}

/* ── Phone form ─────────────────────────────────────────── */
.phone-input-group {
  display: flex;
  align-items: center;
  background: rgba(126, 174, 219, 0.05);
  border: 1px solid rgba(126, 174, 219, 0.22);
  border-radius: 10px;
  height: 46px;
  box-sizing: border-box;
  overflow: hidden;
  transition: border-color 0.2s, box-shadow 0.2s;
}

.phone-input-group:focus-within {
  border-color: var(--tech-primary-light);
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
}

.country-prefix {
  display: flex;
  align-items: center;
  padding: 0 12px;
  height: 100%;
  background: rgba(126, 174, 219, 0.08);
  border-right: 1px solid rgba(126, 174, 219, 0.18);
  user-select: none;
}

.prefix-text {
  font-size: 14px;
  font-weight: 600;
  color: var(--tech-text-primary);
}

.phone-text-input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  padding: 0 12px;
  height: 100%;
  font-size: 14px;
  color: var(--tech-text-primary);
  background: transparent;
}

.phone-text-input:disabled {
  color: var(--tech-text-muted);
}

.code-input-group {
  display: flex;
  gap: 12px;
  margin-top: 14px;
}

.code-text-input {
  flex: 1;
  min-width: 0;
  height: 46px;
  border: 1px solid rgba(126, 174, 219, 0.22);
  border-radius: 10px;
  background: rgba(126, 174, 219, 0.05);
  padding: 0 12px;
  outline: none;
  font-size: 14px;
  color: var(--tech-text-primary);
  box-sizing: border-box;
  transition: border-color 0.2s, box-shadow 0.2s;
}

.code-text-input:focus {
  border-color: var(--tech-primary-light);
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
}

.send-code-btn {
  height: 46px;
  border-radius: 10px;
  background: rgba(37, 99, 235, 0.06);
  border: 1px solid rgba(37, 99, 235, 0.22);
  color: var(--tech-primary-light);
  font-weight: 600;
  font-size: 13px;
  padding: 0 16px;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
}

.send-code-btn:hover:not(:disabled) {
  background: rgba(37, 99, 235, 0.14);
  border-color: var(--tech-primary-light);
}

.send-code-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.submit-login-btn {
  margin-top: 20px;
  height: 46px;
  width: 100%;
  border-radius: 10px;
  background: linear-gradient(135deg, #2687df, #1676c8);
  color: #fff;
  border: 1px solid rgba(113, 189, 255, 0.3);
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s;
  box-shadow: 0 8px 18px rgba(5, 68, 125, 0.24);
}

.submit-login-btn:hover:not(:disabled) {
  background: linear-gradient(135deg, #42a5ff, #2687df);
  border-color: rgba(113, 189, 255, 0.6);
  transform: translateY(-1px);
  box-shadow: 0 10px 24px rgba(5, 68, 125, 0.34);
}

.submit-login-btn:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

/* ── Divider ────────────────────────────────────────────── */
.login-divider {
  position: relative;
  align-self: stretch;
  width: 1px;
  min-height: 380px;
  background: linear-gradient(to bottom, transparent, rgba(126, 174, 219, 0.28), transparent);
}

.login-divider span {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  color: var(--tech-text-muted);
  background: #142542;
  border: 1px solid rgba(126, 174, 219, 0.24);
  border-radius: 50%;
  font-size: 12px;
}

/* ── WeChat panel ───────────────────────────────────────── */
.wechat-panel {
  text-align: center;
}

.wechat-panel .panel-title {
  justify-content: center;
}

.wechat-panel .panel-desc {
  text-align: center;
}

.wechat-qr-shell {
  position: relative;
  width: 240px;
  height: 320px;
  max-width: 100%;
  margin: 0 auto;
  overflow: hidden;
  border: 1px solid rgba(7, 193, 96, 0.28);
  border-radius: 14px;
  background: #fff;
  box-shadow: 0 12px 30px rgba(5, 79, 40, 0.18);
  box-sizing: border-box;
}

.qr-loading,
.qr-error {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  color: #6b7f96;
  font-size: 14px;
}

.qr-error span {
  padding: 0 16px;
  line-height: 1.6;
}

.qr-error button {
  height: 36px;
  padding: 0 16px;
  border: 1px solid rgba(7, 193, 96, 0.3);
  border-radius: 8px;
  background: rgba(7, 193, 96, 0.08);
  color: #07a04f;
  cursor: pointer;
}

#wechat-login-container.hidden {
  visibility: hidden;
}

#wechat-login-container {
  width: 100%;
  height: 100%;
}

:deep(#wechat-login-container iframe) {
  display: block;
  width: 300px;
  height: 400px;
  transform: scale(0.8);
  transform-origin: top left;
  border: 0;
}

/* ── Disclaimer ─────────────────────────────────────────── */
.disclaimer-text {
  margin-top: 20px;
  text-align: center;
  font-size: 11px;
  color: var(--tech-text-muted);
  line-height: 1.6;
}

.disclaimer-text p {
  margin: 4px 0;
}

.policy-link {
  color: var(--tech-primary-light);
  text-decoration: none;
  margin: 0 2px;
}

.policy-link:hover {
  text-decoration: underline;
}

/* ── Responsive ─────────────────────────────────────────── */
@media (max-width: 720px) {
  .login-modal-card {
    padding: 26px 20px 22px;
  }

  .login-options {
    grid-template-columns: minmax(0, 1fr);
    gap: 22px;
  }

  .login-divider {
    width: 100%;
    min-height: 1px;
    height: 1px;
  }

  .login-divider span {
    top: 50%;
  }

  .wechat-qr-shell {
    height: 320px;
  }
}

@media (max-width: 360px) {
  .login-head-text .login-title {
    font-size: 20px;
  }

  .code-input-group {
    flex-direction: column;
    gap: 10px;
  }

  .send-code-btn {
    width: 100%;
  }
}
</style>
