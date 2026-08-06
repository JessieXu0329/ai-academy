<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { adminApi } from '../../api/backend'

interface DayStat {
  date: string
  count: number
}

interface StatsData {
  totalUsers: number
  userGrowthRate: number
  growth: DayStat[]
}

const stats = ref<StatsData>({
  totalUsers: 0,
  userGrowthRate: 0,
  growth: []
})
const loading = ref(true)
const chartTimeframe = ref<'week' | 'month'>('week')

async function loadStats() {
  loading.value = true
  try {
    const { data } = await adminApi.getDashboardStats()
    stats.value = data
  } catch (err) {
    console.error('Failed to load stats:', err)
  }
  loading.value = false
}

const displayedData = computed(() => {
  if (!stats.value || !stats.value.growth) return []
  const growth = stats.value.growth
  if (chartTimeframe.value === 'week') {
    return growth.slice(-7)
  } else {
    return growth.slice(-30)
  }
})

// Calculate SVG path points dynamically
const chartPoints = computed(() => {
  const data = displayedData.value
  if (data.length < 2) return []
  
  const maxVal = Math.max(...data.map(d => d.count), 2) // minimum peak of 2 for clean rendering
  const width = 600
  const height = 240
  const paddingLeft = 30
  const paddingRight = 30
  const paddingTop = 40
  const paddingBottom = 40
  
  const plotWidth = width - paddingLeft - paddingRight
  const plotHeight = height - paddingTop - paddingBottom
  
  return data.map((d, index) => {
    const x = paddingLeft + (index / (data.length - 1)) * plotWidth
    const y = paddingTop + plotHeight - (d.count / maxVal) * plotHeight
    return { x, y, date: d.date, count: d.count }
  })
})

const lineD = computed(() => {
  const points = chartPoints.value
  if (points.length === 0) return ''
  
  // Generate smooth cubic bezier curves
  return points.reduce((acc, p, index) => {
    if (index === 0) return `M ${p.x} ${p.y}`
    const prev = points[index - 1]
    const cpX1 = prev.x + (p.x - prev.x) / 2
    const cpY1 = prev.y
    const cpX2 = prev.x + (p.x - prev.x) / 2
    const cpY2 = p.y
    return `${acc} C ${cpX1} ${cpY1}, ${cpX2} ${cpY2}, ${p.x} ${p.y}`
  }, '')
})

const areaD = computed(() => {
  const points = chartPoints.value
  const ld = lineD.value
  if (!ld || points.length === 0) return ''
  const firstX = points[0].x
  const lastX = points[points.length - 1].x
  const bottomY = 200 // align to base line
  return `${ld} L ${lastX} ${bottomY} L ${firstX} ${bottomY} Z`
})

// Format date label for the chart axis
function formatDateLabel(dateStr: string) {
  if (!dateStr) return ''
  const parts = dateStr.split('-')
  if (parts.length < 3) return dateStr
  return `${parts[1]}/${parts[2]}`
}

onMounted(() => {
  loadStats()
})
</script>

<template>
  <div class="overview-panel">
    <!-- Panel Header -->
    <div class="panel-header">
      <h2>数据大盘</h2>
      <p class="subtitle">查看平台整体运行数据与近期活动。</p>
    </div>

    <!-- Stats Cards Row -->
    <div class="stats-row">
      <!-- Card 1: 总用户数 -->
      <div class="stat-card">
        <div class="stat-card-left">
          <div class="icon-wrapper purple-bg">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#00f2fe" stroke-width="2">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
              <circle cx="9" cy="7" r="4"/>
              <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
              <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
            </svg>
          </div>
          <span class="card-label">总用户数</span>
          <span class="card-value">{{ loading ? '...' : stats.totalUsers }}</span>
        </div>
      </div>
    </div>

    <!-- Chart Container -->
    <div class="chart-container">
      <div class="chart-header">
        <h3>用户增长趋势</h3>
        <div class="toggle-buttons">
          <button 
            class="toggle-btn" 
            :class="{ active: chartTimeframe === 'week' }"
            @click="chartTimeframe = 'week'"
          >
            本周
          </button>
          <button 
            class="toggle-btn" 
            :class="{ active: chartTimeframe === 'month' }"
            @click="chartTimeframe = 'month'"
          >
            本月
          </button>
        </div>
      </div>

      <div class="chart-wrapper">
        <svg viewBox="0 0 600 240" class="trend-svg" v-if="chartPoints.length > 0">
          <defs>
            <linearGradient id="chartAreaGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#00f2fe" stop-opacity="0.22" />
              <stop offset="100%" stop-color="#00f2fe" stop-opacity="0" />
            </linearGradient>
          </defs>

          <!-- Grid horizontal lines -->
          <line x1="30" y1="40" x2="570" y2="40" stroke="rgba(56,189,248,0.12)" stroke-width="1" />
          <line x1="30" y1="93" x2="570" y2="93" stroke="rgba(56,189,248,0.12)" stroke-width="1" />
          <line x1="30" y1="146" x2="570" y2="146" stroke="rgba(56,189,248,0.12)" stroke-width="1" />
          <line x1="30" y1="200" x2="570" y2="200" stroke="rgba(56,189,248,0.2)" stroke-width="1.5" />

          <!-- Gradient Area -->
          <path :d="areaD" fill="url(#chartAreaGradient)" class="smooth-path" />

          <!-- Outline Path -->
          <path :d="lineD" fill="none" stroke="#00f2fe" stroke-width="3.5" stroke-linecap="round" class="smooth-path" />

          <!-- Dots & Data Labels -->
          <g v-for="(p, index) in chartPoints" :key="index">
            <!-- Render dots on week view, or sparse dots on month view to prevent overlap -->
            <circle 
              v-if="chartTimeframe === 'week' || index % 5 === 0 || index === chartPoints.length - 1"
              :cx="p.x" 
              :cy="p.y"
              r="5"
              fill="var(--tech-bg-dark)"
              stroke="#00f2fe"
              stroke-width="2.5"
            />
            <text 
              v-if="chartTimeframe === 'week' || (chartTimeframe === 'month' && index % 5 === 0)"
              :x="p.x" 
              :y="p.y - 12" 
              text-anchor="middle" 
              class="chart-dot-value"
            >
              {{ p.count }}
            </text>
            <!-- X Axis Dates -->
            <text 
              v-if="chartTimeframe === 'week' || (chartTimeframe === 'month' && index % 5 === 0) || index === chartPoints.length - 1"
              :x="p.x" 
              y="222" 
              text-anchor="middle" 
              class="chart-axis-label"
            >
              {{ formatDateLabel(p.date) }}
            </text>
          </g>
        </svg>
        <div v-else class="chart-empty">
          暂无增长趋势数据
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.overview-panel {
  display: flex;
  flex-direction: column;
  gap: 28px;
}

