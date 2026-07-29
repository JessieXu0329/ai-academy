<script setup lang="ts">
import type { CoachMessage } from '../../api/types'
defineProps<{ messages: CoachMessage[]; loading?: boolean }>()
</script>
<template><section class="coach-chat"><div v-for="(message,index) in messages" :key="index" :class="['message',message.sender]">{{ message.text }}</div><div v-if="loading" class="thinking">⚡ AI 学友正在实时检索分析中...</div></section></template>
<style scoped>
.coach-chat{display:flex;flex-direction:column;gap:12px}
.message{max-width:82%;padding:12px 16px;border-radius:10px;line-height:1.6;font-size:14px}
.message.assistant, .message.ai{align-self:flex-start;background:var(--tech-surface);border:1px solid rgba(0,114,255,0.2);color:var(--tech-text-primary);box-shadow:0 4px 16px rgba(0,102,255,0.06)}
.message.user{align-self:flex-end;color:#ffffff;background:linear-gradient(135deg,#0066ff 0%,#00c6ff 100%);border:none;box-shadow:0 4px 14px rgba(0,102,255,0.3)}
.thinking{color:#0066ff;font-size:13px;padding:6px 12px;background:rgba(0,102,255,0.06);border:1px dashed rgba(0,102,255,0.3);border-radius:8px;align-self:flex-start;animation:pulse 1.5s infinite}
@keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }
</style>
