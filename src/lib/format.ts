const parseDay = (date: string) => new Date(`${date}T00:00`);

export const formatDay = (date: string) =>
  parseDay(date).toLocaleDateString("de-DE", {
    weekday: "short",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

export const dayAndMonth = (date: string) => ({
  day: parseDay(date).toLocaleDateString("de-DE", { day: "2-digit" }),
  month: parseDay(date).toLocaleDateString("de-DE", { month: "long" }),
});

/** Today in the local time zone as YYYY-MM-DD */
export function today() {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
}

/** Day and time of a comment */
export const formatTime = (date: Date) =>
  date.toLocaleString("de-DE", { dateStyle: "medium", timeStyle: "short" });

export function formatBytes(bytes: number) {
  const format = (value: number) =>
    value.toLocaleString("de-DE", { maximumFractionDigits: 1 });
  if (bytes === 0) return "0 KB";
  if (bytes < 1e6) return `${Math.max(1, Math.round(bytes / 1e3))} KB`;
  return bytes < 1e9
    ? `${format(bytes / 1e6)} MB`
    : `${format(bytes / 1e9)} GB`;
}

export const formatPhotoCount = (count: number) =>
  count === 1 ? "1 Bild" : `${count} Bilder`;

export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .map((word) => Array.from(word)[0])
    .filter((_, index, letters) => index === 0 || index === letters.length - 1)
    .join("")
    .toUpperCase();
