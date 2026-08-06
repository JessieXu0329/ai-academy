<script setup lang="ts">
import { h, onMounted, ref } from 'vue'
import { adminApi } from '../../api/backend'
import { NSelect, NTag, NButton, NSpace, useMessage } from 'naive-ui'

interface User {
  id: string
  phone: string | null
  email: string | null
  nickname: string | null
  role: string
  createdAt: string
}

const users = ref<User[]>([])
const loading = ref(true)
const searchVal = ref('')
const message = useMessage()

async function loadUsers() {
  loading.value = true
  try {
    const { data } = await adminApi.listUsers()
    users.value = data || []
  } catch (err) {
    message.error('加载用户列表失败')
  }
  loading.value = false
}

async function handleRoleChange(userId: string, newRole: string) {
  try {
    await adminApi.updateUserRole(userId, newRole)
    message.success('角色权限更新成功')
    loadUsers()
  } catch (err) {
    message.error('更新角色失败')
  }
}

// Filtered users computed
const filteredUsers = ref<User[]>([])

function filterUsers() {
  if (!searchVal.value) {
    filteredUsers.value = users.value
    return
  }
  const q = searchVal.value.toLowerCase()
  filteredUsers.value = users.value.filter(u => {
    return (
      (u.nickname && u.nickname.toLowerCase().includes(q)) ||
      (u.phone && u.phone.includes(q)) ||
      (u.email && u.email.toLowerCase().includes(q))
    )
  })
}

// Set up watch-like filter trigger
function onSearchInput(val: string) {
  searchVal.value = val
  filterUsers()
}

onMounted(async () => {
  await loadUsers()
  filteredUsers.value = users.value
})

const columns = [
  {
    title: '用户昵称',
    key: 'nickname',
    render(row: User) {
      return row.nickname || h('span', { style: 'color: #999; font-style: italic;' }, '未命名')
    }
  },
  {
    title: '手机号',
    key: 'phone',
    render(row: User) {
      return row.phone || h('span', { style: 'color: #ccc' }, '-')
    }
  },
  {
    title: '电子邮箱',
    key: 'email',
    render(row: User) {
      return row.email || h('span', { style: 'color: #ccc' }, '-')
    }
  },
  {
    title: '角色身份',
    key: 'role',
    render(row: User) {
      const typeMap: Record<string, 'default' | 'warning' | 'success'> = {
        free: 'default',
        vip: 'warning',
        admin: 'success'
      }
      const labelMap: Record<string, string> = {
        free: '免费用户',
        vip: 'VIP会员',
        admin: '管理员'
      }
      return h(NTag, { type: typeMap[row.role] || 'default', round: true }, { default: () => labelMap[row.role] || row.role })
    }
  },
  {
    title: '注册时间',
    key: 'createdAt',
    render(row: User) {
      if (!row.createdAt) return '-'
      const date = new Date(row.createdAt)
      return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  },
  {
    title: '操作设置',
    key: 'actions',
    render(row: User) {
      return h(
        NSpace,
        { align: 'center' },
        {
          default: () => [
            h(
              NSelect,
              {
                value: row.role,
                size: 'small',
                style: { width: '120px' },
                options: [
                  { label: '免费用户', value: 'free' },
                  { label: 'VIP会员', value: 'vip' },
                  { label: '管理员', value: 'admin' }
                ],
                onUpdateValue: (val: string) => handleRoleChange(row.id, val)
              }
            )
          ]
        }
      )
    }
  }
]
</script>

<template>
  <div class="user-manage-panel">
    <!-- Header -->
    <div class="panel-header">
      <h2>用户与权限管理</h2>
      <p class="subtitle">管理系统注册学员，配置 VIP 会员或管理员权限。</p>
    </div>

    <!-- Toolbar -->
    <div class="toolbar">
      <n-input
        placeholder="搜索用户昵称 / 手机号 / 邮箱..."
        size="large"
        clearable
        class="search-input"
        :value="searchVal"
        @update:value="onSearchInput"
      >
        <template #prefix>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#8c8594" stroke-width="2" style="margin-right: 4px;">
            <circle cx="11" cy="11" r="8"/>
            <line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
        </template>
      </n-input>
      
      <n-button type="primary" size="large" @click="loadUsers" :loading="loading" class="refresh-btn">
        刷新数据
      </n-button>
    </div>

    <!-- Data Table -->
    <div class="table-container">
      <n-data-table
        :columns="columns"
        :data="filteredUsers"
        :loading="loading"
        :pagination="{ pageSize: 10 }"
        :bordered="false"
        :scroll-x="900"
      />
    </div>
  </div>
</template>

<style scoped>
.user-manage-panel {
  display: flex;
  flex-direction: column;
  gap: 24px;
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

.toolbar {
  display: flex;
  gap: 16px;
  align-items: center;
}

.search-input {
  max-width: 400px;
  border-radius: 12px;
}

.refresh-btn {
  border-radius: 12px;
  background: linear-gradient(135deg, #2563eb 0%, #38bdf8 100%) !important;
  color: #ffffff !important;
}

.table-container {
  background: var(--tech-surface);
  border: 1px solid rgba(126, 174, 219, 0.20);
  border-radius: 20px;
  padding: 16px;
  box-shadow: 0 2px 12px rgba(15, 23, 42, 0.03);
}

:deep(.n-data-table .n-data-table-thead .n-data-table-th) {
  background-color: rgba(25, 48, 79, 0.92);
  font-weight: 700;
  color: var(--tech-text-primary);
}

:deep(.n-data-table .n-data-table-td) {
  color: var(--tech-text-primary);
}

@media (max-width: 640px) {
  .user-manage-panel {
    gap: 18px;
  }

  .panel-header h2 {
    font-size: 23px;
  }

  .toolbar {
    align-items: stretch;
    flex-direction: column;
  }

  .search-input {
    max-width: none;
  }

  .table-container {
    padding: 8px;
    border-radius: 14px;
  }
}
</style>
