<script setup lang="ts">
import { RESOURCE_TYPE_SINGULAR_LABELS } from '~~/shared/constants'
import type { MyBookingDto, MyBookingRole } from '~~/shared/types'
import { getApiErrorMessage } from '~/utils/apiError'
import { formatFullDate } from '~/utils/date'

const ROLE_LABELS: Record<MyBookingRole, string> = {
  organizer: 'Организатор',
  responsible: 'Ответственный',
  participant: 'Участник',
}

const { user } = useAuth()
const { upcoming, past, status, error: loadError, refresh, cancelBooking } = await useBookings()
const { show } = useNotice()

const cancelTarget = ref<MyBookingDto | null>(null)
const cancellingId = ref<string | null>(null)
const cancelError = ref('')

const isLoading = computed(() => status.value === 'pending' || status.value === 'idle')
const loadErrorMessage = computed(() =>
  loadError.value
    ? getApiErrorMessage(loadError.value, 'Не удалось загрузить бронирования.')
    : null,
)

const groups = computed(() => [
  {
    key: 'upcoming',
    title: 'Предстоящие',
    items: upcoming.value,
    empty: 'Предстоящих бронирований нет. Выберите ресурс и забронируйте удобное время.',
  },
  {
    key: 'past',
    title: 'Прошедшие',
    items: past.value,
    empty: 'Прошедших бронирований пока нет.',
  },
])

function formatTimeRange(item: MyBookingDto): string {
  const from = String(item.startHour).padStart(2, '0')
  const to = String(item.endHour).padStart(2, '0')

  return `${from}:00–${to}:00`
}

function openCancelDialog(item: MyBookingDto) {
  cancelError.value = ''
  cancelTarget.value = item
}

function closeCancelDialog() {
  if (cancellingId.value) {
    return
  }

  cancelError.value = ''
  cancelTarget.value = null
}

function handleDialogOpen(value: boolean) {
  if (!value) {
    closeCancelDialog()
  }
}

async function confirmCancel() {
  const target = cancelTarget.value

  if (!target || cancellingId.value) {
    return
  }

  cancellingId.value = target.id
  cancelError.value = ''

  try {
    await cancelBooking(target.id)
    cancelTarget.value = null
    show(`Бронирование «${target.eventTitle}» отменено.`)
  } catch (err) {
    cancelError.value = getApiErrorMessage(
      err,
      'Не удалось отменить бронирование. Попробуйте ещё раз.',
    )
  } finally {
    cancellingId.value = null
  }
}
</script>

