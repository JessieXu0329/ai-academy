<script setup lang="ts">
import { ref, onBeforeUnmount } from 'vue'
import { authApi } from '../api/backend'
import { useUserStore } from '../stores/user'

const store = useUserStore()

// Phone login fields
const phone = ref('')
const code = ref('')
const codeSent = ref(false)
const countdown = ref(0)
const devCode = ref('')

const loading = ref(false)
const error = ref('')

let timer: any = null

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
    const { data } = await authApi.phoneSendCode(phone.value)
    codeSent.value = true
    devCode.value = data.devCode || ''
    if (data.devCode) {
      code.value = data.devCode
    }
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
  devCode.value = ''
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
      <!-- Close Button -->
      <button class="close-btn" @click="handleClose" aria-label="关闭">
        <svg viewBox="0 0 24 24" width="20" height="20">
          <path fill="currentColor" d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
        </svg>
      </button>

      <!-- Modal Title -->
      <div class="login-modal-title">
        手机号登录
      </div>

      <!-- Error Message -->
      <n-alert v-if="error" type="error" closable @close="error = ''" class="modal-error-alert">
        {{ error }}
      </n-alert>

      <!-- Phone Login Form -->
      <div class="form-container">
        <!-- Combined Phone Number Box -->
        <div class="phone-input-group">
          <div class="country-prefix">
            <span class="flag-icon">🇨🇳</span>
            <span class="prefix-text">+86</span>
            <span class="arrow-down">▼</span>
          </div>
          <input 
            type="text" 
            v-model="phone" 
            placeholder="请输入手机号" 
            class="phone-text-input"
            :disabled="codeSent"
          />
        </div>

        <!-- Verification Code Box -->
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

        <!-- Submit Button -->
        <button 
          class="submit-login-btn" 
          :disabled="loading" 
          @click="codeSent ? handlePhoneVerify() : handleSendCode()"
        >
          <span v-if="loading">加载中...</span>
          <span v-else>{{ codeSent ? '登录' : '获取验证码' }}</span>
        </button>

        <!-- Development Mode Tip -->
        <div v-if="devCode" class="dev-code-tip">
          [开发模式] 验证码：<strong>{{ devCode }}</strong>
        </div>
      </div>

      <!-- Bottom Disclaimer -->
      <div class="disclaimer-text">
        <p>未注册手机号验证后自动注册</p>
        <p>登录即代表同意<a href="#" class="policy-link">用户协议</a>和<a href="#" class="policy-link">隐私政策</a></p>
      </div>
    </div>
  </n-modal>
</template>

<style scoped>
.login-modal-card {
  position: relative;
  width: 360px;
  background: #f5f2fa;
  border: 1px solid rgba(99, 40, 189, 0.15);
  border-radius: 16px;
  padding: 32px 24px 24px 24px;
  box-shadow: 0 12px 36px rgba(99, 40, 189, 0.15);
  box-sizing: border-box;
}

.close-btn {
  position: absolute;
  top: 16px;
  right: 16px;
  background: none;
  border: none;
  color: #9e94a8;
  cursor: pointer;
  padding: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: color 0.2s;
}

.close-btn:hover {
  color: #6328bd;
}

.login-modal-title {
  font-size: 24px;
  font-weight: 800;
  color: #6328bd;
  margin-bottom: 24px;
  text-align: left;
}

.modal-error-alert {
  margin-bottom: 16px;
}

.form-container {
  display: flex;
  flex-direction: column;
}

/* Phone combined input block */
.phone-input-group {
  display: flex;
  align-items: center;
  background: #fff;
  border: 1px solid #dcd8e6;
  border-radius: 8px;
  height: 44px;
  box-sizing: border-box;
  overflow: hidden;
  transition: border-color 0.2s;
}

.phone-input-group:focus-within {
  border-color: #6328bd;
}

.country-prefix {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 12px;
  height: 100%;
  background: #f8f6fb;
  border-right: 1px solid #e1dceb;
  user-select: none;
}

.flag-icon {
  font-size: 16px;
}

.prefix-text {
  font-size: 14px;
  font-weight: 600;
  color: #4a4553;
}

.arrow-down {
  font-size: 8px;
  color: #9c97a6;
}

.phone-text-input {
  flex: 1;
  border: none;
  outline: none;
  padding: 0 12px;
  height: 100%;
  font-size: 14px;
  color: #252230;
  background: transparent;
}

.phone-text-input:disabled {
  color: #8c8594;
}

/* Verification Code Block */
.code-input-group {
  display: flex;
  gap: 12px;
  margin-top: 16px;
}

.code-text-input {
  flex: 1;
  height: 44px;
  border: 1px solid #dcd8e6;
  border-radius: 8px;
  background: #fff;
  padding: 0 12px;
  outline: none;
  font-size: 14px;
  color: #252230;
  box-sizing: border-box;
  transition: border-color 0.2s;
}

.code-text-input:focus {
  border-color: #6328bd;
}

.send-code-btn {
  height: 44px;
  border-radius: 8px;
  background: #eae3f5;
  border: 1px solid #e1dbe9;
  color: #6328bd;
  font-weight: 600;
  font-size: 13px;
  padding: 0 16px;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
}

.send-code-btn:hover:not(:disabled) {
  background: #dfd5f0;
  border-color: #d3c5e6;
}

.send-code-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* Submit Button */
.submit-login-btn {
  margin-top: 24px;
  height: 44px;
  width: 100%;
  border-radius: 8px;
  background: #6328bd;
  color: white;
  border: none;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.2s;
  box-shadow: 0 4px 12px rgba(99, 40, 189, 0.2);
}

.submit-login-btn:hover:not(:disabled) {
  background: #52209e;
}

.submit-login-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* Dev mode tip */
.dev-code-tip {
  margin-top: 12px;
  background: #e3f2fd;
  color: #0d47a1;
  padding: 8px 12px;
  border-radius: 6px;
  font-size: 12px;
  text-align: center;
}

/* Disclaimer text */
.disclaimer-text {
  margin-top: 32px;
  text-align: center;
  font-size: 11px;
  color: #9a92a5;
  line-height: 1.6;
}

.disclaimer-text p {
  margin: 4px 0;
}

.policy-link {
  color: #6328bd;
  text-decoration: none;
  margin: 0 2px;
}

.policy-link:hover {
  text-decoration: underline;
}
</style>
