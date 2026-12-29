// 1234.5 -> "1,234.50"
export const money = (value) =>
  Number(value || 0).toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });