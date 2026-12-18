export function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

export function formatDate(dateString) {
  if (!dateString) return '—';
  const d = new Date(dateString);
  if (Number.isNaN(d.getTime())) return dateString;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

export function formatPrice(priceRange) {
  if (!priceRange) return 'Price on Request';
  return priceRange;
}

export function truncateText(text, maxLength = 120) {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength).trim()}...`;
}

export function getInitials(name) {
  if (!name) return 'CB';
  const words = name.trim().split(/\s+/);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

/**
 * Masks the last 5 numeric digits of a phone number for search listing display.
 */
export function maskPhoneLast5(phone) {
  if (!phone) return '';
  const chars = String(phone).split('');
  let maskedCount = 0;
  for (let i = chars.length - 1; i >= 0 && maskedCount < 5; i -= 1) {
    if (/\d/.test(chars[i])) {
      chars[i] = '*';
      maskedCount += 1;
    }
  }
  return chars.join('');
}
