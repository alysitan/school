/**
 * 篇章页面通用脚本
 * 处理页面交互与导航
 */

document.addEventListener('DOMContentLoaded', function () {
    // --- Illusion image click toggle ---
    var illusionImage = document.getElementById('illusion-image');
    if (illusionImage) {
        var flipped = false;
        illusionImage.addEventListener('click', function () {
            flipped = !flipped;
            if (flipped) {
                illusionImage.style.transform = 'scaleX(-1)';
            } else {
                illusionImage.style.transform = 'scaleX(1)';
            }
        });
    }

    // --- Keyboard navigation ---
    document.addEventListener('keydown', function (e) {
        var btnNext = document.getElementById('btn-next');
        var btnPrev = document.getElementById('btn-prev');

        if (e.key === 'ArrowRight' || e.key === ' ') {
            if (btnNext) btnNext.click();
        }
        if (e.key === 'ArrowLeft') {
            if (btnPrev) btnPrev.click();
        }
        if (e.key === 'Escape') {
            window.location.href = 'classroom.html';
        }
    });
});
