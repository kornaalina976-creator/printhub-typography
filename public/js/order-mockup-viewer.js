(function () {
    'use strict';

    let viewerCounter = 0;

    function escapeAttr(value) {
        return String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/"/g, '&quot;')
            .replace(/</g, '&lt;');
    }

    function setRotation(root, deg) {
        const spinner = root.querySelector('.order-mockup-spinner');
        const slider = root.querySelector('.order-mockup-rotate');
        const normalized = ((Number(deg) % 360) + 360) % 360;
        if (spinner) {
            spinner.style.transform = `rotateY(${normalized}deg)`;
        }
        if (slider) {
            slider.value = String(Math.round(normalized));
        }
    }

    function stopAutoSpin(root) {
        const frameId = root._mockupSpinFrame;
        if (frameId) {
            cancelAnimationFrame(frameId);
            root._mockupSpinFrame = null;
        }
        root.querySelector('.order-mockup-spinner')?.classList.remove('is-auto-spin');
    }

    function startAutoSpin(root) {
        stopAutoSpin(root);
        const spinner = root.querySelector('.order-mockup-spinner');
        const slider = root.querySelector('.order-mockup-rotate');
        if (!spinner) return;

        spinner.classList.add('is-auto-spin');
        const startAngle = Number(slider?.value || 0);
        const start = performance.now();
        const duration = 4000;

        const tick = (now) => {
            const t = Math.min(1, (now - start) / duration);
            setRotation(root, startAngle + t * 360);
            if (t < 1) {
                root._mockupSpinFrame = requestAnimationFrame(tick);
            } else {
                stopAutoSpin(root);
            }
        };

        root._mockupSpinFrame = requestAnimationFrame(tick);
    }

    function initViewer(root) {
        if (!root || root.dataset.mockupInitialized === '1') {
            return;
        }

        root.dataset.mockupInitialized = '1';

        const frontUrl = root.dataset.front || '';
        const backUrl = root.dataset.back || frontUrl;
        const frontEl = root.querySelector('.order-mockup-face--front');
        const backEl = root.querySelector('.order-mockup-face--back');

        void applyWatermarkedMockupFaces(frontEl, backEl, frontUrl, backUrl);

        root.querySelector('.order-mockup-rotate')?.addEventListener('input', (event) => {
            stopAutoSpin(root);
            setRotation(root, event.target.value);
        });

        root.querySelector('.order-mockup-autospin')?.addEventListener('click', () => {
            startAutoSpin(root);
        });

        setRotation(root, 0);
    }

    function resolveStorageUrl(value) {
        if (!value) {
            return null;
        }

        const raw = String(value).trim();
        if (!raw) {
            return null;
        }

        if (raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('data:') || raw.startsWith('/')) {
            return raw;
        }

        const normalized = raw.replace(/^\/+/, '');
        if (normalized.startsWith('storage/')) {
            return `/${normalized}`;
        }

        return `/storage/${normalized}`;
    }

    function resolvePreviewUrls(preview) {
        if (!preview || typeof preview !== 'object') {
            return { frontUrl: null, backUrl: null };
        }

        const frontUrl = preview.frontUrl
            || resolveStorageUrl(preview.frontPath || preview.builderPath || preview.path);
        const backUrl = preview.backUrl
            || resolveStorageUrl(preview.backPath || preview.backBuilderPath || preview.frontPath || preview.builderPath || preview.path)
            || frontUrl;

        return { frontUrl, backUrl };
    }

    function preloadImage(url) {
        return new Promise((resolve, reject) => {
            if (!url) {
                reject(new Error('empty'));
                return;
            }

            const img = new Image();
            img.onload = () => resolve(url);
            img.onerror = () => reject(new Error('load failed'));
            img.src = url;
        });
    }

    async function applyWatermarkedMockupFaces(frontEl, backEl, frontUrl, backUrl) {
        const applyFace = async (el, url) => {
            if (!el || !url) {
                return;
            }

            try {
                await preloadImage(url);
            } catch {
                el.classList.add('order-mockup-face--missing');
                return;
            }

            const wm = window.PrintHubWatermark;
            let displayUrl = url;

            if (wm) {
                try {
                    displayUrl = await wm.applyToUrl(url) || url;
                } catch {
                    displayUrl = url;
                }
            }

            el.style.backgroundImage = `url("${displayUrl}")`;
            el.classList.remove('order-mockup-face--missing');
        };

        await Promise.all([
            applyFace(frontEl, frontUrl),
            applyFace(backEl, backUrl || frontUrl),
        ]);
    }

    function buildMarkup(options) {
        const {
            frontUrl,
            backUrl = frontUrl,
            dualSided = false,
            mockupType = 'flat',
            label = 'Макет',
            compact = false,
            downloadUrl = null,
        } = options || {};

        if (!frontUrl) {
            return '';
        }

        viewerCounter += 1;
        const id = `order-mockup-${viewerCounter}`;

        return `
            <div
                class="order-mockup-viewer${compact ? ' order-mockup-viewer--compact' : ''}"
                id="${id}"
                data-front="${escapeAttr(frontUrl)}"
                data-back="${escapeAttr(backUrl || frontUrl)}"
                data-dual="${dualSided ? '1' : '0'}"
                data-mockup="${escapeAttr(mockupType)}"
            >
                <div class="order-mockup-viewer__head">
                    <strong><i class="fas fa-cube" aria-hidden="true"></i> ${escapeAttr(label)}</strong>
                    <span class="order-mockup-viewer__hint">${dualSided ? 'Лицо и оборот · 360°' : 'Просмотр · 360°'}</span>
                </div>
                <div class="order-mockup-scene">
                    <div class="order-mockup-spinner" data-mockup="${escapeAttr(mockupType)}">
                        <div class="order-mockup-face order-mockup-face--front" role="img" aria-label="Лицевая сторона"></div>
                        <div class="order-mockup-face order-mockup-face--back" role="img" aria-label="Оборот"></div>
                    </div>
                </div>
                <div class="order-mockup-controls">
                    <label class="order-mockup-controls__label" for="${id}-rotate">Поворот</label>
                    <input type="range" class="order-mockup-rotate" id="${id}-rotate" min="0" max="360" value="0" aria-label="Поворот макета">
                    <button type="button" class="btn btn-secondary btn-sm order-mockup-autospin">
                        <i class="fas fa-sync-alt" aria-hidden="true"></i> Оборот 360°
                    </button>
                    ${downloadUrl ? `
                        <a class="btn btn-primary btn-sm order-mockup-download" href="${escapeAttr(downloadUrl)}" download target="_blank" rel="noopener">
                            <i class="fas fa-download" aria-hidden="true"></i> Скачать макет
                        </a>
                    ` : ''}
                </div>
                <div class="order-mockup-flat-preview">
                    <img src="${escapeAttr(frontUrl)}" alt="${escapeAttr(label)}" loading="lazy">
                </div>
            </div>
        `;
    }

    function collectMockupsFromOrder(order) {
        const mockups = [];
        const items = Array.isArray(order?.items) ? order.items : [];

        items.forEach((item) => {
            const preview = item.params?.designPreview;
            const { frontUrl, backUrl } = resolvePreviewUrls(preview);
            if (frontUrl) {
                mockups.push({
                    label: item.name || 'Макет',
                    frontUrl,
                    backUrl: backUrl || frontUrl,
                    dualSided: Boolean(preview?.dualSided),
                    mockupType: preview?.mockupType || item.type || 'flat',
                    downloadUrl: frontUrl,
                });
            }
        });

        if (!mockups.length && order?.clientDesignFileUrl) {
            mockups.push({
                label: 'Макет клиента',
                frontUrl: order.clientDesignFileUrl,
                backUrl: order.clientDesignFileUrl,
                dualSided: false,
                mockupType: 'flat',
                downloadUrl: order.clientDesignFileUrl,
            });
            return mockups;
        }

        items.forEach((item) => {
            if (mockups.some((entry) => entry.label === (item.name || 'Макет'))) {
                return;
            }

            const images = (item.images || []).filter((img) => img?.type?.startsWith('image/') && img.data);
            if (images.length > 0) {
                mockups.push({
                    label: item.name || 'Макет',
                    frontUrl: images[0].data,
                    backUrl: images[1]?.data || images[0].data,
                    dualSided: images.length > 1,
                    mockupType: item.type || 'flat',
                });
            }
        });

        if (!mockups.length && order?.clientDesignFileUrl) {
            mockups.push({
                label: 'Макет клиента',
                frontUrl: order.clientDesignFileUrl,
                backUrl: order.clientDesignFileUrl,
                dualSided: false,
                mockupType: 'flat',
                downloadUrl: order.clientDesignFileUrl,
            });
        }

        if (!mockups.length && order?.designFileUrl) {
            mockups.push({
                label: 'Макет для печати',
                frontUrl: order.designFileUrl,
                backUrl: order.designFileUrl,
                dualSided: false,
                mockupType: 'flat',
                downloadUrl: order.designFileUrl,
            });
        }

        return mockups;
    }

    function buildOrderMockupsSection(order, compact = false) {
        const mockups = collectMockupsFromOrder(order);
        if (!mockups.length) {
            return `
                <div class="order-mockups-section order-mockups-section--empty">
                    <p class="order-mockups-section__title">
                        <i class="fas fa-palette" aria-hidden="true"></i> Макет заказа
                    </p>
                    <p class="order-mockups-empty">Макет не прикреплён. Клиент оформляет его в <a href="constructor.html">конструкторе</a> → калькулятор → корзина.</p>
                </div>
            `;
        }

        const viewers = mockups.map((mockup) => buildMarkup({ ...mockup, compact })).join('');

        return `
            <div class="order-mockups-section">
                <p class="order-mockups-section__title">
                    <i class="fas fa-palette" aria-hidden="true"></i> Макет заказа
                </p>
                <div class="order-mockups-grid">${viewers}</div>
            </div>
        `;
    }

    function initAll(root) {
        const scope = root && root.querySelectorAll ? root : document;
        scope.querySelectorAll('.order-mockup-viewer').forEach(initViewer);
    }

    window.OrderMockupViewer = {
        buildMarkup,
        collectMockupsFromOrder,
        buildOrderMockupsSection,
        initAll,
    };
})();
