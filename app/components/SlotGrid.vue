<script setup lang="ts">
import type { AvailabilitySlot } from '~~/shared/types'

const props = withDefaults(
  defineProps<{
    slots: AvailabilitySlot[]
    modelValue: number[]
    loading?: boolean
  }>(),
  {
    loading: false,
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: number[]]
}>()

const selected = computed(() => new Set(props.modelValue))

function toggle(slot: AvailabilitySlot) {
  if (!slot.available) {
    return
  }

  const hours = [...props.modelValue].sort((a, b) => a - b)

  if (hours.length === 0) {
    emit('update:modelValue', [slot.hour])
    return
  }

  const min = hours[0]!
  const max = hours.at(-1)!

  if (hours.includes(slot.hour)) {
    if (hours.length === 1) {
      emit('update:modelValue', [])
      return
    }

    if (slot.hour === min) {
      emit('update:modelValue', hours.slice(1))
      return
    }

    if (slot.hour === max) {
      emit('update:modelValue', hours.slice(0, -1))
      return
    }

    emit('update:modelValue', [slot.hour])
    return
  }

  if (slot.hour === min - 1 || slot.hour === max + 1) {
    emit('update:modelValue', [...hours, slot.hour].sort((a, b) => a - b))
    return
  }

  emit('update:modelValue', [slot.hour])
}

function slotAriaLabel(slot: AvailabilitySlot): string {
  if (!slot.available) {
    return `${slot.label} — недоступно`
  }

  return `${slot.label} — ${selected.value.has(slot.hour) ? 'выбрано' : 'свободно'}`
}
</script>

<template>
  <div class="slot-grid" :aria-busy="loading">
    <template v-if="loading">
      <span v-for="index in 12" :key="index" class="slot-grid__skeleton" />
    </template>
    <template v-else>
      <button
        v-for="slot in slots"
        :key="slot.hour"
        type="button"
        class="slot-grid__slot"
        :class="{
          'slot-grid__slot--booked': !slot.available,
          'slot-grid__slot--selected': selected.has(slot.hour),
        }"
        :disabled="!slot.available"
        :aria-pressed="selected.has(slot.hour)"
        :aria-label="slotAriaLabel(slot)"
        @click="toggle(slot)"
      >
        {{ slot.label }}
      </button>
    </template>
  </div>
</template>

<style scoped>
.slot-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 8px;
}

.slot-grid__slot {
  display: flex;
  min-height: 36px;
  align-items: center;
  justify-content: center;
  padding: 6px 8px;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  background: var(--color-sage-100);
  color: var(--color-primary-dark);
  font-size: clamp(0.66rem, 0.72vw, 0.76rem);
  font-weight: 600;
  line-height: 1.2;
  transition:
    background-color 150ms var(--ease-out),
    border-color 150ms var(--ease-out),
    color 150ms var(--ease-out);
}

.slot-grid__slot:hover:not(:disabled) {
  background: var(--color-primary-soft);
  color: var(--color-white);
}

.slot-grid__slot--selected,
.slot-grid__slot--selected:hover:not(:disabled) {
  background: var(--color-primary);
  color: var(--color-white);
}

.slot-grid__slot--booked {
  border-color: var(--color-border);
  background: var(--color-white);
  color: var(--color-subtle);
  cursor: not-allowed;
  text-decoration: line-through;
  text-decoration-thickness: 1px;
}

.slot-grid__skeleton {
  min-height: 36px;
  border-radius: var(--radius-sm);
  background: linear-gradient(90deg, var(--color-sage-50), var(--color-sage-100), var(--color-sage-50));
  background-size: 200% 100%;
  animation: slot-shimmer 1.4s infinite linear;
}

@keyframes slot-shimmer {
  from {
    background-position: 200% 0;
  }

  to {
    background-position: -200% 0;
  }
}

@media (max-width: 700px) {
  .slot-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

@media (max-width: 440px) {
  .slot-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
