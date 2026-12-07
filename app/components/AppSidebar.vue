<script setup lang="ts">
defineProps<{
  modelValue: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()
</script>

<template>
  <aside class="app-sidebar" aria-label="Календарь и приглашения">
    <CalendarPanel
      :model-value="modelValue"
      @update:model-value="emit('update:modelValue', $event)"
    />
    <InvitationsPanel />
  </aside>
</template>

<style scoped>
.app-sidebar {
  position: sticky;
  top: 24px;
}

@media (max-width: 960px) {
  .app-sidebar {
    position: static;
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 28px;
    align-items: start;
  }

  .app-sidebar :deep(.invitations) {
    margin-top: 0;
  }
}

@media (max-width: 640px) {
  .app-sidebar {
    grid-template-columns: 1fr;
  }
}
</style>
