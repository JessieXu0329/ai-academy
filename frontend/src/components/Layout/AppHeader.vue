<script setup lang="ts">
import { useRouter } from 'vue-router';
import { useUserStore } from '../../stores/user';
const router = useRouter()
const userStore = useUserStore()
</script>
<template><header class="app-header"><n-button text class="brand" @click="router.push('/')">AI 学堂</n-button><slot/><n-button quaternary @click="userStore.openLogin()">登录</n-button></header></template>
<style scoped>.app-header{height:64px;padding:0 max(20px,calc((100% - 1180px)/2));display:flex;align-items:center;gap:24px;border-bottom:1px solid #e7e4e9;background:#fff}.brand{margin-right:auto;color:#6328bd;font-size:18px;font-weight:800}</style>
