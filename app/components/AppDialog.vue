<script setup lang="ts">
import { useId } from 'vue'

const props = withDefaults(
  defineProps<{
    open: boolean
    title: string
    eyebrow?: string
    size?: 'md' | 'lg'
  }>(),
  {
    eyebrow: '',
    size: 'md',
  },
)

const emit = defineEmits<{
  'update:open': [value: boolean]
}>()

const titleId = useId()
const panel = ref<HTMLElement | null>(null)
let previousOverflow = ''
let previousActive: HTMLElement | null = null

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ')

function close() {
  emit('update:open', false)
}

function trapTab(event: KeyboardEvent) {
  const container = panel.value

  if (!container) {
    return
  }

  const focusable = Array.from(
    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
  ).filter((element) => element.tabIndex >= 0)

  if (focusable.length === 0) {
    event.preventDefault()
    container.focus()
    return
  }

  const first = focusable[0]!
  const last = focusable.at(-1)!
  const active = document.activeElement
  const inside = active instanceof Node && container.contains(active)

  if (event.shiftKey) {
    if (!inside || active === first || active === container) {
      event.preventDefault()
      last.focus()
    }
    return
  }

  if (!inside || active === last || active === container) {
    event.preventDefault()
    first.focus()
  }
}

function handleKeydown(event: KeyboardEvent) {
  if (!props.open) {
    return
  }

  if (event.key === 'Escape') {
    event.preventDefault()
    close()
    return
  }

  if (event.key === 'Tab') {
    trapTab(event)
  }
}

watch(
  () => props.open,
  async (value) => {
    if (!import.meta.client) {
      return
    }

    if (value) {
      previousOverflow = document.body.style.overflow
      document.body.style.overflow = 'hidden'
      previousActive =
        document.activeElement instanceof HTMLElement ? document.activeElement : null
      await nextTick()
      panel.value?.focus()
    } else {
      document.body.style.overflow = previousOverflow

      if (previousActive && document.contains(previousActive)) {
        previousActive.focus()
      }

      previousActive = null
    }
  },
)

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)

  if (import.meta.client && props.open) {
    document.body.style.overflow = previousOverflow

    if (previousActive && document.contains(previousActive)) {
      previousActive.focus()
    }

    previousActive = null
  }
})
</script>

<template>
  <Teleport to="body">
    <Transition name="app-dialog">
      <div v-if="open" class="app-dialog" role="presentation" @mousedown.self="close">
        <section
          ref="panel"
          class="app-dialog__panel"
          :class="`app-dialog__panel--${size}`"
          role="dialog"
          aria-modal="true"
          :aria-labelledby="titleId"
          tabindex="-1"
        >
          <header class="app-dialog__header">
            <div>
              <p v-if="eyebrow" class="eyebrow">{{ eyebrow }}</p>
              <h2 :id="titleId" class="app-dialog__title">{{ title }}</h2>
            </div>

            <button
              type="button"
              class="app-dialog__close"
              aria-label="Закрыть окно"
              @click="close"
            >
              <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path
                  d="M3 3l10 10M13 3L3 13"
                  stroke="currentColor"
                  stroke-width="1.6"
                  stroke-linecap="round"
                />
              </svg>
            </button>
          </header>

          <div class="app-dialog__body">
            <slot />
          </div>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.app-dialog {
  position: fixed;
  inset: 0;
  z-index: 200;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(12, 24, 22, 0.46);
  backdrop-filter: blur(3px);
}

.app-dialog__panel {
  width: min(100%, 560px);
  max-height: calc(100vh - 40px);
  overflow: auto;
  border-radius: var(--radius-md);
  background: var(--color-white);
  box-shadow: var(--shadow-float);
  outline: none;
}

.app-dialog__panel--lg {
  width: min(100%, 720px);
}

.app-dialog__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 24px 24px 0;
}

.app-dialog__title {
  margin-top: 4px;
  font-size: 1.35rem;
  font-weight: 600;
  letter-spacing: -0.01em;
  line-height: 1.2;
}

.app-dialog__close {
  display: inline-flex;
  width: 34px;
  height: 34px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 50%;
  background: var(--color-sage-50);
  color: var(--color-primary-dark);
  transition: background-color 160ms var(--ease-out);
}

.app-dialog__close:hover {
  background: var(--color-sage-100);
}

.app-dialog__close svg {
  width: 14px;
  height: 14px;
}

.app-dialog__body {
  padding: 18px 24px 24px;
}

.app-dialog-enter-active,
.app-dialog-leave-active {
  transition: opacity 180ms var(--ease-out);
}

.app-dialog-enter-active .app-dialog__panel,
.app-dialog-leave-active .app-dialog__panel {
  transition: transform 180ms var(--ease-out);
}

.app-dialog-enter-from,
.app-dialog-leave-to {
  opacity: 0;
}

.app-dialog-enter-from .app-dialog__panel,
.app-dialog-leave-to .app-dialog__panel {
  transform: translateY(10px) scale(0.98);
}

@media (max-width: 560px) {
  .app-dialog {
    align-items: flex-end;
    padding: 0;
  }

  .app-dialog__panel,
  .app-dialog__panel--lg {
    width: 100%;
    max-height: 92vh;
    border-radius: var(--radius-md) var(--radius-md) 0 0;
  }

  .app-dialog__header {
    padding: 20px 18px 0;
  }

  .app-dialog__body {
    padding: 16px 18px 22px;
  }
}
</style>
