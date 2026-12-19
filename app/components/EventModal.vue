<script setup lang="ts">
import type { EventDto, UserSummary } from '~~/shared/types'
import { getApiErrorMessage } from '~/utils/apiError'

const props = defineProps<{
  open: boolean
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  created: [payload: EventDto]
}>()

const title = ref('')
const comment = ref('')
const participants = ref<UserSummary[]>([])
const responsibles = ref<UserSummary[]>([])
const errorMessage = ref('')
const submitting = ref(false)

const participantIds = computed(() => participants.value.map((user) => user.id))
const responsibleIds = computed(() => responsibles.value.map((user) => user.id))

function resetForm() {
  title.value = ''
  comment.value = ''
  participants.value = []
  responsibles.value = []
  errorMessage.value = ''
  submitting.value = false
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

async function submit() {
  if (submitting.value) {
    return
  }

  errorMessage.value = ''

  if (!title.value.trim()) {
    errorMessage.value = 'Укажите название мероприятия.'
    return
  }

  const responsibleUserIds = new Set(responsibles.value.map((user) => user.id))

  submitting.value = true

  try {
    const created = await $fetch<EventDto>('/api/events', {
      method: 'POST',
      body: {
        title: title.value.trim(),
        comment: comment.value.trim() || null,
        participantIds: participants.value
          .map((user) => user.id)
          .filter((id) => !responsibleUserIds.has(id)),
        responsibleIds: [...responsibleUserIds],
      },
    })

    emit('update:open', false)
    emit('created', created)
  } catch (error) {
    errorMessage.value = getApiErrorMessage(
      error,
      'Не удалось создать мероприятие. Попробуйте ещё раз.',
    )
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <AppDialog
    :open="open"
    title="Новое мероприятие"
    eyebrow="Мероприятие"
    size="lg"
    @update:open="emit('update:open', $event)"
  >
    <form class="event-form" @submit.prevent="submit">
      <label class="form-field">
        <span class="form-label">Название</span>
        <input
          v-model="title"
          class="form-input"
          type="text"
          name="title"
          maxlength="200"
          placeholder="Например, съёмка для корпоративного календаря"
          required
        />
      </label>

      <div class="event-form__column">
        <UserPicker
          v-model="participants"
          label="Участники"
          :exclude-ids="responsibleIds"
          hint="Участники получат приглашение и смогут видеть мероприятие."
        />
      </div>

      <div class="event-form__column">
        <UserPicker
          v-model="responsibles"
          label="Ответственные"
          :exclude-ids="participantIds"
          hint="Ответственные смогут добавлять и убирать ресурсы, а также отменить мероприятие после принятия приглашения."
        />
      </div>

      <label class="form-field">
        <span class="form-label">Комментарий</span>
        <textarea
          v-model="comment"
          class="form-input event-form__textarea"
          name="comment"
          rows="3"
          maxlength="2000"
          placeholder="Детали мероприятия, пожелания по подготовке"
        />
      </label>

      <p v-if="errorMessage" class="form-error" role="alert">{{ errorMessage }}</p>

      <div class="event-form__actions">
        <UiButton type="submit" :disabled="submitting">
          {{ submitting ? 'Создаём…' : 'Создать мероприятие' }}
        </UiButton>
        <UiButton variant="secondary" :disabled="submitting" @click="close">Отмена</UiButton>
      </div>
    </form>
  </AppDialog>
</template>

<style scoped>
.event-form {
  display: grid;
  gap: 16px;
}

.event-form__column {
  display: grid;
  gap: 8px;
}

.event-form__textarea {
  min-height: 86px;
  resize: vertical;
}

.event-form__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  justify-content: flex-end;
  margin-top: 4px;
}

.event-form__actions :deep(.ui-button) {
  min-width: 150px;
}

@media (max-width: 560px) {
  .event-form__actions :deep(.ui-button) {
    flex: 1;
    min-width: 0;
  }
}
</style>
