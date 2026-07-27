<script setup lang="ts">
import type { TutorialSummary } from '../../api/types'
defineProps<{ tutorial: TutorialSummary }>()
defineEmits<{ open: [id: string] }>()
</script>
<template>
  <n-card :title="tutorial.title" hoverable class="tutorial-card tech-card-glow">
    <p>{{ tutorial.description || '暂无教程简介' }}</p>
    <n-space><n-tag size="small" class="tech-tag">{{ tutorial.duration || 0 }} 分钟</n-tag><n-tag size="small" type="info" class="tech-tag-info">{{ tutorial.difficulty || 'L1' }}</n-tag></n-space>
    <template #action>
      <n-button type="primary" class="tech-action-btn" size="small" @click="$emit('open', tutorial.id)">
        查看教程
        <template #icon>
          <span class="white-icon-badge">➔</span>
        </template>
      </n-button>
    </template>
  </n-card>
</template>
<style scoped>
.tutorial-card {
  height: 100%;
  background: var(--tech-surface) !important;
  border: 1px solid rgba(126, 174, 219, 0.18) !important;
  border-radius: 12px;
  box-shadow: 0 2px 10px rgba(15, 23, 42, 0.03) !important;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}
.tutorial-card:hover {
  border-color: rgba(37, 99, 235, 0.3) !important;
  box-shadow: 0 6px 20px rgba(37, 99, 235, 0.1) !important;
  transform: translateY(-2px);
}
.tutorial-card p {
  min-height: 44px;
  color: var(--tech-text-secondary);
  line-height: 1.6;
}
.tech-action-btn {
  background: linear-gradient(135deg, #2563eb 0%, #38bdf8 100%) !important;
  color: #ffffff !important;
  border-radius: 6px;
  font-weight: 600;
  box-shadow: 0 2px 8px rgba(37, 99, 235, 0.2);
  transition: all 0.2s ease;
}
.tech-action-btn:hover {
  box-shadow: 0 4px 12px rgba(37, 99, 235, 0.3);
  transform: translateY(-1px);
}
.white-icon-badge {
  color: #ffffff !important;
  font-size: 12px;
}
.tech-tag {
  background: rgba(37, 99, 235, 0.06) !important;
  color: var(--tech-primary-light) !important;
  border: 1px solid rgba(37, 99, 235, 0.18) !important;
}
.tech-tag-info {
  background: rgba(8, 145, 178, 0.08) !important;
  color: #0891b2 !important;
  border: 1px solid rgba(8, 145, 178, 0.2) !important;
}
</style>
