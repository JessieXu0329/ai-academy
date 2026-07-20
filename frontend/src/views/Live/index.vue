<script setup lang="ts">import { useRouter } from 'vue-router'; const router=useRouter()</script>
<template><n-layout class="simple-page"><main><n-tag :bordered="false">直播课堂</n-tag><h1>AI 实战直播</h1><p>直播入口将在课程排期确认后开放。</p><n-button @click="router.push('/')">返回首页</n-button></main></n-layout></template>
<style scoped>.simple-page{min-height:100vh;background:#f7f7f9}.simple-page main{width:min(720px,calc(100% - 32px));margin:auto;padding:120px 0;text-align:center}h1{margin:20px 0 10px}p{margin-bottom:28px;color:#716a77}</style>
