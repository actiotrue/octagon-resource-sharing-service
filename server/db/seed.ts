import 'dotenv/config'
import { sql } from 'drizzle-orm'
import { db, pool } from './index'
import {
  bookingSlots,
  bookings,
  eventParticipants,
  events,
  notifications,
  resourceResponsibles,
  resources,
  users,
} from './schema'
import { hashPassword } from '../utils/password'

const ids = {
  users: {
    admin: '00000000-0000-4000-8000-000000000001',
    ivanov: '00000000-0000-4000-8000-000000000002',
    remoguzina: '00000000-0000-4000-8000-000000000003',
    petrov: '00000000-0000-4000-8000-000000000004',
  },
  resources: {
    coworking: '10000000-0000-4000-8000-000000000001',
    meeting: '10000000-0000-4000-8000-000000000002',
    camera: '10000000-0000-4000-8000-000000000003',
    light: '10000000-0000-4000-8000-000000000004',
    photographerIvanov: '10000000-0000-4000-8000-000000000005',
    photographerRemoguzina: '10000000-0000-4000-8000-000000000006',
  },
  events: {
    shoot: '20000000-0000-4000-8000-000000000001',
    meeting: '20000000-0000-4000-8000-000000000002',
  },
  bookings: {
    shoot: '30000000-0000-4000-8000-000000000001',
    meeting: '30000000-0000-4000-8000-000000000002',
  },
  slots: {
    shoot10: '40000000-0000-4000-8000-000000000001',
    shoot11: '40000000-0000-4000-8000-000000000002',
    meeting13: '40000000-0000-4000-8000-000000000003',
  },
  notifications: {
    inviteAdmin: '50000000-0000-4000-8000-000000000001',
    inviteRemoguzina: '50000000-0000-4000-8000-000000000002',
  },
} as const

function tomorrow(): string {
  const date = new Date()
  date.setUTCDate(date.getUTCDate() + 1)
  return date.toISOString().slice(0, 10)
}

