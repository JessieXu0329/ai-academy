<script setup lang="ts">
import type { CoachMessage } from '../../api/types'
defineProps<{ messages: CoachMessage[]; loading?: boolean }>()
</script>
<template><section class="coach-chat"><div v-for="(message,index) in messages" :key="index" :class="['message',message.sender]">{{ message.text }}</div><div v-if="loading" class="thinking">AI 教练正在思考...</div></section></template>
<style scoped>.coach-chat{display:flex;flex-direction:column;gap:12px}.message{max-width:82%;padding:10px 14px;border-radius:8px;background:#fff;border:1px solid #e7e3ea}.message.user{align-self:flex-end;color:#fff;background:#6328bd;border-color:#6328bd}.thinking{color:#77717d;font-size:13px}</style>
