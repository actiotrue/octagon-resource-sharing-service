<script setup lang="ts">
const { notice, hide } = useNotice()
let timer: ReturnType<typeof setTimeout> | undefined

watch(notice, (value) => {
  if (!import.meta.client) {
    return
  }

  if (timer) {
    clearTimeout(timer)
  }

  if (value) {
    timer = setTimeout(() => {
      notice.value = null
    }, 3600)
  }
})

onBeforeUnmount(() => {
  if (timer) {
    clearTimeout(timer)
  }
})
</script>

<template>
  <Transition name="notice">
    <div v-if="notice" class="app-notice" role="status" aria-live="polite">
      <span>{{ notice }}</span>
      <button type="button" class="app-notice__close" aria-label="Закрыть уведомление" @click="hide">
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
        </svg>
      </button>
    </div>
  </Transition>
</template>

<style scoped>
.app-notice {
  position: fixed;
  z-index: 100;
  bottom: 28px;
  left: 50%;
  display: flex;
  width: min(calc(100% - 32px), 560px);
  align-items: center;
  gap: 14px;
  padding: 14px 16px 14px 20px;
  border-radius: var(--radius-md);
  background: var(--color-primary-dark);
  box-shadow: var(--shadow-float);
  color: var(--color-white);
  font-size: 0.9rem;
  line-height: 1.35;
  transform: translateX(-50%);
}

.app-notice span {
  flex: 1;
}

.app-notice__close {
  display: inline-flex;
  width: 28px;
  height: 28px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.12);
  color: var(--color-white);
}

.app-notice__close:hover {
  background: rgba(255, 255, 255, 0.22);
}

.app-notice__close svg {
  width: 14px;
  height: 14px;
}

.notice-enter-active,
.notice-leave-active {
  transition:
    opacity 200ms var(--ease-out),
    transform 200ms var(--ease-out);
}

.notice-enter-from,
.notice-leave-to {
  opacity: 0;
  transform: translate(-50%, 12px);
}
</style>
