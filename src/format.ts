const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "23-10-1997" → "23 Oct 1997" */
export function formatDate(value: string): string {
  const [d, m, y] = value.split('-');
  return MONTHS[Number(m) - 1] ? `${Number(d)} ${MONTHS[Number(m) - 1]} ${y}` : value;
}

/** Rupees in the lakh and crore units Indian readers expect. */
export function formatCapital(rupees: number): string {
  const trim = (n: number) => n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  if (rupees >= 1e7) return `₹${trim(rupees / 1e7)} Cr`;
  if (rupees >= 1e5) return `₹${trim(rupees / 1e5)} L`;
  return `₹${rupees.toLocaleString('en-IN')}`;
}
