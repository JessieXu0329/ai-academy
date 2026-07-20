<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { adminApi } from '../../api/backend'
import type { TutorialFeedback } from '../../api/types'

const feedback = ref<TutorialFeedback[]>([])
const loading = ref(false)

onMounted(async () => {
  loading.value = true
  try {
    const { data } = await adminApi.listFeedback()
    feedback.value = data || []
  } catch { feedback.value = [] }
  loading.value = false
})
</script>

<template>
  <n-card title="教程反馈记录">
    <n-data-table
      v-if="feedback.length"
      :columns="[
        { title: '教程', key: 'tutorial', width: 250, render: (r: TutorialFeedback) => r.tutorial?.title || '-' },
        { title: '结果', key: 'result', width: 80, render: (r: TutorialFeedback) => r.result === 'done' ? '搞定了' : '还不行' },
        { title: '时间', key: 'createdAt', width: 180, render: (r: TutorialFeedback) => new Date(r.createdAt).toLocaleString() },
      ]"
      :data="feedback"
      :bordered="false"
      size="small"
      :row-key="(r: TutorialFeedback) => r.id"
      :loading="loading"
    />
    <n-empty v-else description="暂无反馈记录" />
  </n-card>
</template>
