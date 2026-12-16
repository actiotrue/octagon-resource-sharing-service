<script setup lang="ts">
import type { BookingCreatedDto, ResourceDto, UserSummary } from '~~/shared/types'
import { getApiErrorPayload, getApiErrorMessage, getApiErrorStatus } from '~/utils/apiError'
import { formatFullDate } from '~/utils/date'

const props = defineProps<{
  open: boolean
  resource: ResourceDto
  date: string
  hours: number[]
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  created: [payload: BookingCreatedDto]
  conflict: [payload: { message: string; conflictingHours: number[] }]
}>()

const title = ref('')
const comment = ref('')
const errorMessage = ref('')
const submitting = ref(false)

const users = ref<UserSummary[]>([])
const usersLoading = ref(false)
const userSearch = ref('')
const selectedUsers = ref<UserSummary[]>([])
const resourceDetail = ref<ResourceDto | null>(null)
const detailLoading = ref(false)

let userRequestId = 0
let searchTimer: ReturnType<typeof setTimeout> | undefined

const selectedUserIds = computed(() => new Set(selectedUsers.value.map((user) => user.id)))
const responsibles = computed(() => resourceDetail.value?.responsibles ?? [])

const timeRangeLabel = computed(() => {
  if (props.hours.length === 0) {
    return ''
  }

  const start = Math.min(...props.hours)
  const end = Math.max(...props.hours) + 1
  const from = String(start).padStart(2, '0')
  const to = String(end).padStart(2, '0')

  return `${from}:00–${to}:00`
})

async function loadUsers(query = ''): Promise<void> {
  const requestId = ++userRequestId
  usersLoading.value = true

  try {
    const result = await $fetch<UserSummary[]>('/api/users', {
      query: query.trim() ? { q: query.trim() } : undefined,
    })

    if (requestId === userRequestId) {
      users.value = result
    }
  } catch {
    if (requestId === userRequestId) {
      users.value = []
    }
  } finally {
    if (requestId === userRequestId) {
      usersLoading.value = false
    }
  }
}

async function loadResourceDetail(): Promise<void> {
  detailLoading.value = true

  try {
    resourceDetail.value = await $fetch<ResourceDto>(`/api/resources/${props.resource.id}`)
  } catch {
    resourceDetail.value = null
  } finally {
    detailLoading.value = false
  }
}

function resetForm() {
  title.value = ''
  comment.value = ''
  errorMessage.value = ''
  submitting.value = false
  selectedUsers.value = []
  userSearch.value = ''
  users.value = []
}

watch(
  () => props.open,
  (open) => {
    if (!open) {
      if (searchTimer) {
        clearTimeout(searchTimer)
      }
      return
    }

    resetForm()
    void loadUsers()
    void loadResourceDetail()
  },
)

watch(userSearch, (value) => {
  if (!props.open) {
    return
  }

  if (searchTimer) {
    clearTimeout(searchTimer)
  }

  searchTimer = setTimeout(() => {
    void loadUsers(value)
  }, 250)
})

onBeforeUnmount(() => {
  if (searchTimer) {
    clearTimeout(searchTimer)
  }
})

function toggleUser(user: UserSummary) {
  const index = selectedUsers.value.findIndex((item) => item.id === user.id)

  if (index === -1) {
    selectedUsers.value = [...selectedUsers.value, user]
  } else {
    selectedUsers.value = selectedUsers.value.filter((item) => item.id !== user.id)
  }
}

function close() {
  if (submitting.value) {
    return
  }

  emit('update:open', false)
}

