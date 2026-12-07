<script setup lang="ts">
import type { ResourceType } from '~~/shared/constants'

const props = defineProps<{
  type: ResourceType
  date: string
}>()

const { resources, status, error, refresh } = await useResources(props.type)

const isLoading = computed(() => status.value === 'pending' || status.value === 'idle')
</script>

<template>
  <div class="resource-grid" :aria-busy="isLoading">
    <template v-if="isLoading">
      <div v-for="index in 2" :key="index" class="resource-skeleton" aria-hidden="true">
        <div class="resource-skeleton__media" />
        <div class="resource-skeleton__body">
          <span class="resource-skeleton__line" />
          <span class="resource-skeleton__slots" />
        </div>
      </div>
      <span class="visually-hidden">Загружаем ресурсы</span>
    </template>

    <div v-else-if="error" class="resource-state surface">
      <h2 class="resource-state__title">Не удалось загрузить ресурсы</h2>
      <p class="resource-state__text">Проверьте подключение к серверу и попробуйте ещё раз.</p>
      <UiButton variant="outline" @click="refresh()">Повторить</UiButton>
    </div>

    <div v-else-if="resources.length === 0" class="resource-state surface">
      <h2 class="resource-state__title">Пока нет доступных ресурсов</h2>
      <p class="resource-state__text">Добавьте первый ресурс через панель управления или запустите демо-данные.</p>
    </div>

    <template v-else>
      <ResourceCard v-for="resource in resources" :key="resource.id" :resource="resource" :date="date" />
    </template>
  </div>
</template>

<style scoped>
.resource-grid {
  display: grid;
  gap: clamp(20px, 2.2vw, 28px);
}

.resource-skeleton {
  overflow: hidden;
  border-radius: var(--radius-md);
  background: var(--color-surface);
  box-shadow: var(--shadow-card);
}

.resource-skeleton__media,
.resource-skeleton__line,
.resource-skeleton__slots {
  display: block;
  background: linear-gradient(90deg, var(--color-sage-50), var(--color-sage-100), var(--color-sage-50));
  background-size: 200% 100%;
  animation: skeleton-shimmer 1.4s infinite linear;
}

.resource-skeleton__media {
  height: clamp(200px, 20vw, 252px);
}

.resource-skeleton__body {
  display: grid;
  gap: 12px;
  padding: 16px;
}

.resource-skeleton__line {
  width: 28%;
  height: 12px;
  border-radius: 20px;
}

.resource-skeleton__slots {
  height: 80px;
  border-radius: var(--radius-sm);
}

.resource-state {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
  padding: clamp(24px, 3vw, 36px);
}

.resource-state__title {
  font-size: 1.2rem;
}

.resource-state__text {
  max-width: 560px;
  color: var(--color-muted);
  font-size: 0.92rem;
}

@keyframes skeleton-shimmer {
  from {
    background-position: 200% 0;
  }

  to {
    background-position: -200% 0;
  }
}
</style>
