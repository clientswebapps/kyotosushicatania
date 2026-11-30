// Shared opening hours, weekly closure rules, and SEO schema for Kyō-To Sushi Catania

export const CLOSED_WEEKDAYS = [2]; // 0 = Sunday, 1 = Monday, 2 = Tuesday, ... 6 = Saturday

export const OPENING_HOURS_DISPLAY = [
  { days: "Mon, Wed - Fri", times: "18:00 - 23:30", isClosed: false },
  { days: "Tuesday", times: "Closed", isClosed: true },
  { days: "Saturday & Sunday", times: "12:30 - 15:00 | 18:00 - 23:30", isClosed: false },
];

export const OPENING_HOURS_SCHEMA = [
  {
    "@type": "OpeningHoursSpecification",
    "dayOfWeek": ["Monday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
    "opens": "18:00",
    "closes": "23:30",
  },
  {
    "@type": "OpeningHoursSpecification",
    "dayOfWeek": ["Saturday", "Sunday"],
    "opens": "12:30",
    "closes": "15:00",
  },
];

/**
 * Parse a YYYY-MM-DD string into a local-timezone Date at midnight,
 * avoiding UTC offset shifts from `new Date("YYYY-MM-DD")`.
 */
export const parseLocalDate = (dateStr) => {
  if (!dateStr || typeof dateStr !== "string") return null;
  const parts = dateStr.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  const [y, m, d] = parts;
  const date = new Date(y, m - 1, d);
  if (
    date.getFullYear() !== y ||
    date.getMonth() !== m - 1 ||
    date.getDate() !== d
  ) {
    return null;
  }
  return date;
};

/**
 * Returns true if the given Date or YYYY-MM-DD string falls on a weekly closed day (Tuesday).
 */
export const isWeeklyClosedDate = (dateOrStr) => {
  const date = dateOrStr instanceof Date ? dateOrStr : parseLocalDate(dateOrStr);
  if (!date) return false;
  return CLOSED_WEEKDAYS.includes(date.getDay());
};
