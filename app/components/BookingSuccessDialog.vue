<script setup lang="ts">
import type { BookingCreatedDto } from '~~/shared/types'
import { formatFullDate } from '~/utils/date'

const props = defineProps<{
  open: boolean
  result: BookingCreatedDto | null
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
}>()

const timeRangeLabel = computed(() => {
  if (!props.result) {
    return ''
  }

  const from = String(props.result.booking.startHour).padStart(2, '0')
  const to = String(props.result.booking.endHour).padStart(2, '0')

  return `${from}:00–${to}:00`
})
</script>

<template>
  <AppDialog
    :open="open"
    title="Ресурс забронирован"
    eyebrow="Готово"
    @update:open="emit('update:open', $event)"
  >
    <div v-if="result" class="booking-success">
      <p class="booking-success__lead">
        Ресурс «{{ result.resource.name }}» добавлен к мероприятию
        «{{ result.event.title }}». Бронирование сохранено в списке ресурсов мероприятия.
      </p>

      <div class="booking-success__summary">
        <div>
          <span class="booking-success__label">Ресурс</span>
          <strong>{{ result.resource.name }}</strong>
        </div>
        <div>
          <span class="booking-success__label">Дата и время</span>
          <strong>{{ formatFullDate(result.booking.date) }}, {{ timeRangeLabel }}</strong>
        </div>
      </div>

      <div class="booking-success__calendar">
        <span class="form-label">Добавить в календарь</span>
        <div class="booking-success__links">
          <UiButton :href="result.calendarUrl" variant="secondary">Скачать .ics</UiButton>
          <UiButton :href="result.googleCalendarUrl" variant="secondary" target="_blank">
            Google Календарь
          </UiButton>
        </div>
      </div>

      <div class="booking-success__actions">
        <UiButton @click="emit('update:open', false)">Готово</UiButton>
      </div>
    </div>
  </AppDialog>
</template>

<style scoped>
.booking-success {
  display: grid;
  gap: 16px;
}

.booking-success__lead {
  color: var(--color-muted);
  font-size: 0.9rem;
  line-height: 1.5;
}

.booking-success__summary {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  padding: 14px 16px;
  border-radius: var(--radius-sm);
  background: var(--color-sage-50);
}

.booking-success__summary > div {
  display: grid;
  gap: 3px;
}

.booking-success__label {
  color: var(--color-muted);
  font-size: 0.72rem;
}

.booking-success__summary strong {
  font-size: 0.88rem;
  font-weight: 600;
}

.booking-success__calendar {
  display: grid;
  gap: 8px;
}

.booking-success__links {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.booking-success__actions {
  display: flex;
  justify-content: flex-end;
}

@media (max-width: 560px) {
  .booking-success__summary {
    grid-template-columns: 1fr;
  }

  .booking-success__links :deep(.ui-button) {
    flex: 1;
  }
}
</style>
