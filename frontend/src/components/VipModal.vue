<script setup lang="ts">
import { ref } from 'vue'
import { useUserStore } from '../stores/user'
import { paymentApi } from '../api/backend'

const store = useUserStore()

const loading = ref(false)
const orderData = ref<{ orderId: string; prepayId: string; codeUrl: string; amount: number } | null>(null)
const paying = ref(false)
const successMessage = ref('')
const canceling = ref(false)
const cancelSuccess = ref('')
const resuming = ref(false)

async function handleCheckout() {
  if (!store.isAuthenticated) {
    store.closeVip()
    store.openLogin()
    return
  }
  loading.value = true
  successMessage.value = ''
  try {
    const { data } = await paymentApi.checkout('yearly')
    orderData.value = data
  } catch (err: any) {
    alert(err.response?.data?.error || '创建订单失败')
  }
  loading.value = false
}

async function handleSimulatePay() {
  if (!orderData.value) return
  paying.value = true
  try {
    await paymentApi.callback(orderData.value.orderId)
    await store.fetchUser()
    successMessage.value = '🎉 恭喜！您已成功开通 AI 学堂年度 VIP 会员！'
    orderData.value = null
  } catch (err: any) {
    alert('支付失败，请重试')
  }
  paying.value = false
}

async function handleCancelSub() {
  if (!confirm('确定要取消包年自动续费吗？取消后您的会员服务仍将保留至当前到期日。')) return
  canceling.value = true
  try {
    const { data } = await paymentApi.cancelSubscription()
    cancelSuccess.value = data.message || '已成功取消包年自动续费'
    await store.fetchUser()
  } catch (err: any) {
    alert(err.response?.data?.error || '取消失败')
  }
  canceling.value = false
}

async function handleResumeSub() {
  resuming.value = true
  try {
    const { data } = await paymentApi.resumeSubscription()
    cancelSuccess.value = data.message || '已成功恢复包年自动续费'
    await store.fetchUser()
  } catch (err: any) {
    alert(err.response?.data?.error || '恢复自动续费失败')
  }
  resuming.value = false
}

function handleClose() {
  orderData.value = null
  successMessage.value = ''
  cancelSuccess.value = ''
  store.closeVip()
}
</script>

