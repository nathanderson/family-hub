/** Heights in pixels, measured because Android's font size setting changes them. */
export interface WeekSizes {
  /** What the seven days have to share. */
  space: number;
  /** A day's padding and border. */
  padding: number;
  /** A day's name and forecast, which is the least a day can take. */
  heading: number;
  /** An event with its end time, calendar and place. */
  detailed: number;
  /** An event on one line. The count of hidden events is as tall. */
  line: number;
  /** The day's dinner, which is always shown. */
  dinner: number;
}

export interface DayFit {
  /** Whether the day's events have their details, or take one line each. */
  detailed: boolean;
  /** How many events to show. */
  visible: number;
}

/**
 * Fits a week on one screen. Every event gets its details if there is room. If not, days change to
 * one line for each event, the busiest first and no more of them than necessary. If that is still
 * too much, the fullest days show a count of the rest. Dinners always keep their place.
 */
export function fitWeek(counts: number[], dinners: boolean[], sizes: WeekSizes): DayFit[] {
  const { space, padding, heading, detailed, line } = sizes;
  // The rows each day may use. A day that has to hide events spends its last one on the count.
  const days = counts.map((count, i) => ({
    detailed: true,
    rows: count,
    dinner: dinners[i] ? sizes.dinner : 0,
  }));
  const isFull = () =>
    days.reduce(
      (sum, day) =>
        sum + padding + Math.max(heading, day.rows * (day.detailed ? detailed : line) + day.dinner),
      0,
    ) > space;
  // Of equally busy days, the later one gives way.
  const busiest = (candidates: typeof days) =>
    candidates.reduce((most, day) => (day.rows >= most.rows ? day : most));

  while (isFull()) {
    const candidates = days.filter(
      (day) => day.detailed && day.rows * detailed + day.dinner > heading,
    );
    if (candidates.length === 0) break;
    busiest(candidates).detailed = false;
  }
  while (isFull()) {
    const candidates = days.filter(
      (day) => day.rows > 2 && day.rows * line + day.dinner > heading,
    );
    if (candidates.length === 0) break;
    busiest(candidates).rows--;
  }
  return days.map((day, i) => ({
    detailed: day.detailed,
    visible: day.rows < counts[i]! ? day.rows - 1 : counts[i]!,
  }));
}
