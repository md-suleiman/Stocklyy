export const escape = (value) =>
  String(value ?? "").replace(
    /[<>&"']/g,
    (c) =>
      ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export const money = (n) =>
  Number(n).toLocaleString("en-IN", { style: "currency", currency: "INR" });

export const movementLabel = (type) =>
  ({ STOCK_IN: "Stock In", STOCK_OUT: "Stock Out", OPENING: "Opening" })[
    type
  ] ?? type;
export function dateLabel(value) {
  const date = new Date(value.replace(" ", "T") + "+05:30");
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
