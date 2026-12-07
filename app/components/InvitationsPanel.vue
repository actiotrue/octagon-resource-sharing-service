<script setup lang="ts">
import type { ParticipantStatus } from '~~/shared/constants'

interface InvitationPreview {
  id: string
  title: string
  time: string
  organizer: string
  resourceType: string
  status: ParticipantStatus
}

const invitations: InvitationPreview[] = [
  {
    id: 'demo-invitation-1',
    title: 'Съёмки в Первомайском',
    time: '10.00 - 12.00',
    organizer: 'Иванов И. В.',
    resourceType: 'Фотограф',
    status: 'pending',
  },
  {
    id: 'demo-invitation-2',
    title: 'Планёрка команды',
    time: '13.00 - 14.00',
    organizer: 'Администратор',
    resourceType: 'Пространство',
    status: 'pending',
  },
]

const { show } = useNotice()

function handleInvitation(action: 'details' | 'decline') {
  const message =
    action === 'details'
      ? 'Подробности приглашения появятся после подключения авторизации.'
      : 'Принять или отклонить приглашение можно будет в следующем этапе.'

  show(message)
}
</script>

<template>
  <section class="invitations" aria-labelledby="invitations-title">
    <h2 id="invitations-title" class="invitations__title">Активные приглашения</h2>

    <ul class="invitations__list">
      <li v-for="invitation in invitations" :key="invitation.id" class="invitation">
        <h3 class="invitation__title">{{ invitation.title }}</h3>

        <div class="invitation__tags">
          <UiTag>{{ invitation.time }}</UiTag>
          <UiTag>{{ invitation.organizer }}</UiTag>
          <UiTag>{{ invitation.resourceType }}</UiTag>
        </div>

        <div class="invitation__actions">
          <UiButton size="sm" @click="handleInvitation('details')">Подробнее</UiButton>
          <UiButton size="sm" variant="secondary" @click="handleInvitation('decline')">Отклонить</UiButton>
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
