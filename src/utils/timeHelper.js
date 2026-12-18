import { DAYS_OF_WEEK } from './constants';

/**
 * Evaluates whether a business is currently open based on its office timings array and local clock.
 */
export function getBusinessOpenStatus(timings = []) {
  if (!Array.isArray(timings) || timings.length === 0) {
    return { isOpen: false, label: 'Hours Not Listed', detail: '' };
  }

  const now = new Date();
  const jsDayIndex = now.getDay(); // 0 = Sunday
  const mappedIndex = jsDayIndex === 0 ? 6 : jsDayIndex - 1;
  const todayName = DAYS_OF_WEEK[mappedIndex];

  const todaySlot = timings.find(
    (t) => t.day.toLowerCase() === todayName.toLowerCase()
  );

  if (!todaySlot || todaySlot.isClosed) {
    return {
      isOpen: false,
      label: 'Closed Now',
      detail: `Closed today (${todayName})`
    };
  }

  const [openH, openM] = todaySlot.openTime.split(':').map(Number);
  const [closeH, closeM] = todaySlot.closeTime.split(':').map(Number);

  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const openMinutes = openH * 60 + openM;
  const closeMinutes = closeH * 60 + closeM;

  if (nowMinutes >= openMinutes && nowMinutes <= closeMinutes) {
    return {
      isOpen: true,
      label: 'Open Now',
      detail: `Open today until ${formatTime12h(todaySlot.closeTime)}`
    };
  }

  return {
    isOpen: false,
    label: 'Closed Now',
    detail: `Today: ${formatTime12h(todaySlot.openTime)} – ${formatTime12h(todaySlot.closeTime)}`
  };
}

export function formatTime12h(time24) {
  if (!time24 || !time24.includes(':')) return time24 || '';
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${mStr} ${suffix}`;
}
