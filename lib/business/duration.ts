export function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return [hours ? `${hours} h` : "", remainder || !hours ? `${remainder} min` : ""].filter(Boolean).join(" ");
}

export function parseDuration(hours: string, minutes: string) {
  if (!hours && !minutes) return null;
  if (!/^\d{0,4}$/.test(hours) || !/^\d{0,2}$/.test(minutes) || Number(minutes) > 59) return NaN;
  const total = Number(hours) * 60 + Number(minutes);
  return total <= 525600 ? total : NaN;
}
