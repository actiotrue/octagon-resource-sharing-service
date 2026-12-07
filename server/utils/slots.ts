import { SLOT_END_HOUR, SLOT_HOURS, SLOT_START_HOUR } from '../../shared/constants'
import type { AvailabilitySlot } from '../../shared/types'

export function isValidSlotRange(startHour: number, endHour: number): boolean {
  return (
    Number.isInteger(startHour) &&
    Number.isInteger(endHour) &&
    startHour >= SLOT_START_HOUR &&
    endHour <= SLOT_END_HOUR &&
    startHour < endHour
  )
}

export function getHoursInRange(startHour: number, endHour: number): number[] {
  if (!isValidSlotRange(startHour, endHour)) {
    throw new RangeError(
      `Некорректный диапазон слотов: ${startHour}–${endHour}. Допустимо ${SLOT_START_HOUR}–${SLOT_END_HOUR}.`,
    )
  }

  return Array.from({ length: endHour - startHour }, (_, index) => startHour + index)
}

export function formatHour(hour: number): string {
  return String(hour).padStart(2, '0')
}

export function formatSlotLabel(hour: number): string {
  return `${formatHour(hour)}.00 - ${formatHour(hour + 1)}.00`
}

export function buildAvailabilitySlots(bookedHours: Iterable<number>): AvailabilitySlot[] {
  const booked = new Set(bookedHours)

  return SLOT_HOURS.map((hour) => ({
    hour,
    label: formatSlotLabel(hour),
    available: !booked.has(hour),
  }))
}
