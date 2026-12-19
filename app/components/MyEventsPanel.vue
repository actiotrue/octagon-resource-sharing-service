<script setup lang="ts">
import { EVENT_STATUS_LABELS, RESOURCE_TYPE_SINGULAR_LABELS } from '~~/shared/constants'
import type {
  EventDto,
  MyEventBookingDto,
  MyEventDto,
  MyEventRole,
} from '~~/shared/types'
import { getApiErrorMessage } from '~/utils/apiError'
import { formatFullDate } from '~/utils/date'

const ROLE_LABELS: Record<MyEventRole, string> = {
  organizer: 'Организатор',
  responsible: 'Ответственный',
  participant: 'Участник',
}

const { user } = useAuth()
const {
  active,
  cancelled,
  status,
  error: loadError,
  refresh,
  cancelEvent,
  removeBooking,
} = await useEvents()
const { show } = useNotice()

const creatingOpen = ref(false)

const cancelEventTarget = ref<MyEventDto | null>(null)
const cancellingEvent = ref(false)
const cancelEventError = ref('')

const removeBookingTarget = ref<{ event: MyEventDto; booking: MyEventBookingDto } | null>(null)
const removingBooking = ref(false)
const removeBookingError = ref('')

const isLoading = computed(() => status.value === 'pending' || status.value === 'idle')
const loadErrorMessage = computed(() =>
  loadError.value
    ? getApiErrorMessage(loadError.value, 'Не удалось загрузить мероприятия.')
    : null,
)

function handleWindowFocus() {
  void refresh()
}

onMounted(() => {
  window.addEventListener('focus', handleWindowFocus)
})

onBeforeUnmount(() => {
  window.removeEventListener('focus', handleWindowFocus)
})

const groups = computed(() => [
  {
    key: 'active',
    title: 'Активные',
    items: active.value,
    empty: 'Мероприятий пока нет. Создайте первое мероприятие, затем добавьте к нему ресурсы.',
  },
  {
    key: 'cancelled',
    title: 'Отменённые',
    items: cancelled.value,
    empty: 'Отменённых мероприятий нет.',
  },
])

function formatTimeRange(item: Pick<MyEventBookingDto, 'startHour' | 'endHour'>): string {
  const from = String(item.startHour).padStart(2, '0')
  const to = String(item.endHour).padStart(2, '0')

  return `${from}:00–${to}:00`
}

async function handleCreated(event: EventDto) {
  show(`Мероприятие «${event.title}» создано. Приглашения отправлены.`)
  await refresh()
}

function openCancelEventDialog(item: MyEventDto) {
  cancelEventError.value = ''
  cancelEventTarget.value = item
}

function closeCancelEventDialog() {
  if (cancellingEvent.value) {
    return
  }

  cancelEventError.value = ''
  cancelEventTarget.value = null
}

function handleCancelEventOpen(value: boolean) {
  if (!value) {
    closeCancelEventDialog()
  }
}

async function confirmCancelEvent() {
  const target = cancelEventTarget.value

  if (!target || cancellingEvent.value) {
    return
  }

  cancellingEvent.value = true
  cancelEventError.value = ''

  try {
    await cancelEvent(target.id)
    cancelEventTarget.value = null
    show(`Мероприятие «${target.title}» отменено.`)
  } catch (error) {
    cancelEventError.value = getApiErrorMessage(
      error,
      'Не удалось отменить мероприятие. Попробуйте ещё раз.',
    )
  } finally {
    cancellingEvent.value = false
  }
}

function openRemoveBookingDialog(event: MyEventDto, booking: MyEventBookingDto) {
  removeBookingError.value = ''
  removeBookingTarget.value = { event, booking }
}

function closeRemoveBookingDialog() {
  if (removingBooking.value) {
    return
  }

  removeBookingError.value = ''
  removeBookingTarget.value = null
}

function handleRemoveBookingOpen(value: boolean) {
  if (!value) {
    closeRemoveBookingDialog()
  }
}

