/** A price in US dollars, such as "$1,234.50". */
export function formatPrice(usd: number): string {
  return usd.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
}
