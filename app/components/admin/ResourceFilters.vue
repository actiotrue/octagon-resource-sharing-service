<script setup lang="ts">
import {
  RESOURCE_TYPE_LABELS,
  RESOURCE_TYPES,
  type ResourceType,
} from '~~/shared/constants'
import type { ResourceStatusFilter } from '~~/shared/types'

const search = defineModel<string>('search', { required: true })
const type = defineModel<ResourceType | ''>('type', { required: true })
const status = defineModel<ResourceStatusFilter>('status', { required: true })
</script>

<template>
  <div class="resource-filters-wrap">
    <div class="resource-filters surface">
      <label class="resource-filters__search">
        <span class="visually-hidden">Поиск ресурсов</span>
        <Icon name="material-symbols:search" />
        <input
          v-model="search"
          type="search"
          maxlength="120"
          placeholder="Поиск по названию или описанию"
          autocomplete="off"
        />
      </label>

      <label class="resource-filters__select">
        <span class="visually-hidden">Тип ресурса</span>
        <select v-model="type">
          <option value="">Все типы</option>
          <option v-for="item in RESOURCE_TYPES" :key="item" :value="item">
            {{ RESOURCE_TYPE_LABELS[item] }}
          </option>
        </select>
        <svg viewBox="0 0 12 8" fill="none" aria-hidden="true">
          <path
            d="M1 1.5L6 6.5L11 1.5"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </label>

      <label class="resource-filters__select">
        <span class="visually-hidden">Статус ресурса</span>
        <select v-model="status">
          <option value="all">Все статусы</option>
          <option value="active">Активные</option>
          <option value="inactive">В архиве</option>
        </select>
        <svg viewBox="0 0 12 8" fill="none" aria-hidden="true">
          <path
            d="M1 1.5L6 6.5L11 1.5"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </label>
    </div>
  </div>
</template>

<style scoped>
.resource-filters-wrap {
  container-type: inline-size;
}

.resource-filters {
  display: grid;
  grid-template-columns: minmax(220px, 1fr) 220px 200px;
  gap: 12px;
  align-items: center;
  padding: 14px;
}

@container (max-width: 700px) {
  .resource-filters {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .resource-filters__search {
    grid-column: 1 / -1;
  }
}

@container (max-width: 440px) {
  .resource-filters {
    grid-template-columns: minmax(0, 1fr);
  }
}

.resource-filters__search {
  display: flex;
  min-height: 44px;
  align-items: center;
  gap: 10px;
  padding: 0 14px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-white);
  color: var(--color-muted);
  transition: border-color 160ms var(--ease-out);
}

.resource-filters__search:focus-within {
  border-color: var(--color-primary-soft);
}

.resource-filters__search svg {
  width: 19px;
  height: 19px;
  flex: 0 0 auto;
}

.resource-filters__search input {
  width: 100%;
  border: 0;
  outline: none;
  background: transparent;
  font-size: 0.88rem;
}

.resource-filters__search input::placeholder {
  color: var(--color-subtle);
}

.resource-filters__select {
  position: relative;
  display: flex;
  min-height: 44px;
  align-items: center;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-white);
}

.resource-filters__select select {
  width: 100%;
  height: 44px;
  padding: 0 38px 0 14px;
  border: 0;
  outline: none;
  border-radius: inherit;
  background: transparent;
  font-size: 0.84rem;
  appearance: none;
  cursor: pointer;
}

.resource-filters__select svg {
  position: absolute;
  right: 14px;
  width: 11px;
  height: 7px;
  color: var(--color-muted);
  pointer-events: none;
}
</style>