<template>
  <section class="my-bookings surface" aria-labelledby="my-bookings-title">
    <div class="my-bookings__header">
      <div>
        <p class="eyebrow">Расписание</p>
        <h2 id="my-bookings-title" class="my-bookings__title">Мои бронирования</h2>
      </div>

      <UiButton to="/spaces" size="sm" variant="secondary">К бронированию</UiButton>
    </div>

    <p v-if="isLoading" class="my-bookings__state" aria-busy="true">
      Загружаем бронирования…
    </p>

    <div v-else-if="loadErrorMessage" class="my-bookings__state my-bookings__state--error">
      <p>{{ loadErrorMessage }}</p>
      <UiButton size="sm" variant="outline" @click="refresh()">Повторить</UiButton>
    </div>

    <template v-else>
      <div v-for="group in groups" :key="group.key" class="my-bookings__group">
        <h3 class="my-bookings__group-title">
          {{ group.title }}
          <span class="my-bookings__count">{{ group.items.length }}</span>
        </h3>

        <p v-if="group.items.length === 0" class="my-bookings__empty">{{ group.empty }}</p>

        <ul v-else class="my-bookings__list">
          <li v-for="item in group.items" :key="item.id">
            <article class="booking-item">
              <div class="booking-item__body">
                <div class="booking-item__head">
                  <h4 class="booking-item__title">{{ item.eventTitle }}</h4>
                  <UiTag :variant="item.role === 'organizer' ? 'primary' : 'sage'">
                    {{ ROLE_LABELS[item.role] }}
                  </UiTag>
                </div>

                <p class="booking-item__resource">
                  {{ item.resourceName }}
                  <span aria-hidden="true">·</span>
                  {{ RESOURCE_TYPE_SINGULAR_LABELS[item.resourceType] }}
                  <template v-if="item.resourceLocation">
                    <span aria-hidden="true">·</span>
                    {{ item.resourceLocation }}
                  </template>
                </p>

                <div class="booking-item__meta">
                  <UiTag variant="muted">{{ formatFullDate(item.date) }}</UiTag>
                  <UiTag variant="muted">{{ formatTimeRange(item) }}</UiTag>
                  <UiTag v-if="item.organizerName !== user?.name" variant="outline">
                    Организатор: {{ item.organizerName }}
                  </UiTag>
                </div>

                <p v-if="item.comment" class="booking-item__comment">{{ item.comment }}</p>
              </div>

              <div class="booking-item__actions">
                <UiButton :href="item.calendarUrl" size="sm" variant="secondary">
                  Скачать .ics
                </UiButton>
                <UiButton
                  :href="item.googleCalendarUrl"
                  size="sm"
                  variant="secondary"
                  target="_blank"
                >
                  Google Календарь
                </UiButton>
                <UiButton
                  v-if="item.canCancel"
                  size="sm"
                  variant="outline"
                  :disabled="cancellingId === item.id"
                  @click="openCancelDialog(item)"
                >
                  Отменить
                </UiButton>
              </div>
            </article>
          </li>
        </ul>
      </div>
    </template>
  </section>

  <AppDialog
    :open="cancelTarget !== null"
    title="Отменить бронирование?"
    eyebrow="Подтверждение"
    @update:open="handleDialogOpen"
  >
    <div v-if="cancelTarget" class="cancel-dialog">
      <p class="cancel-dialog__text">
        Бронирование «{{ cancelTarget.eventTitle }}» на
        {{ formatFullDate(cancelTarget.date) }}, {{ formatTimeRange(cancelTarget) }} будет
        отменено. Слоты освободятся, а участники получат уведомление.
      </p>

      <p v-if="cancelError" class="form-error" role="alert">{{ cancelError }}</p>

      <div class="cancel-dialog__actions">
        <UiButton variant="secondary" :disabled="Boolean(cancellingId)" @click="closeCancelDialog">
          Оставить
        </UiButton>
        <UiButton variant="danger" :disabled="Boolean(cancellingId)" @click="confirmCancel">
          {{ cancellingId ? 'Отменяем…' : 'Отменить бронирование' }}
        </UiButton>
      </div>
    </div>
  </AppDialog>
</template>

<style scoped>
.my-bookings {
  display: grid;
  gap: 22px;
  padding: clamp(22px, 3vw, 32px);
}

.my-bookings__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 20px;
}

.my-bookings__title {
  margin-top: 4px;
  font-size: clamp(1.2rem, 1.8vw, 1.5rem);
  letter-spacing: -0.01em;
}

.my-bookings__state {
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

.my-bookings__state--error {
  background: rgba(255, 107, 107, 0.1);
  color: var(--color-danger-dark);
}

.my-bookings__group {
  display: grid;
  gap: 12px;
}

.my-bookings__group + .my-bookings__group {
  padding-top: 20px;
  border-top: 1px solid var(--color-border);
}

.my-bookings__group-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.98rem;
}

.my-bookings__count {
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

.my-bookings__empty {
  padding: 16px 18px;
  border-radius: var(--radius-sm);
  background: var(--color-sage-50);
  color: var(--color-muted);
  font-size: 0.82rem;
  line-height: 1.45;
}

.my-bookings__list {
  display: grid;
  gap: 12px;
}

.booking-item {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 14px 20px;
  align-items: start;
  padding: 16px 18px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-white);
}

.booking-item__body {
  display: grid;
  min-width: 0;
  gap: 8px;
}

.booking-item__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 10px;
}

.booking-item__title {
  font-size: 0.98rem;
  overflow-wrap: anywhere;
}

.booking-item__resource {
  color: var(--color-muted);
  font-size: 0.84rem;
  line-height: 1.4;
}

.booking-item__resource span {
  margin-inline: 4px;
  color: var(--color-subtle);
}

.booking-item__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.booking-item__comment {
  color: var(--color-muted);
  font-size: 0.8rem;
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.booking-item__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}

.cancel-dialog {
  display: grid;
  gap: 14px;
}

.cancel-dialog__text {
  color: var(--color-muted);
  font-size: 0.9rem;
  line-height: 1.5;
}

.cancel-dialog__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 10px;
}

@media (max-width: 720px) {
  .booking-item {
    grid-template-columns: 1fr;
  }

  .booking-item__actions {
    justify-content: flex-start;
  }
}

@media (max-width: 560px) {
  .my-bookings__header :deep(.ui-button) {
    width: 100%;
  }

  .booking-item__actions :deep(.ui-button) {
    flex: 1 1 auto;
  }

  .cancel-dialog__actions :deep(.ui-button) {
    flex: 1;
  }
}
</style>
