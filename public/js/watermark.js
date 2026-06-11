(function initPrintHubWatermark() {
    'use strict';

    const WATERMARK_LABEL = 'PrintHub • МАКЕТ';
    const WATERMARK_TILE = { fontSize: 9 };

    function drawTiledWatermark(ctx, width, height) {
        const fontSize = Math.max(WATERMARK_TILE.fontSize, Math.round(Math.min(width, height) * 0.024));
        const stepX = fontSize * 6;
        const stepY = fontSize * 1.8;
        ctx.save();
        ctx.font = `600 ${fontSize}px Arial, sans-serif`;
        ctx.fillStyle = 'rgba(31, 58, 74, 0.11)';
        for (let y = -height * 0.35; y < height * 1.45; y += stepY) {
            for (let x = -width * 0.35; x < width * 1.45; x += stepX) {
                ctx.save();
                ctx.translate(x, y);
                ctx.rotate(-28 * Math.PI / 180);
                ctx.fillText(WATERMARK_LABEL, 0, 0);
                ctx.restore();
            }
        }
        ctx.restore();
    }

    function applyTiledWatermarkToDataUrl(dataUrl, width, height) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => {
                const w = width || img.naturalWidth || img.width;
                const h = height || img.naturalHeight || img.height;
                const off = document.createElement('canvas');
                off.width = w;
                off.height = h;
                const ctx = off.getContext('2d');
                ctx.drawImage(img, 0, 0, w, h);
                drawTiledWatermark(ctx, w, h);
                resolve(off.toDataURL('image/png'));
            };
            img.onerror = reject;
            img.src = dataUrl;
        });
    }

    function applyToUrl(url, width, height) {
        if (!url) return Promise.resolve(url);
        return applyTiledWatermarkToDataUrl(url, width, height).catch(() => url);
    }

    window.PrintHubWatermark = {
        LABEL: WATERMARK_LABEL,
        drawTiledWatermark,
        applyTiledWatermarkToDataUrl,
        applyToUrl,
    };
})();
