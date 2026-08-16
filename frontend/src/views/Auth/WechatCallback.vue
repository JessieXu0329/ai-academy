<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { authApi } from '../../api/backend'
import { useUserStore } from '../../stores/user'

const route = useRoute()
const router = useRouter()
const store = useUserStore()
const status = ref<'loading' | 'binding' | 'error'>('loading')
const message = ref('正在完成微信登录...')
const bindingToken = ref('')
const phone = ref('')
const smsCode = ref('')
const countdown = ref(0)
const sendingCode = ref(false)
const binding = ref(false)
const formError = ref('')
let timer: ReturnType<typeof setInterval> | null = null

function safeReturnTo(value: string | null): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/auth/wechat/callback')) {
    return '/'
  }
  return value
}

async function completeLogin(data: any) {
  localStorage.setItem('accessToken', data.accessToken)
  localStorage.setItem('refreshToken', data.refreshToken)
  store.setUser(data.user)

  const returnTo = safeReturnTo(sessionStorage.getItem('wechatLoginReturnTo'))
  sessionStorage.removeItem('wechatLoginReturnTo')
  await router.replace(returnTo)
}

function startCountdown() {
  countdown.value = 60
  timer = setInterval(() => {
    countdown.value--
    if (countdown.value <= 0 && timer) {
      clearInterval(timer)
      timer = null
    }
  }, 1000)
}

async function sendCode() {
  formError.value = ''
  if (!/^1[3-9]\d{9}$/.test(phone.value)) {
    formError.value = '请输入正确的手机号'
    return
  }

  sendingCode.value = true
  try {
    await authApi.phoneSendCode(phone.value)
    startCountdown()
  } catch (err: any) {
    formError.value = err.response?.data?.error || '验证码发送失败'
  } finally {
    sendingCode.value = false
  }
}

async function bindPhone() {
  formError.value = ''
  if (!/^1[3-9]\d{9}$/.test(phone.value) || !/^\d{6}$/.test(smsCode.value)) {
    formError.value = '请输入正确的手机号和验证码'
    return
  }

  binding.value = true
  try {
    const { data } = await authApi.wechatBindPhone(bindingToken.value, phone.value, smsCode.value)
    await completeLogin(data)
  } catch (err: any) {
    formError.value = err.response?.data?.error || '手机号绑定失败，请稍后重试'
  } finally {
    binding.value = false
  }
}

onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})

onMounted(async () => {
  if (window.top && window.top !== window) {
    try {
      window.top.location.replace(window.location.href)
      return
    } catch {
      // Continue in the current window if the embedding page blocks navigation.
    }
  }

  const code = typeof route.query.code === 'string' ? route.query.code : ''
  const error = typeof route.query.error === 'string' ? route.query.error : ''

  if (!code || error) {
    status.value = 'error'
    message.value = error === 'authorization_denied'
      ? '你已取消微信授权。'
      : error === 'invalid_state'
        ? '二维码已过期，请返回后重新扫码。'
        : '微信登录失败，请返回后重试。'
    return
  }

  try {
    const { data } = await authApi.wechatExchange(code)
    if (data.requiresPhoneBinding) {
      bindingToken.value = data.bindingToken
      status.value = 'binding'
      message.value = '首次使用微信登录，需要验证并绑定手机号。'
      window.history.replaceState({}, '', '/auth/wechat/callback')
      return
    }
    await completeLogin(data)
  } catch (err: any) {
    status.value = 'error'
    message.value = err.response?.data?.error || '微信登录凭证已失效，请返回后重新扫码。'
  }
})

function goHome() {
  sessionStorage.removeItem('wechatLoginReturnTo')
  void router.replace('/')
}
</script>

