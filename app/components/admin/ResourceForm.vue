<script setup lang="ts">
import { RESOURCE_TYPE_LABELS, RESOURCE_TYPES, type ResourceType } from '~~/shared/constants'
import type { ResourceDto, UserSummary } from '~~/shared/types'
import { getApiErrorMessage } from '~/utils/apiError'

const props = withDefaults(
  defineProps<{
    open: boolean
    resource?: ResourceDto | null
    defaultType?: ResourceType
  }>(),
  {
    resource: null,
    defaultType: 'space',
  },
)

const emit = defineEmits<{
  'update:open': [value: boolean]
  saved: [payload: ResourceDto]
}>()

const type = ref<ResourceType>('space')
const name = ref('')
const description = ref('')
const imageUrl = ref('')
const location = ref('')
const capacity = ref('')
const responsibles = ref<UserSummary[]>([])
const errorMessage = ref('')
const submitting = ref(false)
const imageFailed = ref(false)

const isEdit = computed(() => Boolean(props.resource))
const dialogTitle = computed(() => (isEdit.value ? 'Редактирование ресурса' : 'Новый ресурс'))
const previewUrl = computed(() => imageUrl.value.trim())
const submitLabel = computed(() => {
  if (submitting.value) {
    return isEdit.value ? 'Сохраняем…' : 'Создаём…'
  }

  return isEdit.value ? 'Сохранить изменения' : 'Создать ресурс'
})

watch(previewUrl, () => {
  imageFailed.value = false
})

function resetForm() {
  const resource = props.resource

  type.value = resource?.type ?? props.defaultType
  name.value = resource?.name ?? ''
  description.value = resource?.description ?? ''
  imageUrl.value = resource?.imageUrl ?? ''
  location.value = resource?.location ?? ''
  capacity.value = resource?.capacity != null ? String(resource.capacity) : ''
  responsibles.value = resource?.responsibles ? [...resource.responsibles] : []
  errorMessage.value = ''
  submitting.value = false
  imageFailed.value = false
}

watch(
  () => props.open,
  (open) => {
    if (open) {
      resetForm()
    }
  },
)

function close() {
  if (submitting.value) {
    return
  }

  emit('update:open', false)
}

function validateForm(): string | null {
  if (!name.value.trim()) {
    return 'Укажите название ресурса.'
  }

  if (name.value.trim().length > 160) {
    return 'Название ресурса слишком длинное.'
  }

  const image = imageUrl.value.trim()

  if (image && !image.startsWith('/') && !/^https?:\/\//i.test(image)) {
    return 'Укажите URL изображения (http:// или https://) или путь, начинающийся с /.'
  }

  const capacityText = capacity.value.trim()

  if (capacityText) {
    const parsedCapacity = Number(capacityText)

    if (!Number.isInteger(parsedCapacity) || parsedCapacity <= 0) {
      return 'Вместимость должна быть целым положительным числом.'
    }
  }

  return null
}

