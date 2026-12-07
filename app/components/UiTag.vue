<script setup lang="ts">
withDefaults(
  defineProps<{
    variant?: 'sage' | 'primary' | 'muted' | 'white' | 'danger' | 'outline'
    size?: 'sm' | 'md'
  }>(),
  {
    variant: 'sage',
    size: 'sm',
  },
)
</script>

<template>
  <span class="ui-tag" :class="[`ui-tag--${variant}`, `ui-tag--${size}`]">
    <slot />
  </span>
</template>

<style scoped>
.ui-tag {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  font-size: 0.76rem;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
}

.ui-tag--sm {
  min-height: 26px;
  padding: 4px 10px;
}

.ui-tag--md {
  min-height: 32px;
  padding: 6px 12px;
  font-size: 0.82rem;
}

.ui-tag--sage {
  background: var(--color-sage-100);
  color: var(--color-primary-dark);
}

.ui-tag--primary {
  background: var(--color-primary);
  color: var(--color-white);
}

.ui-tag--muted {
  background: var(--color-surface-muted);
  color: var(--color-muted);
}

.ui-tag--white {
  background: var(--color-white);
  color: var(--color-ink);
}

.ui-tag--danger {
  background: rgba(255, 107, 107, 0.16);
  color: var(--color-danger-dark);
}

.ui-tag--outline {
  border-color: var(--color-border);
  background: transparent;
  color: var(--color-muted);
}
</style>
