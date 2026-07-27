<script setup lang="ts">
import { ref, watch } from 'vue'
import { useUserStore } from '../stores/user'
import { authApi } from '../api/backend'

const store = useUserStore()

const nickname = ref('')
const avatar = ref('')
const loading = ref(false)
const uploadingAvatar = ref(false)
const message = ref('')
const error = ref('')
const fileInput = ref<HTMLInputElement | null>(null)

const defaultAvatar = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="72" height="72" fill="%236328bd"><circle cx="12" cy="12" r="12" fill="%23f0e6ff"/><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" fill="%236328bd"/></svg>'

watch(
  () => store.showProfileModal,
  (val) => {
    if (val && store.user) {
      nickname.value = store.user.nickname || ''
      avatar.value = store.user.avatar || defaultAvatar
      message.value = ''
      error.value = ''
    }
  }
)

function triggerFileSelect() {
  fileInput.value?.click()
}

async function handleFileChange(event: Event) {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (!file) return

  if (!file.type.startsWith('image/')) {
    error.value = '请选择有效的图片文件（PNG/JPG/JPEG/GIF/WEBP）'
    return
  }

  // Instant local preview
  const reader = new FileReader()
  reader.onload = (e) => {
    if (e.target?.result) {
      avatar.value = e.target.result as string
    }
  }
  reader.readAsDataURL(file)

  // Upload to backend
  uploadingAvatar.value = true
  error.value = ''
  try {
    const { data } = await authApi.uploadAvatar(file)
    if (data.url) {
      avatar.value = data.url
    }
  } catch (err: any) {
    console.warn('Avatar upload to server failed, using local preview:', err)
  } finally {
    uploadingAvatar.value = false
    if (target) target.value = ''
  }
}

async function handleSave() {
  if (!nickname.value.trim()) {
    error.value = '昵称不能为空'
    return
  }
  loading.value = true
  message.value = ''
  error.value = ''
  try {
    const { data } = await authApi.updateProfile({
      nickname: nickname.value.trim(),
      avatar: avatar.value,
    })
    store.setUser(data)
    message.value = '个人信息保存成功！'
    setTimeout(() => {
      store.closeProfile()
    }, 1200)
  } catch (err: any) {
    error.value = err.response?.data?.error || '保存失败'
  }
  loading.value = false
}

function handleClose() {
  store.closeProfile()
}
</script>

<template>
  <n-modal
    :show="Boolean(store.showProfileModal)"
    @update:show="handleClose"
    transform-origin="center"
    :mask-closable="true"
  >
    <div class="profile-modal-card">
      <button class="close-btn" @click="handleClose" aria-label="关闭">
        <svg viewBox="0 0 24 24" width="20" height="20">
          <path fill="currentColor" d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
        </svg>
      </button>

      <div class="profile-title">👤 个人信息管理</div>

      <n-alert v-if="message" type="success" closable class="alert-box">{{ message }}</n-alert>
      <n-alert v-if="error" type="error" closable class="alert-box">{{ error }}</n-alert>

      <div class="profile-form">
        <!-- Avatar Selector with Local File Upload -->
        <div class="form-item avatar-form-item">
          <label class="form-label">个人头像</label>
          <div class="avatar-upload-area">
            <div class="avatar-preview-box" @click="triggerFileSelect" title="点击选择本地相册图片">
              <img :src="avatar || defaultAvatar" alt="User Avatar" class="avatar-img" />
              <div class="avatar-overlay">
                <span class="camera-icon">📷</span>
                <span class="overlay-text">更换头像</span>
              </div>
            </div>
            <button type="button" class="choose-album-btn" @click="triggerFileSelect" :disabled="uploadingAvatar">
              <span v-if="uploadingAvatar">上传中...</span>
              <span v-else>📷 从相册/本地选择图片</span>
            </button>
            <input 
              ref="fileInput"
              type="file" 
              accept="image/*" 
              class="hidden-file-input"
              @change="handleFileChange"
            />
          </div>
        </div>

        <!-- Nickname Input -->
        <div class="form-item">
          <label class="form-label">用户昵称</label>
          <input 
            type="text" 
            v-model="nickname" 
            placeholder="请输入个性昵称" 
            class="custom-input"
          />
        </div>

        <!-- Account Info Readonly (Email removed) -->
        <div class="form-item readonly-group">
          <div class="info-row">
            <span class="label">绑定手机：</span>
            <span class="val">{{ store.user?.phone || '未绑定' }}</span>
          </div>
          <div class="info-row">
            <span class="label">会员身份：</span>
            <span class="val vip-val">
              {{ store.user?.isSubscribed ? '👑 VIP 尊享会员' : '免费学员' }}
            </span>
          </div>
        </div>

        <button class="save-profile-btn" :disabled="loading" @click="handleSave">
          <span v-if="loading">保存中...</span>
          <span v-else>保存修改</span>
        </button>
      </div>
    </div>
  </n-modal>
