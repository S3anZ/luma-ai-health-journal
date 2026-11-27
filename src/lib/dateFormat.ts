export function formatDateTimeParts(input: Date | string) {
  const date = typeof input === "string" ? new Date(input) : input;
  const monthGroup = date.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
  const datePart = date.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const shortDatePart = date
    .toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    })
    .toUpperCase();
  const timePart = date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const shortDate = date
    .toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    })
    .toUpperCase();
  const shortTime = date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  return {
    monthGroup,
    full: `${datePart.toUpperCase()} · ${timePart}`,
    historyStamp: `${shortDatePart} • ${shortTime}`,
    shortDate,
    shortTime,
  };
}
