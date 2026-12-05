export function orderCode(id) {
  return `PO-${String(id).padStart(4, '0')}`;
}

export function formatDate(iso) {
  if (!iso) return '';
  const [year, month, day] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(year, month - 1, day));
}

export function daysUntil(dueDate, today) {
  const [fromYear, fromMonth, fromDay] = today.split('-').map(Number);
  const [toYear, toMonth, toDay] = dueDate.split('-').map(Number);
  const fromUtc = Date.UTC(fromYear, fromMonth - 1, fromDay);
  const toUtc = Date.UTC(toYear, toMonth - 1, toDay);
  return Math.round((toUtc - fromUtc) / 86400000);
}

export function dueHint(dueDate, status, today) {
  if (!today) return '';
  if (status === 'Completed') return 'Closed';
  const days = daysUntil(dueDate, today);
  if (days < 0) {
    const count = Math.abs(days);
    return `${count} day${count === 1 ? '' : 's'} overdue`;
  }
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  return `Due in ${days} days`;
}

export function priorityBand(score) {
  if (score >= 80) return 'Critical';
  if (score >= 60) return 'High';
  if (score >= 40) return 'Medium';
  return 'Low';
}

export function isOverdue(order, today) {
  return Boolean(today) && order.status !== 'Completed' && order.dueDate < today;
}

export function actionLabel(order) {
  if (order.nextStatus === 'In Progress') return 'Start';
  if (order.nextStatus === 'Completed') return 'Complete';
  return 'Done';
}
