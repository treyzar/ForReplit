document.addEventListener('DOMContentLoaded', function () {
    const shipDateInput = document.getElementById('order-ship-date');
    const paymentDeadlineInput = document.getElementById('contract-payment-deadline');
    const remainingDaysSpan = document.getElementById('remaining-days');
    
    function updateRemainingDays() {
        const shipDate = new Date(shipDateInput.value);
        const paymentDeadlineDays = parseInt(paymentDeadlineInput.value, 10);
        
        if (!isNaN(shipDate.getTime()) && !isNaN(paymentDeadlineDays)) {
            const paymentDate = new Date(shipDate);
            paymentDate.setDate(paymentDate.getDate() + paymentDeadlineDays);
            
            const now = new Date();
            const timeDiff = paymentDate.getTime() - now.getTime();
            const daysRemaining = Math.ceil(timeDiff / (1000 * 3600 * 24));
            
            if (daysRemaining > 0) {
                remainingDaysSpan.textContent = `${daysRemaining} дней осталось`;
            } else if (daysRemaining === 0) {
                remainingDaysSpan.textContent = 'Сегодня последний день оплаты';
            } else {
                remainingDaysSpan.textContent = 'Срок оплаты истек';
            }
        } else {
            remainingDaysSpan.textContent = 'Некорректные данные';
        }
    }
    
    shipDateInput.addEventListener('change', updateRemainingDays);
    paymentDeadlineInput.addEventListener('change', updateRemainingDays);
    
    // Обновление каждую минуту
    setInterval(updateRemainingDays, 60000);
    
    // Начальное обновление
    updateRemainingDays();
});