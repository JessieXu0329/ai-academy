<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import QRCode from 'qrcode'
import { paymentApi } from '../api/backend'
import { useUserStore } from '../stores/user'

interface NativeOrder {
  orderId: string
  codeUrl: string
  amount: number
  amountFen: number
  status: string
  expiresAt: string
}

const store = useUserStore()
const router = useRouter()
const loading = ref(false)
const orderData = ref<NativeOrder | null>(null)
const qrDataUrl = ref('')
const successMessage = ref('')
const paymentError = ref('')
const secondsLeft = ref(0)
let pollTimer: number | null = null
let countdownTimer: number | null = null

const formattedExpiry = computed(() => {
  if (!store.user?.subscriptionExpiresAt) return '待本次支付后生成'
  return new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(new Date(store.user.subscriptionExpiresAt))
})

const formattedCountdown = computed(() => {
  const minutes = Math.floor(secondsLeft.value / 60).toString().padStart(2, '0')
  const seconds = Math.max(0, secondsLeft.value % 60).toString().padStart(2, '0')
  return `${minutes}:${seconds}`
})

// 在微信内置浏览器打开时，用户可以用「长按 → 识别图中二维码」直接拉起支付，
// 无需另一台手机扫码；非微信的手机浏览器则提示截图后用微信扫一扫。
const isWechat = typeof navigator !== 'undefined' && /MicroMessenger/i.test(navigator.userAgent)
const isMobile = typeof navigator !== 'undefined'
  && (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
    || (typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)')?.matches))

const paymentTitle = computed(() => (isWechat ? '长按识别二维码支付' : '请使用微信扫码支付'))
const paymentHint = computed(() => {
  if (isWechat) return '长按下方二维码，选择「识别图中二维码」即可支付'
  if (isMobile) return '请截图后用微信「扫一扫」完成支付'
  return ''
})

function clearTimers() {
  if (pollTimer) window.clearInterval(pollTimer)
  if (countdownTimer) window.clearInterval(countdownTimer)
  pollTimer = null
  countdownTimer = null
}

function resetPayment() {
  clearTimers()
  orderData.value = null
  qrDataUrl.value = ''
  paymentError.value = ''
  secondsLeft.value = 0
}

async function checkOrderStatus() {
  if (!orderData.value) return
  try {
    const { data } = await paymentApi.getOrderStatus(orderData.value.orderId)
    if (data.status === 'SUCCESS') {
      clearTimers()
      await store.fetchUser()
      orderData.value = null
      successMessage.value = '年度 VIP 已开通，有效期已增加一年。'
      window.setTimeout(async () => {
        store.closeVip()
        await router.push('/')
      }, 1200)
    } else if (['CLOSED', 'FAILED'].includes(data.status)) {
      clearTimers()
      paymentError.value = '订单已失效，请重新创建支付订单。'
    }
  } catch (error: any) {
    if (error.response?.status === 401) {
      clearTimers()
      paymentError.value = '登录状态已失效，请重新登录。'
    }
  }
}

function startOrderTimers() {
  clearTimers()
  const updateCountdown = () => {
    if (!orderData.value) return
    secondsLeft.value = Math.max(0, Math.ceil((new Date(orderData.value.expiresAt).getTime() - Date.now()) / 1000))
    if (secondsLeft.value === 0) void checkOrderStatus()
  }
  updateCountdown()
  countdownTimer = window.setInterval(updateCountdown, 1000)
  pollTimer = window.setInterval(() => void checkOrderStatus(), 2500)
  void checkOrderStatus()
}

async function handleCheckout() {
  if (!store.isAuthenticated) {
    store.closeVip()
    store.openLogin()
    return
  }

  loading.value = true
  successMessage.value = ''
  paymentError.value = ''
  try {
    const { data } = await paymentApi.createNativeOrder()
    orderData.value = data as NativeOrder
    qrDataUrl.value = await QRCode.toDataURL(orderData.value.codeUrl, {
      width: 224,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#07182e', light: '#ffffff' },
    })
    startOrderTimers()
  } catch (error: any) {
    paymentError.value = error.response?.data?.error || '创建微信支付订单失败，请稍后重试。'
  } finally {
    loading.value = false
  }
}

function handleClose() {
  resetPayment()
  successMessage.value = ''
  store.closeVip()
}

watch(() => store.showVipModal, (show) => {
  if (!show) {
    resetPayment()
    successMessage.value = ''
  }
})

onBeforeUnmount(clearTimers)
</script>

<template>
  <n-modal
    :show="store.showVipModal"
    @update:show="handleClose"
    transform-origin="center"
    :mask-closable="true"
  >
    <div class="vip-modal-card">
      <button class="close-btn" type="button" aria-label="关闭" @click="handleClose">×</button>

      <div v-if="successMessage" class="vip-success-screen">
        <div class="success-icon">✓</div>
        <h3>支付成功</h3>
        <p>{{ successMessage }}</p>
        <span>正在返回首页...</span>
      </div>

      <div v-else-if="orderData" class="qr-payment-screen">
        <div class="wechat-mark">微信支付</div>
        <h2>{{ paymentTitle }}</h2>
        <p class="qr-amount">年度 VIP <strong>¥{{ orderData.amount.toFixed(2) }}</strong></p>

        <div class="qr-shell" :class="{ expired: paymentError }">
          <img v-if="qrDataUrl" :src="qrDataUrl" alt="微信支付二维码" draggable="false" />
          <div v-if="paymentError" class="expired-cover">
            <span>{{ paymentError }}</span>
          </div>
        </div>

        <p v-if="!paymentError" class="qr-hint">
          二维码剩余有效时间 <strong>{{ formattedCountdown }}</strong><br />
          <span v-if="paymentHint">{{ paymentHint }}<br /></span>
          支付完成后页面将自动跳转，无需点击按钮
        </p>
        <button v-else class="vip-submit-btn" type="button" @click="handleCheckout">重新获取二维码</button>
        <button class="back-link" type="button" @click="resetPayment">返回会员介绍</button>
      </div>

      <div v-else-if="store.user?.isSubscribed" class="vip-active-screen">
        <div class="crown-badge">👑</div>
        <h2>年度 VIP 已生效</h2>
        <p class="banner-sub">你已解锁全部教程，可继续购买并叠加一年有效期。</p>

        <div class="vip-status-card">
          <div><span>当前身份</span><strong>年度尊享 VIP</strong></div>
          <div><span>有效期至</span><strong>{{ formattedExpiry }}</strong></div>
          <div><span>全部教程</span><strong class="green-text">无限访问</strong></div>
        </div>

        <n-alert v-if="paymentError" type="error" class="payment-alert">{{ paymentError }}</n-alert>
        <button class="vip-submit-btn" type="button" :disabled="loading" @click="handleCheckout">
          {{ loading ? '正在创建订单...' : '¥49.00 续费一年' }}
        </button>
        <p class="agreement-tip">本次购买为一次性年卡，不会自动扣费</p>
      </div>

      <div v-else class="vip-purchase-screen">
        <div class="vip-banner">
          <div class="crown-badge">👑</div>
          <h2>AI 应用学堂年度 VIP</h2>
          <p class="banner-sub">一次开通，365 天畅学全部实战教程</p>
        </div>

        <div class="vip-privileges">
          <div><span>✓</span><p><strong>全部教程无限访问</strong><small>解锁所有岗位与场景实战教程</small></p></div>
          <div><span>✓</span><p><strong>重复购买自动叠加</strong><small>在当前有效期基础上再增加一年</small></p></div>
          <div><span>✓</span><p><strong>新教程持续更新</strong><small>会员有效期内无需额外付费</small></p></div>
        </div>

        <div class="vip-price-card">
          <div><span>年度尊享 VIP</span><em>限时价</em></div>
          <p><small>¥</small><strong>49</strong><span>.00 / 年</span></p>
          <del>原价 ¥498.00 / 年</del>
        </div>

        <n-alert v-if="paymentError" type="error" class="payment-alert">{{ paymentError }}</n-alert>
        <button class="vip-submit-btn" type="button" :disabled="loading" @click="handleCheckout">
          {{ loading ? '正在创建订单...' : '微信扫码支付 ¥49.00' }}
        </button>
        <p class="agreement-tip">登录后购买 · 一次性付款 · 不会自动续费</p>
      </div>
    </div>
  </n-modal>
</template>

<style scoped>
.vip-modal-card {
  position: relative;
  width: 460px;
  max-width: calc(100vw - 28px);
  padding: 32px;
  overflow: hidden;
  color: var(--tech-text-primary);
  background: linear-gradient(155deg, rgba(27, 56, 93, .98), rgba(12, 31, 57, .99));
  border: 1px solid rgba(126, 174, 219, .24);
  border-radius: 22px;
  box-shadow: 0 28px 80px rgba(2, 12, 28, .48), inset 0 1px rgba(255,255,255,.04);
}
.vip-modal-card::before { content: ''; position: absolute; width: 260px; height: 260px; top: -180px; left: 100px; background: #f59e0b; border-radius: 50%; filter: blur(80px); opacity: .16; pointer-events: none; }
.close-btn { position: absolute; z-index: 2; top: 16px; right: 16px; width: 34px; height: 34px; color: var(--tech-text-muted); background: rgba(7,24,46,.7); border: 1px solid rgba(126,174,219,.16); border-radius: 50%; cursor: pointer; font-size: 24px; line-height: 28px; }
.close-btn:hover { color: #fff; border-color: rgba(126,174,219,.4); }
.vip-banner, .vip-active-screen, .qr-payment-screen, .vip-success-screen { text-align: center; }
.crown-badge { margin-bottom: 7px; font-size: 42px; filter: drop-shadow(0 8px 18px rgba(245,158,11,.28)); }
h2, h3 { margin: 0; color: #f5f9ff; }
h2 { font-size: 23px; }
.banner-sub { margin: 8px 0 22px; color: var(--tech-text-muted); font-size: 13px; line-height: 1.6; }
.vip-privileges { display: grid; gap: 10px; margin: 22px 0 18px; padding: 16px; text-align: left; background: rgba(7,25,48,.42); border: 1px solid rgba(126,174,219,.13); border-radius: 15px; }
.vip-privileges > div { display: flex; align-items: flex-start; gap: 11px; }
.vip-privileges > div > span { display: grid; place-items: center; flex: 0 0 22px; height: 22px; color: #081b32; background: #38bdf8; border-radius: 50%; font-size: 12px; font-weight: 900; }
.vip-privileges p { margin: 0; }
.vip-privileges strong { display: block; color: #eaf4ff; font-size: 14px; }
.vip-privileges small { color: var(--tech-text-muted); font-size: 12px; }
.vip-price-card { padding: 16px 18px; margin-bottom: 18px; text-align: left; background: linear-gradient(135deg, rgba(245,158,11,.15), rgba(217,119,6,.06)); border: 1px solid rgba(245,158,11,.3); border-radius: 15px; }
.vip-price-card > div { display: flex; justify-content: space-between; align-items: center; font-size: 13px; font-weight: 700; }
.vip-price-card em { padding: 3px 8px; color: #fff7ed; background: #e55b22; border-radius: 999px; font-size: 11px; font-style: normal; }
.vip-price-card p { display: flex; align-items: baseline; margin: 8px 0 2px; color: #ffcf70; }
.vip-price-card p small { font-size: 18px; font-weight: 800; }
.vip-price-card p strong { font-size: 42px; line-height: 1; }
.vip-price-card p span { margin-left: 3px; color: #f6dba0; font-size: 14px; }
.vip-price-card del {
  display: inline-block;
  color: #b9c9dc;
  font-size: 13px;
  font-weight: 600;
  text-decoration-line: line-through;
  text-decoration-color: currentColor;
  text-decoration-thickness: 2px;
}
.vip-submit-btn { width: 100%; min-height: 48px; padding: 12px 16px; color: #fff; background: linear-gradient(135deg, #f59e0b, #d97706); border: 0; border-radius: 13px; cursor: pointer; box-shadow: 0 9px 24px rgba(217,119,6,.24); font: inherit; font-size: 15px; font-weight: 800; transition: transform .18s ease, box-shadow .18s ease; }
.vip-submit-btn:hover:not(:disabled) { transform: translateY(-2px); box-shadow: 0 13px 28px rgba(217,119,6,.34); }
.vip-submit-btn:disabled { opacity: .65; cursor: wait; }
.agreement-tip { margin: 10px 0 0; color: var(--tech-text-muted); font-size: 11px; }
.payment-alert { margin-bottom: 14px; text-align: left; }
.vip-status-card { display: grid; gap: 12px; margin: 24px 0 20px; padding: 17px; text-align: left; background: rgba(7,25,48,.48); border: 1px solid rgba(126,174,219,.14); border-radius: 15px; }
.vip-status-card > div { display: flex; justify-content: space-between; gap: 16px; font-size: 13px; }
.vip-status-card span { color: var(--tech-text-muted); }
.vip-status-card strong { color: #f3f8ff; }
.vip-status-card .green-text { color: #52d995; }
.wechat-mark { display: inline-flex; margin-bottom: 12px; padding: 5px 11px; color: #fff; background: #07c160; border-radius: 999px; font-size: 12px; font-weight: 800; }
.qr-amount { margin: 8px 0 16px; color: var(--tech-text-muted); font-size: 13px; }
.qr-amount strong { margin-left: 5px; color: #ffcf70; font-size: 20px; }
.qr-shell { position: relative; width: 246px; height: 246px; padding: 11px; margin: 0 auto 14px; background: #fff; border: 6px solid rgba(255,255,255,.12); border-radius: 18px; box-shadow: 0 16px 38px rgba(0,0,0,.2); }
.qr-shell img { display: block; width: 100%; height: 100%; -webkit-touch-callout: default; -webkit-user-select: auto; user-select: auto; }
.expired-cover { position: absolute; inset: 0; display: grid; place-items: center; padding: 20px; color: #fff; background: rgba(7,24,46,.9); border-radius: 12px; font-size: 13px; line-height: 1.6; }
.qr-hint { margin: 0 0 14px; color: var(--tech-text-muted); font-size: 12px; line-height: 1.8; }
.qr-hint strong { color: #71c8ff; font-variant-numeric: tabular-nums; }
.back-link { margin-top: 12px; color: var(--tech-text-muted); background: transparent; border: 0; cursor: pointer; font-size: 12px; }
.back-link:hover { color: var(--tech-primary-light); }
.vip-success-screen { padding: 34px 0 24px; }
.success-icon { display: grid; place-items: center; width: 72px; height: 72px; margin: 0 auto 18px; color: #062315; background: #52d995; border-radius: 50%; box-shadow: 0 0 32px rgba(82,217,149,.26); font-size: 40px; font-weight: 900; }
.vip-success-screen p { color: #dcecff; }
.vip-success-screen span { color: var(--tech-text-muted); font-size: 12px; }
@media (max-width: 520px) { .vip-modal-card { padding: 28px 20px 24px; } .qr-shell { width: 226px; height: 226px; } }
</style>
