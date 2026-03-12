function updateClock() {
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const clockEl = document.getElementById('clock');
    if (clockEl) {
        clockEl.textContent = timeStr;
    }
}
setInterval(updateClock, 1000);
updateClock();
