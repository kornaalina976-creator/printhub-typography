// Calculator functionality
function initCalculator() {
    console.log('Инициализация калькулятора...');

    const productTypeSelect = document.getElementById('productType');
    const paperTypeSelect = document.getElementById('paperType');
    const paperWeightSelect = document.getElementById('paperWeight');
    const colorTypeSelect = document.getElementById('colorType');
    const circulationSlider = document.getElementById('circulation');
    const circulationValue = document.getElementById('circulationValue');
    const urgencySelect = document.getElementById('urgency');
    const totalPriceElement = document.getElementById('totalPrice');
    const basePriceElement = document.getElementById('basePrice');
    const optionsPriceElement = document.getElementById('optionsPrice');
    const urgencyPriceElement = document.getElementById('urgencyPrice');
    const readyDateValue = document.getElementById('readyDateValue');
    const readyDaysHint = document.getElementById('readyDaysHint');
    const readyDateResult = document.getElementById('readyDateResult');
    const addToCartBtn = document.getElementById('addToCartBtn');

    // Price configuration
    const PRINT_PRESETS = {
        'visiting-card': { paperType: 'coated', paperWeight: '300', colorType: '4+4', paperLabel: 'Мелованная', weightLabel: '300 г/м²', colorLabel: '4+4' },
        'visiting-card-soft-touch': { paperType: 'coated', paperWeight: '350', colorType: '4+4', paperLabel: 'Мелованная Soft Touch', weightLabel: '350 г/м²', colorLabel: '4+4' },
        'visiting-card-thick': { paperType: 'design', paperWeight: '350', colorType: '4+4', paperLabel: 'Дизайнерская', weightLabel: '350 г/м²', colorLabel: '4+4' },
        flyer: { paperType: 'coated', paperWeight: '130', colorType: '4+4', paperLabel: 'Мелованная', weightLabel: '130 г/м²', colorLabel: '4+4' },
        'flyer-a5': { paperType: 'coated', paperWeight: '130', colorType: '4+4', paperLabel: 'Мелованная', weightLabel: '130 г/м²', colorLabel: '4+4' },
        'flyer-euro': { paperType: 'coated', paperWeight: '130', colorType: '4+0', paperLabel: 'Мелованная', weightLabel: '130 г/м²', colorLabel: '4+0' },
        calendar: { paperType: 'coated', paperWeight: '250', colorType: '4+4', paperLabel: 'Мелованная', weightLabel: '250 г/м²', colorLabel: '4+4' },
        'calendar-desk': { paperType: 'coated', paperWeight: '250', colorType: '4+4', paperLabel: 'Мелованная', weightLabel: '250 г/м²', colorLabel: '4+4' },
        'calendar-pocket': { paperType: 'coated', paperWeight: '170', colorType: '4+4', paperLabel: 'Мелованная', weightLabel: '170 г/м²', colorLabel: '4+4' },
        badge: { paperType: 'coated', paperWeight: '250', colorType: '4+0', paperLabel: 'Пластик + ламинация', weightLabel: '—', colorLabel: '4+0' },
        'badge-magnet': { paperType: 'coated', paperWeight: '250', colorType: '4+0', paperLabel: 'Магнитное крепление', weightLabel: '—', colorLabel: '4+0' },
        'badge-laminated': { paperType: 'offset', paperWeight: '170', colorType: '4+0', paperLabel: 'Ламинат', weightLabel: '170 г/м²', colorLabel: '4+0' },
    };

    const TYPE_TO_CALCULATOR = {
        'visiting-card': 'visiting-card',
        'visiting-card-soft-touch': 'visiting-card',
        'visiting-card-thick': 'visiting-card',
        flyer: 'flyer',
        'flyer-a5': 'flyer',
        'flyer-euro': 'flyer',
        calendar: 'calendar',
        'calendar-desk': 'calendar',
        'calendar-pocket': 'calendar',
        badge: 'badge',
        'badge-magnet': 'badge',
        'badge-laminated': 'badge',
    };

    const CIRCULATION_LIMITS = {
        'visiting-card': { min: 50, step: 10, default: 50 },
        flyer: { min: 50, step: 10, default: 50 },
        calendar: { min: 10, step: 10, default: 10 },
        badge: { min: 50, step: 10, default: 50 },
    };

    const URGENCY_OPTIONS = {
        standard: { multiplier: 1.0, label: 'Стандартная', description: 'обычная очередь, без доплаты' },
        rush: { multiplier: 1.3, label: 'Срочная', description: 'ускоренное изготовление за 3 раб. дня' },
        express: { multiplier: 1.5, label: 'Экспресс', description: 'приоритетная печать за 1 раб. день' },
    };

    const PRODUCTION_BATCH_SIZE = 50;
    const MIN_STANDARD_DAYS = 5;
    const RUSH_PRODUCTION_DAYS = 3;
    const EXPRESS_PRODUCTION_DAYS = 1;

    const priceConfig = {
        basePrices: {
            'visiting-card': 500,
            'flyer': 1200,
            'calendar': 2000,
            'badge': 400,
        },
        paperTypeMultipliers: {
            'recycled': 0.92,
            'offset': 1.0,
            'coated': 1.2,
            'design': 1.5,
        },
        paperWeightMultipliers: {
            '130': 1.0,
            '170': 1.3,
            '250': 1.7,
            '300': 2.0,
            '350': 2.25,
        },
        colorTypeMultipliers: {
            '1+0': 1.0,
            '1+1': 1.5,
            '4+0': 2.0,
            '4+4': 2.5
        }
    };

    function getCurrentUserSafe() {
        if (typeof getStoredCurrentUser === 'function') {
            return getStoredCurrentUser();
        }
        const raw = localStorage.getItem('currentUser');
        return raw ? JSON.parse(raw) : null;
    }

    const EXTRA_OPTIONS = [
        { id: 'lamination', price: 200 },
        { id: 'cutting', price: 150 },
        { id: 'uv', price: 300 },
        { id: 'folding', price: 100 },
    ];

    function getSelectedExtraOptions() {
        return EXTRA_OPTIONS
            .filter((option) => {
                const input = document.getElementById(option.id);
                return Boolean(input && input.checked);
            })
            .map((option) => ({ id: option.id, price: option.price }));
    }

    function getExtraOptionsPrice() {
        return getSelectedExtraOptions().reduce((sum, option) => sum + option.price, 0);
    }

    function bindExtraOptionControls() {
        EXTRA_OPTIONS.forEach((option) => {
            const input = document.getElementById(option.id);
            if (input) {
                input.addEventListener('change', recalculatePrice);
            }
        });
    }

    bindExtraOptionControls();

    // Initialize circulation slider
    if (circulationSlider && circulationValue) {
        circulationSlider.addEventListener('input', function () {
            circulationValue.textContent = this.value;
            recalculatePrice();
        });
    }

    // Add event listeners to all parameter controls
    const parameterControls = [
        productTypeSelect,
        paperTypeSelect,
        paperWeightSelect,
        colorTypeSelect,
        urgencySelect,
    ];

    parameterControls.forEach(control => {
        if (control) {
            control.addEventListener('change', recalculatePrice);
        }
    });

    // Add to cart button
    if (addToCartBtn) {
        addToCartBtn.addEventListener('click', addToCart);
    }

    // Save calculation button
    const saveCalculationBtn = document.getElementById('saveCalculation');
    const SAVE_LABEL_DEFAULT = saveCalculationBtn ? saveCalculationBtn.textContent.trim() : 'Сохранить расчет';
    const SAVE_LABEL_EDIT = 'Сохранить редактирование';
    let editingCalculationId = null;

    function setEditingCalculation(id) {
        editingCalculationId = id ? String(id) : null;
        if (saveCalculationBtn) {
            saveCalculationBtn.textContent = editingCalculationId ? SAVE_LABEL_EDIT : SAVE_LABEL_DEFAULT;
        }
    }

    if (saveCalculationBtn) {
        saveCalculationBtn.addEventListener('click', saveCalculation);
    }

    // Initialize file upload
    initializeFileUpload();

    // Check URL parameters for pre-selected product and load calculation
    checkUrlParameters();
    showConstructorFlowOnCalculator();
    loadCalculationFromUrl();

    // Recalculate price function
    function recalculatePrice() {
        if (!totalPriceElement || !basePriceElement || !optionsPriceElement) return;

        // Get current values
        const productType = productTypeSelect ? productTypeSelect.value : 'visiting-card';
        const paperType = paperTypeSelect ? paperTypeSelect.value : 'offset';
        const paperWeight = paperWeightSelect ? paperWeightSelect.value : '130';
        const colorType = colorTypeSelect ? colorTypeSelect.value : '1+0';
        const circulation = getCurrentCirculation(productType);
        const urgencyKey = getUrgencyKey();
        const urgencyMultiplier = getUrgencyMultiplier(urgencyKey);

        updateUrgencyOptions(circulation, urgencyKey);
        const readiness = getReadinessInfo(circulation, urgencyKey);
        updateReadinessDisplay(readiness, urgencyKey);

        // Calculate base price
        const basePricePerUnit = priceConfig.basePrices[productType] || 500;
        let basePrice = basePricePerUnit;

        // Apply multipliers
        basePrice *= priceConfig.paperTypeMultipliers[paperType] || 1.0;
        basePrice *= priceConfig.paperWeightMultipliers[paperWeight] || 1.0;
        basePrice *= priceConfig.colorTypeMultipliers[colorType] || 1.0;

        // Calculate total base price
        const totalBasePrice = basePrice * (circulation / 100);

        // Доп. опции — сумма отмеченных чекбоксов
        const optionsPrice = getExtraOptionsPrice();
        const subtotalBeforeUrgency = totalBasePrice + optionsPrice;
        const urgencyPrice = subtotalBeforeUrgency * (urgencyMultiplier - 1);

        // Calculate total price
        const totalPrice = subtotalBeforeUrgency + urgencyPrice;

        // Update UI
        basePriceElement.textContent = formatPrice(totalBasePrice);
        optionsPriceElement.textContent = formatPrice(optionsPrice);
        if (urgencyPriceElement) {
            urgencyPriceElement.textContent = formatPrice(urgencyPrice);
        }
        totalPriceElement.textContent = formatPrice(totalPrice);
    }

    function resolveCurrentUser() {
        if (typeof getStoredCurrentUser === 'function') {
            return getStoredCurrentUser();
        }
        if (typeof getCurrentUserSafe === 'function') {
            return getCurrentUserSafe();
        }
        try {
            const raw = localStorage.getItem('currentUser') || sessionStorage.getItem('currentUser');
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    }

    function promptLoginForCart() {
        if (typeof window.promptLoginForReturn === 'function') {
            window.promptLoginForReturn(`${window.location.pathname}${window.location.search}`);
            return;
        }
        if (typeof window.openModal === 'function') {
            window.openModal('loginModal');
            return;
        }
        const loginModal = document.getElementById('loginModal');
        if (loginModal) {
            loginModal.style.display = 'block';
            document.body.style.overflow = 'hidden';
        }
    }

    function parseDisplayedPrice(value) {
        const normalized = String(value || '')
            .replace(/\u00a0/g, '')
            .replace(/\s/g, '')
            .replace(/₽/g, '')
            .replace(',', '.');
        const parsed = parseFloat(normalized);
        return Number.isFinite(parsed) ? parsed : 0;
    }

    // Add to cart functionality
    function addToCart() {
        try {
            addToCartInternal();
        } catch (error) {
            console.error('addToCart failed', error);
            showMinimalNotification('Не удалось добавить в корзину. Обновите страницу (Ctrl+F5).');
        }
    }

    function addToCartInternal() {
        const user = resolveCurrentUser();
        if (!user?.email) {
            promptLoginForCart();
            showMinimalNotification('Войдите, чтобы добавить товар в корзину');
            return;
        }

        const productType = productTypeSelect ? productTypeSelect.value : 'visiting-card';
        const paperType = paperTypeSelect ? paperTypeSelect.value : 'offset';
        const paperWeight = paperWeightSelect ? paperWeightSelect.value : '130';
        const colorType = colorTypeSelect ? colorTypeSelect.value : '1+0';
        const circulation = getCurrentCirculation(productType);
        const urgencyKey = getUrgencyKey();
        const readiness = getReadinessInfo(circulation, urgencyKey);
        const totalPrice = parseDisplayedPrice(totalPriceElement?.textContent);

        const design = typeof getConstructorDesign === 'function' ? getConstructorDesign() : null;

        // Get uploaded images (without heavy base64 in cart)
        const uploadedImages = design?.storagePath ? [] : getUploadedImages();

        if (design?.storagePath && typeof slimConstructorDesignStorage === 'function') {
            slimConstructorDesignStorage();
        }

        const cartItem = {
            id: Date.now(),
            productId: productType,
            name: design?.productName || getProductName(productType),
            type: productType,
            price: totalPrice,
            quantity: 1,
            params: {
                paperType: paperType,
                paperWeight: paperWeight,
                colorType: colorType,
                circulation: circulation,
                urgency: urgencyKey,
                productionDays: readiness.productionDays,
                readyDate: readiness.readyDateIso,
                readyDateLabel: readiness.readyDateLabel,
                extraOptions: getSelectedExtraOptions(),
            },
            images: uploadedImages,
            hasConstructorDesign: Boolean(design?.storagePath),
            constructorProductName: design?.productName || null,
            designPreview: design?.storagePath ? {
                builderPath: design.storagePath,
                dualSided: Boolean(design.dualSided),
                mockupType: design.mockupType || 'flat',
            } : null,
        };

        let saveResult = { ok: false, reason: 'missing_helper' };
        if (typeof appendToCartStorage === 'function') {
            saveResult = appendToCartStorage(cartItem);
        } else if (typeof readCartFromStorage === 'function' && typeof writeCartToStorage === 'function') {
            const cart = readCartFromStorage();
            cart.push(cartItem);
            saveResult = writeCartToStorage(cart) ? { ok: true, item: cartItem } : { ok: false, reason: 'save_failed' };
        }

        if (!saveResult.ok) {
            if (saveResult.reason === 'no_user') {
                promptLoginForCart();
                showMinimalNotification('Войдите, чтобы добавить товар в корзину');
            } else {
                showMinimalNotification('Корзина переполнена. Нажмите Ctrl+Shift+R, войдите снова и попробуйте ещё раз.');
            }
            return;
        }

        const savedCart = typeof readCartFromStorage === 'function' ? readCartFromStorage() : [];
        const itemSaved = savedCart.some((entry) => String(entry.id) === String(saveResult.item?.id));
        if (!itemSaved) {
            showMinimalNotification('Товар не сохранился. Обновите страницу (Ctrl+Shift+R) и попробуйте снова.');
            return;
        }

        if (typeof updateCartCount === 'function') {
            updateCartCount();
        }

        if (design?.storagePath) {
            showMinimalNotification('Товар и макет добавлены в корзину');
            const goCartBtn = document.getElementById('goToCartAfterCalc');
            if (goCartBtn) goCartBtn.style.display = 'inline-flex';
        } else {
            showMinimalNotification('Товар добавлен в корзину');
        }
    }

    function resolveCalculatorType(productType) {
        return TYPE_TO_CALCULATOR[productType] || productType || 'visiting-card';
    }

    function getCirculationLimits(productType) {
        const calcType = resolveCalculatorType(productType);
        return CIRCULATION_LIMITS[calcType] || CIRCULATION_LIMITS['visiting-card'];
    }

    function snapCirculation(value, limits) {
        const numeric = Number.isFinite(value) ? value : limits.default;
        const clamped = Math.min(limits.max || 10000, Math.max(limits.min, numeric));
        const stepsFromMin = Math.round((clamped - limits.min) / limits.step);
        return limits.min + stepsFromMin * limits.step;
    }

    function applyCirculationLimits(productType, preferredValue) {
        if (!circulationSlider || !circulationValue) return;

        const limits = getCirculationLimits(productType);
        circulationSlider.min = String(limits.min);
        circulationSlider.max = String(limits.max || 10000);
        circulationSlider.step = String(limits.step);

        const currentValue = preferredValue != null
            ? preferredValue
            : (parseInt(circulationSlider.value, 10) || limits.default);
        const nextValue = snapCirculation(currentValue, limits);

        circulationSlider.value = String(nextValue);
        circulationValue.textContent = String(nextValue);

        const minHint = document.getElementById('circulationMinHint');
        if (minHint) {
            minHint.textContent = `Минимальный тираж: ${limits.min} шт.`;
        }
    }

    function getCurrentCirculation(productType) {
        if (circulationSlider) {
            return parseInt(circulationSlider.value, 10);
        }
        return getCirculationLimits(productType).default;
    }

    function getStandardProductionDays(circulation) {
        const byCirculation = Math.ceil(circulation / PRODUCTION_BATCH_SIZE);
        return Math.max(MIN_STANDARD_DAYS, byCirculation);
    }

    function getProductionDays(circulation, urgencyKey) {
        if (urgencyKey === 'express') {
            return EXPRESS_PRODUCTION_DAYS;
        }
        if (urgencyKey === 'rush') {
            return RUSH_PRODUCTION_DAYS;
        }
        return getStandardProductionDays(circulation);
    }

    function addBusinessDays(startDate, days) {
        const result = startOfDay(startDate);
        let added = 0;
        while (added < days) {
            result.setDate(result.getDate() + 1);
            const day = result.getDay();
            if (day !== 0 && day !== 6) {
                added += 1;
            }
        }
        return result;
    }

    function startOfDay(date) {
        const normalized = new Date(date);
        normalized.setHours(0, 0, 0, 0);
        return normalized;
    }

    function getCalendarDaysUntil(fromDate, toDate) {
        const diffMs = startOfDay(toDate).getTime() - startOfDay(fromDate).getTime();
        return Math.max(0, Math.round(diffMs / (24 * 60 * 60 * 1000)));
    }

    function formatReadyDate(date) {
        const weekday = date.toLocaleDateString('ru-RU', { weekday: 'long' });
        const datePart = date.toLocaleDateString('ru-RU', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
        });
        return `${weekday}, ${datePart}`;
    }

    function buildReadinessHint(readiness, urgencyKey) {
        const circulation = getCurrentCirculation(productTypeSelect?.value || 'visiting-card');
        const urgency = URGENCY_OPTIONS[urgencyKey] || URGENCY_OPTIONS.standard;
        const standardPart = `стандарт для ${circulation} шт.: от ${formatDaysLabel(readiness.standardDays)}`;
        const calendarGap = readiness.calendarDaysUntilReady - readiness.productionDays;
        const urgencyPart = `${urgency.label}: ${readiness.daysLabel}`;

        if (calendarGap > 0) {
            const weekday = readiness.readyDate.toLocaleDateString('ru-RU', { weekday: 'long' });
            return `${urgencyPart} — с учётом выходных готовность в ${weekday} · ${standardPart}`;
        }

        return `${urgencyPart} · ${standardPart}`;
    }

    function formatDaysLabel(days) {
        const mod10 = days % 10;
        const mod100 = days % 100;
        if (mod10 === 1 && mod100 !== 11) return `${days} раб. день`;
        if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${days} раб. дня`;
        return `${days} раб. дней`;
    }

    function getUrgencyKey() {
        return urgencySelect?.value || 'standard';
    }

    function getUrgencyMultiplier(urgencyKey) {
        return URGENCY_OPTIONS[urgencyKey]?.multiplier || 1;
    }

    function getReadinessInfo(circulation, urgencyKey) {
        const productionDays = getProductionDays(circulation, urgencyKey);
        const orderDate = startOfDay(new Date());
        const readyDate = addBusinessDays(orderDate, productionDays);
        const readyDateLabel = formatReadyDate(readyDate);
        const readyDateIso = readyDate.toISOString().slice(0, 10);
        const calendarDaysUntilReady = getCalendarDaysUntil(orderDate, readyDate);

        return {
            productionDays,
            standardDays: getStandardProductionDays(circulation),
            readyDate,
            readyDateLabel,
            readyDateIso,
            daysLabel: formatDaysLabel(productionDays),
            calendarDaysUntilReady,
        };
    }

    function updateUrgencyOptions(circulation, selectedKey) {
        if (!urgencySelect) return;

        const standardDays = getStandardProductionDays(circulation);
        const options = [
            {
                value: 'standard',
                text: `Стандартная — ${formatDaysLabel(standardDays)}, без доплаты`,
            },
            {
                value: 'rush',
                text: `Срочная — ${formatDaysLabel(RUSH_PRODUCTION_DAYS)}, ускоренно (+30%)`,
            },
            {
                value: 'express',
                text: `Экспресс — ${formatDaysLabel(EXPRESS_PRODUCTION_DAYS)}, вне очереди (+50%)`,
            },
        ];

        urgencySelect.innerHTML = options.map((option) => {
            const selected = option.value === selectedKey ? ' selected' : '';
            return `<option value="${option.value}"${selected}>${option.text}</option>`;
        }).join('');
    }

    function updateReadinessDisplay(readiness, urgencyKey) {
        if (readyDateValue) {
            readyDateValue.textContent = readiness.readyDateLabel;
        }
        if (readyDaysHint) {
            readyDaysHint.textContent = buildReadinessHint(readiness, urgencyKey);
        }
        if (readyDateResult) {
            readyDateResult.textContent = readiness.readyDateLabel;
        }
    }

    function setUrgencyKey(value) {
        if (!urgencySelect || !value) return;
        const exists = Array.from(urgencySelect.options).some((option) => option.value === value);
        if (exists) {
            urgencySelect.value = value;
        }
    }

    function applyPrintPreset(productType) {
        const preset = PRINT_PRESETS[productType] || PRINT_PRESETS['visiting-card'];
        if (paperTypeSelect) paperTypeSelect.value = preset.paperType;
        if (paperWeightSelect) paperWeightSelect.value = preset.paperWeight;
        if (colorTypeSelect) colorTypeSelect.value = preset.colorType;
        return preset;
    }

    function applyConstructorSimpleMode(design) {
        document.body.classList.add('calculator-constructor-mode');

        const productType = design.productType || design.calculatorType || 'visiting-card';
        const calcType = resolveCalculatorType(productType);
        if (productTypeSelect) productTypeSelect.value = calcType;

        const preset = applyPrintPreset(productType);

        const lockedBlock = document.getElementById('constructorProductLocked');
        const lockedName = document.getElementById('lockedProductName');
        const lockedHint = document.getElementById('lockedParamsHint');
        const standardSelect = document.getElementById('standardProductSelect');
        const advanced = document.getElementById('calculatorAdvancedParams');
        const hint = document.getElementById('circulationHint');

        if (lockedBlock) lockedBlock.hidden = false;
        if (lockedName) lockedName.textContent = design.productName || 'Продукт';
        if (lockedHint) {
            lockedHint.textContent = `Параметры печати из шаблона: ${preset.paperLabel}, ${preset.weightLabel}, ${preset.colorLabel}.`;
        }
        if (standardSelect) standardSelect.style.display = 'none';
        if (advanced) advanced.style.display = 'none';
        if (hint) hint.hidden = false;

        applyCirculationLimits(productType);
        recalculatePrice();
        updateCalculationHistory();
    }

    // Check URL parameters
    function checkUrlParameters() {
        const urlParams = new URLSearchParams(window.location.search);
        const productParam = urlParams.get('product') || urlParams.get('type');
        const fromConstructor = urlParams.get('from') === 'constructor';

        if (fromConstructor) {
            return;
        }

        if (productParam && productTypeSelect) {
            const calcType = resolveCalculatorType(productParam);
            productTypeSelect.value = calcType;
            applyPrintPreset(productParam);
            applyCirculationLimits(productParam);
            recalculatePrice();
        }
    }

    function showConstructorFlowOnCalculator() {
        const banner = document.getElementById('constructorFlowBanner');
        const design = typeof getConstructorDesign === 'function' ? getConstructorDesign() : null;
        if (!banner || !design) return;

        const name = design.productName || 'продукция';
        banner.hidden = false;
        banner.innerHTML = `
            <div class="order-flow-steps">
                <div class="order-flow-step is-done"><span>1</span> Макет готов</div>
                <div class="order-flow-step is-active"><span>2</span> Расчёт стоимости</div>
                <div class="order-flow-step"><span>3</span> Корзина и заказ</div>
            </div>
            <p class="constructor-flow-text">Макет «${escapeHtml(name)}» сохранён. Укажите только тираж и добавьте в корзину.</p>
        `;

        applyConstructorSimpleMode(design);
    }

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
    
    function buildConstructorPayloadFromDesign(design) {
        if (!design?.storagePath) return null;
        return {
            storagePath: design.storagePath,
            productType: design.productType,
            productName: design.productName,
            productId: design.productId,
            calculatorType: design.calculatorType,
            category: design.category,
        };
    }

    function restoreConstructorDesignFromCalc(calc) {
        const cd = calc.params?.constructorDesign;
        if (!cd?.storagePath) return false;

        const payload = {
            storagePath: cd.storagePath,
            productName: cd.productName || calc.name,
            productType: cd.productType || calc.productType,
            productId: cd.productId || null,
            calculatorType: cd.calculatorType || resolveCalculatorType(cd.productType || calc.productType),
            category: cd.category || null,
            savedAt: new Date().toISOString(),
        };
        localStorage.setItem('ph_constructor_design', JSON.stringify(payload));
        return true;
    }

    function loadCalculationIntoForm(calc) {
        const sourceType = calc.params?.constructorDesign?.productType || calc.productType;
        const calcType = resolveCalculatorType(sourceType);

        if (productTypeSelect) {
            productTypeSelect.value = calcType;
        }

        applyPrintPreset(sourceType);

        if (paperTypeSelect && calc.paperType) paperTypeSelect.value = calc.paperType;
        if (paperWeightSelect && calc.paperWeight) paperWeightSelect.value = calc.paperWeight;
        if (colorTypeSelect && calc.colorType) colorTypeSelect.value = calc.colorType;
        applyCirculationLimits(sourceType, calc.circulation);
        setUrgencyKey(calc.params?.urgency || calc.urgency);

        const savedExtras = calc.params?.extraOptions;
        EXTRA_OPTIONS.forEach((option) => {
            const input = document.getElementById(option.id);
            if (!input) return;
            if (Array.isArray(savedExtras)) {
                input.checked = savedExtras.some((item) => item.id === option.id);
            } else {
                input.checked = false;
            }
        });

        restoreConstructorDesignFromCalc(calc);
        recalculatePrice();
    }

    function editCalculation(calcId) {
        const list = window.__calculationsCache || [];
        const calc = list.find((item) => String(item.id) === String(calcId));
        if (!calc) return;

        setEditingCalculation(calc.id);
        loadCalculationIntoForm(calc);

        if (document.body.classList.contains('calculator-constructor-mode')) {
            const design = typeof getConstructorDesign === 'function' ? getConstructorDesign() : null;
            if (design) {
                const lockedName = document.getElementById('lockedProductName');
                if (lockedName) lockedName.textContent = design.productName || calc.name;
            }
        }

        showMinimalNotification(`Расчёт «${calc.name}» загружен для редактирования`);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function editCalculationTemplate(calcId) {
        const list = window.__calculationsCache || [];
        const calc = list.find((item) => String(item.id) === String(calcId));
        if (!calc) return;

        if (!restoreConstructorDesignFromCalc(calc)) {
            showMinimalNotification('К этому расчёту макет не привязан');
            return;
        }

        const type = encodeURIComponent(calc.params.constructorDesign.productType || calc.productType);
        window.location.href = `constructor.html?type=${type}&from=calc&calcId=${calc.id}`;
    }

    // Load calculation from URL parameter
    async function loadCalculationFromUrl() {
        const urlParams = new URLSearchParams(window.location.search);
        const calcId = urlParams.get('calcId');
        
        if (!calcId) return;

        let calc = null;
        try {
            const response = await window.api.get('/calculations');
            calc = (response.calculations || []).find(item => String(item.id) === String(calcId));
            window.__calculationsCache = response.calculations || [];
        } catch (error) {
            console.error('Calculation load failed', error);
        }
        
        if (!calc) {
            console.log('Calculation not found:', calcId);
            return;
        }

        setEditingCalculation(calc.id);
        loadCalculationIntoForm(calc);

        if (typeof showNotification === 'function') {
            showNotification(`Расчёт «${calc.name}» загружен для редактирования`, 'success');
        }
    }

    // Helper functions
    function formatPrice(price) {
        return new Intl.NumberFormat('ru-RU').format(Math.round(price)) + ' ₽';
    }

    function getProductName(productType) {
        const names = {
            'visiting-card': 'Визитки',
            flyer: 'Листовки',
            calendar: 'Календари',
            badge: 'Бейджи',
        };
        return names[productType] || 'Продукция';
    }

    if (productTypeSelect) {
        productTypeSelect.addEventListener('change', () => {
            if (document.body.classList.contains('calculator-constructor-mode')) return;
            applyPrintPreset(productTypeSelect.value);
            applyCirculationLimits(productTypeSelect.value);
            recalculatePrice();
        });
    }

    // File upload functionality
    function initializeFileUpload() {
        const uploadArea = document.getElementById('uploadArea');
        const fileInput = document.getElementById('fileInput');
        const uploadedFiles = document.getElementById('uploadedFiles');
        let uploadedImages = [];

        if (!uploadArea || !fileInput) return;

        // Click to upload
        uploadArea.addEventListener('click', function(e) {
            if (e.target.closest('.upload-link') || !e.target.closest('.uploaded-files')) {
                fileInput.click();
            }
        });

        // Drag and drop
        uploadArea.addEventListener('dragover', function(e) {
            e.preventDefault();
            uploadArea.style.borderColor = '#d6672a';
            uploadArea.style.background = 'rgba(214, 103, 42, 0.05)';
        });

        uploadArea.addEventListener('dragleave', function(e) {
            e.preventDefault();
            uploadArea.style.borderColor = '#e0e0e0';
            uploadArea.style.background = 'transparent';
        });

        uploadArea.addEventListener('drop', function(e) {
            e.preventDefault();
            uploadArea.style.borderColor = '#e0e0e0';
            uploadArea.style.background = 'transparent';
            
            const files = Array.from(e.dataTransfer.files);
            handleFiles(files);
        });

        // File input change
        fileInput.addEventListener('change', function(e) {
            const files = Array.from(e.target.files);
            handleFiles(files);
        });

        function handleFiles(files) {
            files.forEach(file => {
                if (file.size > 10 * 1024 * 1024) {
                    if (typeof showNotification === 'function') {
                        showNotification(`Файл ${file.name} слишком большой (макс. 10 МБ)`, 'error');
                    }
                    return;
                }

                const reader = new FileReader();
                reader.onload = function(e) {
                    const imageData = {
                        name: file.name,
                        data: e.target.result,
                        type: file.type
                    };
                    uploadedImages.push(imageData);
                    displayUploadedFile(imageData, uploadedImages.length - 1);
                    saveUploadedImages();
                };
                reader.readAsDataURL(file);
            });
        }

        function displayUploadedFile(imageData, index) {
            const fileItem = document.createElement('div');
            fileItem.className = 'uploaded-file-item';
            fileItem.style.cssText = 'display: flex; align-items: center; gap: 10px; padding: 10px; background: #f8f9fa; border-radius: 8px; margin-top: 10px;';
            
            if (imageData.type.startsWith('image/')) {
                fileItem.innerHTML = `
                    <img src="${imageData.data}" style="width: 50px; height: 50px; object-fit: cover; border-radius: 6px;">
                    <span style="flex: 1; font-size: 18px;">${imageData.name}</span>
                    <button type="button" class="remove-file-btn" data-index="${index}" style="background: #e74c3c; color: white; border: none; border-radius: 50%; width: 24px; height: 24px; cursor: pointer;">
                        <i class="fas fa-times"></i>
                    </button>
                `;
            } else {
                fileItem.innerHTML = `
                    <i class="fas fa-file" style="font-size: 24px; color: #d6672a;"></i>
                    <span style="flex: 1; font-size: 18px;">${imageData.name}</span>
                    <button type="button" class="remove-file-btn" data-index="${index}" style="background: #e74c3c; color: white; border: none; border-radius: 50%; width: 24px; height: 24px; cursor: pointer;">
                        <i class="fas fa-times"></i>
                    </button>
                `;
            }

            uploadedFiles.appendChild(fileItem);

            // Remove file handler
            fileItem.querySelector('.remove-file-btn').addEventListener('click', function() {
                uploadedImages.splice(index, 1);
                fileItem.remove();
                saveUploadedImages();
                updateFileDisplay();
            });
        }

        function updateFileDisplay() {
            uploadedFiles.innerHTML = '';
            uploadedImages.forEach((img, index) => {
                displayUploadedFile(img, index);
            });
        }

        function saveUploadedImages() {
            localStorage.setItem('calculatorUploadedImages', JSON.stringify(uploadedImages));
        }

        function getUploadedImages() {
            return uploadedImages;
        }

        // Load saved images
        const savedImages = localStorage.getItem('calculatorUploadedImages');
        if (savedImages) {
            try {
                uploadedImages = JSON.parse(savedImages);
                updateFileDisplay();
            } catch (e) {
                console.error('Error loading saved images:', e);
            }
        }

        // Expose function globally
        window.getUploadedImages = getUploadedImages;
    }

    function getUploadedImages() {
        try {
            const saved = localStorage.getItem('calculatorUploadedImages');
            const parsed = saved ? JSON.parse(saved) : [];
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    }

    // Save calculation function
    async function saveCalculation() {
        const user = resolveCurrentUser();
        if (!user?.email) {
            promptLoginForCart();
            showMinimalNotification('Войдите, чтобы сохранить расчет');
            return;
        }

        const design = typeof getConstructorDesign === 'function' ? getConstructorDesign() : null;
        const sourceProductType = design?.productType || (productTypeSelect ? productTypeSelect.value : 'visiting-card');
        const calcProductType = resolveCalculatorType(sourceProductType);
        const preset = applyPrintPreset(sourceProductType);

        const paperType = paperTypeSelect ? paperTypeSelect.value : preset.paperType;
        const paperWeight = paperWeightSelect ? paperWeightSelect.value : preset.paperWeight;
        const colorType = colorTypeSelect ? colorTypeSelect.value : preset.colorType;
        const circulation = getCurrentCirculation(calcProductType);
        const urgencyKey = getUrgencyKey();
        const readiness = getReadinessInfo(circulation, urgencyKey);
        const totalPrice = parseDisplayedPrice(totalPriceElement?.textContent);

        const constructorDesign = buildConstructorPayloadFromDesign(design);
        const displayName = design?.productName
            ? `${design.productName} · ${circulation} шт.`
            : getProductName(calcProductType);

        const payload = {
            name: displayName,
            productType: calcProductType,
            paperType: paperType,
            paperWeight: paperWeight,
            colorType: colorType,
            circulation: circulation,
            price: totalPrice,
            images: design?.storagePath ? [] : getUploadedImages(),
            params: {
                constructorDesign,
                fromConstructor: Boolean(constructorDesign),
                urgency: urgencyKey,
                productionDays: readiness.productionDays,
                readyDate: readiness.readyDateIso,
                readyDateLabel: readiness.readyDateLabel,
                extraOptions: getSelectedExtraOptions(),
            },
        };

        try {
            const isEditing = Boolean(editingCalculationId);
            if (isEditing) {
                await window.api.patch(`/calculations/${editingCalculationId}`, payload);
            } else {
                await window.api.post('/calculations', payload);
            }

            let msg = 'Расчет сохранен';
            if (isEditing) {
                msg = constructorDesign ? 'Расчёт и макет обновлены' : 'Расчёт обновлён';
            } else if (constructorDesign) {
                msg = 'Расчёт и макет сохранены';
            }

            if (typeof showNotification === 'function') {
                showNotification(msg, 'success');
            } else {
                showMinimalNotification(msg);
            }

            setEditingCalculation(null);
            updateCalculationHistory();
        } catch (error) {
            console.error('Save calculation failed', error);
            if (typeof showNotification === 'function') {
                showNotification(error.message || 'Не удалось сохранить расчет', 'error');
            } else {
                showMinimalNotification(error.message || 'Не удалось сохранить расчет');
            }
        }
    }

    // Update calculation history display
    async function updateCalculationHistory() {
        const historyList = document.getElementById('historyList');
        if (!historyList) return;

        const user = getCurrentUserSafe();
        if (!user) {
            historyList.innerHTML = '<p class="no-history">Авторизуйтесь, чтобы сохранять расчеты</p>';
            return;
        }

        let userCalculations = [];

        try {
            const response = await window.api.get('/calculations');
            userCalculations = response.calculations || [];
            window.__calculationsCache = userCalculations;
        } catch (error) {
            console.error('History load failed', error);
            historyList.innerHTML = '<p class="no-history">Не удалось загрузить историю расчетов</p>';
            return;
        }

        if (userCalculations.length === 0) {
            historyList.innerHTML = '<p class="no-history">У вас пока нет сохраненных расчетов</p>';
            return;
        }

        // Show last 5 calculations
        const recentCalculations = userCalculations.slice(-5).reverse();
        historyList.innerHTML = recentCalculations.map(calc => {
            const hasTemplate = calc.hasTemplate || calc.params?.constructorDesign?.storagePath;
            const templateBadge = hasTemplate
                ? '<span class="calc-template-badge"><i class="fas fa-palette"></i> с макетом</span>'
                : '';
            return `
            <div class="history-item calc-history-item">
                <div class="calc-history-main">
                    <strong>${escapeHtml(calc.name)}</strong> ${templateBadge}
                    <p class="calc-history-meta">
                        ${calc.circulation} шт. | ${escapeHtml(calc.paperType || '')} ${calc.paperWeight || ''} | ${escapeHtml(calc.colorType || '')}
                        ${calc.params?.readyDateLabel ? ` | готовность ${escapeHtml(calc.params.readyDateLabel)}` : ''}
                    </p>
                    <span class="calc-history-date">${escapeHtml(calc.date || '')}</span>
                </div>
                <div class="calc-history-side">
                    <div class="calc-history-price">${formatPrice(calc.price)}</div>
                    <div class="calc-history-actions">
                        <button type="button" class="btn btn-outline btn-sm btn-icon edit-calculation-btn" data-calc-id="${calc.id}" title="Редактировать расчёт" aria-label="Редактировать расчёт">
                            <i class="fas fa-pen"></i>
                        </button>
                        ${hasTemplate ? `
                        <button type="button" class="btn btn-outline btn-sm btn-icon edit-template-btn" data-calc-id="${calc.id}" title="Изменить макет" aria-label="Изменить макет">
                            <i class="fas fa-palette"></i>
                        </button>` : ''}
                        <button type="button" class="btn btn-outline btn-sm delete-calculation-btn" data-calc-id="${calc.id}" title="Удалить">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </div>
            </div>
        `;
        }).join('');

        historyList.querySelectorAll('.edit-calculation-btn').forEach(btn => {
            btn.addEventListener('click', () => editCalculation(btn.dataset.calcId));
        });

        historyList.querySelectorAll('.edit-template-btn').forEach(btn => {
            btn.addEventListener('click', () => editCalculationTemplate(btn.dataset.calcId));
        });

        historyList.querySelectorAll('.delete-calculation-btn').forEach(btn => {
            btn.addEventListener('click', function() {
                const calcId = parseInt(this.getAttribute('data-calc-id'));
                if (typeof showConfirmModal === 'function') {
                    showConfirmModal('Удалить этот расчет?', 'Удаление расчета').then(confirmed => {
                        if (confirmed) {
                            deleteCalculation(calcId);
                        }
                    });
                }
            });
        });
    }
    
    async function deleteCalculation(calcId) {
        try {
            await window.api.delete(`/calculations/${calcId}`);
            if (String(editingCalculationId) === String(calcId)) {
                setEditingCalculation(null);
            }
            if (typeof showNotification === 'function') {
                showNotification('Расчет удален', 'success');
            }
            updateCalculationHistory();
        } catch (error) {
            console.error('Delete calculation failed', error);
            if (typeof showNotification === 'function') {
                showNotification(error.message || 'Не удалось удалить расчет', 'error');
            }
        }
    }

    // Minimal notification function
    function showMinimalNotification(message) {
        const notification = document.createElement('div');
        notification.style.cssText = `
            position: fixed;
            bottom: 20px;
            right: 20px;
            background: #2ecc71;
            color: white;
            padding: 12px 20px;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
            z-index: 3000;
            font-size: 14px;
            animation: slideInUp 0.3s ease;
        `;
        notification.textContent = message;
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.style.animation = 'slideOutDown 0.3s ease';
            setTimeout(() => notification.remove(), 300);
        }, 2000);
    }

    // Initial calculation
    applyCirculationLimits(productTypeSelect ? productTypeSelect.value : 'visiting-card');
    recalculatePrice();
    updateCalculationHistory();
    console.log('Калькулятор инициализирован');
}
