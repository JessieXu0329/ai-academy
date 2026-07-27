<script setup lang="ts">
import { useRouter } from 'vue-router'

const router = useRouter()
</script>

<template>
  <n-layout class="simple-page">
    <main class="path-panel">
      <n-tag :bordered="false" type="info">学习路径</n-tag>
      <h1>AI 技能路径图</h1>
      <p>根据岗位和目标组织的学习路径正在整理中。</p>
      <n-button type="primary" @click="router.push('/')">返回首页</n-button>
    </main>
  </n-layout>
</template>

<style scoped>
.simple-page { min-height: calc(100vh - 72px); background: transparent; }
.path-panel {
  width: min(720px, calc(100% - 32px));
  margin: 64px auto;
  padding: 72px 32px;
  text-align: center;
  background: var(--tech-surface);
  border: 1px solid var(--tech-card-border);
  border-radius: 8px;
  box-shadow: var(--tech-glow-shadow);
}
h1 { margin: 20px 0 10px; color: var(--tech-text-primary); font-size: 32px; }
p { margin-bottom: 28px; color: var(--tech-text-muted); }
@media (max-width: 640px) {
  .path-panel { margin: 24px auto; padding: 48px 20px; }
  h1 { font-size: 26px; }
}
</style>
