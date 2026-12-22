<script setup lang="ts">
import type { ResourceType } from '~~/shared/constants'
import type { ResourceDto, ResourceStatusFilter } from '~~/shared/types'
import { getApiErrorMessage } from '~/utils/apiError'

useHead({
  title: 'Управление ресурсами — СБР',
})

definePageMeta({
  middleware: 'admin',
})

const { show } = useNotice()
const requestFetch = useRequestFetch()

const search = ref('')
const typeFilter = ref<ResourceType | ''>('')
const statusFilter = ref<ResourceStatusFilter>('all')
const searchQuery = computed(() => search.value.trim())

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
        ...(searchQuery.value ? { q: searchQuery.value } : {}),
      },
    }),
  { watch: [statusFilter, typeFilter, searchQuery] },
)

const resources = computed(() => data.value ?? [])
const isLoading = computed(() => loadStatus.value === 'pending' || loadStatus.value === 'idle')
const loadErrorMessage = computed(() =>
  error.value ? getApiErrorMessage(error.value, 'Не удалось загрузить ресурсы.') : null,
)
const hasFilters = computed(() =>
  Boolean(searchQuery.value || typeFilter.value || statusFilter.value !== 'all'),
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

    <AdminResourceFilters
      v-model:search="search"
      v-model:type="typeFilter"
      v-model:status="statusFilter"
    />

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
        <AdminResourceCard
          :resource="resource"
          :restoring="restoringId === resource.id"
          @edit="openEdit"
          @delete="openDeleteDialog"
          @restore="restoreResource"
        />
      </li>
    </ul>

    <AdminResourceForm
      v-model:open="formOpen"
      :resource="editingResource"
      @saved="handleSaved"
    />

    <AdminResourceDeleteDialog
      :open="deleteTarget !== null"
      :resource="deleteTarget"
      :deleting="deleting"
      :error="deleteError"
      @update:open="handleDeleteOpen"
      @confirm="confirmDelete"
    />
  </AppContent>
</template>

<style scoped>
.admin-resources__lead {
  max-width: 760px;
  color: var(--color-muted);
  font-size: 0.92rem;
  line-height: 1.5;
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
</style>