.panel-header h2 {
  font-size: 28px;
  font-weight: 800;
  color: var(--tech-text-primary);
  margin: 0 0 6px 0;
}

.subtitle {
  font-size: 14px;
  color: var(--tech-text-muted);
  margin: 0;
}

/* Stats Cards */
.stats-row {
  display: flex;
  gap: 24px;
}

.stat-card {
  width: 320px;
  background: var(--tech-surface);
  border: 1px solid rgba(126, 174, 219, 0.20);
  border-radius: 20px;
  padding: 24px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  box-shadow: 0 2px 12px rgba(15, 23, 42, 0.03);
}

.stat-card-left {
  display: flex;
  flex-direction: column;
}

.icon-wrapper {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
}

.purple-bg {
  background: rgba(37, 99, 235, 0.08);
}

.card-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--tech-text-muted);
  margin-bottom: 4px;
}

.card-value {
  font-size: 32px;
  font-weight: 800;
  color: var(--tech-text-primary);
}

.trend-badge {
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 6px 12px;
  border-radius: 20px;
  font-size: 13px;
  font-weight: 700;
}

.green-bg {
  background: rgba(37, 99, 235, 0.08);
  color: var(--tech-primary-light);
}

.red-bg {
  background: rgba(239, 68, 68, 0.08);
  color: #ef4444;
}

.trend-icon {
  font-size: 12px;
}

/* Chart block */
.chart-container {
  background: var(--tech-surface);
  border: 1px solid rgba(126, 174, 219, 0.20);
  border-radius: 24px;
  padding: 28px;
  box-shadow: 0 2px 12px rgba(15, 23, 42, 0.03);
}

.chart-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
}

.chart-header h3 {
  font-size: 18px;
  font-weight: 800;
  color: var(--tech-text-primary);
  margin: 0;
}

.toggle-buttons {
  display: flex;
  background: rgba(25, 48, 79, 0.92);
  padding: 4px;
  border-radius: 10px;
}

.toggle-btn {
  border: none;
  background: none;
  font-size: 13px;
  font-weight: 700;
  color: var(--tech-text-muted);
  padding: 6px 16px;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
}

.toggle-btn.active {
  background: var(--tech-surface);
  color: var(--tech-primary-light);
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.06);
}

.chart-wrapper {
  position: relative;
  width: 100%;
}

.trend-svg {
  width: 100%;
  height: auto;
  overflow: visible;
}

.smooth-path {
  transition: d 0.35s cubic-bezier(0.4, 0, 0.2, 1);
}

.chart-dot-value {
  font-size: 11px;
  font-weight: 700;
  fill: #2563eb;
}

.chart-axis-label {
  font-size: 11px;
  font-weight: 600;
  fill: #64748b;
}

.chart-empty {
  height: 200px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--tech-text-muted);
  font-size: 14px;
}

@media (max-width: 720px) {
  .overview-panel {
    gap: 20px;
  }

  .panel-header h2 {
    font-size: 23px;
  }

  .stats-row {
    flex-wrap: wrap;
    gap: 16px;
  }

  .stat-card {
    width: 100%;
    padding: 20px;
  }

  .chart-container {
    padding: 18px 12px;
    border-radius: 16px;
  }

  .chart-header {
    align-items: flex-start;
    flex-direction: column;
    gap: 14px;
  }

  .chart-wrapper {
    overflow-x: auto;
  }

  .trend-svg {
    min-width: 560px;
  }
}
</style>
