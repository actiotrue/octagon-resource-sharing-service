<script setup lang="ts">
withDefaults(
  defineProps<{
    to?: string
    href?: string
    variant?: 'primary' | 'secondary' | 'light' | 'ghost' | 'outline' | 'danger'
    size?: 'sm' | 'md' | 'lg'
    pill?: boolean
    block?: boolean
    type?: 'button' | 'submit' | 'reset'
    target?: '_blank'
    disabled?: boolean
  }>(),
  {
    variant: 'primary',
    size: 'md',
    pill: false,
    block: false,
    type: 'button',
    target: undefined,
    disabled: false,
  },
)
</script>

<template>
  <NuxtLink
    v-if="to"
    :to="to"
    class="ui-button"
    :class="[`ui-button--${variant}`, `ui-button--${size}`, { 'ui-button--pill': pill, 'ui-button--block': block }]"
  >
    <slot />
  </NuxtLink>
  <a
    v-else-if="href"
    :href="href"
    :target="target"
    :rel="target === '_blank' ? 'noopener noreferrer' : undefined"
    class="ui-button"
    :class="[`ui-button--${variant}`, `ui-button--${size}`, { 'ui-button--pill': pill, 'ui-button--block': block }]"
  >
    <slot />
  </a>
  <button
    v-else
    :type="type"
    :disabled="disabled"
    class="ui-button"
    :class="[`ui-button--${variant}`, `ui-button--${size}`, { 'ui-button--pill': pill, 'ui-button--block': block }]"
  >
    <slot />
  </button>
</template>

<style scoped>
.ui-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  font-family: var(--font-sans);
  font-weight: 600;
  line-height: 1;
  text-align: center;
  white-space: nowrap;
  transition:
    background-color 160ms var(--ease-out),
    border-color 160ms var(--ease-out),
    color 160ms var(--ease-out),
    transform 160ms var(--ease-out);
}

.ui-button:hover {
  transform: translateY(-1px);
}

.ui-button:active {
  transform: translateY(0);
}

.ui-button:disabled {
  cursor: not-allowed;
  opacity: 0.55;
  transform: none;
}

.ui-button--sm {
  min-height: 34px;
  padding-inline: 14px;
  font-size: 0.8rem;
}

.ui-button--md {
  min-height: 42px;
  padding-inline: 18px;
  font-size: 0.88rem;
}

.ui-button--lg {
  min-height: 54px;
  padding-inline: 30px;
  font-size: 1rem;
}

.ui-button--pill {
  border-radius: var(--radius-pill);
}

.ui-button--block {
  width: 100%;
}

.ui-button--primary {
  background: var(--color-primary);
  color: var(--color-white);
}

.ui-button--primary:hover {
  background: var(--color-primary-dark);
}

.ui-button--secondary {
  border-color: var(--color-border);
  background: var(--color-white);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
  color: var(--color-ink);
}

.ui-button--secondary:hover {
  border-color: var(--color-primary-soft);
  background: var(--color-sage-50);
}

.ui-button--light {
  background: var(--color-white);
  color: var(--color-primary-dark);
}

.ui-button--light:hover {
  background: var(--color-sage-100);
}

.ui-button--ghost {
  background: transparent;
  color: var(--color-primary);
}

.ui-button--ghost:hover {
  background: var(--color-sage-50);
}

.ui-button--outline {
  border-color: var(--color-primary);
  background: transparent;
  color: var(--color-primary);
}

.ui-button--outline:hover {
  background: var(--color-sage-50);
}

.ui-button--danger {
  background: var(--color-danger);
  color: var(--color-white);
}

.ui-button--danger:hover {
  background: var(--color-danger-dark);
}
</style>
