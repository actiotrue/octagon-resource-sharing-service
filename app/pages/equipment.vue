<script setup lang="ts">
useHead({
  title: 'Аппаратура — СБР',
})
</script>

<template>
  <AppContent>
    <template #default="{ date }">
      <div class="section-heading">
        <div>
          <p class="eyebrow">Ресурсы</p>
          <h1 class="section-heading__title">Аппаратура</h1>
        </div>
        <p class="section-heading__text">
          Камеры, свет и оборудование для съёмок и мероприятий. Выберите свободные часы и забронируйте комплект.
        </p>
      </div>

      <ResourceGrid type="equipment" :date="date" />
    </template>
  </AppContent>
</template>