<template>
  <n-modal 
    :show="store.showVipModal" 
    @update:show="handleClose"
    transform-origin="center"
    :mask-closable="true"
  >
    <div class="vip-modal-card">
      <button class="close-btn" @click="handleClose" aria-label="关闭">
        <svg viewBox="0 0 24 24" width="20" height="20">
          <path fill="currentColor" d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
        </svg>
      </button>

      <!-- Active VIP Management Screen (For Subscribed Users) -->
      <div v-if="store.user?.isSubscribed && !orderData && !successMessage" class="vip-active-screen">
        <div class="vip-banner">
          <div class="crown-badge">👑</div>
          <h2>尊享 VIP 会员中心</h2>
          <p class="banner-sub">您的年度会员卡正常生效中，享受全站无限学习权限</p>
        </div>

        <n-alert v-if="cancelSuccess" type="success" closable class="status-alert">
          {{ cancelSuccess }}
        </n-alert>

        <div class="vip-status-card">
          <div class="status-row">
            <span class="label">会员身份：</span>
            <span class="val gold-text">👑 年度尊享 VIP</span>
          </div>
          <div class="status-row">
            <span class="label">全站案例与工具：</span>
            <span class="val green-text">全量无限制</span>
          </div>
          <div class="status-row">
            <span class="label">AI 智能教练：</span>
            <span class="val green-text">无限次实时对话</span>
          </div>
          <div class="status-row">
            <span class="label">续费状态：</span>
            <span class="val">{{ store.user?.subscriptionPlan === 'canceled' ? '已取消自动续费 (到期自然截止)' : '自动续费开启中' }}</span>
          </div>
        </div>

        <div class="vip-active-actions">
          <button 
            v-if="store.user?.subscriptionPlan !== 'canceled'" 
            class="cancel-sub-btn" 
            :disabled="canceling"
            @click="handleCancelSub"
          >
            <span v-if="canceling">处理中...</span>
            <span v-else>取消包年自动续费</span>
          </button>
          <div v-else class="canceled-box">
            <div class="canceled-tip">
              ⓘ 已取消包年自动续费，当前会员权益仍可正常使用至到期日。
            </div>
            <button class="resume-sub-btn" :disabled="resuming" @click="handleResumeSub">
              <span v-if="resuming">处理中...</span>
              <span v-else>🔄 重新开启包年自动续费</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Success Screen -->
      <div v-else-if="successMessage" class="vip-success-screen">
        <div class="success-icon">🎉</div>
        <h3 class="success-title">开通成功！</h3>
        <p class="success-desc">{{ successMessage }}</p>
        <button class="action-confirm-btn" @click="handleClose">开启 AI 提效之旅</button>
      </div>

      <!-- Main VIP Purchase Content (For Non-Subscribed Users) -->
      <template v-else-if="!orderData">
        <div class="vip-banner">
          <div class="crown-badge">👑</div>
          <h2>AI 学堂尊享 VIP 会员</h2>
          <p class="banner-sub">无限制解锁全站案例、专属工具链与 AI 智能教练</p>
        </div>

        <div class="vip-privileges">
          <div class="privilege-item">
            <span class="privilege-icon">⚡</span>
            <div>
              <strong>全站案例无限解锁</strong>
              <p>畅学全部岗位的实战案例与分镜提示词</p>
            </div>
          </div>
          <div class="privilege-item">
            <span class="privilege-icon">🤖</span>
            <div>
              <strong>专属 AI 教练随问随答</strong>
              <p>提效疑问随时在线诊断解答</p>
            </div>
          </div>
          <div class="privilege-item">
            <span class="privilege-icon">🚀</span>
            <div>
              <strong>新功能优先体验</strong>
              <p>优先使用前沿大模型工具与最新教程</p>
            </div>
          </div>
        </div>

        <div class="vip-price-card">
          <div class="card-header">
            <span class="plan-name">年度尊享 VIP (限时活动)</span>
            <span class="discount-tag">🔥 限时 0.05 折</span>
          </div>
          <div class="price-box">
            <span class="currency">¥</span>
            <span class="amount">1.00</span>
            <span class="original-price">/ 原价 ¥199.00/年</span>
          </div>
          <p class="price-tip">包含 365 天无限全站使用权限</p>
        </div>

        <button class="vip-submit-btn" :disabled="loading" @click="handleCheckout">
          <span v-if="loading">订单创建中...</span>
          <span v-else>立即支付 ¥1.00 开通年卡</span>
        </button>
      </template>

      <!-- WeChat QR Code Payment Screen -->
      <div v-else class="qr-payment-screen">
        <div class="qr-header">
          <h3>微信扫码支付</h3>
          <p class="qr-amount">支付金额：<strong>¥ {{ orderData.amount.toFixed(2) }}</strong></p>
        </div>

        <div class="qr-box">
          <img :src="orderData.codeUrl" alt="微信支付二维码" class="qr-img" />
          <p class="qr-hint">请使用手机微信扫一扫完成支付</p>
        </div>

        <div class="sim-pay-box">
          <button class="sim-pay-btn" :disabled="paying" @click="handleSimulatePay">
            <span v-if="paying">正在处理...</span>
            <span v-else>【测试体验】点击模拟完成微信支付</span>
          </button>
        </div>
      </div>
    </div>
  </n-modal>
</template>

