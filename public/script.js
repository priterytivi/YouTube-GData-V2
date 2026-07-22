// Đổi màu tab khi bấm dưới Bottom Navigation
function switchTab(element) {
    const tabs = document.querySelectorAll('.nav-item');
    tabs.forEach(tab => tab.classList.remove('active'));
    element.classList.add('active');
}

// Bấm vào video bất kỳ để mở màn hình "Watch Player"
document.querySelectorAll('.video-card').forEach(card => {
    card.addEventListener('click', () => {
        document.getElementById('watch-player').classList.remove('hidden');
    });
});

// Bấm nút mũi tên xuống để đóng màn hình xem video
function closePlayer() {
    document.getElementById('watch-player').classList.add('hidden');
}
