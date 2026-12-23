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

export const formatBytes = (bytes: number) =>
  bytes < 1_000_000
    ? `${Math.max(1, Math.round(bytes / 1000))} KB`
    : `${(bytes / 1_000_000).toLocaleString("de-DE", { maximumFractionDigits: 1 })} MB`;

export const formatPhotoCount = (count: number) =>
  count === 1 ? "1 Bild" : `${count} Bilder`;
