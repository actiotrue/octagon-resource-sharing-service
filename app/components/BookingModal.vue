<script setup lang="ts">
import type {
  BookingCreatedDto,
  MyEventDto,
  MyEventsResponse,
  ResourceDto,
} from '~~/shared/types'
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

const events = ref<MyEventDto[]>([])
const eventsLoading = ref(false)
const eventsError = ref('')
const selectedEventId = ref('')
const comment = ref('')
const errorMessage = ref('')
const submitting = ref(false)

let eventsRequestId = 0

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

const selectedEvent = computed(
  () => events.value.find((item) => item.id === selectedEventId.value) ?? null,
)

async function loadEvents(): Promise<void> {
  const requestId = ++eventsRequestId
  eventsLoading.value = true
  eventsError.value = ''

  try {
    const response = await $fetch<MyEventsResponse>('/api/events', {
      query: { manageable: '1' },
    })

    if (requestId !== eventsRequestId) {
      return
    }

    events.value = response.active

    if (events.value.length === 1) {
      selectedEventId.value = events.value[0]!.id
    } else if (!events.value.some((item) => item.id === selectedEventId.value)) {
      selectedEventId.value = ''
    }
  } catch (error) {
    if (requestId === eventsRequestId) {
      events.value = []
      eventsError.value = getApiErrorMessage(
        error,
        'Не удалось загрузить мероприятия. Попробуйте ещё раз.',
      )
    }
  } finally {
    if (requestId === eventsRequestId) {
      eventsLoading.value = false
    }
  }
}

watch(
  () => props.open,
  (open) => {
    if (!open) {
      return
    }

    selectedEventId.value = ''
    comment.value = ''
    errorMessage.value = ''
    submitting.value = false
    events.value = []
    void loadEvents()
  },
)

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

  if (!selectedEventId.value) {
    errorMessage.value = 'Выберите мероприятие, к которому добавить ресурс.'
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
    const created = await $fetch<BookingCreatedDto>(
      `/api/events/${selectedEventId.value}/bookings`,
      {
        method: 'POST',
        body: {
          resourceId: props.resource.id,
          date: props.date,
          startHour,
          endHour,
          comment: comment.value.trim() || null,
        },
      },
    )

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
      'Не удалось добавить ресурс к мероприятию. Попробуйте ещё раз.',
    )
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <AppDialog
    :open="open"
    title="Бронирование"
    eyebrow="Ресурс"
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

      <div class="booking-form__events">
        <label class="form-field">
          <span class="form-label">Мероприятие</span>
          <select
            v-model="selectedEventId"
            class="form-input booking-form__select"
            name="eventId"
            :disabled="eventsLoading || events.length === 0"
            required
          >
            <option value="" disabled>
              {{ eventsLoading ? 'Загружаем мероприятия…' : 'Выберите мероприятие' }}
            </option>
            <option v-for="item in events" :key="item.id" :value="item.id">
              {{ item.title }}
            </option>
          </select>
        </label>

        <p v-if="eventsLoading" class="booking-form__hint">Загружаем ваши мероприятия…</p>

        <div v-else-if="eventsError" class="booking-form__notice">
          <span>{{ eventsError }}</span>
          <button type="button" class="booking-form__retry" @click="loadEvents()">
            Повторить
          </button>
        </div>

        <div v-else-if="events.length === 0" class="booking-form__notice">
          <span>
            Нет активных мероприятий, где вы можете управлять ресурсами. Создайте мероприятие
            в профиле.
          </span>
          <UiButton to="/profile" size="sm" variant="secondary" @click="close">
            Перейти в профиль
          </UiButton>
        </div>

        <p v-else-if="selectedEvent" class="booking-form__hint">
          Организатор: {{ selectedEvent.organizerName }}
          <template v-if="selectedEvent.comment"> · {{ selectedEvent.comment }}</template>
        </p>
      </div>

      <label class="form-field">
        <span class="form-label">Комментарий</span>
        <textarea
          v-model="comment"
          class="form-input booking-form__textarea"
          name="comment"
          rows="3"
          maxlength="2000"
          placeholder="Пожелания по подготовке или использованию ресурса"
        />
      </label>

      <p v-if="errorMessage" class="form-error" role="alert">{{ errorMessage }}</p>

      <div class="booking-form__actions">
        <UiButton type="submit" :disabled="submitting || eventsLoading || events.length === 0">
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

.booking-form__events {
  display: grid;
  gap: 8px;
}

.booking-form__select {
  appearance: auto;
}

.booking-form__textarea {
  min-height: 86px;
  resize: vertical;
}

.booking-form__hint {
  margin: 0;
  color: var(--color-muted);
  font-size: 0.78rem;
  line-height: 1.4;
}

.booking-form__notice {
  display: grid;
  justify-items: start;
  gap: 10px;
  padding: 12px 14px;
  border-radius: var(--radius-sm);
  background: var(--color-sage-50);
  color: var(--color-muted);
  font-size: 0.82rem;
  line-height: 1.45;
}

.booking-form__retry {
  border: 0;
  background: transparent;
  color: var(--color-primary);
  font-size: 0.8rem;
  font-weight: 600;
}

.booking-form__retry:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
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