<style scoped>
.vip-modal-card { position: relative; width: 440px; max-width: 90vw; background: var(--tech-surface); border-radius: 20px; padding: 32px 28px; box-shadow: 0 10px 30px rgba(15, 23, 42, 0.08); font-family: system-ui, -apple-system, sans-serif; overflow: hidden; border: 1px solid rgba(126, 174, 219, 0.20); }
.close-btn { position: absolute; top: 16px; right: 16px; background: rgba(25, 48, 79, 0.92); border: none; width: 32px; height: 32px; border-radius: 50%; cursor: pointer; display: flex; align-items: center; justify-content: center; color: var(--tech-text-muted); transition: all 0.2s; z-index: 10; }
.close-btn:hover { background: rgba(37, 99, 235, 0.1); color: var(--tech-primary-light); }
.vip-banner { text-align: center; margin-bottom: 20px; }
.crown-badge { font-size: 36px; margin-bottom: 6px; filter: drop-shadow(0 4px 10px rgba(255, 185, 0, 0.4)); }
.vip-banner h2 { font-size: 22px; font-weight: 800; color: #b45309; margin: 0 0 6px 0; }
.banner-sub { font-size: 13px; color: var(--tech-text-muted); margin: 0; }
.vip-privileges { display: flex; flex-direction: column; gap: 12px; background: var(--tech-bg-light); border: 1px solid rgba(245, 158, 11, 0.2); border-radius: 14px; padding: 16px; margin-bottom: 20px; }
.privilege-item { display: flex; align-items: flex-start; gap: 12px; }
.privilege-icon { font-size: 18px; }
.privilege-item strong { display: block; font-size: 14px; color: var(--tech-text-primary); margin-bottom: 2px; }
.privilege-item p { margin: 0; font-size: 12px; color: var(--tech-text-muted); }
.vip-price-card { background: rgba(254, 243, 199, 0.4); border: 2px solid rgba(245, 158, 11, 0.4); border-radius: 14px; padding: 16px; margin-bottom: 20px; position: relative; }
.card-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
.plan-name { font-size: 14px; font-weight: 700; color: var(--tech-text-primary); }
.discount-tag { background: #ef4444; color: #ffffff; font-size: 11px; font-weight: 700; padding: 3px 8px; border-radius: 10px; }
.price-box { display: flex; align-items: baseline; color: #b45309; }
.currency { font-size: 18px; font-weight: 800; color: #dc2626; }
.amount { font-size: 36px; font-weight: 900; color: #dc2626; margin-right: 8px; line-height: 1; }
.original-price { font-size: 13px; color: var(--tech-text-muted); text-decoration: line-through; }
.price-tip { margin: 6px 0 0 0; font-size: 12px; color: var(--tech-text-muted); }
.vip-submit-btn { width: 100%; padding: 14px; background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); border: none; border-radius: 14px; color: #ffffff; font-size: 16px; font-weight: 800; cursor: pointer; box-shadow: 0 4px 14px rgba(245, 158, 11, 0.3); transition: all 0.2s ease; }
.vip-submit-btn:hover:not(:disabled) { transform: translateY(-2px); box-shadow: 0 6px 18px rgba(245, 158, 11, 0.45); }
.vip-submit-btn:disabled { opacity: 0.7; cursor: not-allowed; }
.qr-payment-screen { text-align: center; }
.qr-header h3 { margin: 0 0 4px 0; font-size: 18px; color: var(--tech-text-primary); }
.qr-amount { margin: 0 0 16px 0; font-size: 14px; color: var(--tech-text-muted); }
.qr-amount strong { color: #dc2626; font-size: 18px; }
.qr-box { background: var(--tech-bg-light); border: 1px solid rgba(126, 174, 219, 0.18); border-radius: 16px; padding: 20px; margin-bottom: 20px; }
.qr-img { width: 180px; height: 180px; border-radius: 8px; }
.qr-hint { margin: 10px 0 0 0; font-size: 13px; color: var(--tech-text-muted); }
.sim-pay-btn { width: 100%; padding: 12px; background: #07C160; border: none; border-radius: 12px; color: #ffffff; font-size: 14px; font-weight: 700; cursor: pointer; transition: all 0.2s; }
.sim-pay-btn:hover:not(:disabled) { background: #06AD56; box-shadow: 0 4px 14px rgba(7, 193, 96, 0.3); }
.vip-success-screen { text-align: center; padding: 20px 0; }
.success-icon { font-size: 48px; margin-bottom: 12px; }
.success-title { font-size: 22px; font-weight: 800; color: var(--tech-text-primary); margin: 0 0 8px 0; }
.success-desc { font-size: 14px; color: var(--tech-text-muted); margin: 0 0 24px 0; }
.action-confirm-btn { width: 100%; padding: 14px; background: linear-gradient(135deg, #2563eb 0%, #38bdf8 100%); border: none; border-radius: 12px; color: #ffffff; font-size: 15px; font-weight: 700; cursor: pointer; box-shadow: 0 3px 12px rgba(37, 99, 235, 0.25); }

/* Active VIP Screen */
.vip-active-screen { font-family: system-ui, -apple-system, sans-serif; }
.status-alert { margin-bottom: 16px; }
.vip-status-card { background: rgba(254, 243, 199, 0.4); border: 1px solid rgba(245, 158, 11, 0.3); border-radius: 14px; padding: 16px; display: flex; flex-direction: column; gap: 10px; margin-bottom: 20px; }
.status-row { display: flex; justify-content: space-between; font-size: 13px; }
.status-row .label { color: var(--tech-text-muted); }
.status-row .val { color: var(--tech-text-primary); font-weight: 600; }
.status-row .gold-text { color: #b45309; font-weight: 800; }
.status-row .green-text { color: #07C160; font-weight: 700; }
.vip-active-actions { text-align: center; }
.cancel-sub-btn { width: 100%; padding: 12px; background: rgba(239, 68, 68, 0.08); border: 1px solid rgba(239, 68, 68, 0.3); border-radius: 12px; color: #ef4444; font-size: 14px; font-weight: 700; cursor: pointer; transition: all 0.2s; }
.cancel-sub-btn:hover:not(:disabled) { background: rgba(239, 68, 68, 0.15); }
.canceled-box { display: flex; flex-direction: column; gap: 10px; }
.canceled-tip { font-size: 13px; color: var(--tech-text-muted); background: var(--tech-bg-light); padding: 12px; border-radius: 10px; text-align: left; }
.resume-sub-btn { width: 100%; padding: 13px; background: linear-gradient(135deg, #2563eb 0%, #38bdf8 100%); border: none; border-radius: 12px; color: #ffffff; font-size: 14px; font-weight: 700; cursor: pointer; box-shadow: 0 3px 12px rgba(37, 99, 235, 0.25); transition: all 0.2s ease; }
.resume-sub-btn:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 5px 16px rgba(37, 99, 235, 0.35); }
.resume-sub-btn:disabled { opacity: 0.7; cursor: not-allowed; }
</style>
