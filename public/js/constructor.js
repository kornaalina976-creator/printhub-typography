(function initConstructor() {
    const CATEGORIES = [
        { id: 'visiting-cards', name: 'Визитки', icon: 'id-card', description: '90×50 мм, деловой формат' },
        { id: 'flyers', name: 'Листовки', icon: 'file-alt', description: 'А4, А5, евроформат' },
        { id: 'calendars', name: 'Календари', icon: 'calendar', description: 'Квартальный, домик, карманный' },
        { id: 'badges', name: 'Бейджи', icon: 'id-badge', description: 'Пластик, магнит, ламинат' },
    ];

    const CANVAS_BY_TYPE = {
        'visiting-card': { width: 540, height: 300, label: '90×50 мм' },
        'visiting-card-soft-touch': { width: 540, height: 300, label: '90×50 мм' },
        'visiting-card-thick': { width: 540, height: 300, label: '90×50 мм' },
        flyer: { width: 420, height: 594, label: 'А4' },
        'flyer-a5': { width: 297, height: 420, label: 'А5' },
        'flyer-euro': { width: 630, height: 300, label: '210×100 мм' },
        calendar: { width: 480, height: 360, label: 'Квартальный' },
        'calendar-desk': { width: 480, height: 340, label: 'Настольный домик' },
        'calendar-pocket': { width: 300, height: 200, label: 'Карманный' },
        badge: { width: 320, height: 500, label: 'Вертикальный бейдж' },
        'badge-magnet': { width: 320, height: 500, label: 'Бейдж на магните' },
        'badge-laminated': { width: 320, height: 500, label: 'Ламинированный' },
    };

    const STORAGE_KEY = 'ph_constructor_design';

    function getWatermarkLabel() {
        return window.PrintHubWatermark?.LABEL || 'PrintHub • МАКЕТ';
    }

    function isWatermarkLikeObject(obj) {
        if (!obj || obj.phGuide) return false;
        if (obj.phWatermark) return true;
        const text = String(obj.text || '').trim();
        const label = getWatermarkLabel();
        if (text === label) return true;
        return text.includes('PrintHub') && text.includes('МАКЕТ');
    }

    function isWatermarkLikeJsonObject(obj) {
        if (!obj) return false;
        if (obj.phWatermark) return true;
        const text = String(obj.text || '').trim();
        const label = getWatermarkLabel();
        if (text === label) return true;
        return text.includes('PrintHub') && text.includes('МАКЕТ');
    }

    function purgeWatermarkObjectsFromCanvas() {
        if (!canvas) return false;
        const stale = canvas.getObjects().filter(isWatermarkLikeObject);
        if (!stale.length) return false;
        stale.forEach((obj) => canvas.remove(obj));
        canvas.requestRenderAll();
        return true;
    }

    const TEMPLATE_PALETTE = {
        navy: '#173243',
        navyMid: '#1f3a4a',
        accent: '#d6672a',
        accentSoft: '#e8945a',
        mint: '#2d6a3e',
        mintSoft: '#4d8f62',
        cream: '#faf6f0',
        ice: '#b8d4e3',
        iceLight: '#e8f4fc',
        text: '#173243',
        textMuted: '#5a6d78',
        white: '#ffffff',
    };

    /** Стартовый шаблон — свой для каждого типа продукции */
    const DEFAULT_TEMPLATE_BY_TYPE = {
        'visiting-card': 'modern-left',
        'visiting-card-soft-touch': 'split',
        'visiting-card-thick': 'classic',
        flyer: 'footer-bold',
        'flyer-a5': 'diagonal',
        'flyer-euro': 'modern-right',
        calendar: 'centered',
        'calendar-desk': 'corner-glow',
        'calendar-pocket': 'minimal',
        badge: 'modern-right',
        'badge-magnet': 'footer-bold',
        'badge-laminated': 'diagonal',
    };

    const PRODUCT_VISUAL = {
        'visiting-card': { mockup: 'card', dualSided: true, shapeLabel: 'Визитка · двусторонняя' },
        'visiting-card-soft-touch': { mockup: 'card', dualSided: true, shapeLabel: 'Визитка Soft Touch' },
        'visiting-card-thick': { mockup: 'card', dualSided: true, shapeLabel: 'Визитка плотная' },
        flyer: { mockup: 'flyer', dualSided: false, shapeLabel: 'Листовка · одна сторона' },
        'flyer-a5': { mockup: 'flyer', dualSided: false, shapeLabel: 'Листовка А5' },
        'flyer-euro': { mockup: 'flyer', dualSided: false, shapeLabel: 'Еврофлаер' },
        calendar: { mockup: 'calendar-trio', dualSided: true, shapeLabel: 'Календарь квартальный · 3 блока', trioPanels: true },
        'calendar-desk': { mockup: 'calendar-tent', dualSided: true, shapeLabel: 'Календарь-домик · двусторонний' },
        'calendar-pocket': { mockup: 'calendar-pocket', dualSided: true, shapeLabel: 'Карманный календарь' },
        badge: { mockup: 'badge', dualSided: true, shapeLabel: 'Бейдж · двусторонний' },
        'badge-magnet': { mockup: 'badge', dualSided: true, shapeLabel: 'Бейдж на магните' },
        'badge-laminated': { mockup: 'badge', dualSided: true, shapeLabel: 'Бейдж ламинированный' },
    };

    let products = [];
    let selectedCategory = null;
    let selectedProduct = null;
    let canvas = null;
    let currentStep = 1;
    let currentSide = 'front';
    let sidesData = { front: null, back: null };
    let previewSpinFrame = null;
    let currentTemplateKey = 'classic';

    const panelCategory = document.getElementById('panelCategory');
    const panelProduct = document.getElementById('panelProduct');
    const panelEditor = document.getElementById('panelEditor');
    const categoryGrid = document.getElementById('categoryGrid');
    const productGrid = document.getElementById('productGrid');
    const productPanelHint = document.getElementById('productPanelHint');
    const stepIndicators = document.querySelectorAll('.constructor-step-badge');
    const constructorToast = document.getElementById('constructorToast');

    function showToast(message) {
        if (!constructorToast) return;
        constructorToast.textContent = message;
        constructorToast.classList.add('is-visible');
        setTimeout(() => constructorToast.classList.remove('is-visible'), 4500);
    }

    function setStep(step) {
        currentStep = step;
        panelCategory.classList.toggle('is-visible', step === 1);
        panelProduct.classList.toggle('is-visible', step === 2);
        panelEditor.classList.toggle('is-visible', step === 3);

        stepIndicators.forEach((badge) => {
            const n = Number(badge.dataset.step);
            badge.classList.remove('is-active', 'is-done');
            if (n === step) badge.classList.add('is-active');
            if (n < step) badge.classList.add('is-done');
        });
    }

    function getCanvasSpec(type) {
        return CANVAS_BY_TYPE[type] || { width: 400, height: 400, label: 'Стандарт' };
    }

    function getProductVisual(type) {
        return PRODUCT_VISUAL[type] || { mockup: 'flat', dualSided: false, shapeLabel: 'Макет' };
    }

    function productSupportsDualSide(type) {
        return Boolean(getProductVisual(type).dualSided);
    }

    function getCanvasJsonForSide() {
        if (!canvas) return null;
        const json = canvas.toJSON(['phDesign', '__layerUid', 'phWatermark', 'phGuide']);
        const parsed = typeof json === 'string' ? JSON.parse(json) : json;
        parsed.objects = (parsed.objects || []).filter((o) => !o.phWatermark && !o.phGuide && !isWatermarkLikeJsonObject(o));
        return JSON.stringify(parsed);
    }

    function persistCurrentSide() {
        if (!canvas || !selectedProduct) return;
        const visual = getProductVisual(selectedProduct.type);
        if (!visual.dualSided) return;
        sidesData[currentSide] = {
            json: getCanvasJsonForSide(),
            bgColor: canvas.backgroundColor || '#ffffff',
        };
    }

    function loadCanvasFromSideState(state, fallbackTemplate) {
        if (!canvas || !state?.json) {
            if (fallbackTemplate) applyTemplate(fallbackTemplate);
            return;
        }
        canvas.loadFromJSON(state.json, () => {
            canvas.setBackgroundColor(state.bgColor || '#ffffff', () => {
                purgeWatermarkObjectsFromCanvas();
                canvas.getObjects().forEach((obj) => {
                    if (isDesignObject(obj)) {
                        obj.set({ selectable: true, evented: true, hasControls: true });
                    }
                });
                assignLayerIds();
                addPrintGuides();
                syncWatermark({ purge: true, guides: true, overlay: false });
                canvas.requestRenderAll();
                updateSelectionPanel();
                refreshLayersList();
                schedule3dPreview(700);
            });
        });
    }

    function switchDesignSide(side) {
        if (!canvas || !selectedProduct || side === currentSide) return;
        persistCurrentSide();
        currentSide = side;

        document.querySelectorAll('.side-switch-btn').forEach((btn) => {
            btn.classList.toggle('is-active', btn.dataset.side === side);
        });

        const visual = getProductVisual(selectedProduct.type);
        const stored = sidesData[side];
        if (stored) {
            loadCanvasFromSideState(stored);
        } else if (side === 'back') {
            applyTemplate(currentTemplateKey, { backSide: true });
        } else {
            applyTemplate(currentTemplateKey);
        }

        const label = document.getElementById('mockupShapeLabel');
        if (label) {
            label.textContent = `${visual.shapeLabel} · ${side === 'front' ? 'лицевая' : 'оборот'}`;
        }
    }

    function applyProductMockupUI(type) {
        const visual = getProductVisual(type);
        const wrap = document.getElementById('productMockupWrap');
        const spinner = document.getElementById('preview3dSpinner');
        const label = document.getElementById('mockupShapeLabel');
        const sideSwitcher = document.getElementById('sideSwitcher');
        const hintDual = document.getElementById('hintDualSide');
        const previewHint = document.getElementById('preview3dHint');

        if (wrap) wrap.dataset.mockup = visual.mockup || 'flat';
        if (spinner) spinner.dataset.mockup = visual.mockup || 'flat';
        if (label) label.textContent = visual.shapeLabel || 'Макет';

        if (sideSwitcher) sideSwitcher.hidden = !visual.dualSided;
        if (hintDual) hintDual.hidden = !visual.dualSided;
        if (previewHint) {
            previewHint.textContent = visual.dualSided
                ? 'Крутите 360° — увидите лицевую и оборотную стороны'
                : 'Поверните, чтобы оценить макет перед заказом';
        }
    }

    function addTrioPanelGuides() {
        if (!canvas || !selectedProduct) return;
        const visual = getProductVisual(selectedProduct.type);
        if (!visual.trioPanels) return;

        const w = canvas.getWidth();
        const h = canvas.getHeight();
        [1 / 3, 2 / 3].forEach((ratio) => {
            const line = new fabric.Line([w * ratio, 0, w * ratio, h], {
                stroke: 'rgba(23, 50, 67, 0.2)',
                strokeWidth: 2,
                strokeDashArray: [8, 6],
                selectable: false,
                evented: false,
                phGuide: true,
            });
            canvas.add(line);
        });

        ['I кв.', 'II кв.', 'III кв.'].forEach((text, index) => {
            const block = new fabric.Text(text, {
                left: w * (index / 3) + w / 6,
                top: h * 0.04,
                fontSize: Math.max(11, w * 0.028),
                fill: 'rgba(23, 50, 67, 0.35)',
                fontFamily: 'Arial, sans-serif',
                originX: 'center',
                originY: 'top',
                selectable: false,
                evented: false,
                phGuide: true,
            });
            canvas.add(block);
        });
        canvas.renderAll();
    }

    function setPreview3dRotation(deg) {
        const spinner = document.getElementById('preview3dSpinner');
        const slider = document.getElementById('preview3dRotate');
        const normalized = ((Number(deg) % 360) + 360) % 360;
        if (spinner) spinner.style.transform = `rotateY(${normalized}deg)`;
        if (slider) slider.value = String(Math.round(normalized));
    }

    function captureSidePreviewUrl(side) {
        return new Promise((resolve) => {
            const state = sidesData[side];
            if (!state?.json || !canvas) {
                resolve(null);
                return;
            }

            const w = canvas.getWidth();
            const h = canvas.getHeight();
            const el = document.createElement('canvas');
            const snapshot = new fabric.StaticCanvas(el, { width: w, height: h });

            snapshot.loadFromJSON(state.json, () => {
                snapshot.setBackgroundColor(state.bgColor || '#ffffff', () => {
                    const exportPreview = () => {
                        snapshot.renderAll();
                        const url = snapshot.toDataURL({
                            format: 'png',
                            quality: 1,
                            multiplier: 2,
                        });
                        snapshot.dispose();
                        resolve(url);
                    };

                    const images = snapshot.getObjects().filter((obj) => obj.type === 'image');
                    if (!images.length) {
                        exportPreview();
                        return;
                    }

                    let pending = images.length;
                    const tryFinish = () => {
                        pending -= 1;
                        if (pending <= 0) {
                            exportPreview();
                        }
                    };

                    images.forEach((obj) => {
                        if (obj._element?.complete) {
                            tryFinish();
                            return;
                        }
                        obj.once?.('loaded', tryFinish);
                        setTimeout(tryFinish, 800);
                    });
                });
            });
        });
    }

    let preview3dTimer = null;
    let preview3dGeneration = 0;
    let preview3dInFlight = false;

    function schedule3dPreview(delay = 1400) {
        if (!canvas || !selectedProduct) return;
        clearTimeout(preview3dTimer);
        preview3dTimer = setTimeout(() => {
            void run3dPreviewUpdate();
        }, delay);
    }

    function update3dPreview() {
        schedule3dPreview(350);
    }

    async function run3dPreviewUpdate() {
        if (!canvas || !selectedProduct) return;
        if (preview3dInFlight) {
            schedule3dPreview(500);
            return;
        }

        preview3dInFlight = true;
        const generation = ++preview3dGeneration;

        persistCurrentSide();

        const frontEl = document.getElementById('preview3dFront');
        const backEl = document.getElementById('preview3dBack');
        if (!frontEl || !backEl) {
            preview3dInFlight = false;
            return;
        }

        const visual = getProductVisual(selectedProduct.type);

        try {
            let frontUrl = null;
            let backUrl = null;

            if (visual.dualSided) {
                frontUrl = await captureSidePreviewUrl('front');
                if (generation !== preview3dGeneration) return;
                backUrl = sidesData.back?.json
                    ? await captureSidePreviewUrl('back')
                    : frontUrl;
            } else {
                setGuidesVisible(false);
                canvas.renderAll();
                frontUrl = canvas.toDataURL({ format: 'png', quality: 1, multiplier: 1 });
                backUrl = frontUrl;
                setGuidesVisible(true);
            }

            if (generation !== preview3dGeneration) return;

            const previewMult = visual.dualSided ? 2 : 1;
            if (frontUrl) frontUrl = await applyPreviewWatermark(frontUrl, previewMult);
            if (generation !== preview3dGeneration) return;
            if (backUrl) backUrl = await applyPreviewWatermark(backUrl, previewMult);
            if (generation !== preview3dGeneration) return;

            frontEl.style.backgroundImage = frontUrl ? `url(${frontUrl})` : 'none';
            backEl.style.backgroundImage = backUrl ? `url(${backUrl})` : 'none';
        } finally {
            preview3dInFlight = false;
        }
    }

    function startPreview360Spin() {
        stopPreview360Spin();
        const spinner = document.getElementById('preview3dSpinner');
        if (spinner) spinner.classList.add('is-auto-spin');
        let angle = Number(document.getElementById('preview3dRotate')?.value || 0);
        const start = performance.now();
        const duration = 4000;

        const tick = (now) => {
            const t = Math.min(1, (now - start) / duration);
            angle = (Number(document.getElementById('preview3dRotate')?.value || 0) + t * 360) % 360;
            setPreview3dRotation(angle);
            if (t < 1) {
                previewSpinFrame = requestAnimationFrame(tick);
            } else {
                stopPreview360Spin();
            }
        };
        previewSpinFrame = requestAnimationFrame(tick);
    }

    function stopPreview360Spin() {
        if (previewSpinFrame) cancelAnimationFrame(previewSpinFrame);
        previewSpinFrame = null;
        document.getElementById('preview3dSpinner')?.classList.remove('is-auto-spin');
    }

    function renderCategories() {
        categoryGrid.innerHTML = CATEGORIES.map((cat) => `
            <button type="button" class="category-card" data-category="${cat.id}">
                <i class="fas fa-${cat.icon}"></i>
                <h3>${cat.name}</h3>
                <p>${cat.description}</p>
            </button>
        `).join('');

        categoryGrid.querySelectorAll('.category-card').forEach((card) => {
            card.addEventListener('click', () => {
                selectedCategory = card.dataset.category;
                const cat = CATEGORIES.find((c) => c.id === selectedCategory);
                productPanelHint.textContent = cat
                    ? `Категория: ${cat.name}. Выберите конкретный продукт.`
                    : '';
                renderProducts();
                setStep(2);
            });
        });
    }

    function renderProducts() {
        const list = products.filter((p) => p.category === selectedCategory);
        if (!list.length) {
            productGrid.innerHTML = '<p style="text-align:center;grid-column:1/-1;">Нет активных товаров в этой категории.</p>';
            return;
        }

        productGrid.innerHTML = list.map((p) => {
            const spec = getCanvasSpec(p.type);
            return `
                <button type="button" class="product-pick-card" data-product-id="${p.id}">
                    <i class="fas fa-${p.image || 'box'}"></i>
                    <h3>${escapeHtml(p.name)}</h3>
                    <p>${escapeHtml(p.description || '')}</p>
                    <span class="format-tag">${spec.label}</span>
                </button>
            `;
        }).join('');

        productGrid.querySelectorAll('.product-pick-card').forEach((card) => {
            card.addEventListener('click', () => {
                const id = Number(card.dataset.productId);
                selectedProduct = products.find((p) => p.id === id);
                if (selectedProduct) {
                    initEditor();
                    setStep(3);
                }
            });
        });
    }

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    function drawTiledWatermark(ctx, width, height) {
        window.PrintHubWatermark?.drawTiledWatermark(ctx, width, height);
    }

    function applyTiledWatermarkToDataUrl(dataUrl, width, height) {
        if (window.PrintHubWatermark) {
            return window.PrintHubWatermark.applyTiledWatermarkToDataUrl(dataUrl, width, height);
        }
        return Promise.resolve(dataUrl);
    }

    async function applyPreviewWatermark(dataUrl, multiplier = 1) {
        if (!dataUrl || !canvas) return dataUrl;
        const w = canvas.getWidth() * multiplier;
        const h = canvas.getHeight() * multiplier;
        return applyTiledWatermarkToDataUrl(dataUrl, w, h);
    }

    function renderWatermarkOverlay() {
        if (!canvas) return;
        const layer = document.getElementById('canvasWatermarkLayer');
        if (!layer) return;

        const w = canvas.getWidth();
        const h = canvas.getHeight();
        let overlayCanvas = layer.querySelector('canvas');
        if (!overlayCanvas) {
            overlayCanvas = document.createElement('canvas');
            overlayCanvas.setAttribute('aria-hidden', 'true');
            layer.appendChild(overlayCanvas);
        }

        overlayCanvas.width = w;
        overlayCanvas.height = h;
        overlayCanvas.style.width = `${w}px`;
        overlayCanvas.style.height = `${h}px`;

        layer.style.width = `${w}px`;
        layer.style.height = `${h}px`;

        const ctx = overlayCanvas.getContext('2d');
        ctx.clearRect(0, 0, w, h);
        drawTiledWatermark(ctx, w, h);
    }

    let watermarkSizeKey = '';

    function ensureWatermarkOverlay() {
        if (!canvas) return;
        const layer = document.getElementById('canvasWatermarkLayer');
        if (!layer) return;

        const w = canvas.getWidth();
        const h = canvas.getHeight();
        const key = `${w}x${h}`;
        if (watermarkSizeKey === key && layer.querySelector('canvas')) {
            return;
        }

        watermarkSizeKey = key;
        renderWatermarkOverlay();
        setWatermarkVisible(true);
    }

    function syncWatermark(options = {}) {
        const { purge = true, guides = true, overlay = true } = options;
        let purged = false;
        if (purge) {
            purged = purgeWatermarkObjectsFromCanvas();
        }
        if (overlay) {
            ensureWatermarkOverlay();
        }
        if (guides) {
            raisePrintGuides();
        }
        if (purged) refreshLayersList();
    }

    function setWatermarkVisible(visible) {
        const layer = document.getElementById('canvasWatermarkLayer');
        if (layer) layer.classList.toggle('is-hidden', !visible);
    }

    function setGuidesVisible(visible) {
        if (!canvas) return;
        canvas.getObjects().filter((o) => o.phGuide).forEach((o) => {
            o.visible = visible;
        });
    }

    function exportPngDataUrl(multiplier = 2) {
        setGuidesVisible(false);
        canvas.renderAll();
        const url = canvas.toDataURL({
            format: 'png',
            quality: 1,
            multiplier,
        });
        setGuidesVisible(true);
        return url;
    }

    function removePrintGuides() {
        if (!canvas) return;
        canvas.getObjects().filter((o) => o.phGuide).forEach((o) => canvas.remove(o));
    }

    function addPrintGuides() {
        if (!canvas) return;
        removePrintGuides();
        const w = canvas.getWidth();
        const h = canvas.getHeight();
        const margin = Math.round(Math.min(w, h) * 0.04);

        const trim = new fabric.Rect({
            left: 0,
            top: 0,
            width: w,
            height: h,
            fill: 'transparent',
            stroke: '#bdc3c7',
            strokeWidth: 1,
            strokeDashArray: [4, 4],
            selectable: false,
            evented: false,
            phGuide: true,
        });

        const safe = new fabric.Rect({
            left: margin,
            top: margin,
            width: w - margin * 2,
            height: h - margin * 2,
            fill: 'transparent',
            stroke: '#e74c3c',
            strokeWidth: 1.5,
            strokeDashArray: [8, 5],
            selectable: false,
            evented: false,
            phGuide: true,
        });

        canvas.add(trim, safe);
        addTrioPanelGuides();
        raisePrintGuides();
        canvas.renderAll();
    }

    function raisePrintGuides() {
        if (!canvas) return;
        canvas.getObjects().filter((o) => o.phGuide).forEach((o) => canvas.bringToFront(o));
    }

    function isDesignObject(obj) {
        return Boolean(obj && !obj.phGuide && !isWatermarkLikeObject(obj));
    }

    function getLayerLabel(obj, layerNumber) {
        if (!obj) return 'Объект';
        const num = layerNumber ? ` №${layerNumber}` : '';

        if (obj.type === 'textbox' || obj.type === 'i-text' || obj.type === 'text') {
            const t = (obj.text || '').trim().replace(/\s+/g, ' ').slice(0, 22);
            return t ? `Текст: ${t}` : `Текст${num}`;
        }
        if (obj.type === 'image') return `Изображение${num}`;
        if (obj.type === 'circle') return `Круг${num}`;
        if (obj.type === 'line') return `Линия${num}`;
        if (obj.type === 'rect') {
            const hasFill = obj.fill && obj.fill !== 'transparent';
            return hasFill ? `Плашка${num}` : `Рамка${num}`;
        }
        return `Элемент${num}`;
    }

    function getActiveLayerUidSet() {
        const set = new Set();
        if (!canvas) return set;

        const active = canvas.getActiveObject();
        if (!active) return set;

        if (active.type === 'activeSelection' && typeof active.getObjects === 'function') {
            active.getObjects().filter(isDesignObject).forEach((o) => {
                if (o.__layerUid) set.add(o.__layerUid);
            });
            return set;
        }

        if (isDesignObject(active) && active.__layerUid) {
            set.add(active.__layerUid);
        }
        return set;
    }

    function selectLayerByUid(uid) {
        const obj = canvas.getObjects().find((o) => o.__layerUid === uid);
        if (!obj) return;
        canvas.discardActiveObject();
        canvas.setActiveObject(obj);
        canvas.requestRenderAll();
        updateSelectionPanel();
    }

    function refreshLayersList() {
        const listEl = document.getElementById('layersList');
        if (!listEl || !canvas) return;

        const objects = canvas.getObjects().filter(isDesignObject);
        const activeUids = getActiveLayerUidSet();
        const reversed = [...objects].reverse();

        if (!objects.length) {
            listEl.innerHTML = '<li class="layers-empty">Пока нет элементов — добавьте текст или фигуру</li>';
            return;
        }

        listEl.innerHTML = reversed.map((obj, index) => {
            const layerNumber = reversed.length - index;
            const isActive = activeUids.has(obj.__layerUid);
            const label = escapeHtml(getLayerLabel(obj, layerNumber));
            return `<li><button type="button" class="layer-item-btn${isActive ? ' is-active-layer' : ''}" data-layer-id="${obj.__layerUid}" aria-pressed="${isActive}">${label}</button></li>`;
        }).join('');

        listEl.querySelectorAll('.layer-item-btn').forEach((btn) => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                selectLayerByUid(btn.dataset.layerId);
            });
        });
    }

    function assignLayerIds() {
        if (!canvas) return;
        canvas.getObjects().filter(isDesignObject).forEach((obj, index) => {
            if (!obj.__layerUid) obj.__layerUid = `layer-${Date.now()}-${index}`;
        });
    }

    function initEditorTabs() {
        document.querySelectorAll('.editor-tab').forEach((tab) => {
            tab.addEventListener('click', () => {
                const name = tab.dataset.tab;
                document.querySelectorAll('.editor-tab').forEach((t) => t.classList.remove('is-active'));
                document.querySelectorAll('.editor-tab-panel').forEach((p) => p.classList.remove('is-active'));
                tab.classList.add('is-active');
                document.querySelector(`[data-tab-panel="${name}"]`)?.classList.add('is-active');
            });
        });
    }

    function objectSupportsFill(obj) {
        if (!obj || obj.type === 'image') return false;
        if (obj.type === 'textbox' || obj.type === 'i-text' || obj.type === 'text') return true;
        return Boolean(obj.fill && obj.fill !== 'transparent');
    }

    function objectSupportsStroke(obj) {
        if (!obj) return false;
        return ['image', 'textbox', 'i-text', 'text', 'rect', 'circle', 'line', 'path', 'polygon', 'triangle'].includes(obj.type);
    }

    function applyStrokeToObject(obj, color, width) {
        if (!objectSupportsStroke(obj)) return;

        let nextWidth = width != null ? Number(width) : Number(obj.strokeWidth || 0);
        if (nextWidth <= 0) {
            if (obj.type === 'image') {
                nextWidth = 4;
            } else if (obj.type === 'textbox' || obj.type === 'i-text' || obj.type === 'text') {
                nextWidth = Math.max(2, Math.round((obj.fontSize || 24) * 0.1));
            } else {
                nextWidth = 2;
            }
        }

        const updates = {
            stroke: color,
            strokeWidth: nextWidth,
            strokeUniform: true,
            dirty: true,
        };

        if (obj.type === 'image') {
            updates.objectCaching = false;
        }

        if (obj.type === 'textbox' || obj.type === 'i-text' || obj.type === 'text') {
            updates.paintFirst = 'fill';
            updates.strokeLineJoin = 'round';
        }

        obj.set(updates);

        if (obj.type === 'image' && typeof obj._resetCache === 'function') {
            obj._resetCache();
        }
    }

    function fitAndCenterImage(img) {
        const cw = canvas.getWidth();
        const ch = canvas.getHeight();
        const baseW = img.width || img.getScaledWidth?.() || 1;
        const baseH = img.height || img.getScaledHeight?.() || 1;
        const maxW = cw * 0.65;
        const maxH = ch * 0.65;
        const scale = Math.min(maxW / baseW, maxH / baseH, 1);
        img.set({
            scaleX: scale,
            scaleY: scale,
            originX: 'center',
            originY: 'center',
            left: cw / 2,
            top: ch / 2,
            selectable: true,
            evented: true,
            hasControls: true,
            strokeUniform: true,
            strokeWidth: 0,
            phDesign: true,
        });
        img.setCoords();
    }

    function applyColorToSelection(color) {
        const obj = getActiveDesignObject();
        if (!obj) return;

        if (obj.type === 'image') {
            applyStrokeToObject(obj, color);
        } else if (objectSupportsFill(obj)) {
            obj.set('fill', color);
        } else if (objectSupportsStroke(obj)) {
            applyStrokeToObject(obj, color);
        }
        obj.dirty = true;
        if (obj.type === 'image') {
            obj.objectCaching = false;
        }
        canvas.requestRenderAll();
        updateSelectionPanel();
        persistCurrentSide();
        schedule3dPreview(1600);
    }

    function initEditor() {
        const spec = getCanvasSpec(selectedProduct.type);
        document.getElementById('editorProductName').textContent = selectedProduct.name;
        document.getElementById('editorFormatLabel').textContent = `Формат: ${spec.label}`;

        if (canvas) {
            canvas.dispose();
        }

        canvas = new fabric.Canvas('designCanvas', {
            width: spec.width,
            height: spec.height,
            backgroundColor: '#ffffff',
            preserveObjectStacking: true,
            renderOnAddRemove: false,
        });

        bindCanvasSelectionEvents();

        currentSide = 'front';
        sidesData = { front: null, back: null };
        applyProductMockupUI(selectedProduct.type);

        document.querySelectorAll('.side-switch-btn').forEach((btn) => {
            btn.classList.toggle('is-active', btn.dataset.side === 'front');
        });

        const defaultKey = getDefaultTemplateKey(selectedProduct.type);
        watermarkSizeKey = '';
        applyTemplate(defaultKey);
        ensureWatermarkOverlay();
        setPreview3dRotation(0);
    }

    function getDefaultTemplateKey(productType) {
        return DEFAULT_TEMPLATE_BY_TYPE[productType] || 'classic';
    }

    function scaleFont(ratio, min = 12) {
        if (!canvas) return min;
        return Math.max(min, Math.round(canvas.getWidth() * ratio));
    }

    const DESIGN_OBJECT_DEFAULTS = {
        selectable: true,
        evented: true,
        hasControls: true,
        hasBorders: true,
        lockRotation: false,
        phDesign: true,
    };

    function makeShape(klass, props) {
        const obj = new klass({
            ...DESIGN_OBJECT_DEFAULTS,
            ...props,
        });
        canvas.add(obj);
        obj.__layerUid = `layer-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        return obj;
    }

    function makeText(content, props) {
        const obj = new fabric.Textbox(content, {
            ...DESIGN_OBJECT_DEFAULTS,
            fontFamily: 'Segoe UI, Arial, sans-serif',
            fill: TEMPLATE_PALETTE.text,
            editable: true,
            ...props,
        });
        canvas.add(obj);
        obj.__layerUid = `layer-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        return obj;
    }

    function colorToHex(color) {
        if (!color || color === 'transparent') return '#ffffff';
        if (typeof color === 'string' && color.startsWith('#')) {
            return color.length === 7 ? color : '#173243';
        }
        try {
            const ctx = document.createElement('canvas').getContext('2d');
            ctx.fillStyle = String(color);
            const hex = ctx.fillStyle;
            return hex.startsWith('#') ? hex : '#173243';
        } catch {
            return '#173243';
        }
    }

    function getActiveDesignObject() {
        if (!canvas) return null;
        const obj = canvas.getActiveObject();
        if (!isDesignObject(obj)) return null;
        return obj;
    }

    function objectHasStroke(obj) {
        return Boolean(obj?.stroke && obj.stroke !== 'transparent' && (obj.strokeWidth || 0) > 0);
    }

    function updateSelectionPanel() {
        const obj = getActiveDesignObject();
        const fillInput = document.getElementById('elementFillColor');
        const strokeInput = document.getElementById('elementStrokeColor');
        const strokeLabel = document.getElementById('elementStrokeLabel');
        const strokeWidthInput = document.getElementById('elementStrokeWidth');
        const strokeWidthLabel = document.getElementById('elementStrokeWidthLabel');
        const hint = document.getElementById('selectionHint');
        const layerBtns = [
            'layerForwardBtn',
            'layerBackwardBtn',
            'layerFrontBtn',
            'layerBackBtn',
        ].map((id) => document.getElementById(id));

        if (!fillInput) return;

        const enableLayers = Boolean(obj);
        layerBtns.forEach((btn) => {
            if (btn) btn.disabled = !enableLayers;
        });

        if (!obj) {
            fillInput.disabled = true;
            if (strokeInput) {
                strokeInput.disabled = true;
                strokeInput.hidden = true;
            }
            if (strokeLabel) strokeLabel.hidden = true;
            if (strokeWidthInput) {
                strokeWidthInput.disabled = true;
                strokeWidthInput.hidden = true;
            }
            if (strokeWidthLabel) strokeWidthLabel.hidden = true;
            const fillLabelEmpty = document.querySelector('label[for="elementFillColor"]');
            if (fillLabelEmpty) fillLabelEmpty.hidden = false;
            if (hint) hint.textContent = 'Кликните элемент на макете, чтобы менять цвет и слой';
            return;
        }

        const isImage = obj.type === 'image';
        const isText = obj.type === 'textbox' || obj.type === 'i-text' || obj.type === 'text';
        const showFill = objectSupportsFill(obj);
        const showStroke = objectSupportsStroke(obj);

        fillInput.disabled = !showFill;
        fillInput.hidden = isImage;
        if (showFill) {
            const fillValue = obj.fill && obj.fill !== 'transparent' ? obj.fill : obj.stroke;
            fillInput.value = colorToHex(fillValue);
        }

        if (strokeInput && strokeLabel) {
            strokeLabel.hidden = !showStroke;
            strokeInput.hidden = !showStroke;
            strokeInput.disabled = !showStroke;
            if (showStroke) {
                strokeInput.value = colorToHex(obj.stroke || '#173243');
            }
        }

        if (strokeWidthInput && strokeWidthLabel) {
            strokeWidthLabel.hidden = !showStroke;
            strokeWidthInput.hidden = !showStroke;
            strokeWidthInput.disabled = !showStroke;
            if (showStroke) {
                strokeWidthInput.value = String(Math.round(obj.strokeWidth || 0));
            }
        }

        if (hint) {
            if (isImage) {
                hint.textContent = 'Картинка: двигайте, масштабируйте. Рамка — «Обводка / рамка» и толщина справа';
            } else if (isText) {
                hint.textContent = 'Текст: заливка — палитра, контур — обводка и толщина справа';
            } else {
                hint.textContent = 'Фигура — заливка, обводка и толщина справа';
            }
        }

        const textBlock = document.getElementById('textPropsBlock');
        const fontSelect = document.getElementById('fontFamilySelect');
        const fontRange = document.getElementById('fontSizeRange');
        const fontSizeValue = document.getElementById('fontSizeValue');

        if (textBlock) textBlock.hidden = !isText;
        if (isText && fontSelect) {
            fontSelect.disabled = false;
            const family = obj.fontFamily || 'Segoe UI, Arial, sans-serif';
            const option = [...fontSelect.options].find((o) => o.value === family);
            fontSelect.value = option ? option.value : fontSelect.options[0].value;
        } else if (fontSelect) {
            fontSelect.disabled = true;
        }
        if (isText && fontRange) {
            fontRange.disabled = false;
            const size = Math.round(obj.fontSize || 24);
            fontRange.value = String(Math.min(120, Math.max(10, size)));
            if (fontSizeValue) fontSizeValue.textContent = `${fontRange.value} px`;
        } else if (fontRange) {
            fontRange.disabled = true;
            if (fontSizeValue) fontSizeValue.textContent = '—';
        }

        document.querySelectorAll('.color-swatch').forEach((sw) => {
            sw.classList.remove('is-active');
        });

        const fillLabel = document.querySelector('label[for="elementFillColor"]');
        if (fillLabel) fillLabel.hidden = isImage;

        refreshLayersList();
    }

    let layersListTimer = null;

    function scheduleLayersRefresh() {
        clearTimeout(layersListTimer);
        layersListTimer = setTimeout(refreshLayersList, 150);
    }

    function bindCanvasSelectionEvents() {
        if (!canvas) return;
        const refreshSelection = () => updateSelectionPanel();
        canvas.on('selection:created', refreshSelection);
        canvas.on('selection:updated', refreshSelection);
        canvas.on('selection:cleared', refreshSelection);
        canvas.on('object:modified', () => {
            persistCurrentSide();
            scheduleLayersRefresh();
            schedule3dPreview(1600);
        });
        canvas.on('object:added', (e) => {
            if (isWatermarkLikeObject(e.target)) {
                canvas.remove(e.target);
                return;
            }
            if (isDesignObject(e.target)) {
                if (!e.target.__layerUid) {
                    e.target.__layerUid = `layer-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
                }
                scheduleLayersRefresh();
            }
        });
        canvas.on('object:removed', scheduleLayersRefresh);
    }

    function moveLayer(direction) {
        const obj = getActiveDesignObject();
        if (!obj || !canvas) return;

        switch (direction) {
            case 'forward':
                canvas.bringForward(obj);
                break;
            case 'backward':
                canvas.sendBackwards(obj);
                break;
            case 'front':
                canvas.bringToFront(obj);
                break;
            case 'back':
                canvas.sendToBack(obj);
                break;
            default:
                break;
        }
        canvas.setActiveObject(obj);
        raisePrintGuides();
        updateSelectionPanel();
        persistCurrentSide();
        schedule3dPreview(1600);
    }

    function setActiveTemplateButton(key) {
        document.querySelectorAll('.template-pick').forEach((btn) => {
            btn.classList.toggle('is-active', btn.dataset.template === key);
        });
    }

    const TEMPLATE_BUILDERS = {
        classic({ w, h }) {
            makeShape(fabric.Rect, {
                left: 0, top: 0, width: w, height: h * 0.3, fill: TEMPLATE_PALETTE.navyMid,
            });
            makeShape(fabric.Rect, {
                left: 0, top: h * 0.3, width: w * 0.1, height: h * 0.7, fill: TEMPLATE_PALETTE.accent,
            });
            makeShape(fabric.Rect, {
                left: w * 0.1, top: h * 0.3, width: w * 0.04, height: h * 0.7, fill: TEMPLATE_PALETTE.accentSoft,
            });
            makeText('PrintHub', {
                left: w * 0.08, top: h * 0.06, width: w * 0.82,
                fontSize: scaleFont(0.062, 18), fill: TEMPLATE_PALETTE.white, fontWeight: '700',
            });
            makeText('Полиграфия для бизнеса', {
                left: w * 0.08, top: h * 0.17, width: w * 0.82,
                fontSize: scaleFont(0.03, 12), fill: TEMPLATE_PALETTE.iceLight,
            });
            makeText('Ваш слоган или контакты', {
                left: w * 0.14, top: h * 0.4, width: w * 0.8,
                fontSize: scaleFont(0.036, 14), fill: TEMPLATE_PALETTE.text,
            });
        },

        minimal({ w, h }) {
            canvas.setBackgroundColor(TEMPLATE_PALETTE.cream, () => {});
            makeShape(fabric.Rect, {
                left: w * 0.07, top: h * 0.1, width: w * 0.22, height: Math.max(3, h * 0.008),
                fill: TEMPLATE_PALETTE.accent,
            });
            makeText('Ваша компания', {
                left: w * 0.07, top: h * 0.14, width: w * 0.86,
                fontSize: scaleFont(0.058, 20), fontWeight: '700',
            });
            makeText('Краткий слоган или услуга', {
                left: w * 0.07, top: h * 0.28, width: w * 0.86,
                fontSize: scaleFont(0.032, 13), fill: TEMPLATE_PALETTE.textMuted,
            });
            makeShape(fabric.Rect, {
                left: w * 0.07, top: h * 0.82, width: w * 0.86, height: 1, fill: TEMPLATE_PALETTE.ice,
            });
            makeText('+7 (999) 000-00-00  •  info@company.ru', {
                left: w * 0.07, top: h * 0.86, width: w * 0.86,
                fontSize: scaleFont(0.028, 12), fill: TEMPLATE_PALETTE.textMuted,
            });
        },

        'modern-left'({ w, h }) {
            makeShape(fabric.Rect, {
                left: 0, top: 0, width: w * 0.4, height: h, fill: TEMPLATE_PALETTE.navy,
            });
            makeShape(fabric.Rect, {
                left: w * 0.36, top: h * 0.12, width: w * 0.06, height: h * 0.76,
                fill: TEMPLATE_PALETTE.accent, opacity: 0.85,
            });
            makeText('Ваша\nкомпания', {
                left: w * 0.06, top: h * 0.12, width: w * 0.3,
                fontSize: scaleFont(0.05, 16), fill: TEMPLATE_PALETTE.white, fontWeight: '700',
                textAlign: 'left',
            });
            makeText('Слоган и описание', {
                left: w * 0.06, top: h * 0.55, width: w * 0.3,
                fontSize: scaleFont(0.028, 11), fill: TEMPLATE_PALETTE.iceLight,
            });
            makeText('Контакты и адрес', {
                left: w * 0.48, top: h * 0.2, width: w * 0.48,
                fontSize: scaleFont(0.034, 13), fill: TEMPLATE_PALETTE.text,
            });
            makeText('printhub.ru', {
                left: w * 0.48, top: h * 0.78, width: w * 0.48,
                fontSize: scaleFont(0.03, 12), fill: TEMPLATE_PALETTE.accent, fontWeight: '600',
            });
        },

        'modern-right'({ w, h }) {
            makeShape(fabric.Rect, {
                left: w * 0.62, top: 0, width: w * 0.38, height: h, fill: TEMPLATE_PALETTE.mint,
            });
            makeShape(fabric.Circle, {
                left: w * 0.58, top: h * 0.08, radius: Math.min(w, h) * 0.12,
                fill: TEMPLATE_PALETTE.accent, opacity: 0.9,
            });
            makeText('Бренд', {
                left: w * 0.66, top: h * 0.35, width: w * 0.3,
                fontSize: scaleFont(0.048, 16), fill: TEMPLATE_PALETTE.white, fontWeight: '700',
                textAlign: 'center',
            });
            makeText('Ваша компания', {
                left: w * 0.06, top: h * 0.12, width: w * 0.52,
                fontSize: scaleFont(0.056, 18), fontWeight: '700',
            });
            makeText('Описание продукта или услуги', {
                left: w * 0.06, top: h * 0.32, width: w * 0.52,
                fontSize: scaleFont(0.032, 12), fill: TEMPLATE_PALETTE.textMuted,
            });
            makeText('Телефон • email • сайт', {
                left: w * 0.06, top: h * 0.78, width: w * 0.52,
                fontSize: scaleFont(0.028, 11), fill: TEMPLATE_PALETTE.text,
            });
        },

        'footer-bold'({ w, h }) {
            makeShape(fabric.Rect, {
                left: 0, top: h * 0.72, width: w, height: h * 0.28, fill: TEMPLATE_PALETTE.accent,
            });
            makeShape(fabric.Rect, {
                left: 0, top: h * 0.68, width: w, height: h * 0.05, fill: TEMPLATE_PALETTE.navy, opacity: 0.15,
            });
            makeText('Заголовок акции', {
                left: w * 0.07, top: h * 0.1, width: w * 0.86,
                fontSize: scaleFont(0.065, 20), fontWeight: '800', fill: TEMPLATE_PALETTE.navy,
            });
            makeText('Основной текст макета — предложение, даты, условия', {
                left: w * 0.07, top: h * 0.28, width: w * 0.86,
                fontSize: scaleFont(0.034, 13), fill: TEMPLATE_PALETTE.textMuted, lineHeight: 1.35,
            });
            makeText('Контакты и призыв к действию', {
                left: w * 0.07, top: h * 0.76, width: w * 0.86,
                fontSize: scaleFont(0.032, 12), fill: TEMPLATE_PALETTE.white, fontWeight: '600',
            });
        },

        centered({ w, h }) {
            canvas.setBackgroundColor(TEMPLATE_PALETTE.iceLight, () => {});
            const pad = Math.min(w, h) * 0.06;
            makeShape(fabric.Rect, {
                left: pad, top: pad, width: w - pad * 2, height: h - pad * 2,
                fill: 'transparent', stroke: TEMPLATE_PALETTE.navy, strokeWidth: 2,
            });
            makeShape(fabric.Rect, {
                left: pad * 1.6, top: pad * 1.6, width: w - pad * 3.2, height: h - pad * 3.2,
                fill: TEMPLATE_PALETTE.white,
            });
            makeText('НАЗВАНИЕ', {
                left: w * 0.12, top: h * 0.32, width: w * 0.76,
                fontSize: scaleFont(0.07, 22), fontWeight: '700', textAlign: 'center',
            });
            makeText('Подзаголовок или период', {
                left: w * 0.15, top: h * 0.48, width: w * 0.7,
                fontSize: scaleFont(0.034, 13), fill: TEMPLATE_PALETTE.textMuted, textAlign: 'center',
            });
            makeShape(fabric.Rect, {
                left: w * 0.4, top: h * 0.58, width: w * 0.2, height: 3, fill: TEMPLATE_PALETTE.accent,
            });
            makeText('Дополнительная информация', {
                left: w * 0.15, top: h * 0.64, width: w * 0.7,
                fontSize: scaleFont(0.028, 11), textAlign: 'center',
            });
        },

        split({ w, h }) {
            makeShape(fabric.Rect, {
                left: 0, top: 0, width: w * 0.48, height: h, fill: TEMPLATE_PALETTE.navy,
            });
            makeShape(fabric.Rect, {
                left: w * 0.48, top: 0, width: w * 0.52, height: h, fill: TEMPLATE_PALETTE.white,
            });
            makeText('Бренд', {
                left: w * 0.06, top: h * 0.15, width: w * 0.36,
                fontSize: scaleFont(0.052, 16), fill: TEMPLATE_PALETTE.white, fontWeight: '700',
            });
            makeText('Слоган на тёмной стороне', {
                left: w * 0.06, top: h * 0.55, width: w * 0.36,
                fontSize: scaleFont(0.028, 11), fill: TEMPLATE_PALETTE.iceLight,
            });
            makeText('Текст и контакты', {
                left: w * 0.54, top: h * 0.2, width: w * 0.4,
                fontSize: scaleFont(0.038, 13), fill: TEMPLATE_PALETTE.text,
            });
            makeShape(fabric.Rect, {
                left: w * 0.54, top: h * 0.75, width: w * 0.35, height: 4, fill: TEMPLATE_PALETTE.accent,
            });
        },

        'corner-glow'({ w, h }) {
            makeShape(fabric.Circle, {
                left: w * 0.68, top: -h * 0.08, radius: Math.min(w, h) * 0.35,
                fill: TEMPLATE_PALETTE.accentSoft, opacity: 0.35,
            });
            makeShape(fabric.Circle, {
                left: w * 0.78, top: h * 0.02, radius: Math.min(w, h) * 0.18,
                fill: TEMPLATE_PALETTE.mint, opacity: 0.5,
            });
            makeShape(fabric.Rect, {
                left: w * 0.06, top: h * 0.06, width: w * 0.35, height: 4, fill: TEMPLATE_PALETTE.accent,
            });
            makeText('Ваша компания', {
                left: w * 0.06, top: h * 0.12, width: w * 0.7,
                fontSize: scaleFont(0.058, 18), fontWeight: '700',
            });
            makeText('Описание, преимущества, детали', {
                left: w * 0.06, top: h * 0.35, width: w * 0.65,
                fontSize: scaleFont(0.032, 12), fill: TEMPLATE_PALETTE.textMuted, lineHeight: 1.4,
            });
            makeText('Контакты внизу', {
                left: w * 0.06, top: h * 0.82, width: w * 0.88,
                fontSize: scaleFont(0.028, 11), fill: TEMPLATE_PALETTE.navy, fontWeight: '600',
            });
        },

        diagonal({ w, h }) {
            const stripe = Math.max(w, h) * 0.28;
            makeShape(fabric.Rect, {
                left: w * 0.5, top: h * 0.42, width: w * 1.5, height: stripe,
                fill: TEMPLATE_PALETTE.accent, angle: -28, originX: 'center', originY: 'center',
            });
            makeShape(fabric.Rect, {
                left: w * 0.5, top: h * 0.42, width: w * 1.5, height: stripe * 0.35,
                fill: TEMPLATE_PALETTE.navy, angle: -28, originX: 'center', originY: 'center', opacity: 0.25,
            });
            makeText('Яркий заголовок', {
                left: w * 0.07, top: h * 0.08, width: w * 0.86,
                fontSize: scaleFont(0.062, 20), fontWeight: '800', fill: TEMPLATE_PALETTE.navy,
            });
            makeText('Текст над диагональю', {
                left: w * 0.07, top: h * 0.22, width: w * 0.5,
                fontSize: scaleFont(0.032, 12), fill: TEMPLATE_PALETTE.textMuted,
            });
            makeText('Текст под акцентом', {
                left: w * 0.07, top: h * 0.62, width: w * 0.86,
                fontSize: scaleFont(0.034, 13), fill: TEMPLATE_PALETTE.text,
            });
            makeText('www.example.ru', {
                left: w * 0.07, top: h * 0.85, width: w * 0.86,
                fontSize: scaleFont(0.03, 11), fill: TEMPLATE_PALETTE.accent, fontWeight: '700',
            });
        },
    };

    function applyTemplate(key, options = {}) {
        if (!canvas) return;
        const w = canvas.getWidth();
        const h = canvas.getHeight();
        const builder = TEMPLATE_BUILDERS[key] || TEMPLATE_BUILDERS.classic;

        currentTemplateKey = key;
        canvas.clear();
        canvas.setBackgroundColor(TEMPLATE_PALETTE.white, canvas.renderAll.bind(canvas));

        builder({ w, h });

        if (options.backSide) {
            makeText('Оборотная сторона', {
                left: w * 0.08,
                top: h * 0.12,
                width: w * 0.84,
                fontSize: scaleFont(0.05, 16),
                fontWeight: '700',
                textAlign: 'center',
            });
            makeText('Контакты, адрес, реквизиты', {
                left: w * 0.08,
                top: h * 0.38,
                width: w * 0.84,
                fontSize: scaleFont(0.032, 12),
                fill: TEMPLATE_PALETTE.textMuted,
                textAlign: 'center',
            });
        }

        assignLayerIds();
        addPrintGuides();
        syncWatermark({ purge: true, guides: true, overlay: false });
        canvas.requestRenderAll();
        setActiveTemplateButton(key);
        updateSelectionPanel();
        refreshLayersList();
        persistCurrentSide();
        schedule3dPreview(700);
    }

    function addTextFromInput() {
        const value = document.getElementById('designText').value.trim();
        if (!value || !canvas) return;

        const text = new fabric.Textbox(value, {
            left: canvas.getWidth() * 0.1,
            top: canvas.getHeight() * 0.45,
            width: canvas.getWidth() * 0.8,
            fontSize: Math.max(16, canvas.getWidth() * 0.04),
            fill: '#1f3a4a',
        });
        text.__layerUid = `layer-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        canvas.add(text);
        canvas.setActiveObject(text);
        canvas.requestRenderAll();
        updateSelectionPanel();
        persistCurrentSide();
        schedule3dPreview(1200);
    }

    function dataUrlToBlob(dataUrl) {
        const parts = dataUrl.split(',');
        const mime = parts[0].match(/:(.*?);/)[1];
        const binary = atob(parts[1]);
        const array = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i += 1) {
            array[i] = binary.charCodeAt(i);
        }
        return new Blob([array], { type: mime });
    }

    async function saveDesignForOrder() {
        if (!canvas || !selectedProduct) return;

        persistCurrentSide();
        const visual = getProductVisual(selectedProduct.type);
        const activeSide = currentSide;

        let previewDataUrl = activeSide === 'front'
            ? exportPngDataUrl(2)
            : ((await captureSidePreviewUrl('front')) || exportPngDataUrl(2));

        let previewBackDataUrl = null;
        if (visual.dualSided && sidesData.back?.json) {
            previewBackDataUrl = activeSide === 'back'
                ? exportPngDataUrl(2)
                : await captureSidePreviewUrl('back');
        }

        const payload = {
            productId: selectedProduct.id,
            productName: selectedProduct.name,
            productType: selectedProduct.type,
            category: selectedProduct.category,
            calculatorType: selectedProduct.calculatorType || selectedProduct.metadata?.calculatorType,
            previewDataUrl,
            previewBackDataUrl,
            dualSided: visual.dualSided,
            mockupType: visual.mockup,
            sides: {
                front: sidesData.front,
                back: sidesData.back,
            },
            storagePath: null,
            savedAt: new Date().toISOString(),
        };

        try {
            await window.api.get('/auth/me');
            const blob = dataUrlToBlob(previewDataUrl);
            const form = new FormData();
            form.append('product_id', String(selectedProduct.id));
            form.append('template', blob, `maket-${selectedProduct.slug || selectedProduct.id}.png`);
            const res = await window.api.postForm('/template-builder/save', form);
            payload.storagePath = res.design?.storagePath || res.design?.path || null;
            showToast('Макет сохранён. Далее — расчёт стоимости в калькуляторе.');
        } catch (err) {
            if (err.status === 401) {
                showToast('Войдите в аккаунт, чтобы отправить макет дизайнеру.');
                setTimeout(() => {
                    document.getElementById('loginBtn')?.click();
                }, 600);
                return;
            }
            showToast('Не удалось сохранить на сервер: ' + (err.message || ''));
            return;
        }

        if (payload.storagePath) {
            payload.previewDataUrl = null;
            payload.previewBackDataUrl = null;
        }

        localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));

        const calcType = payload.calculatorType || selectedProduct.type || 'visiting-card';
        setTimeout(() => {
            window.location.href = `calculator.html?type=${encodeURIComponent(calcType)}&from=constructor`;
        }, 900);
    }

    async function downloadPng() {
        if (!canvas) return;
        const multiplier = 2;
        const width = canvas.getWidth() * multiplier;
        const height = canvas.getHeight() * multiplier;
        const baseUrl = exportPngDataUrl(multiplier);
        const href = await applyTiledWatermarkToDataUrl(baseUrl, width, height);
        const link = document.createElement('a');
        link.download = `maket-preview-${selectedProduct?.slug || 'printhub'}.png`;
        link.href = href;
        link.click();
        showToast('Скачан превью-файл с водяным знаком.');
    }

    async function loadProducts() {
        try {
            const res = await window.api.get('/products');
            products = res.products || [];
        } catch {
            products = [];
            showToast('Не удалось загрузить каталог. Обновите страницу.');
        }
    }

    document.getElementById('backToCategory')?.addEventListener('click', () => {
        selectedProduct = null;
        setStep(1);
    });

    document.getElementById('backToProduct')?.addEventListener('click', () => {
        if (canvas) {
            canvas.dispose();
            canvas = null;
        }
        setStep(2);
    });

    document.getElementById('addTextBtn')?.addEventListener('click', addTextFromInput);
    document.getElementById('downloadPngBtn')?.addEventListener('click', downloadPng);
    document.getElementById('saveDesignBtn')?.addEventListener('click', saveDesignForOrder);

    document.getElementById('bgColor')?.addEventListener('input', (e) => {
        if (!canvas) return;
        canvas.setBackgroundColor(e.target.value, () => {
            canvas.requestRenderAll();
            persistCurrentSide();
            schedule3dPreview(1200);
        });
    });

    document.getElementById('logoUpload')?.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file || !canvas) return;

        const reader = new FileReader();
        reader.onload = () => {
            fabric.Image.fromURL(reader.result, (img) => {
                fitAndCenterImage(img);
                img.__layerUid = `layer-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
                canvas.add(img);
                canvas.bringToFront(img);
                canvas.setActiveObject(img);
                canvas.requestRenderAll();
                raisePrintGuides();
                persistCurrentSide();
                updateSelectionPanel();
                scheduleLayersRefresh();
                schedule3dPreview(900);
                showToast('Картинка добавлена по центру макета');
            }, { crossOrigin: 'anonymous' });
        };
        reader.readAsDataURL(file);
        e.target.value = '';
    });

    document.getElementById('deleteSelectedBtn')?.addEventListener('click', () => {
        const active = canvas?.getActiveObjects().filter(isDesignObject) || [];
        if (!active.length) {
            showToast('Выберите объект на холсте (не водяной знак).');
            return;
        }
        active.forEach((obj) => canvas.remove(obj));
        canvas.discardActiveObject();
        canvas.requestRenderAll();
        updateSelectionPanel();
        persistCurrentSide();
        schedule3dPreview(1200);
    });

    document.getElementById('elementFillColor')?.addEventListener('input', (e) => {
        const obj = getActiveDesignObject();
        if (!obj || !objectSupportsFill(obj)) return;
        obj.set('fill', e.target.value);
        obj.dirty = true;
        canvas.requestRenderAll();
        persistCurrentSide();
        schedule3dPreview(1600);
    });

    document.getElementById('elementStrokeColor')?.addEventListener('input', (e) => {
        const obj = getActiveDesignObject();
        if (!obj || !objectSupportsStroke(obj)) return;
        applyStrokeToObject(obj, e.target.value);
        obj.dirty = true;
        if (obj.type === 'image') obj.objectCaching = false;
        canvas.requestRenderAll();
        updateSelectionPanel();
        persistCurrentSide();
        schedule3dPreview(1600);
    });

    document.getElementById('elementStrokeWidth')?.addEventListener('input', (e) => {
        const obj = getActiveDesignObject();
        if (!obj || !objectSupportsStroke(obj)) return;
        const width = Number(e.target.value);
        const strokeColor = document.getElementById('elementStrokeColor')?.value || '#173243';
        if (width > 0) {
            applyStrokeToObject(obj, colorToHex(obj.stroke && obj.stroke !== 'transparent' ? obj.stroke : strokeColor), width);
        } else {
            obj.set({ strokeWidth: 0, strokeUniform: true, dirty: true });
            if (obj.type === 'image') obj.objectCaching = false;
        }
        canvas.requestRenderAll();
        updateSelectionPanel();
        persistCurrentSide();
        schedule3dPreview(1600);
    });

    document.getElementById('layerForwardBtn')?.addEventListener('click', () => moveLayer('forward'));
    document.getElementById('layerBackwardBtn')?.addEventListener('click', () => moveLayer('backward'));
    document.getElementById('layerFrontBtn')?.addEventListener('click', () => moveLayer('front'));
    document.getElementById('layerBackBtn')?.addEventListener('click', () => moveLayer('back'));

    document.querySelectorAll('.template-pick[data-template]').forEach((btn) => {
        btn.addEventListener('click', () => applyTemplate(btn.dataset.template));
    });

    document.querySelectorAll('.side-switch-btn').forEach((btn) => {
        btn.addEventListener('click', () => switchDesignSide(btn.dataset.side));
    });

    document.getElementById('preview3dRotate')?.addEventListener('input', (e) => {
        stopPreview360Spin();
        setPreview3dRotation(e.target.value);
    });

    document.getElementById('preview3dAutoSpin')?.addEventListener('click', () => {
        update3dPreview();
        setTimeout(startPreview360Spin, 320);
    });

    document.getElementById('preview3dRefresh')?.addEventListener('click', () => {
        stopPreview360Spin();
        update3dPreview();
        showToast('Превью 360° обновлено');
    });

    initEditorTabs();

    document.querySelectorAll('.color-swatch').forEach((sw) => {
        sw.addEventListener('click', () => {
            applyColorToSelection(sw.dataset.color);
            document.querySelectorAll('.color-swatch').forEach((s) => s.classList.remove('is-active'));
            sw.classList.add('is-active');
        });
    });

    document.getElementById('fontFamilySelect')?.addEventListener('change', (e) => {
        const obj = getActiveDesignObject();
        if (!obj || obj.type === 'image') return;
        if (obj.type === 'textbox' || obj.type === 'i-text') {
            obj.set('fontFamily', e.target.value);
            obj.dirty = true;
            canvas.requestRenderAll();
        }
    });

    document.getElementById('fontSizeRange')?.addEventListener('input', (e) => {
        const obj = getActiveDesignObject();
        const label = document.getElementById('fontSizeValue');
        if (label) label.textContent = `${e.target.value} px`;
        if (!obj || obj.type === 'image') return;
        if (obj.type === 'textbox' || obj.type === 'i-text') {
            obj.set('fontSize', Number(e.target.value));
            obj.dirty = true;
            canvas.requestRenderAll();
        }
    });

    const canvasZoom = document.getElementById('canvasZoom');
    const canvasZoomValue = document.getElementById('canvasZoomValue');
    const canvasBox = document.getElementById('canvasBox');
    if (canvasZoom && canvasBox) {
        canvasZoom.addEventListener('input', () => {
            const pct = canvasZoom.value;
            if (canvasZoomValue) canvasZoomValue.textContent = `${pct}%`;
            canvasBox.style.transform = `scale(${pct / 100})`;
        });
    }

    loadProducts().then(() => {
        renderCategories();
        setStep(1);
    });
})();