async function submit() {
  if (submitting.value) {
    return
  }

  errorMessage.value = ''

  if (!title.value.trim()) {
    errorMessage.value = 'Укажите название мероприятия.'
    return
  }

  if (props.hours.length === 0) {
    errorMessage.value = 'Выберите свободные часы в сетке слотов.'
    return
  }

  const startHour = Math.min(...props.hours)
  const endHour = Math.max(...props.hours) + 1
  submitting.value = true

  try {
    const created = await $fetch<BookingCreatedDto>('/api/bookings', {
      method: 'POST',
      body: {
        resourceId: props.resource.id,
        date: props.date,
        startHour,
        endHour,
        title: title.value.trim(),
        comment: comment.value.trim() || null,
        participantIds: selectedUsers.value.map((user) => user.id),
        responsibleIds: responsibles.value.map((user) => user.id),
      },
    })

    emit('update:open', false)
    emit('created', created)
  } catch (error) {
    const payload = getApiErrorPayload(error)
    const status = getApiErrorStatus(error)

    if (status === 409 && payload?.code === 'SLOT_TAKEN') {
      emit('update:open', false)
      emit('conflict', {
        message: payload.message ?? 'Выбранное время уже занято.',
        conflictingHours: payload.conflictingHours ?? [],
      })
      return
    }

    errorMessage.value = getApiErrorMessage(
      error,
      'Не удалось создать бронирование. Попробуйте ещё раз.',
    )
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <AppDialog
    :open="open"
    title="Новое мероприятие"
    eyebrow="Бронирование"
    size="lg"
    @update:open="emit('update:open', $event)"
  >
    <form class="booking-form" @submit.prevent="submit">
      <div class="booking-form__summary">
        <div>
          <span class="booking-form__summary-label">Ресурс</span>
          <strong>{{ resource.name }}</strong>
        </div>
        <div>
          <span class="booking-form__summary-label">Дата</span>
          <strong>{{ formatFullDate(date) }}</strong>
        </div>
        <div>
          <span class="booking-form__summary-label">Время</span>
          <strong>{{ timeRangeLabel }}</strong>
        </div>
      </div>

      <label class="form-field">
        <span class="form-label">Название мероприятия</span>
        <input
          v-model="title"
          class="form-input"
          type="text"
          name="title"
          maxlength="200"
          placeholder="Например, съёмка для корпоративного календаря"
          required
        />
      </label>

      <label class="form-field">
        <span class="form-label">Комментарий</span>
        <textarea
          v-model="comment"
          class="form-input booking-form__textarea"
          name="comment"
          rows="3"
          maxlength="2000"
          placeholder="Детали мероприятия, пожелания по подготовке"
        />
      </label>

      <div class="form-field">
        <span class="form-label">Участники</span>

        <div v-if="selectedUsers.length > 0" class="booking-form__selected">
          <button
            v-for="user in selectedUsers"
            :key="user.id"
            type="button"
            class="booking-form__chip"
            :aria-label="`Убрать участника ${user.name}`"
            @click="toggleUser(user)"
          >
            {{ user.name }}
            <span aria-hidden="true">×</span>
          </button>
        </div>

        <input
          v-model="userSearch"
          class="form-input"
          type="search"
          placeholder="Поиск по имени или email"
          autocomplete="off"
          aria-label="Поиск участников"
        />

        <div class="booking-form__users" role="group" aria-label="Список пользователей">
          <p v-if="usersLoading" class="booking-form__hint">Загружаем пользователей…</p>
          <p v-else-if="users.length === 0" class="booking-form__hint">Никого не нашли.</p>
          <template v-else>
            <label v-for="user in users" :key="user.id" class="booking-form__user">
              <input
                type="checkbox"
                :checked="selectedUserIds.has(user.id)"
                @change="toggleUser(user)"
              />
              <span class="booking-form__user-name">{{ user.name }}</span>
              <span v-if="user.email" class="booking-form__user-email">{{ user.email }}</span>
            </label>
          </template>
        </div>
      </div>

      <div class="booking-form__responsibles">
        <span class="form-label">Ответственные за ресурс</span>
        <p v-if="detailLoading" class="booking-form__hint">Загружаем ответственных…</p>
        <div v-else-if="responsibles.length > 0" class="booking-form__tags">
          <UiTag v-for="person in responsibles" :key="person.id">{{ person.name }}</UiTag>
        </div>
        <p v-else class="booking-form__hint">
          Ответственные не назначены — уведомление получит только организатор.
        </p>
      </div>

      <p v-if="errorMessage" class="form-error" role="alert">{{ errorMessage }}</p>

      <div class="booking-form__actions">
        <UiButton type="submit" :disabled="submitting">
          {{ submitting ? 'Бронируем…' : 'Забронировать' }}
        </UiButton>
        <UiButton variant="secondary" :disabled="submitting" @click="close">Отмена</UiButton>
      </div>
    </form>
  </AppDialog>
</template>

<style scoped>
.booking-form {
  display: grid;
  gap: 16px;
}

.booking-form__summary {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  padding: 14px 16px;
  border-radius: var(--radius-sm);
  background: var(--color-sage-50);
}

.booking-form__summary > div {
  display: grid;
  gap: 3px;
}

.booking-form__summary-label {
  color: var(--color-muted);
  font-size: 0.72rem;
}

.booking-form__summary strong {
  font-size: 0.88rem;
  font-weight: 600;
}

.booking-form__textarea {
  min-height: 86px;
  resize: vertical;
}

.booking-form__selected {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.booking-form__chip {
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

.booking-form__chip:hover {
  background: var(--color-primary-soft);
  color: var(--color-white);
}

.booking-form__users {
  display: grid;
  max-height: 170px;
  gap: 2px;
  overflow: auto;
  padding: 6px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
}

.booking-form__user {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  column-gap: 10px;
  align-items: center;
  padding: 7px 8px;
  border-radius: var(--radius-sm);
  cursor: pointer;
}

.booking-form__user:hover {
  background: var(--color-sage-50);
}

.booking-form__user input {
  grid-row: span 2;
  accent-color: var(--color-primary);
}

.booking-form__user-name {
  font-size: 0.84rem;
  font-weight: 600;
}

.booking-form__user-email {
  overflow: hidden;
  color: var(--color-muted);
  font-size: 0.74rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.booking-form__responsibles {
  display: grid;
  gap: 6px;
}

.booking-form__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.booking-form__hint {
  margin: 0;
  color: var(--color-muted);
  font-size: 0.78rem;
}

.booking-form__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  justify-content: flex-end;
  margin-top: 4px;
}

.booking-form__actions :deep(.ui-button) {
  min-width: 140px;
}

@media (max-width: 560px) {
  .booking-form__summary {
    grid-template-columns: 1fr;
  }

  .booking-form__actions :deep(.ui-button) {
    flex: 1;
    min-width: 0;
  }
}
</style>
