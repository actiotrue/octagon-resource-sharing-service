<script setup lang="ts">
import { todayIso } from '~/utils/date'

const selectedDate = ref(todayIso())
</script>

<template>
  <div class="app-content">
    <div class="app-content__inner site-container">
      <div class="app-content__main">
        <slot :date="selectedDate" />
      </div>
      <AppSidebar v-model="selectedDate" />
    </div>
  </div>
</template>

<style scoped>
.app-content {
  padding-block: clamp(30px, 4.4vw, 64px) clamp(52px, 6vw, 92px);
}

.app-content__inner {
  display: grid;
  grid-template-columns: minmax(0, 1fr) var(--sidebar-width);
  gap: var(--column-gap);
  align-items: start;
}

.app-content__main {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: clamp(20px, 2.2vw, 28px);
}

@media (max-width: 960px) {
  .app-content__inner {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