</template>

<style scoped>
.profile-modal-card {
  position: relative;
  width: 420px;
  max-width: 90vw;
  background: var(--tech-surface);
  border-radius: 20px;
  padding: 32px 28px;
  box-shadow: 0 10px 30px rgba(15, 23, 42, 0.08);
  font-family: system-ui, -apple-system, sans-serif;
  border: 1px solid rgba(126, 174, 219, 0.20);
}

.close-btn {
  position: absolute;
  top: 16px;
  right: 16px;
  background: rgba(25, 48, 79, 0.92);
  border: none;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--tech-text-muted);
  transition: all 0.2s ease;
}

.close-btn:hover {
  background: rgba(37, 99, 235, 0.1);
  color: var(--tech-primary-light);
}

.profile-title {
  font-size: 20px;
  font-weight: 800;
  color: var(--tech-text-primary);
  text-align: center;
  margin-bottom: 20px;
}

.alert-box {
  margin-bottom: 16px;
}

.profile-form {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.form-item {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.avatar-form-item {
  align-items: center;
}

.form-label {
  font-size: 13px;
  font-weight: 700;
  color: var(--tech-text-secondary);
  align-self: flex-start;
}

.avatar-upload-area {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  margin-top: 4px;
  width: 100%;
}

.avatar-preview-box {
  position: relative;
  width: 92px;
  height: 92px;
  border-radius: 50%;
  overflow: hidden;
  cursor: pointer;
  border: 3px solid rgba(37, 99, 235, 0.3);
  box-shadow: 0 4px 14px rgba(37, 99, 235, 0.15);
  transition: all 0.25s ease;
  background: var(--tech-bg-light);
}

.avatar-preview-box:hover {
  transform: scale(1.04);
  border-color: var(--tech-primary-light);
  box-shadow: 0 6px 18px rgba(37, 99, 235, 0.25);
}

.avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.avatar-overlay {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.55);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  opacity: 0;
  transition: opacity 0.2s ease;
}

.avatar-preview-box:hover .avatar-overlay {
  opacity: 1;
}

.camera-icon {
  font-size: 20px;
}

.overlay-text {
  font-size: 11px;
  font-weight: 600;
  margin-top: 2px;
}

.choose-album-btn {
  background: rgba(37, 99, 235, 0.06);
  color: var(--tech-primary-light);
  border: 1px solid rgba(37, 99, 235, 0.2);
  padding: 9px 20px;
  border-radius: 20px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s ease;
}

.choose-album-btn:hover:not(:disabled) {
  background: rgba(37, 99, 235, 0.12);
  border-color: var(--tech-primary-light);
}

.hidden-file-input {
  display: none;
}

.custom-input {
  width: 100%;
  height: 42px;
  padding: 0 14px;
  border: 1px solid rgba(126, 174, 219, 0.22);
  border-radius: 10px;
  font-size: 14px;
  outline: none;
  transition: border-color 0.2s;
  background: var(--tech-surface);
  color: var(--tech-text-primary);
}

.custom-input:focus {
  border-color: var(--tech-primary-light);
  box-shadow: 0 0 10px rgba(37, 99, 235, 0.15);
}

.readonly-group {
  background: var(--tech-bg-light);
  border-radius: 12px;
  padding: 14px;
  gap: 10px;
}

.info-row {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
}

.info-row .label {
  color: var(--tech-text-muted);
}

.info-row .val {
  color: var(--tech-text-primary);
  font-weight: 600;
}

.info-row .vip-val {
  color: #b45309;
  font-weight: 800;
}

.save-profile-btn {
  width: 100%;
  height: 44px;
  background: linear-gradient(135deg, #2563eb 0%, #38bdf8 100%);
  border: none;
  border-radius: 12px;
  color: #ffffff;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s;
  margin-top: 6px;
  box-shadow: 0 3px 12px rgba(37, 99, 235, 0.25);
}

.save-profile-btn:hover {
  background: linear-gradient(135deg, #1d4ed8 0%, #2563eb 100%);
  box-shadow: 0 5px 16px rgba(37, 99, 235, 0.35);
}
</style>