async function confirmRemoveBooking() {
  const target = removeBookingTarget.value

  if (!target || removingBooking.value) {
    return
  }

  removingBooking.value = true
  removeBookingError.value = ''

  try {
    await removeBooking(target.booking.id)
    removeBookingTarget.value = null
    show(`Ресурс «${target.booking.resourceName}» убран из мероприятия «${target.event.title}».`)
  } catch (error) {
    removeBookingError.value = getApiErrorMessage(
      error,
      'Не удалось убрать ресурс. Попробуйте ещё раз.',
    )
  } finally {
    removingBooking.value = false
  }
}
</script>

<template>
  <section class="my-events surface" aria-labelledby="my-events-title">
    <div class="my-events__header">
      <div>
        <p class="eyebrow">Расписание</p>
        <h2 id="my-events-title" class="my-events__title">Мои мероприятия</h2>
        <p class="my-events__lead">
          Создавайте мероприятия и добавляйте к ним пространства, аппаратуру и специалистов.
        </p>
      </div>

      <UiButton size="sm" @click="creatingOpen = true">Создать мероприятие</UiButton>
    </div>

    <p v-if="isLoading" class="my-events__state" aria-busy="true">
      Загружаем мероприятия…
    </p>

    <div v-else-if="loadErrorMessage" class="my-events__state my-events__state--error">
      <p>{{ loadErrorMessage }}</p>
      <UiButton size="sm" variant="outline" @click="refresh()">Повторить</UiButton>
    </div>

    <template v-else>
      <div
        v-for="group in groups"
        v-show="group.key === 'active' || group.items.length > 0"
        :key="group.key"
        class="my-events__group"
      >
        <h3 class="my-events__group-title">
          {{ group.title }}
          <span class="my-events__count">{{ group.items.length }}</span>
        </h3>

        <p v-if="group.items.length === 0" class="my-events__empty">{{ group.empty }}</p>

        <ul v-else class="my-events__list">
          <li v-for="item in group.items" :key="item.id">
            <article
              class="event-card"
              :class="{ 'event-card--cancelled': item.status === 'cancelled' }"
            >
              <header class="event-card__head">
                <div class="event-card__heading">
                  <h4 class="event-card__title">{{ item.title }}</h4>
                  <div class="event-card__tags">
                    <UiTag :variant="item.role === 'organizer' ? 'primary' : 'sage'">
                      {{ ROLE_LABELS[item.role] }}
                    </UiTag>
                    <UiTag v-if="item.status === 'cancelled'" variant="danger">
                      {{ EVENT_STATUS_LABELS.cancelled }}
                    </UiTag>
                    <UiTag v-if="item.organizerId !== user?.id" variant="outline">
                      Организатор: {{ item.organizerName }}
                    </UiTag>
                  </div>
                </div>

                <div v-if="item.canCancel" class="event-card__actions">
                  <UiButton size="sm" variant="outline" @click="openCancelEventDialog(item)">
                    Отменить мероприятие
                  </UiButton>
                </div>
              </header>

              <p v-if="item.comment" class="event-card__comment">{{ item.comment }}</p>

              <p v-if="item.bookings.length === 0" class="event-card__empty">
                Ресурсы ещё не добавлены. Откройте нужный раздел с ресурсами, выберите дату и
                свободные часы, затем нажмите «Забронировать» и выберите это мероприятие.
              </p>

              <ul v-else class="booking-list">
                <li
                  v-for="booking in item.bookings"
                  :key="booking.id"
                  class="event-booking"
                  :class="{ 'event-booking--cancelled': booking.status === 'cancelled' }"
                >
                  <div class="event-booking__body">
                    <div class="event-booking__head">
                      <strong class="event-booking__resource">{{ booking.resourceName }}</strong>
                      <UiTag variant="muted">
                        {{ RESOURCE_TYPE_SINGULAR_LABELS[booking.resourceType] }}
                      </UiTag>
                      <UiTag v-if="booking.status === 'cancelled'" variant="danger">
                        Отменено
                      </UiTag>
                    </div>

                    <div class="event-booking__meta">
                      <UiTag variant="muted">{{ formatFullDate(booking.date) }}</UiTag>
                      <UiTag variant="muted">{{ formatTimeRange(booking) }}</UiTag>
                      <UiTag v-if="booking.resourceLocation" variant="outline">
                        {{ booking.resourceLocation }}
                      </UiTag>
                    </div>

                    <p v-if="booking.comment" class="event-booking__comment">
                      {{ booking.comment }}
                    </p>
                  </div>

                  <div v-if="booking.status === 'confirmed'" class="event-booking__actions">
                    <UiButton :href="booking.calendarUrl" size="sm" variant="secondary">
                      Скачать .ics
                    </UiButton>
                    <UiButton
                      :href="booking.googleCalendarUrl"
                      size="sm"
                      variant="secondary"
                      target="_blank"
                    >
                      Google Календарь
                    </UiButton>
                    <UiButton
                      v-if="booking.canRemove"
                      size="sm"
                      variant="outline"
                      :disabled="removingBooking"
                      @click="openRemoveBookingDialog(item, booking)"
                    >
                      Убрать
                    </UiButton>
                  </div>
                </li>
              </ul>
            </article>
          </li>
        </ul>
      </div>
    </template>
  </section>

  <EventModal v-model:open="creatingOpen" @created="handleCreated" />

  <AppDialog
    :open="cancelEventTarget !== null"
    title="Отменить мероприятие?"
    eyebrow="Подтверждение"
    @update:open="handleCancelEventOpen"
  >
    <div v-if="cancelEventTarget" class="confirm-dialog">
      <p class="confirm-dialog__text">
        Мероприятие «{{ cancelEventTarget.title }}» будет отменено. Будущие брони
        освободят слоты, а участники и ответственные получат уведомление. Прошедшие брони
        останутся в истории.
      </p>

      <p v-if="cancelEventError" class="form-error" role="alert">{{ cancelEventError }}</p>

      <div class="confirm-dialog__actions">
        <UiButton
          variant="secondary"
          :disabled="cancellingEvent"
          @click="closeCancelEventDialog"
        >
          Оставить
        </UiButton>
        <UiButton variant="danger" :disabled="cancellingEvent" @click="confirmCancelEvent">
          {{ cancellingEvent ? 'Отменяем…' : 'Отменить мероприятие' }}
        </UiButton>
      </div>
    </div>
  </AppDialog>

  <AppDialog
    :open="removeBookingTarget !== null"
    title="Убрать ресурс?"
    eyebrow="Подтверждение"
    @update:open="handleRemoveBookingOpen"
  >
    <div v-if="removeBookingTarget" class="confirm-dialog">
      <p class="confirm-dialog__text">
        Ресурс «{{ removeBookingTarget.booking.resourceName }}» будет убран из мероприятия
        «{{ removeBookingTarget.event.title }}»
        ({{ formatFullDate(removeBookingTarget.booking.date) }},
        {{ formatTimeRange(removeBookingTarget.booking) }}). Слоты освободятся, а участники
        получат уведомление.
      </p>

      <p v-if="removeBookingError" class="form-error" role="alert">{{ removeBookingError }}</p>

      <div class="confirm-dialog__actions">
        <UiButton
          variant="secondary"
          :disabled="removingBooking"
          @click="closeRemoveBookingDialog"
        >
          Оставить
        </UiButton>
        <UiButton variant="danger" :disabled="removingBooking" @click="confirmRemoveBooking">
          {{ removingBooking ? 'Убираем…' : 'Убрать ресурс' }}
        </UiButton>
      </div>
    </div>
  </AppDialog>
