<script setup lang="ts">
import type { ResourceType } from '~~/shared/constants'
import { RESOURCE_TYPE_LABELS } from '~~/shared/constants'

const props = defineProps<{
  type: ResourceType
  name: string
  imageUrl?: string | null
}>()

const typeLabel = computed(() => RESOURCE_TYPE_LABELS[props.type])
</script>

<template>
  <div class="resource-media">
    <img v-if="imageUrl" :src="imageUrl" :alt="name" loading="lazy" decoding="async" />
    <div v-else class="resource-media__placeholder" aria-hidden="true">
      <Icon
        v-if="type === 'equipment'"
        name="material-symbols:videocam"
        class="resource-media__icon"
      />
      <Icon
        v-else-if="type === 'person'"
        name="material-symbols:person"
        class="resource-media__icon"
      />
      <Icon v-else name="material-symbols:meeting-room" class="resource-media__icon" />
      <span class="resource-media__placeholder-label">{{ typeLabel }}</span>
    </div>
  </div>
</template>

<style scoped>
.resource-media {
  position: relative;
  height: 100%;
  overflow: hidden;
  background: var(--color-sage-100);
}

.resource-media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 500ms var(--ease-out);
}

.resource-media:hover img {
  transform: scale(1.025);
}

.resource-media__placeholder {
  display: flex;
  height: 100%;
  align-items: center;
  justify-content: center;
  gap: 18px;
  background:
    radial-gradient(circle at 18% 22%, rgba(255, 255, 255, 0.2), transparent 40%),
    linear-gradient(135deg, #304c48 0%, #5d8782 52%, #a8c4c1 100%);
  color: rgba(255, 255, 255, 0.86);
}

.resource-media__icon {
  flex: 0 0 auto;
  font-size: clamp(46px, 5vw, 66px);
  line-height: 1;
  opacity: 0.85;
}

.resource-media__placeholder-label {
  font-size: 0.84rem;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
</style>
