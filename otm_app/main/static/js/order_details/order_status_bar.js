document.addEventListener('DOMContentLoaded', function() {
  // читаем статус
  const status = document.getElementById('detail_order_status').dataset.orderStatus;
  updateCompactProgress(status);
});

function updateCompactProgress(orderStatus) {
  const steps = document.querySelectorAll('.compact-progress-steps .step');
  const line  = document.getElementById('compactProgressLine');
  let count = 0;
  switch (orderStatus) {
    case 'N': count = 1; break;
    case 'P': count = 2; break;
    case 'C': count = 3; break;
    case 'T': case 'A': count = 4; break;
    default: count = 0;
  }
  steps.forEach((li, idx) => {
    li.classList.remove('active','completed');
    if (idx < count-1) li.classList.add('completed');
    if (idx === count-1) li.classList.add('active');
  });
  const pct = count === 0
    ? 0
    : ((count-1) / (steps.length-1)) * 100;
  line.style.width = pct + '%';
}