<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { adminApi } from '../../api/backend'
import type { DemandGap } from '../../api/types'

const demands = ref<DemandGap[]>([])
const loading = ref(false)

onMounted(async () => {
  loading.value = true
  try {
    const { data } = await adminApi.listDemands()
    demands.value = data || []
  } catch { demands.value = [] }
  loading.value = false
})
</script>

<template>
  <n-card title="用户搜索未匹配的需求">
    <n-data-table
      v-if="demands.length"
      :columns="[
        { title: '用户需求', key: 'query', ellipsis: { tooltip: true } },
        { title: '提问次数', key: 'count', width: 100 },
        { title: '状态', key: 'status', width: 100, render: (r: DemandGap) => {
          const map: Record<string, string> = { pending: '待评估', producing: '生产中', published: '已上线' }
          return map[r.status] || r.status
        } },
      ]"
      :data="demands"
      :bordered="false"
      size="small"
      :row-key="(r: DemandGap) => r.id"
      :loading="loading"
      :scroll-x="520"
    />
    <n-empty v-else description="暂无需求缺口" />
  </n-card>
</template>

<style scoped>
:deep(.n-card) {
  background: var(--tech-surface);
  border: 1px solid rgba(126, 174, 219, 0.20);
  border-radius: 16px;
  box-shadow: 0 2px 12px rgba(15, 23, 42, 0.03);
}
</style>
