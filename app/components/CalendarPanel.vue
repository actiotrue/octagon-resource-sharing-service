<script setup lang="ts">
import { formatFullDate, fromIsoDate, toIsoDate, todayIso } from '~/utils/date'

const props = defineProps<{
  modelValue: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const weekDays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const HOLIDAYS = new Set([
  '01-01',
  '01-02',
  '01-03',
  '01-04',
  '01-05',
  '01-06',
  '01-07',
  '01-08',
  '02-23',
  '03-08',
  '05-01',
  '05-09',
  '06-12',
  '11-04',
])
const today = todayIso()

const viewDate = ref(startOfMonth(fromIsoDate(props.modelValue)))

watch(
  () => props.modelValue,
  (value) => {
    const date = fromIsoDate(value)
    const current = viewDate.value

    if (date.getFullYear() !== current.getFullYear() || date.getMonth() !== current.getMonth()) {
      viewDate.value = startOfMonth(date)
    }
  },
)

const monthLabel = computed(() => {
  const month = new Intl.DateTimeFormat('ru-RU', { month: 'long' }).format(viewDate.value)

  return `${month.charAt(0).toUpperCase()}${month.slice(1)} ${viewDate.value.getFullYear()}`
})

const days = computed(() => {
  const year = viewDate.value.getFullYear()
  const month = viewDate.value.getMonth()
  const firstDay = new Date(year, month, 1)
  const offset = (firstDay.getDay() + 6) % 7
  const start = new Date(year, month, 1 - offset)

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index)
    const key = toIsoDate(date)
    const dayOfWeek = date.getDay()
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6

    return {
      key,
      day: date.getDate(),
      inMonth: date.getMonth() === month,
      isWeekend: isWeekend || HOLIDAYS.has(key.slice(5)),
      isPast: key < today,
      isToday: key === today,
      isSelected: key === props.modelValue,
      label: formatFullDate(key),
    }
  })
})

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

function changeMonth(delta: number) {
  viewDate.value = new Date(viewDate.value.getFullYear(), viewDate.value.getMonth() + delta, 1)
}

function selectDay(key: string) {
  if (key < today) {
    return
  }

  emit('update:modelValue', key)
}
</script>

<template>
  <section class="calendar-panel surface" aria-label="Календарь">
    <div class="calendar-panel__header">
      <h2 class="calendar-panel__month">{{ monthLabel }}</h2>
      <div class="calendar-panel__controls">
        <button type="button" class="calendar-panel__control" aria-label="Предыдущий месяц" @click="changeMonth(-1)">
          <svg viewBox="0 0 12 20" fill="none" aria-hidden="true">
            <path d="M10 2L2 10l8 8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </button>
        <button type="button" class="calendar-panel__control" aria-label="Следующий месяц" @click="changeMonth(1)">
          <svg viewBox="0 0 12 20" fill="none" aria-hidden="true">
            <path d="M2 2l8 8-8 8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </button>
      </div>
    </div>

    <div class="calendar-panel__weekdays" aria-hidden="true">
      <span
        v-for="(day, index) in weekDays"
        :key="day"
        :class="{ 'calendar-panel__weekday--weekend': index >= 5 }"
      >
        {{ day }}
      </span>
    </div>

    <div class="calendar-panel__grid">
      <button
        v-for="day in days"
        :key="day.key"
        type="button"
        class="calendar-panel__day"
        :class="{
          'calendar-panel__day--outside': !day.inMonth,
          'calendar-panel__day--weekend': day.isWeekend,
          'calendar-panel__day--past': day.isPast,
          'calendar-panel__day--today': day.isToday,
          'calendar-panel__day--selected': day.isSelected,
        }"
        :disabled="day.isPast"
        :aria-label="day.label"
        :aria-pressed="day.isSelected"
        :tabindex="day.inMonth && !day.isPast ? 0 : -1"
        @click="selectDay(day.key)"
      >
        {{ day.day }}
      </button>
    </div>

    <div class="calendar-panel__footer">
      <span class="calendar-panel__footer-label">Выбранная дата</span>
      <strong>{{ formatFullDate(modelValue) }}</strong>
    </div>
  </section>
</template>

<style scoped>
.calendar-panel {
  padding: 24px;
}

.calendar-panel__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
}

.calendar-panel__month {
  font-size: 1.22rem;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.calendar-panel__controls {
  display: flex;
  gap: 4px;
}

.calendar-panel__control {
  display: inline-flex;
  width: 32px;
  height: 32px;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--color-ink);
  transition: background-color 160ms var(--ease-out);
}

.calendar-panel__control:hover {
  background: var(--color-sage-50);
}

.calendar-panel__control svg {
  width: 9px;
  height: 15px;
}

.calendar-panel__weekdays,
.calendar-panel__grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 3px;
}

.calendar-panel__weekdays {
  margin-bottom: 6px;
  color: var(--color-muted);
  font-size: 0.7rem;
  font-weight: 600;
  text-align: center;
}

.calendar-panel__weekday--weekend {
  color: var(--color-danger);
}

.calendar-panel__day {
  display: flex;
  height: 36px;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 50%;
  background: transparent;
  font-size: 0.82rem;
  font-weight: 400;
  transition:
    background-color 160ms var(--ease-out),
    color 160ms var(--ease-out),
    opacity 160ms var(--ease-out);
}

.calendar-panel__day:hover:not(:disabled) {
  background: var(--color-sage-50);
}

.calendar-panel__day--weekend {
  color: var(--color-danger);
}

.calendar-panel__day--outside {
  opacity: 0.34;
}

.calendar-panel__day--past,
.calendar-panel__day--past:hover {
  background: transparent;
  color: var(--color-subtle);
  cursor: not-allowed;
  opacity: 0.45;
  text-decoration: line-through;
}

.calendar-panel__day--today {
  box-shadow: inset 0 0 0 1px var(--color-primary);
}

.calendar-panel__day--selected,
.calendar-panel__day--selected:hover {
  background: var(--color-primary);
  box-shadow: none;
  color: var(--color-white);
  font-weight: 700;
}

.calendar-panel__footer {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px 12px;
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--color-border);
  font-size: 0.8rem;
}

.calendar-panel__footer-label {
  color: var(--color-muted);
}

.calendar-panel__footer strong {
  font-weight: 600;
}

@media (max-width: 480px) {
  .calendar-panel {
    padding: 18px;
  }

  .calendar-panel__control {
    width: 28px;
    height: 28px;
  }

  .calendar-panel__day {
    font-size: 0.76rem;
  }
}
</style>