<template>
  <section class="callback-page">
    <div class="callback-panel">
      <template v-if="status === 'loading'">
        <div class="spinner" aria-hidden="true"></div>
        <h1>微信登录</h1>
        <p aria-live="polite">{{ message }}</p>
      </template>

      <template v-else-if="status === 'binding'">
        <h1>绑定手机号</h1>
        <p>{{ message }}</p>

        <form class="binding-form" @submit.prevent="bindPhone">
          <label for="wechat-bind-phone">手机号</label>
          <div class="phone-row">
            <span>+86</span>
            <input
              id="wechat-bind-phone"
              v-model="phone"
              type="tel"
              inputmode="numeric"
              autocomplete="tel"
              maxlength="11"
              placeholder="请输入手机号"
            />
          </div>

          <label for="wechat-bind-code">短信验证码</label>
          <div class="code-row">
            <input
              id="wechat-bind-code"
              v-model="smsCode"
              type="text"
              inputmode="numeric"
              autocomplete="one-time-code"
              maxlength="6"
              placeholder="请输入验证码"
            />
            <button
              class="send-code-button"
              type="button"
              :disabled="sendingCode || countdown > 0"
              @click="sendCode"
            >
              {{ countdown > 0 ? `${countdown}s` : sendingCode ? '发送中' : '获取验证码' }}
            </button>
          </div>

          <p v-if="formError" class="form-error" role="alert">{{ formError }}</p>
          <button class="bind-button" type="submit" :disabled="binding">
            {{ binding ? '正在绑定...' : '绑定并登录' }}
          </button>
        </form>
      </template>

      <template v-else>
        <h1>未能登录</h1>
        <p aria-live="polite">{{ message }}</p>
        <button class="home-button" type="button" @click="goHome">返回首页</button>
      </template>
    </div>
  </section>
</template>

<style scoped>
.callback-page {
  min-height: calc(100vh - 120px);
  display: grid;
  place-items: center;
  padding: 32px 20px;
  box-sizing: border-box;
}

.callback-panel {
  width: min(100%, 420px);
  text-align: center;
}

.callback-panel h1 {
  margin: 18px 0 8px;
  color: var(--tech-text-primary);
  font-size: 24px;
  letter-spacing: 0;
}

.callback-panel p {
  margin: 0;
  color: var(--tech-text-secondary);
  line-height: 1.7;
}

.home-button {
  margin-top: 24px;
  height: 42px;
  padding: 0 22px;
  border: 0;
  border-radius: 8px;
  background: #2687df;
  color: #fff;
  font-weight: 700;
  cursor: pointer;
}

.binding-form {
  margin-top: 26px;
  text-align: left;
}

.binding-form label {
  display: block;
  margin: 16px 0 8px;
  color: var(--tech-text-secondary);
  font-size: 13px;
  font-weight: 600;
}

.phone-row,
.code-row {
  display: flex;
  height: 44px;
}

.phone-row {
  align-items: center;
  overflow: hidden;
  border: 1px solid rgba(126, 174, 219, 0.28);
  border-radius: 8px;
  background: var(--tech-surface);
}

.phone-row:focus-within,
.code-row input:focus {
  border-color: var(--tech-primary-light);
}

.phone-row span {
  padding: 0 13px;
  border-right: 1px solid rgba(126, 174, 219, 0.2);
  color: var(--tech-text-secondary);
  font-size: 14px;
}

.phone-row input,
.code-row input {
  min-width: 0;
  flex: 1;
  height: 100%;
  box-sizing: border-box;
  padding: 0 12px;
  outline: none;
  color: var(--tech-text-primary);
  background: transparent;
  font-size: 14px;
}

.phone-row input {
  border: 0;
}

.code-row {
  gap: 10px;
}

.code-row input {
  border: 1px solid rgba(126, 174, 219, 0.28);
  border-radius: 8px;
  background: var(--tech-surface);
}

.send-code-button {
  width: 112px;
  border: 1px solid rgba(126, 174, 219, 0.28);
  border-radius: 8px;
  color: var(--tech-primary-light);
  background: rgba(66, 165, 255, 0.08);
  font-weight: 600;
  cursor: pointer;
}

.send-code-button:disabled,
.bind-button:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.form-error {
  margin-top: 12px !important;
  color: #ff8a8a !important;
  font-size: 13px;
}

.bind-button {
  width: 100%;
  height: 44px;
  margin-top: 22px;
  border: 0;
  border-radius: 8px;
  color: #fff;
  background: #07c160;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
}

.bind-button:hover:not(:disabled) {
  background: #06ad56;
}

.spinner {
  width: 34px;
  height: 34px;
  margin: 0 auto;
  border: 3px solid rgba(126, 174, 219, 0.22);
  border-top-color: #07c160;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}
</style>
