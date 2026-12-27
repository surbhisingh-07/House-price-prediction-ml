export function formatLakhs(lakhs) {
  if (lakhs === null || lakhs === undefined || Number.isNaN(Number(lakhs))) {
    return '₹0.00 L';
  }
  const n = Number(lakhs);
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (abs >= 100) {
    return `${sign}₹${(abs / 100).toFixed(2)} Cr`;
  }
  return `${sign}₹${abs.toFixed(2)} L`;
}

export function formatINR(rupees) {
  if (rupees === null || rupees === undefined || Number.isNaN(Number(rupees))) {
    return '₹0';
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(rupees));
}

export function formatNumber(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '0';
  }
  return new Intl.NumberFormat('en-IN').format(Number(value));
}

export function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
