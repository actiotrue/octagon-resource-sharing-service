<script setup lang="ts">
import type { ResourceDto } from '~~/shared/types'

const props = defineProps<{
  person: ResourceDto
}>()

const expanded = ref(false)
const { show } = useNotice()

const specialty = computed(() => {
  const firstSentence = props.person.description.split(/[.!?]/)[0]?.trim() ?? ''
  const primaryRole = firstSentence.split(' и ')[0]?.trim() ?? ''

  if (primaryRole.length > 0 && primaryRole.length <= 24) {
    return primaryRole
  }

  return 'Специалист'
})

function invite() {
  show('Приглашение можно будет отправить после подключения авторизации и мероприятий.')
}
</script>

<template>
  <article class="person-card">
    <div class="person-card__media">
      <ResourceMedia type="person" :name="person.name" :image-url="person.imageUrl" />
      <UiTag class="person-card__tag" variant="white">{{ specialty }}</UiTag>
    </div>

    <div class="person-card__content">
      <h2 class="person-card__name">{{ person.name }}</h2>
      <p class="person-card__description" :class="{ 'person-card__description--expanded': expanded }">
        {{ person.description }}
      </p>

      <div class="person-card__actions">
        <UiButton size="sm" @click="invite">Пригласить</UiButton>
        <UiButton size="sm" variant="secondary" @click="expanded = !expanded">
          {{ expanded ? 'Свернуть' : 'Подробнее' }}
        </UiButton>
      </div>
    </div>
  </article>
</template>

<style scoped>
.person-card {
  display: grid;
  grid-template-columns: 148px minmax(0, 1fr);
  gap: 18px;
  padding: 12px;
  border-radius: var(--radius-md);
  background: var(--color-surface-muted);
  transition:
    transform 200ms var(--ease-out),
    box-shadow 200ms var(--ease-out);
}

.person-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 18px 40px rgba(0, 0, 0, 0.08);
}

.person-card__media {
  position: relative;
  height: 148px;
  overflow: hidden;
  border-radius: var(--radius-sm);
}

.person-card__media :deep(.resource-media) {
  height: 100%;
}

.person-card__tag {
  position: absolute;
  bottom: 8px;
  left: 8px;
  background: rgba(255, 255, 255, 0.92);
  font-size: 0.68rem;
}

.person-card__content {
  display: flex;
  min-width: 0;
  flex-direction: column;
  padding-block: 2px;
}

.person-card__name {
  margin-bottom: 6px;
  font-size: 1.16rem;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.person-card__description {
  display: -webkit-box;
  overflow: hidden;
  margin-bottom: 12px;
  color: var(--color-muted);
  font-size: 0.82rem;
  line-height: 1.4;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
}

.person-card__description--expanded {
  display: block;
  overflow: visible;
  -webkit-line-clamp: unset;
}

.person-card__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: auto;
}

.person-card__actions :deep(.ui-button) {
  min-width: 112px;
  flex: 1;
}

@media (max-width: 1200px) {
  .person-card {
    grid-template-columns: 128px minmax(0, 1fr);
  }

  .person-card__media {
    height: 128px;
  }
}

@media (max-width: 640px) {
  .person-card {
    grid-template-columns: 104px minmax(0, 1fr);
    gap: 12px;
  }

  .person-card__media {
    height: 104px;
  }

  .person-card__name {
    font-size: 1.02rem;
  }

  .person-card__actions {
    flex-direction: column;
  }
}

@media (max-width: 440px) {
  .person-card {
    grid-template-columns: 1fr;
  }

  .person-card__media {
    height: 200px;
  }
}
</style>
