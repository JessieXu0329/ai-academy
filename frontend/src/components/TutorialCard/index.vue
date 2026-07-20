<script setup lang="ts">
import type { TutorialSummary } from '../../api/types'
defineProps<{ tutorial: TutorialSummary }>()
defineEmits<{ open: [id: string] }>()
</script>
<template>
  <n-card :title="tutorial.title" hoverable class="tutorial-card">
    <p>{{ tutorial.description || '暂无教程简介' }}</p>
    <n-space><n-tag size="small">{{ tutorial.duration || 0 }} 分钟</n-tag><n-tag size="small" type="info">{{ tutorial.difficulty || 'L1' }}</n-tag></n-space>
    <template #action><n-button type="primary" text @click="$emit('open', tutorial.id)">查看教程</n-button></template>
  </n-card>
</template>
<style scoped>.tutorial-card{height:100%}.tutorial-card p{min-height:44px;color:#6b6571;line-height:1.6}</style>
