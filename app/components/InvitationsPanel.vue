<script setup lang="ts">
import { RESOURCE_TYPE_SINGULAR_LABELS } from '~~/shared/constants'
import type { InvitationDto } from '~~/shared/types'
import { getApiErrorMessage } from '~/utils/apiError'
import { formatFullDate } from '~/utils/date'

const { user } = useAuth()
const { items, loading, fetchInvitations, respond, reset } = useInvitations()
const { show } = useNotice()

const respondingId = ref<string | null>(null)

watch(
  () => user.value?.id,
  (id) => {
    reset()

    if (id) {
      void fetchInvitations()
    }
  },
  { immediate: true },
)

function handleWindowFocus() {
  if (user.value) {
    void fetchInvitations(true)
  }
}

onMounted(() => {
  window.addEventListener('focus', handleWindowFocus)
})

onBeforeUnmount(() => {
  window.removeEventListener('focus', handleWindowFocus)
})

function formatTime(startHour: number, endHour: number): string {
  const from = String(startHour).padStart(2, '0')
  const to = String(endHour).padStart(2, '0')

  return `${from}:00–${to}:00`
}

function invitationMeta(invitation: InvitationDto): string {
  const firstBooking = invitation.bookings[0]

  if (!firstBooking) {
    return 'Время уточняется'
  }

  const date = formatFullDate(firstBooking.date)
  const time = formatTime(firstBooking.startHour, firstBooking.endHour)

  if (invitation.bookings.length > 1) {
    return `${date}, ${time} и ещё ${invitation.bookings.length - 1}`
  }

  return `${date}, ${time}`
}

async function handleRespond(invitation: InvitationDto, action: 'accept' | 'decline') {
  if (respondingId.value) {
    return
  }

  respondingId.value = invitation.eventId

  try {
    await respond(invitation.eventId, action)
    show(
      action === 'accept'
        ? `Вы приняли приглашение «${invitation.title}».`
        : `Приглашение «${invitation.title}» отклонено.`,
    )
  } catch (error) {
    show(getApiErrorMessage(error, 'Не удалось обработать приглашение. Попробуйте ещё раз.'))
  } finally {
    respondingId.value = null
  }
}
</script>

<template>
  <section class="invitations" aria-labelledby="invitations-title">
    <h2 id="invitations-title" class="invitations__title">Активные приглашения</h2>

    <div v-if="!user" class="invitations__guest">
      <p>Войдите, чтобы видеть приглашения на мероприятия.</p>
      <UiButton to="/login" size="sm" variant="secondary">Войти</UiButton>
    </div>

    <p v-else-if="loading && items.length === 0" class="invitations__state">
      Загружаем приглашения…
    </p>

    <p v-else-if="items.length === 0" class="invitations__state">
      Активных приглашений пока нет.
    </p>

    <ul v-else class="invitations__list">
      <li v-for="invitation in items" :key="invitation.eventId" class="invitation">
        <h3 class="invitation__title">{{ invitation.title }}</h3>

        <div class="invitation__tags">
          <UiTag>{{ invitationMeta(invitation) }}</UiTag>
          <UiTag>{{ invitation.organizerName }}</UiTag>
          <template v-for="booking in invitation.bookings" :key="booking.id">
            <UiTag>{{ booking.resourceName }}</UiTag>
            <UiTag>{{ RESOURCE_TYPE_SINGULAR_LABELS[booking.resourceType] }}</UiTag>
          </template>
        </div>

        <div class="invitation__actions">
          <UiButton
            size="sm"
            :disabled="respondingId === invitation.eventId"
            @click="handleRespond(invitation, 'accept')"
          >
            Принять
          </UiButton>
          <UiButton
            size="sm"
            variant="secondary"
            :disabled="respondingId === invitation.eventId"
            @click="handleRespond(invitation, 'decline')"
          >
            Отклонить
          </UiButton>
        </div>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.invitations {
  margin-top: 26px;
}

.invitations__title {
  margin-bottom: 14px;
  font-size: 1.12rem;
  font-weight: 600;
}

.invitations__guest,
.invitations__state {
  padding: 18px;
  border-radius: var(--radius-md);
  background: var(--color-surface-muted);
  color: var(--color-muted);
  font-size: 0.82rem;
  line-height: 1.45;
}

.invitations__guest {
  display: grid;
  justify-items: start;
  gap: 12px;
}

.invitations__list {
  display: grid;
  gap: 18px;
}

.invitation {
  padding: 18px;
  border-radius: var(--radius-md);
  background: var(--color-surface-muted);
}

.invitation__title {
  margin-bottom: 12px;
  font-size: 0.95rem;
  font-weight: 600;
}

.invitation__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.invitation__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 14px;
}
</style>
