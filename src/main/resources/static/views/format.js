// Escape values before inserting them into generated HTML to prevent markup injection.
export const escape = (value) =>
  String(value ?? "").replace(
    /[<>&"']/g,
    (c) =>
      ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
// Format prices using Indian numbering and INR currency conventions.
export const money = (n) =>
  Number(n).toLocaleString("en-IN", { style: "currency", currency: "INR" });

// Convert database movement codes into short labels for display.
export const movementLabel = (type) =>
  ({ STOCK_IN: "Stock In", STOCK_OUT: "Stock Out", OPENING: "Opening" })[
    type
  ] ?? type;
// Parse stored timestamps and display them in the workspace timezone.
export function dateLabel(value) {
  const date = new Date(value.replace(" ", "T") + "+05:30");
  // Keep the original value visible if the browser cannot parse the timestamp.
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
}
