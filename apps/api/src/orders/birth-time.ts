/**
 * Local birth date + time at a place's IANA timezone → UTC instant, using the historical offset rules.
 * 'compatible': a time inside a daylight-saving gap moves forward; an ambiguous fall-back time takes the earlier one.
 */
export function toUtc(date: string, time: string, timezone: string): Date {
  const instant = Temporal.PlainDateTime.from(`${date}T${time}`)
    .toZonedDateTime(timezone, { disambiguation: 'compatible' })
    .toInstant();
  return new Date(instant.epochMilliseconds);
}
