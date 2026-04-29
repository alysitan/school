/**
 * 想法变色龙 情绪ABC大侦探 - 课程主页脚本
 * 处理页面交互、动画与导航
 */

document.addEventListener('DOMContentLoaded', function () {
    // --- Card click handlers ---
    var cardClassroom = document.getElementById('card-classroom');
    if (cardClassroom) {
        cardClassroom.addEventListener('click', function (e) {
            // Navigate to the classroom page (will be created later for the 6 chapters)
            // For now, prevent default if classroom.html does not exist yet
            // e.preventDefault();
            // alert('即将进入课堂...');
        });
    }

    // --- Utility button handlers ---
    var btnQrcode = document.getElementById('btn-qrcode');
    if (btnQrcode) {
        btnQrcode.addEventListener('click', function () {
            var target = window.location.origin + window.location.pathname.replace(/[^/]*$/, 'index.html');
            if (!/^https?:/i.test(window.location.href)) {
                alert('请先用一键启动脚本打开网站，再生成二维码。');
                return;
            }
            window.location.href = 'competition.html?url=' + encodeURIComponent(target);
        });
    }

    var btnAccessibility = document.getElementById('btn-accessibility');
    if (btnAccessibility) {
        btnAccessibility.addEventListener('click', function () {
            // Placeholder for accessibility functionality
        });
    }

    // --- Ripple effect on card click ---
    var cards = document.querySelectorAll('.card-item');
    cards.forEach(function (card) {
        card.addEventListener('mousedown', function (e) {
            var rect = card.getBoundingClientRect();
            var ripple = document.createElement('span');
            ripple.className = 'ripple-effect';
            ripple.style.left = (e.clientX - rect.left) + 'px';
            ripple.style.top = (e.clientY - rect.top) + 'px';
            card.appendChild(ripple);
            setTimeout(function () {
                ripple.remove();
            }, 600);
        });
    });
});
