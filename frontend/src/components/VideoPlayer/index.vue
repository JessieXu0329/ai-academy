<script setup lang="ts">defineProps<{ src: string; poster?: string }>()</script>
<template><video class="video-player" controls playsinline :src="src" :poster="poster">当前浏览器不支持视频播放。</video></template>
<style scoped>.video-player{display:block;width:100%;aspect-ratio:16/9;background:#111;border-radius:6px}</style>