</template>

<style scoped>
.my-events {
  display: grid;
  gap: 22px;
  padding: clamp(22px, 3vw, 32px);
}

.my-events__header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px 20px;
}

.my-events__header > div {
  min-width: 0;
  flex: 1 1 320px;
}

.my-events__header :deep(.ui-button) {
  flex: 0 0 auto;
}

.my-events__title {
  margin-top: 4px;
  font-size: clamp(1.2rem, 1.8vw, 1.5rem);
  letter-spacing: -0.01em;
}

.my-events__lead {
  max-width: 560px;
  margin-top: 6px;
  color: var(--color-muted);
  font-size: 0.84rem;
  line-height: 1.45;
}

.my-events__state {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  padding: 18px;
  border-radius: var(--radius-sm);
  background: var(--color-sage-50);
  color: var(--color-muted);
  font-size: 0.85rem;
}

.my-events__state--error {
  background: rgba(255, 107, 107, 0.1);
  color: var(--color-danger-dark);
}

.my-events__group {
  display: grid;
  gap: 12px;
}

.my-events__group + .my-events__group {
  padding-top: 20px;
  border-top: 1px solid var(--color-border);
}

.my-events__group-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.98rem;
}

.my-events__count {
  display: inline-flex;
  min-width: 24px;
  height: 24px;
  align-items: center;
  justify-content: center;
  padding: 0 7px;
  border-radius: 999px;
  background: var(--color-sage-100);
  color: var(--color-primary-dark);
  font-size: 0.72rem;
  font-weight: 700;
}

