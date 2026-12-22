<script setup lang="ts">
import {
  RESOURCE_TYPE_LABELS,
  RESOURCE_TYPES,
  type ResourceType,
} from '~~/shared/constants'
import type { ResourceDto } from '~~/shared/types'
import { getApiErrorMessage } from '~/utils/apiError'

useHead({
  title: 'Управление ресурсами — СБР',
})

definePageMeta({
  middleware: 'admin',
})

type StatusFilter = 'active' | 'inactive' | 'all'

const { show } = useNotice()
const requestFetch = useRequestFetch()

const search = ref('')
const debouncedSearch = ref('')
const typeFilter = ref<ResourceType | ''>('')
const statusFilter = ref<StatusFilter>('all')

let searchTimer: ReturnType<typeof setTimeout> | undefined

watch(search, (value) => {
  if (searchTimer) {
    clearTimeout(searchTimer)
  }

  searchTimer = setTimeout(() => {
    debouncedSearch.value = value.trim()
  }, 250)
})

onBeforeUnmount(() => {
  if (searchTimer) {
    clearTimeout(searchTimer)
  }
})

const {
  data,
  status: loadStatus,
  error,
  refresh,
} = await useAsyncData(
  'admin-resources',
  () =>
    requestFetch<ResourceDto[]>('/api/resources', {
      query: {
        status: statusFilter.value,
        sort: 'created',
        ...(typeFilter.value ? { type: typeFilter.value } : {}),
        ...(debouncedSearch.value ? { q: debouncedSearch.value } : {}),
      },
    }),
  { watch: [statusFilter, typeFilter, debouncedSearch] },
)

const resources = computed(() => data.value ?? [])
const isLoading = computed(() => loadStatus.value === 'pending' || loadStatus.value === 'idle')
const loadErrorMessage = computed(() =>
  error.value ? getApiErrorMessage(error.value, 'Не удалось загрузить ресурсы.') : null,
)
const hasFilters = computed(() =>
  Boolean(debouncedSearch.value || typeFilter.value || statusFilter.value !== 'all'),
)
const emptyTitle = computed(() =>
  hasFilters.value ? 'Ресурсы не найдены' : 'Ресурсов пока нет',
)
const emptyText = computed(() =>
  hasFilters.value
    ? 'Попробуйте изменить фильтры или поисковый запрос.'
    : 'Добавьте первый ресурс, чтобы он появился в каталоге и стал доступен для бронирования.',
)

const formOpen = ref(false)
const editingResource = ref<ResourceDto | null>(null)

const deleteTarget = ref<ResourceDto | null>(null)
const deleting = ref(false)
const deleteError = ref('')
const restoringId = ref<string | null>(null)

function openCreate() {
  editingResource.value = null
  formOpen.value = true
}

function openEdit(resource: ResourceDto) {
  editingResource.value = resource
  formOpen.value = true
}

async function handleSaved(resource: ResourceDto) {
  const wasEditing = Boolean(editingResource.value)
  await refresh()
  show(
    wasEditing
      ? `Ресурс «${resource.name}» обновлён.`
      : `Ресурс «${resource.name}» создан и добавлен в каталог.`,
  )
}

function resetFilters() {
  search.value = ''
  debouncedSearch.value = ''
  typeFilter.value = ''
  statusFilter.value = 'all'
}

function openDeleteDialog(resource: ResourceDto) {
  deleteError.value = ''
  deleteTarget.value = resource
}

function closeDeleteDialog() {
  if (deleting.value) {
    return
  }

  deleteError.value = ''
  deleteTarget.value = null
}

function handleDeleteOpen(value: boolean) {
  if (!value) {
    closeDeleteDialog()
  }
}

async function confirmDelete() {
  const target = deleteTarget.value

  if (!target || deleting.value) {
    return
  }

  deleting.value = true
  deleteError.value = ''

  try {
    const removed = await $fetch<ResourceDto>(`/api/resources/${target.id}`, {
      method: 'DELETE',
    })
    deleteTarget.value = null
    await refresh()
    show(`Ресурс «${removed.name}» удалён из каталога. История бронирований сохранена.`)
  } catch (error) {
    deleteError.value = getApiErrorMessage(
      error,
      'Не удалось удалить ресурс. Попробуйте ещё раз.',
    )
  } finally {
    deleting.value = false
  }
}

async function restoreResource(resource: ResourceDto) {
  if (restoringId.value) {
    return
  }

  restoringId.value = resource.id

  try {
    const restored = await $fetch<ResourceDto>(`/api/resources/${resource.id}`, {
      method: 'PATCH',
      body: { isActive: true },
    })
    await refresh()
    show(`Ресурс «${restored.name}» восстановлен и снова доступен в каталоге.`)
  } catch (error) {
    show(getApiErrorMessage(error, 'Не удалось восстановить ресурс. Попробуйте ещё раз.'))
  } finally {
    restoringId.value = null
  }
}
</script>

