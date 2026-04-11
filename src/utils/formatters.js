export const formatCurrency = (amount, currency = 'INR') => {
  const symbols = { INR: '₹', USD: '$', GBP: '£', EUR: '€' };
  const symbol = symbols[currency] || currency;
  if (amount === null || amount === undefined) return `${symbol}0`;
  return `${symbol}${Number(amount).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

// Parse dates safely on Android/Hermes.
// Spring Boot LocalDate without JavaTimeModule serialises as [year, month, day] arrays.
// Hermes also fails to parse plain "YYYY-MM-DD" strings via new Date().
const parseDateSafe = (dateStr) => {
  if (dateStr === null || dateStr === undefined) return null;

  // ── Array format: [2024, 1, 15] or [2024, 1, 15, 10, 30] ──────────────────
  if (Array.isArray(dateStr)) {
    const [y, m, d, h = 0, min = 0] = dateStr;
    return new Date(y, m - 1, d, h, min);
  }

  const s = String(dateStr).trim();

  // ── ISO datetime: "2024-01-15T10:30:00" ────────────────────────────────────
  const dtMatch = s.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (dtMatch) {
    return new Date(
      parseInt(dtMatch[1]), parseInt(dtMatch[2]) - 1, parseInt(dtMatch[3]),
      parseInt(dtMatch[4]), parseInt(dtMatch[5]),
    );
  }

  // ── Plain date: "2024-01-15" ────────────────────────────────────────────────
  const dMatch = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (dMatch) {
    return new Date(parseInt(dMatch[1]), parseInt(dMatch[2]) - 1, parseInt(dMatch[3]));
  }

  // ── Comma-separated from array toString: "2024,1,15" ───────────────────────
  const parts = s.split(',').map(Number);
  if (parts.length >= 3 && parts.every(n => !isNaN(n))) {
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  // ── Last resort ─────────────────────────────────────────────────────────────
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
};

export const formatDate = (dateStr) => {
  if (!dateStr) return '-';
  const d = parseDateSafe(dateStr);
  if (!d) return '-';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const formatDateTime = (dateStr) => {
  if (!dateStr) return '-';
  const d = parseDateSafe(dateStr);
  if (!d) return '-';
  return d.toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
};

export const toISODateString = (date) => {
  if (!date) return '';
  const d = new Date(date);
  return d.toISOString().split('T')[0];
};

export const capitalize = (str) => {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
};

export const truncate = (str, length = 30) => {
  if (!str) return '';
  return str.length > length ? str.substring(0, length) + '...' : str;
};

export const getInitials = (name) => {
  if (!name) return '?';
  return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
};

export const getCurrentMonthDates = () => {
  const now = new Date();
  const from = new Date(now.getFullYear(), now.getMonth(), 1);
  const to = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return {
    from: toISODateString(from),
    to: toISODateString(to),
  };
};

export const today = () => toISODateString(new Date());