.my-events__empty {
  padding: 16px 18px;
  border-radius: var(--radius-sm);
  background: var(--color-sage-50);
  color: var(--color-muted);
  font-size: 0.82rem;
  line-height: 1.45;
}

.my-events__list {
  display: grid;
  gap: 12px;
}

.event-card {
  display: grid;
  gap: 12px;
  padding: 16px 18px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-white);
}

.event-card--cancelled {
  background: var(--color-surface-muted);
}

.event-card__head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px 16px;
}

.event-card__heading {
  display: grid;
  min-width: 0;
  gap: 6px;
}

.event-card__title {
  font-size: 1rem;
  overflow-wrap: anywhere;
}

.event-card__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.event-card__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.event-card__comment {
  color: var(--color-muted);
  font-size: 0.82rem;
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.event-card__empty {
  padding: 12px 14px;
  border-radius: var(--radius-sm);
  background: var(--color-sage-50);
  color: var(--color-muted);
  font-size: 0.8rem;
  line-height: 1.45;
}

.booking-list {
  display: grid;
  gap: 8px;
}

.event-booking {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 10px 16px;
  align-items: start;
  padding: 12px 14px;
  border-radius: var(--radius-sm);
  background: var(--color-sage-50);
}

.event-booking--cancelled {
  background: var(--color-surface-muted);
}

.event-booking__body {
  display: grid;
  min-width: 0;
  gap: 6px;
}

.event-booking__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
}

.event-booking__resource {
  font-size: 0.88rem;
  overflow-wrap: anywhere;
}

.event-booking__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.event-booking__comment {
  color: var(--color-muted);
  font-size: 0.78rem;
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.event-booking__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}

.confirm-dialog {
  display: grid;
  gap: 14px;
}

.confirm-dialog__text {
  color: var(--color-muted);
  font-size: 0.9rem;
  line-height: 1.5;
}

.confirm-dialog__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 10px;
}

@media (max-width: 720px) {
  .event-booking {
    grid-template-columns: 1fr;
  }

  .event-booking__actions {
    justify-content: flex-start;
  }
}

@media (max-width: 560px) {
  .my-events__header :deep(.ui-button) {
    width: 100%;
  }

  .event-card__actions :deep(.ui-button),
  .event-booking__actions :deep(.ui-button) {
    flex: 1 1 auto;
  }

  .confirm-dialog__actions :deep(.ui-button) {
    flex: 1;
  }
}
</style>
