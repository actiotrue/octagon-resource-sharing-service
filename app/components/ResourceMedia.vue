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
      <svg v-if="type === 'equipment'" class="resource-media__icon" viewBox="0 0 64 64" fill="none">
        <path d="M12 21h12l4-7h12l4 7h8v31H12V21Z" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" />
        <circle cx="34" cy="35" r="9.5" stroke="currentColor" stroke-width="2.4" />
        <path d="M15 50h34" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
      </svg>
      <svg v-else-if="type === 'person'" class="resource-media__icon" viewBox="0 0 64 64" fill="none">
        <circle cx="32" cy="22" r="9" stroke="currentColor" stroke-width="2.4" />
        <path d="M14 54c2.2-12 9.3-18 18-18s15.8 6 18 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
      </svg>
      <svg v-else class="resource-media__icon" viewBox="0 0 64 64" fill="none">
        <path d="M8 54V15l24-8v47M32 54h24V27L32 19" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" />
        <path d="M14 24h4M14 32h4M14 40h4M14 48h4M44 35h4M44 43h4" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
      </svg>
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
  width: clamp(46px, 5vw, 66px);
  height: clamp(46px, 5vw, 66px);
  opacity: 0.85;
}

.resource-media__placeholder-label {
  font-size: 0.84rem;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
</style>
