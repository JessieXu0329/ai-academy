<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useMessage } from 'naive-ui'

const message = useMessage()
const liveForm = ref({
  title: 'AI 时代职业跃迁指南',
  speaker: '张教练 (高级 AI 架构师)',
  status: 'upcoming', // upcoming, live, ended
  startTime: '2026-07-25 20:00',
  joinUrl: 'https://zoom.us/live/12345678',
  description: '探索大语言模型如何重构日常工作流程，现场演示 5 大办公场景下的 AI Agent 提效实战。',
  workshopTitle: 'AI 协同办公线下深度闭门会',
  workshopTime: '每周六 14:00 - 17:00',
  workshopLocation: '上海市徐汇区漕河泾科创园 A 栋 3 楼'
})

const saving = ref(false)

function loadSettings() {
  const saved = localStorage.getItem('admin_live_settings')
  if (saved) {
    try {
      liveForm.value = JSON.parse(saved)
    } catch (e) {
      // use default
    }
  }
}

function handleSave() {
  saving.value = true
  setTimeout(() => {
    localStorage.setItem('admin_live_settings', JSON.stringify(liveForm.value))
    message.success('直播与活动排程保存成功')
    saving.value = false
  }, 600)
}

onMounted(() => {
  loadSettings()
})
</script>

<template>
  <div class="live-manage-panel">
    <!-- Header -->
    <div class="panel-header">
      <h2>活动与直播管理</h2>
      <p class="subtitle">配置近期线上直播与线下闭门工作坊的排程信息。</p>
    </div>

    <div class="settings-grid">
      <!-- Left Form: Live Stream Settings -->
      <div class="settings-card">
        <h3 class="card-title">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#6328bd" stroke-width="2" style="margin-right: 8px; vertical-align: middle;">
            <rect x="2" y="3" width="20" height="14" rx="2" ry="2"/>
            <path d="M8 21h8M12 17v4"/>
          </svg>
          线上直播配置
        </h3>
        
        <div class="form-group">
          <label>直播主题</label>
          <n-input v-model:value="liveForm.title" placeholder="请输入直播标题..." size="large" />
        </div>

        <div class="form-group">
          <label>主讲导师</label>
          <n-input v-model:value="liveForm.speaker" placeholder="请输入主讲导师名称及头衔..." size="large" />
        </div>

        <div class="form-row">
          <div class="form-group flex-1">
            <label>直播状态</label>
            <n-select
              v-model:value="liveForm.status"
              size="large"
              :options="[
                { label: '预告中 (Upcoming)', value: 'upcoming' },
                { label: '直播中 (LIVE NOW)', value: 'live' },
                { label: '已结束 (Ended)', value: 'ended' }
              ]"
            />
          </div>
          <div class="form-group flex-1">
            <label>开始时间</label>
            <n-input v-model:value="liveForm.startTime" placeholder="如：2026-07-25 20:00" size="large" />
          </div>
        </div>

        <div class="form-group">
          <label>直播预约/观看链接</label>
          <n-input v-model:value="liveForm.joinUrl" placeholder="请输入第三方直播间或视频源链接..." size="large" />
        </div>

        <div class="form-group">
          <label>直播大纲 / 简介</label>
          <n-input
            v-model:value="liveForm.description"
            type="textarea"
            placeholder="请输入直播详情或分享大纲..."
            :autosize="{ minRows: 3, maxRows: 6 }"
            size="large"
          />
        </div>
      </div>

      <!-- Right Form: Workshop Settings -->
      <div class="settings-card">
        <h3 class="card-title">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#00bcd4" stroke-width="2" style="margin-right: 8px; vertical-align: middle;">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
          </svg>
          线下工作坊配置
        </h3>

        <div class="form-group">
          <label>工作坊名称</label>
          <n-input v-model:value="liveForm.workshopTitle" placeholder="请输入线下沙龙或工作坊主题..." size="large" />
        </div>

        <div class="form-group">
          <label>举办时间</label>
          <n-input v-model:value="liveForm.workshopTime" placeholder="如：每周六 14:00 - 17:00" size="large" />
        </div>

        <div class="form-group">
          <label>举办地点</label>
          <n-input v-model:value="liveForm.workshopLocation" placeholder="请输入详细线下地址..." size="large" />
        </div>

        <div class="info-alert">
          <span class="info-icon">💡</span>
          <p class="info-text">保存后的直播和活动排程将实时同步在学员首页的“线上直播”与“线下活动”模块中展示。</p>
        </div>
      </div>
    </div>

    <!-- Action Button -->
    <div class="actions-footer">
      <n-button type="primary" size="large" :loading="saving" @click="handleSave" class="save-btn">
        保存并发布配置
      </n-button>
    </div>
  </div>
</template>

<style scoped>
.live-manage-panel {
  display: flex;
  flex-direction: column;
  gap: 28px;
}

.panel-header h2 {
  font-size: 28px;
  font-weight: 800;
  color: #1a1523;
  margin: 0 0 6px 0;
}

.subtitle {
  font-size: 14px;
  color: #7c7685;
  margin: 0;
}

.settings-grid {
  display: grid;
  grid-template-columns: 1.2fr 0.8fr;
  gap: 24px;
}

.settings-card {
  background: white;
  border: 1px solid rgba(229, 226, 232, 0.6);
  border-radius: 20px;
  padding: 28px;
  display: flex;
  flex-direction: column;
  gap: 20px;
  box-shadow: 0 4px 20px rgba(99, 40, 189, 0.02);
}

.card-title {
  font-size: 18px;
  font-weight: 800;
  color: #1a1523;
  margin: 0 0 10px 0;
  display: flex;
  align-items: center;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.form-group label {
  font-size: 13px;
  font-weight: 700;
  color: #5a5463;
}

.form-row {
  display: flex;
  gap: 20px;
}

.flex-1 {
  flex: 1;
}

.info-alert {
  background: #f4f0fa;
  border-radius: 12px;
  padding: 16px;
  display: flex;
  gap: 12px;
  align-items: flex-start;
  margin-top: 10px;
}

.info-icon {
  font-size: 18px;
}

.info-text {
  font-size: 13px;
  color: #6328bd;
  margin: 0;
  line-height: 1.5;
  font-weight: 600;
}

.actions-footer {
  display: flex;
  justify-content: flex-end;
  border-top: 1px solid #eae6f0;
  padding-top: 24px;
}

.save-btn {
  border-radius: 12px;
  padding-left: 32px;
  padding-right: 32px;
  font-weight: 700;
}

:deep(.n-input), :deep(.n-select) {
  border-radius: 10px;
}
</style>