<template>
  <AppContent>
    <div class="section-heading">
      <div>
        <p class="eyebrow">Администрирование</p>
        <h1 class="section-heading__title">Управление ресурсами</h1>
      </div>
      <UiButton @click="openCreate">Добавить ресурс</UiButton>
    </div>

    <p class="admin-resources__lead">
      Добавляйте и редактируйте пространства, аппаратуру и специалистов, назначайте ответственных
      и скрывайте ресурсы из каталога. Удалённые ресурсы сохраняются в архиве и доступны для
      восстановления.
    </p>

    <div class="admin-resources__filters-wrap">
      <div class="admin-resources__filters surface">
        <label class="admin-resources__search">
          <span class="visually-hidden">Поиск ресурсов</span>
          <Icon name="material-symbols:search" />
          <input
            v-model="search"
            type="search"
            placeholder="Поиск по названию или описанию"
            autocomplete="off"
          />
        </label>

        <label class="admin-resources__select">
          <span class="visually-hidden">Тип ресурса</span>
          <select v-model="typeFilter">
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

        <label class="admin-resources__select">
          <span class="visually-hidden">Статус ресурса</span>
          <select v-model="statusFilter">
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

    <div class="admin-resources__meta">
      <span>Найдено: {{ resources.length }}</span>
      <button v-if="hasFilters" type="button" class="admin-resources__reset" @click="resetFilters">
        Сбросить фильтры
      </button>
    </div>

    <div v-if="isLoading" class="admin-resources__state surface" aria-busy="true">
      Загружаем ресурсы…
    </div>

    <div v-else-if="loadErrorMessage" class="admin-resources__state surface">
      <p>{{ loadErrorMessage }}</p>
      <UiButton size="sm" variant="outline" @click="refresh()">Повторить</UiButton>
    </div>

    <div v-else-if="resources.length === 0" class="admin-resources__state surface">
      <h2>{{ emptyTitle }}</h2>
      <p>{{ emptyText }}</p>
      <UiButton v-if="hasFilters" size="sm" variant="outline" @click="resetFilters">
        Сбросить фильтры
      </UiButton>
      <UiButton v-else size="sm" @click="openCreate">Добавить ресурс</UiButton>
    </div>

    <ul v-else class="admin-resources__list">
      <li v-for="resource in resources" :key="resource.id">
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
                <UiButton size="sm" variant="secondary" @click="openEdit(resource)">
                  Редактировать
                </UiButton>
                <UiButton
                  v-if="resource.isActive"
                  size="sm"
                  variant="outline"
                  @click="openDeleteDialog(resource)"
                >
                  Удалить
                </UiButton>
                <UiButton
                  v-else
                  size="sm"
                  variant="outline"
                  :disabled="restoringId === resource.id"
                  @click="restoreResource(resource)"
                >
                  {{ restoringId === resource.id ? 'Восстанавливаем…' : 'Восстановить' }}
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
      </li>
    </ul>

    <AdminResourceForm
      v-model:open="formOpen"
      :resource="editingResource"
      @saved="handleSaved"
    />

    <AppDialog
      :open="deleteTarget !== null"
      title="Удалить ресурс?"
      eyebrow="Подтверждение"
      @update:open="handleDeleteOpen"
    >
      <div class="admin-resources__confirm">
        <p>
          Ресурс «{{ deleteTarget?.name }}» будет скрыт из каталога и станет недоступен для новых
          бронирований. История бронирований и мероприятия сохранятся — ресурс можно будет
          восстановить из архива.
        </p>

        <p v-if="deleteError" class="form-error" role="alert">{{ deleteError }}</p>

        <div class="admin-resources__confirm-actions">
          <UiButton variant="danger" :disabled="deleting" @click="confirmDelete">
            {{ deleting ? 'Удаляем…' : 'Удалить' }}
          </UiButton>
          <UiButton variant="secondary" :disabled="deleting" @click="closeDeleteDialog">
            Отмена
          </UiButton>
        </div>
      </div>
    </AppDialog>
  </AppContent>
</template>

<style scoped>
.admin-resources__lead {
  max-width: 760px;
  color: var(--color-muted);
  font-size: 0.92rem;
  line-height: 1.5;
}

.admin-resources__filters-wrap {
  container-type: inline-size;
}

.admin-resources__filters {
  display: grid;
  grid-template-columns: minmax(220px, 1fr) 220px 200px;
  gap: 12px;
  align-items: center;
  padding: 14px;
}

@container (max-width: 700px) {
  .admin-resources__filters {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .admin-resources__search {
    grid-column: 1 / -1;
  }
}

@container (max-width: 440px) {
  .admin-resources__filters {
    grid-template-columns: minmax(0, 1fr);
  }
}

.admin-resources__search {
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

.admin-resources__search:focus-within {
  border-color: var(--color-primary-soft);
}

.admin-resources__search svg {
  width: 19px;
  height: 19px;
  flex: 0 0 auto;
}

.admin-resources__search input {
  width: 100%;
  border: 0;
  outline: none;
  background: transparent;
  font-size: 0.88rem;
}

.admin-resources__search input::placeholder {
  color: var(--color-subtle);
}

.admin-resources__select {
  position: relative;
  display: flex;
  min-height: 44px;
  align-items: center;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-white);
}

.admin-resources__select select {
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

.admin-resources__select svg {
  position: absolute;
  right: 14px;
  width: 11px;
  height: 7px;
  color: var(--color-muted);
  pointer-events: none;
}

.admin-resources__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  color: var(--color-muted);
  font-size: 0.8rem;
}

.admin-resources__reset {
  border: 0;
  background: transparent;
  color: var(--color-primary);
  font-size: 0.8rem;
  font-weight: 600;
}

.admin-resources__reset:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.admin-resources__state {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
  padding: clamp(22px, 3vw, 32px);
  color: var(--color-muted);
  font-size: 0.9rem;
}

.admin-resources__state h2 {
  color: var(--color-ink);
  font-size: 1.15rem;
}

.admin-resources__state p {
  max-width: 560px;
  line-height: 1.5;
}

.admin-resources__list {
  display: grid;
  gap: 16px;
}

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

.admin-resources__confirm {
  display: grid;
  gap: 16px;
}

.admin-resources__confirm p {
  color: var(--color-muted);
  font-size: 0.9rem;
  line-height: 1.5;
}

.admin-resources__confirm-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 10px;
}

.admin-resources__confirm-actions :deep(.ui-button) {
  min-width: 130px;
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

  .admin-resources__confirm-actions :deep(.ui-button) {
    flex: 1;
    min-width: 0;
  }
}
</style>
