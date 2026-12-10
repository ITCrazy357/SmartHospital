/** Calendar days are clinic dates, independent of the browser's time zone. */
export function clinicDate(value: string | Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(value));
  return ['year', 'month', 'day']
    .map((name) => parts.find((part) => part.type === name)!.value)
    .join('-');
}

export function addClinicDays(day: string, days: number): string {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function clinicDayDifference(
  value: string | Date,
  now = new Date(),
): number {
  return (
    (Date.parse(`${clinicDate(value)}T12:00:00Z`) -
      Date.parse(`${clinicDate(now)}T12:00:00Z`)) /
    86_400_000
  );
}

export function validDoctorRange(from: string, to: string): boolean {
  const valid = (day: string) =>
    /^\d{4}-\d{2}-\d{2}$/.test(day) &&
    Number.isFinite(Date.parse(`${day}T12:00:00Z`)) &&
    new Date(`${day}T12:00:00Z`).toISOString().slice(0, 10) === day;
  return valid(from) && valid(to) && from <= to;
}

/** All callbacks belong to the latest selection, including errors/loading. */
export function createLatestRequest() {
  let generation = 0;
  return {
    invalidate() {
      generation++;
    },
    async run<T>(
      request: () => Promise<T>,
      handlers: {
        success(value: T): void;
        failure?(error: unknown): void;
        finish?(): void;
      },
    ): Promise<void> {
      const current = ++generation;
      try {
        const value = await request();
        if (current === generation) handlers.success(value);
      } catch (error) {
        if (current === generation) handlers.failure?.(error);
      } finally {
        if (current === generation) handlers.finish?.();
      }
    },
  };
}
