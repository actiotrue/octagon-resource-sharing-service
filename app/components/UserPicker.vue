<script setup lang="ts">
import type { UserSummary } from '~~/shared/types'

const props = withDefaults(
  defineProps<{
    modelValue: UserSummary[]
    label: string
    placeholder?: string
    hint?: string
    excludeIds?: string[]
    includeSelf?: boolean
  }>(),
  {
    placeholder: 'Поиск по имени или email',
    hint: '',
    excludeIds: () => [],
    includeSelf: false,
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: UserSummary[]]
}>()

const users = ref<UserSummary[]>([])
const loading = ref(false)
const search = ref('')

let requestId = 0
let searchTimer: ReturnType<typeof setTimeout> | undefined

const selectedIds = computed(() => new Set(props.modelValue.map((user) => user.id)))
const excludedIds = computed(() => new Set(props.excludeIds))
const availableUsers = computed(() =>
  users.value.filter((user) => !excludedIds.value.has(user.id)),
)

async function loadUsers(query = ''): Promise<void> {
  const currentRequest = ++requestId
  loading.value = true

  try {
    const params: Record<string, string> = {}

    if (query.trim()) {
      params.q = query.trim()
    }

    if (props.includeSelf) {
      params.includeSelf = '1'
    }

    const result = await $fetch<UserSummary[]>('/api/users', {
      query: Object.keys(params).length > 0 ? params : undefined,
    })

    if (currentRequest === requestId) {
      users.value = result
    }
  } catch {
    if (currentRequest === requestId) {
      users.value = []
    }
  } finally {
    if (currentRequest === requestId) {
      loading.value = false
    }
  }
}

function toggleUser(user: UserSummary) {
  if (excludedIds.value.has(user.id)) {
    return
  }

  if (selectedIds.value.has(user.id)) {
    emit(
      'update:modelValue',
      props.modelValue.filter((item) => item.id !== user.id),
    )
  } else {
    emit('update:modelValue', [...props.modelValue, user])
  }
}

watch(search, (value) => {
  if (searchTimer) {
    clearTimeout(searchTimer)
  }

  searchTimer = setTimeout(() => {
    void loadUsers(value)
  }, 250)
})

onMounted(() => {
  void loadUsers()
})

onBeforeUnmount(() => {
  if (searchTimer) {
    clearTimeout(searchTimer)
  }
})
</script>

<template>
  <div class="user-picker">
    <span class="form-label">{{ label }}</span>

    <div v-if="modelValue.length > 0" class="user-picker__selected">
      <button
        v-for="user in modelValue"
        :key="user.id"
        type="button"
        class="user-picker__chip"
        :aria-label="`Убрать ${user.name}`"
        @click="toggleUser(user)"
      >
        {{ user.name }}
        <span aria-hidden="true">×</span>
      </button>
    </div>

    <input
      v-model="search"
      class="form-input"
      type="search"
      :placeholder="placeholder"
      autocomplete="off"
      :aria-label="`${label}: поиск`"
    />

    <p v-if="hint" class="user-picker__hint">{{ hint }}</p>

    <div class="user-picker__list" role="group" :aria-label="`Список: ${label}`">
      <p v-if="loading && availableUsers.length === 0" class="user-picker__hint">
        Загружаем пользователей…
      </p>
      <p v-else-if="availableUsers.length === 0" class="user-picker__hint">
        Никого не нашли.
      </p>
      <template v-else>
        <label
          v-for="user in availableUsers"
          :key="user.id"
          class="user-picker__user"
          :class="{ 'user-picker__user--disabled': excludedIds.has(user.id) }"
        >
          <input
            type="checkbox"
            :checked="selectedIds.has(user.id)"
            :disabled="excludedIds.has(user.id)"
            @change="toggleUser(user)"
          />
          <span class="user-picker__user-name">{{ user.name }}</span>
          <span v-if="user.email" class="user-picker__user-email">{{ user.email }}</span>
        </label>
      </template>
    </div>
  </div>
</template>

<style scoped>
.user-picker {
  display: grid;
  gap: 8px;
}

.user-picker__selected {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.user-picker__chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 28px;
  padding: 4px 10px;
  border: 0;
  border-radius: var(--radius-sm);
  background: var(--color-sage-100);
  color: var(--color-primary-dark);
  font-size: 0.76rem;
  font-weight: 600;
}

.user-picker__chip:hover {
  background: var(--color-primary-soft);
  color: var(--color-white);
}

.user-picker__list {
  display: grid;
  max-height: 170px;
  gap: 2px;
  overflow: auto;
  padding: 6px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
}

.user-picker__user {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  column-gap: 10px;
  align-items: center;
  padding: 7px 8px;
  border-radius: var(--radius-sm);
  cursor: pointer;
}

.user-picker__user:hover {
  background: var(--color-sage-50);
}

.user-picker__user--disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

.user-picker__user input {
  grid-row: span 2;
  accent-color: var(--color-primary);
}

.user-picker__user-name {
  font-size: 0.84rem;
  font-weight: 600;
}

.user-picker__user-email {
  overflow: hidden;
  color: var(--color-muted);
  font-size: 0.74rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-picker__hint {
  margin: 0;
  color: var(--color-muted);
  font-size: 0.78rem;
  line-height: 1.4;
}
</style>
