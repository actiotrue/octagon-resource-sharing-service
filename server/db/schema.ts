import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core'
import {
  BOOKING_STATUSES,
  EVENT_STATUSES,
  NOTIFICATION_TYPES,
  PARTICIPANT_ROLES,
  PARTICIPANT_STATUSES,
  RESOURCE_TYPES,
  USER_ROLES,
} from '../../shared/constants'

export const userRoleEnum = pgEnum('user_role', USER_ROLES)
export const resourceTypeEnum = pgEnum('resource_type', RESOURCE_TYPES)
export const bookingStatusEnum = pgEnum('booking_status', BOOKING_STATUSES)
export const eventStatusEnum = pgEnum('event_status', EVENT_STATUSES)
export const participantRoleEnum = pgEnum('participant_role', PARTICIPANT_ROLES)
export const participantStatusEnum = pgEnum('participant_status', PARTICIPANT_STATUSES)
export const notificationTypeEnum = pgEnum('notification_type', NOTIFICATION_TYPES)

const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
}

export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: varchar('name', { length: 120 }).notNull(),
    email: varchar('email', { length: 254 }).notNull().unique(),
    passwordHash: text('password_hash').notNull(),
    role: userRoleEnum('role').default('user').notNull(),
    avatarUrl: text('avatar_url'),
    calendarToken: varchar('calendar_token', { length: 64 }).unique(),
    ...timestamps,
  },
  (table) => [index('users_role_idx').on(table.role)],
)

export const resources = pgTable(
  'resources',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    type: resourceTypeEnum('type').notNull(),
    name: varchar('name', { length: 160 }).notNull(),
    description: text('description').default('').notNull(),
    imageUrl: text('image_url'),
    location: varchar('location', { length: 200 }),
    capacity: integer('capacity'),
    isActive: boolean('is_active').default(true).notNull(),
    ...timestamps,
  },
  (table) => [
    index('resources_type_active_idx').on(table.type, table.isActive),
    check('resources_capacity_check', sql`${table.capacity} is null or ${table.capacity} > 0`),
  ],
)

export const resourceResponsibles = pgTable(
  'resource_responsibles',
  {
    resourceId: uuid('resource_id')
      .notNull()
      .references(() => resources.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
  },
  (table) => [
    primaryKey({ columns: [table.resourceId, table.userId] }),
    index('resource_responsibles_user_idx').on(table.userId),
  ],
)

export const events = pgTable(
  'events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    title: varchar('title', { length: 200 }).notNull(),
    organizerId: uuid('organizer_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    comment: text('comment'),
    status: eventStatusEnum('status').default('active').notNull(),
    ...timestamps,
  },
  (table) => [
    index('events_organizer_idx').on(table.organizerId),
    index('events_status_idx').on(table.status),
  ],
)

export const eventParticipants = pgTable(
  'event_participants',
  {
    eventId: uuid('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: participantRoleEnum('role').default('participant').notNull(),
    status: participantStatusEnum('status').default('pending').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    respondedAt: timestamp('responded_at', { withTimezone: true }),
  },
  (table) => [
    primaryKey({ columns: [table.eventId, table.userId] }),
    index('event_participants_user_status_idx').on(table.userId, table.status),
  ],
)

export const bookings = pgTable(
  'bookings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    eventId: uuid('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    resourceId: uuid('resource_id')
      .notNull()
      .references(() => resources.id, { onDelete: 'restrict' }),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    date: date('date', { mode: 'string' }).notNull(),
    startHour: smallint('start_hour').notNull(),
    endHour: smallint('end_hour').notNull(),
    status: bookingStatusEnum('status').default('confirmed').notNull(),
    comment: text('comment'),
    ...timestamps,
  },
  (table) => [
    index('bookings_resource_date_status_idx').on(table.resourceId, table.date, table.status),
    index('bookings_event_idx').on(table.eventId),
    check(
      'bookings_hours_check',
      sql`${table.startHour} >= 8 and ${table.endHour} <= 20 and ${table.startHour} < ${table.endHour}`,
    ),
  ],
)

/**
 * Одна строка = один занятый часовой слот.
 *
 * Unique index — главный механизм защиты от двойного бронирования:
 * даже два одновременных запроса не смогут вставить одинаковый слот.
 * Слоты создаются и удаляются в транзакции вместе с booking.
 */
export const bookingSlots = pgTable(
  'booking_slots',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    bookingId: uuid('booking_id')
      .notNull()
      .references(() => bookings.id, { onDelete: 'cascade' }),
    resourceId: uuid('resource_id')
      .notNull()
      .references(() => resources.id, { onDelete: 'restrict' }),
    date: date('date', { mode: 'string' }).notNull(),
    hour: smallint('hour').notNull(),
  },
  (table) => [
    uniqueIndex('booking_slots_resource_date_hour_uq').on(
      table.resourceId,
      table.date,
      table.hour,
    ),
    index('booking_slots_booking_idx').on(table.bookingId),
    check('booking_slots_hour_check', sql`${table.hour} >= 8 and ${table.hour} < 20`),
  ],
)

export const notifications = pgTable(
  'notifications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    eventId: uuid('event_id').references(() => events.id, { onDelete: 'set null' }),
    bookingId: uuid('booking_id').references(() => bookings.id, { onDelete: 'set null' }),
    type: notificationTypeEnum('type').notNull(),
    title: varchar('title', { length: 200 }).notNull(),
    body: text('body').notNull(),
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('notifications_user_read_idx').on(table.userId, table.readAt)],
)

export type User = typeof users.$inferSelect
export type NewUser = typeof users.$inferInsert
export type Resource = typeof resources.$inferSelect
export type NewResource = typeof resources.$inferInsert
export type Event = typeof events.$inferSelect
export type NewEvent = typeof events.$inferInsert
export type Booking = typeof bookings.$inferSelect
export type NewBooking = typeof bookings.$inferInsert
export type BookingSlot = typeof bookingSlots.$inferSelect
export type NewBookingSlot = typeof bookingSlots.$inferInsert
export type Notification = typeof notifications.$inferSelect
export type NewNotification = typeof notifications.$inferInsert
