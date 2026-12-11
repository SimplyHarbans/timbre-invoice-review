/** Charges use one currency with two decimal places in the exercise fixture. */
export function currencyAmount(lines: {currency: string, total_price: string | number}[]): number {
  let cents = 0;
  for (const line of lines) {
    if (!line.currency || line.currency !== lines[0].currency) {
      throw new Error('Check the currency before adding these charges.');
    }
    const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(String(line.total_price));
    if (!match) { throw new Error('A price is missing or has invalid precision.'); }
    const minor = Number(match[1]) * 100 + Number(((match[2] || '') + '00').slice(0, 2));
    cents += minor;
    if (!Number.isSafeInteger(cents)) { throw new Error('Amount exceeds the supported range.'); }
  }
  return cents / 100;
}

function localDay(d: Date): number {
  if (!(d instanceof Date) || isNaN(d.getTime())) { throw new Error('Choose a valid date.'); }
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
}

export function calendarDays(start: Date, end: Date): number {
  const days = (localDay(end) - localDay(start)) / 86400000;
  if (days < 0) { throw new Error('The end date must be on or after the start date.'); }
  return days + 1;
}

export function selectOrders(rows: any[], customer: string, start?: Date, end?: Date): any[] {
  if (start && end) { calendarDays(start, end); }
  const lower = start ? localDay(start) : -Infinity;
  const upper = end ? localDay(end) : Infinity;
  return rows.filter(row => {
    if (customer && row.id !== customer) { return false; }
    const day = localDay(new Date(row.created_at));
    return day >= lower && day <= upper;
  });
}