async function submit() {
  if (submitting.value) {
    return
  }

  errorMessage.value = ''

  const validationError = validateForm()

  if (validationError) {
    errorMessage.value = validationError
    return
  }

  const capacityText = capacity.value.trim()
  const payload = {
    type: type.value,
    name: name.value.trim(),
    description: description.value.trim(),
    imageUrl: imageUrl.value.trim() || null,
    location: location.value.trim() || null,
    capacity: capacityText ? Number(capacityText) : null,
    responsibleIds: responsibles.value.map((user) => user.id),
  }

  submitting.value = true

  try {
    const saved = props.resource
      ? await $fetch<ResourceDto>(`/api/resources/${props.resource.id}`, {
          method: 'PATCH',
          body: payload,
        })
      : await $fetch<ResourceDto>('/api/resources', {
          method: 'POST',
          body: payload,
        })

    emit('update:open', false)
    emit('saved', saved)
  } catch (error) {
    errorMessage.value = getApiErrorMessage(
      error,
      props.resource
        ? 'Не удалось сохранить изменения. Попробуйте ещё раз.'
        : 'Не удалось создать ресурс. Попробуйте ещё раз.',
    )
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <AppDialog
    :open="open"
    :title="dialogTitle"
    eyebrow="Ресурс"
    size="lg"
    @update:open="emit('update:open', $event)"
  >
    <form class="resource-form" @submit.prevent="submit">
      <div class="form-row">
        <label class="form-field">
          <span class="form-label">Тип ресурса</span>
          <select v-model="type" class="form-input" name="type" required>
            <option v-for="item in RESOURCE_TYPES" :key="item" :value="item">
              {{ RESOURCE_TYPE_LABELS[item] }}
            </option>
          </select>
        </label>

        <label class="form-field">
          <span class="form-label">Название</span>
          <input
            v-model="name"
            class="form-input"
            type="text"
            name="name"
            maxlength="160"
            placeholder="Например, Переговорная «Орбита»"
            required
          />
        </label>
      </div>

      <label class="form-field">
        <span class="form-label">Описание</span>
        <textarea
          v-model="description"
          class="form-input resource-form__textarea"
          name="description"
          rows="4"
          maxlength="2000"
          placeholder="Кратко опишите ресурс и условия его использования"
        />
      </label>

      <div class="resource-form__media-row">
        <label class="form-field">
          <span class="form-label">Изображение (URL или путь)</span>
          <input
            v-model="imageUrl"
            class="form-input"
            type="text"
            name="imageUrl"
            maxlength="500"
            placeholder="https://… или /images/space.jpg"
          />
          <span class="form-hint">
            Можно указать ссылку на изображение или путь к локальному файлу. Пустое поле —
            плейсхолдер по типу ресурса.
          </span>
        </label>

        <div class="resource-form__preview" aria-label="Превью изображения ресурса">
          <img
            v-if="previewUrl && !imageFailed"
            :src="previewUrl"
            alt="Превью изображения ресурса"
            @error="imageFailed = true"
          />
          <ResourceMedia v-else :type="type" :name="name.trim() || 'Ресурс'" :image-url="null" />
        </div>
      </div>

      <div class="form-row">
        <label class="form-field">
          <span class="form-label">Локация</span>
          <input
            v-model="location"
            class="form-input"
            type="text"
            name="location"
            maxlength="200"
            placeholder="Например, Корпус А, 2 этаж"
          />
        </label>

        <label class="form-field">
          <span class="form-label">Вместимость, чел.</span>
          <input
            v-model="capacity"
            class="form-input"
            type="number"
            name="capacity"
            min="1"
            step="1"
            placeholder="Необязательно"
          />
        </label>
      </div>

      <UserPicker
        v-model="responsibles"
        label="Ответственные за ресурс"
        :include-self="true"
        hint="Выберите одного или нескольких сотрудников, отвечающих за ресурс. Администратор может назначить ответственным и себя."
      />

      <p v-if="errorMessage" class="form-error" role="alert">{{ errorMessage }}</p>

      <div class="resource-form__actions">
        <UiButton type="submit" :disabled="submitting">{{ submitLabel }}</UiButton>
        <UiButton variant="secondary" :disabled="submitting" @click="close">Отмена</UiButton>
      </div>
    </form>
  </AppDialog>
</template>

<style scoped>
.resource-form {
  display: grid;
  gap: 16px;
}

.resource-form__textarea {
  min-height: 96px;
  resize: vertical;
}

.resource-form__media-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 148px;
  gap: 14px;
  align-items: start;
}

.resource-form__preview {
  height: 112px;
  overflow: hidden;
  border-radius: var(--radius-sm);
  background: var(--color-sage-100);
}

.resource-form__preview img,
.resource-form__preview :deep(.resource-media) {
  width: 100%;
  height: 100%;
}

.resource-form__preview img {
  object-fit: cover;
}

.resource-form__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 4px;
}

.resource-form__actions :deep(.ui-button) {
  min-width: 150px;
}

@media (max-width: 640px) {
  .resource-form__media-row {
    grid-template-columns: 1fr;
  }

  .resource-form__preview {
    height: 140px;
  }
}

@media (max-width: 560px) {
  .resource-form__actions :deep(.ui-button) {
    flex: 1;
    min-width: 0;
  }
}
</style>
