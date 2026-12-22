<script setup lang="ts">
import type { ResourceDto } from '~~/shared/types'

withDefaults(
  defineProps<{
    open: boolean
    resource: ResourceDto | null
    deleting?: boolean
    error?: string
  }>(),
  {
    deleting: false,
    error: '',
  },
)

const emit = defineEmits<{
  'update:open': [value: boolean]
  confirm: []
}>()
</script>

<template>
  <AppDialog
    :open="open"
    title="Удалить ресурс?"
    eyebrow="Подтверждение"
    @update:open="emit('update:open', $event)"
  >
    <div class="resource-delete">
      <p>
        Ресурс «{{ resource?.name }}» будет скрыт из каталога и станет недоступен для новых
        бронирований. История бронирований и мероприятия сохранятся — ресурс можно будет
        восстановить из архива.
      </p>

      <p v-if="error" class="form-error" role="alert">{{ error }}</p>

      <div class="resource-delete__actions">
        <UiButton variant="danger" :disabled="deleting" @click="emit('confirm')">
          {{ deleting ? 'Удаляем…' : 'Удалить' }}
        </UiButton>
        <UiButton variant="secondary" :disabled="deleting" @click="emit('update:open', false)">
          Отмена
        </UiButton>
      </div>
    </div>
  </AppDialog>
</template>

<style scoped>
.resource-delete {
  display: grid;
  gap: 16px;
}

.resource-delete p {
  color: var(--color-muted);
  font-size: 0.9rem;
  line-height: 1.5;
}

.resource-delete__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 10px;
}

.resource-delete__actions :deep(.ui-button) {
  min-width: 130px;
}

@media (max-width: 480px) {
  .resource-delete__actions :deep(.ui-button) {
    flex: 1;
    min-width: 0;
  }
}
</style>
