<script setup lang="ts">
useHead({
  title: 'Пространства — СБР',
})
</script>

<template>
  <AppContent>
    <template #default="{ date }">
      <ResourceGrid type="space" :date="date" />
    </template>
  </AppContent>
</template>
