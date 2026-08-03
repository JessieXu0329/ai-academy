<template>
  <footer class="app-footer">
    <div>AI 学堂 · 实用 AI 技能学习平台</div>
    <a
      class="filing-link"
      href="https://beian.miit.gov.cn/"
      target="_blank"
      rel="noopener noreferrer"
    >
      浙ICP备2026059728号-1
    </a>
  </footer>
</template>

<style scoped>
.app-footer {
  padding: 30px 20px;
  text-align: center;
  color: var(--tech-text-muted);
  border-top: 1px solid var(--tech-card-border);
  background: rgba(16, 29, 51, 0.92);
  font-size: 13px;
}

.filing-link {
  display: inline-block;
  margin-top: 8px;
  color: inherit;
  text-decoration: none;
  transition: color 0.2s ease;
}

.filing-link:hover {
  color: var(--tech-primary-light);
  text-decoration: underline;
}
</style>
