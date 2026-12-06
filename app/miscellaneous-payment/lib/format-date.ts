import { format } from "date-fns";

/**
 * Format the payment date (YYYY-MM-DD) as dd/MM/yyyy, falling back to createdAt for older records.
 */
export function formatPaymentDate(
  paymentDate: string | Date | null | undefined,
  createdAt: string | Date,
): string {
  if (!paymentDate) {
    return format(new Date(createdAt), "dd/MM/yyyy");
  }
  if (
    typeof paymentDate === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(paymentDate)
  ) {
    const [year, month, day] = paymentDate.split("-");
    return `${day}/${month}/${year}`;
  }
  return format(new Date(paymentDate), "dd/MM/yyyy");
}
