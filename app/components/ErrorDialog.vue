<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    open: boolean
    title?: string
    message: string
    conflictingHours?: number[]
  }>(),
  {
    title: 'Не удалось забронировать',
    conflictingHours: () => [],
  },
)

const emit = defineEmits<{
  'update:open': [value: boolean]
}>()

function formatHour(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`
}
</script>

<template>
  <AppDialog
    :open="props.open"
    :title="title"
    eyebrow="Ошибка"
    @update:open="emit('update:open', $event)"
  >
    <div class="error-dialog">
      <div class="error-dialog__icon" aria-hidden="true">
        <svg viewBox="0 0 32 32" fill="none">
          <circle cx="16" cy="16" r="13" stroke="currentColor" stroke-width="2" />
          <path d="M16 9v9" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
          <circle cx="16" cy="23" r="1.4" fill="currentColor" />
        </svg>
      </div>

      <p class="error-dialog__message">{{ message }}</p>

      <div v-if="conflictingHours.length > 0" class="error-dialog__hours">
        <span class="error-dialog__hours-label">Занятые часы:</span>
        <UiTag v-for="hour in conflictingHours" :key="hour" variant="danger">
          {{ formatHour(hour) }}–{{ formatHour(hour + 1) }}
        </UiTag>
      </div>

      <div class="error-dialog__actions">
        <UiButton @click="emit('update:open', false)">Понятно</UiButton>
      </div>
    </div>
  </AppDialog>
</template>

<style scoped>
.error-dialog {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 14px;
}

.error-dialog__icon {
  display: inline-flex;
  width: 54px;
  height: 54px;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: rgba(255, 107, 107, 0.14);
  color: var(--color-danger-dark);
}

.error-dialog__icon svg {
  width: 32px;
  height: 32px;
}

.error-dialog__message {
  color: var(--color-ink);
  font-size: 0.95rem;
  line-height: 1.5;
}

.error-dialog__hours {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.error-dialog__hours-label {
  color: var(--color-muted);
  font-size: 0.82rem;
}

.error-dialog__actions {
  display: flex;
  width: 100%;
  justify-content: flex-end;
  margin-top: 4px;
}
</style>