async function seed() {
  const demoDate = tomorrow()
  const [adminPassword, userPassword] = await Promise.all([
    hashPassword('admin12345'),
    hashPassword('user12345'),
  ])

  await db.transaction(async (tx) => {
    await tx
      .insert(users)
      .values([
        {
          id: ids.users.admin,
          name: 'Администратор',
          email: 'admin@sbr.local',
          passwordHash: adminPassword,
          role: 'admin',
          calendarToken: 'seed-admin-calendar-token',
        },
        {
          id: ids.users.ivanov,
          name: 'Иван Иванов',
          email: 'ivanov@sbr.local',
          passwordHash: userPassword,
          role: 'user',
          avatarUrl: '/images/people-ivanov.jpg',
          calendarToken: 'seed-ivanov-calendar-token',
        },
        {
          id: ids.users.remoguzina,
          name: 'Анастасия Ремогузина',
          email: 'remoguzina@sbr.local',
          passwordHash: userPassword,
          role: 'user',
          avatarUrl: '/images/people-remoguzina.jpg',
          calendarToken: 'seed-remoguzina-calendar-token',
        },
        {
          id: ids.users.petrov,
          name: 'Пётр Петров',
          email: 'petrov@sbr.local',
          passwordHash: userPassword,
          role: 'user',
          calendarToken: 'seed-petrov-calendar-token',
        },
      ])
      .onConflictDoUpdate({
        target: users.id,
        set: {
          name: sql`excluded.name`,
          email: sql`excluded.email`,
          passwordHash: sql`excluded.password_hash`,
          role: sql`excluded.role`,
          avatarUrl: sql`excluded.avatar_url`,
          calendarToken: sql`excluded.calendar_token`,
        },
      })

    await tx
      .insert(resources)
      .values([
        {
          id: ids.resources.coworking,
          type: 'space',
          name: 'Коворкинг ИРНИТУ',
          description:
            'Просторный коворкинг с панорамными окнами, рабочими местами и зоной для неформальных встреч.',
          imageUrl: '/images/space-coworking.jpg',
          location: 'Корпус А, 2 этаж',
          capacity: 20,
        },
        {
          id: ids.resources.meeting,
          type: 'space',
          name: 'Переговорная ИРНИТУ',
          description:
            'Переговорная комната с большим столом, экраном и всем необходимым для презентаций и планёрок.',
          imageUrl: '/images/space-meeting.jpg',
          location: 'Корпус А, 3 этаж',
          capacity: 12,
        },
        {
          id: ids.resources.camera,
          type: 'equipment',
          name: 'Камера Sony A7 IV',
          description:
            'Полнокадровая беззеркальная камера с объективом 24–70 мм для съёмки мероприятий и портретов.',
          location: 'Медиацентр',
        },
        {
          id: ids.resources.light,
          type: 'equipment',
          name: 'Комплект студийного света',
          description: 'Две стойки, софтбоксы и импульсные моноблоки для студийной съёмки.',
          location: 'Медиацентр',
        },
        {
          id: ids.resources.photographerIvanov,
          type: 'person',
          name: 'Иван Иванов',
          description:
            'Фотограф. Портретная, репортажная и предметная съёмка. Опыт работы с мероприятиями более 6 лет.',
          imageUrl: '/images/people-ivanov.jpg',
        },
        {
          id: ids.resources.photographerRemoguzina,
          type: 'person',
          name: 'Анастасия Ремогузина',
          description:
            'Видеограф и фотограф. Съёмка мероприятий, интервью, монтаж и цветокоррекция.',
          imageUrl: '/images/people-remoguzina.jpg',
        },
      ])
      .onConflictDoUpdate({
        target: resources.id,
        set: {
          type: sql`excluded.type`,
          name: sql`excluded.name`,
          description: sql`excluded.description`,
          imageUrl: sql`excluded.image_url`,
          location: sql`excluded.location`,
          capacity: sql`excluded.capacity`,
          isActive: sql`excluded.is_active`,
        },
      })

    await tx
      .insert(resourceResponsibles)
      .values([
        { resourceId: ids.resources.coworking, userId: ids.users.admin },
        { resourceId: ids.resources.meeting, userId: ids.users.admin },
        { resourceId: ids.resources.camera, userId: ids.users.petrov },
        { resourceId: ids.resources.light, userId: ids.users.petrov },
        { resourceId: ids.resources.photographerIvanov, userId: ids.users.ivanov },
        { resourceId: ids.resources.photographerRemoguzina, userId: ids.users.remoguzina },
      ])
      .onConflictDoNothing()

    await tx
      .insert(events)
      .values([
        {
          id: ids.events.shoot,
          title: 'Съёмки в Первомайском',
          organizerId: ids.users.ivanov,
          comment: 'Съёмка для корпоративного календаря.',
        },
        {
          id: ids.events.meeting,
          title: 'Планёрка команды',
          organizerId: ids.users.admin,
          comment: 'Еженедельная встреча по проектам.',
        },
      ])
      .onConflictDoUpdate({
        target: events.id,
        set: {
          title: sql`excluded.title`,
          organizerId: sql`excluded.organizer_id`,
          comment: sql`excluded.comment`,
        },
      })

    await tx
      .insert(bookings)
      .values([
        {
          id: ids.bookings.shoot,
          eventId: ids.events.shoot,
          resourceId: ids.resources.photographerIvanov,
          createdBy: ids.users.ivanov,
          date: demoDate,
          startHour: 10,
          endHour: 12,
          status: 'confirmed',
          comment: 'Съёмка для корпоративного календаря.',
        },
        {
          id: ids.bookings.meeting,
          eventId: ids.events.meeting,
          resourceId: ids.resources.coworking,
          createdBy: ids.users.admin,
          date: demoDate,
          startHour: 13,
          endHour: 14,
          status: 'confirmed',
          comment: 'Еженедельная встреча по проектам.',
        },
      ])
      .onConflictDoUpdate({
        target: bookings.id,
        set: {
          eventId: sql`excluded.event_id`,
          resourceId: sql`excluded.resource_id`,
          createdBy: sql`excluded.created_by`,
          date: sql`excluded.date`,
          startHour: sql`excluded.start_hour`,
          endHour: sql`excluded.end_hour`,
          status: sql`excluded.status`,
          comment: sql`excluded.comment`,
        },
      })

    await tx
      .insert(bookingSlots)
      .values([
        {
          id: ids.slots.shoot10,
          bookingId: ids.bookings.shoot,
          resourceId: ids.resources.photographerIvanov,
          date: demoDate,
          hour: 10,
        },
        {
          id: ids.slots.shoot11,
          bookingId: ids.bookings.shoot,
          resourceId: ids.resources.photographerIvanov,
          date: demoDate,
          hour: 11,
        },
        {
          id: ids.slots.meeting13,
          bookingId: ids.bookings.meeting,
          resourceId: ids.resources.coworking,
          date: demoDate,
          hour: 13,
        },
      ])
      .onConflictDoUpdate({
        target: bookingSlots.id,
        set: {
          bookingId: sql`excluded.booking_id`,
          resourceId: sql`excluded.resource_id`,
          date: sql`excluded.date`,
          hour: sql`excluded.hour`,
        },
      })

    await tx
      .insert(eventParticipants)
      .values([
        {
          eventId: ids.events.shoot,
          userId: ids.users.admin,
          role: 'responsible',
          status: 'pending',
        },
        {
          eventId: ids.events.shoot,
          userId: ids.users.remoguzina,
          role: 'participant',
          status: 'pending',
        },
        {
          eventId: ids.events.meeting,
          userId: ids.users.ivanov,
          role: 'participant',
          status: 'pending',
        },
      ])
      .onConflictDoNothing()

    await tx
      .insert(notifications)
      .values([
        {
          id: ids.notifications.inviteAdmin,
          userId: ids.users.admin,
          eventId: ids.events.shoot,
          bookingId: ids.bookings.shoot,
          type: 'invitation',
          title: 'Приглашение: Съёмки в Первомайском',
          body: 'Вас пригласили на мероприятие «Съёмки в Первомайском» в ресурсе «Иван Иванов».',
        },
        {
          id: ids.notifications.inviteRemoguzina,
          userId: ids.users.remoguzina,
          eventId: ids.events.shoot,
          bookingId: ids.bookings.shoot,
          type: 'invitation',
          title: 'Приглашение: Съёмки в Первомайском',
          body: 'Вас пригласили на мероприятие «Съёмки в Первомайском» в ресурсе «Иван Иванов».',
        },
      ])
      .onConflictDoUpdate({
        target: notifications.id,
        set: {
          userId: sql`excluded.user_id`,
          eventId: sql`excluded.event_id`,
          bookingId: sql`excluded.booking_id`,
          type: sql`excluded.type`,
          title: sql`excluded.title`,
          body: sql`excluded.body`,
        },
      })
  })

  console.log(`Seed completed. Demo date: ${demoDate}`)
  console.log('Admin: admin@sbr.local / admin12345')
  console.log('User: ivanov@sbr.local / user12345')
}

seed()
  .catch((error) => {
    console.error('Seed failed:', error)
    process.exitCode = 1
  })
  .finally(async () => {
    await pool.end()
  })
