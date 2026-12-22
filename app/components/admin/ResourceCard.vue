<script setup lang="ts">
import { RESOURCE_TYPE_LABELS } from '~~/shared/constants'
import type { ResourceDto } from '~~/shared/types'

withDefaults(
  defineProps<{
    resource: ResourceDto
    restoring?: boolean
  }>(),
  {
    restoring: false,
  },
)

const emit = defineEmits<{
  edit: [resource: ResourceDto]
  delete: [resource: ResourceDto]
  restore: [resource: ResourceDto]
}>()
</script>

<template>
  <article
    class="admin-resource"
    :class="{ 'admin-resource--archived': !resource.isActive }"
  >
    <div class="admin-resource__media">
      <ResourceMedia :type="resource.type" :name="resource.name" :image-url="resource.imageUrl" />
    </div>

    <div class="admin-resource__content">
      <div class="admin-resource__head">
        <div class="admin-resource__heading">
          <div class="admin-resource__tags">
            <UiTag>{{ RESOURCE_TYPE_LABELS[resource.type] }}</UiTag>
            <UiTag v-if="!resource.isActive" variant="muted">В архиве</UiTag>
            <UiTag v-if="resource.capacity" variant="outline">
              До {{ resource.capacity }} чел.
            </UiTag>
          </div>
          <h2 class="admin-resource__title">{{ resource.name }}</h2>
        </div>

        <div class="admin-resource__actions">
          <UiButton size="sm" variant="secondary" @click="emit('edit', resource)">
            Редактировать
          </UiButton>
          <UiButton
            v-if="resource.isActive"
            size="sm"
            variant="outline"
            @click="emit('delete', resource)"
          >
            Удалить
          </UiButton>
          <UiButton
            v-else
            size="sm"
            variant="outline"
            :disabled="restoring"
            @click="emit('restore', resource)"
          >
            {{ restoring ? 'Восстанавливаем…' : 'Восстановить' }}
          </UiButton>
        </div>
      </div>

      <p v-if="resource.description" class="admin-resource__description">
        {{ resource.description }}
      </p>

      <div class="admin-resource__meta">
        <span class="admin-resource__location">
          {{ resource.location ? `Локация: ${resource.location}` : 'Локация не указана' }}
        </span>

        <div class="admin-resource__responsibles">
          <span class="admin-resource__label">Ответственные:</span>
          <template v-if="resource.responsibles?.length">
            <UiTag v-for="person in resource.responsibles" :key="person.id" variant="sage">
              {{ person.name }}
            </UiTag>
          </template>
          <span v-else class="admin-resource__unassigned">не назначены</span>
        </div>
      </div>
    </div>
  </article>
</template>

<style scoped>
.admin-resource {
  display: grid;
  grid-template-columns: 132px minmax(0, 1fr);
  gap: 18px;
  padding: 16px;
  border-radius: var(--radius-md);
  background: var(--color-surface);
  box-shadow: var(--shadow-card);
}

.admin-resource--archived {
  background: linear-gradient(0deg, rgba(242, 242, 242, 0.65), rgba(242, 242, 242, 0.65)),
    var(--color-surface);
  box-shadow: none;
  border: 1px solid var(--color-border);
}

.admin-resource__media {
  height: 108px;
  overflow: hidden;
  border-radius: var(--radius-sm);
  background: var(--color-sage-100);
}

.admin-resource__media :deep(.resource-media) {
  height: 100%;
}

.admin-resource__media :deep(.resource-media__placeholder) {
  flex-direction: column;
  gap: 4px;
  padding: 8px;
  text-align: center;
}

.admin-resource__media :deep(.resource-media__icon) {
  font-size: 30px;
}

.admin-resource__media :deep(.resource-media__placeholder-label) {
  font-size: 0.62rem;
  letter-spacing: 0.07em;
  line-height: 1.1;
}

.admin-resource__content {
  display: grid;
  min-width: 0;
  align-content: start;
  gap: 10px;
}

.admin-resource__head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px 16px;
}

.admin-resource__heading {
  display: grid;
  gap: 6px;
  min-width: 0;
}

.admin-resource__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.admin-resource__title {
  font-size: clamp(1.05rem, 1.4vw, 1.25rem);
  letter-spacing: -0.01em;
}

.admin-resource__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.admin-resource__description {
  max-width: 760px;
  color: var(--color-muted);
  font-size: 0.86rem;
  line-height: 1.45;
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.admin-resource__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 18px;
  color: var(--color-muted);
  font-size: 0.78rem;
}

.admin-resource__responsibles {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.admin-resource__label {
  font-weight: 600;
  color: var(--color-ink);
}

.admin-resource__unassigned {
  color: var(--color-subtle);
}

@media (max-width: 640px) {
  .admin-resource {
    grid-template-columns: 84px minmax(0, 1fr);
    gap: 12px;
    padding: 12px;
  }

  .admin-resource__media {
    height: 84px;
  }

  .admin-resource__actions {
    width: 100%;
  }

  .admin-resource__actions :deep(.ui-button) {
    flex: 1;
  }
}

@media (max-width: 480px) {
  .admin-resource {
    grid-template-columns: 1fr;
  }

  .admin-resource__media {
    height: 150px;
  }
}
</style>
