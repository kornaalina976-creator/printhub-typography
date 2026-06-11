// Cart functionality
const CART_SELECTED_KEY = 'cartSelectedIds';
const CART_SELECTION_VERSION = '2';
const PICKUP_ADDRESS = {
    city: 'Москва',
    street: 'ул. Полиграфистов, 15',
    postcode: '127018',
};
const POST_DELIVERY_PRICE = 500;
const DELIVERY_METHOD_POST = 'russian_post';

const PAYMENT_OPTION = {
    value: 'sbp',
    icon: 'fa-qrcode',
    label: 'СБП (QR-код)',
    hint: 'Полная оплата через приложение банка',
};

let savedPostAddress = null;
let lastDeliveryMethod = 'pickup';
let postMapTimer = null;
let postOfficeSearchTimer = null;
let selectedPostOffice = null;
let deliveryMapCoords = null;
let lastPostOfficeResults = [];
let postLeafletMap = null;
let postOfficeMarkerLayer = null;
let postManualMarker = null;
let postOfficeMarkersById = {};

document.addEventListener('DOMContentLoaded', function() {
    console.log('Инициализация корзины...');
    initCartSelectionStorage();

    if (document.getElementById('checkoutForm')) {
        initCheckout();
    } else {
        initCart();
    }
});

function initCartSelectionStorage() {
    localStorage.removeItem('cartSelection');
    localStorage.removeItem('showCheckout');
    localStorage.removeItem('selectedCartItem');

    const selectionKey = resolveCartSelectionKey();
    if (!selectionKey) {
        return;
    }

    const versionKey = `${selectionKey}:version`;
    if (localStorage.getItem(versionKey) !== CART_SELECTION_VERSION) {
        localStorage.setItem(selectionKey, JSON.stringify([]));
        localStorage.setItem(versionKey, CART_SELECTION_VERSION);
        return;
    }

    if (!localStorage.getItem(selectionKey)) {
        localStorage.setItem(selectionKey, JSON.stringify([]));
    }
}

function escapeCartHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function getCart() {
    if (typeof readCartFromStorage === 'function') {
        return readCartFromStorage();
    }

    const email = getCurrentUserSafe()?.email;
    if (!email) {
        return [];
    }

    const key = `cart:${String(email).trim().toLowerCase()}`;
    try {
        const cart = JSON.parse(localStorage.getItem(key) || '[]');
        return Array.isArray(cart) ? cart : [];
    } catch {
        return [];
    }
}

function saveCart(cart) {
    if (typeof writeCartToStorage === 'function') {
        writeCartToStorage(cart);
        return;
    }

    const email = getCurrentUserSafe()?.email;
    if (!email) {
        return;
    }

    const key = `cart:${String(email).trim().toLowerCase()}`;
    localStorage.setItem(key, JSON.stringify(Array.isArray(cart) ? cart : []));
}

function resolveCartSelectionKey() {
    if (typeof getCartSelectionStorageKey === 'function') {
        return getCartSelectionStorageKey();
    }

    const email = getCurrentUserSafe()?.email;
    return email ? `cartSelectedIds:${String(email).trim().toLowerCase()}` : null;
}

function getCartSelection() {
    const cart = getCart();
    const cartIds = cart.map((item) => String(item.id));
    if (cartIds.length === 0) {
        return new Set();
    }

    let stored = null;
    try {
        const selectionKey = resolveCartSelectionKey();
        stored = selectionKey
            ? JSON.parse(localStorage.getItem(selectionKey) || 'null')
            : null;
    } catch {
        stored = null;
    }

    if (!Array.isArray(stored)) {
        return new Set();
    }

    return new Set(
        stored
            .map(String)
            .filter((id) => cartIds.includes(id))
    );
}

function saveCartSelection(selection) {
    const selectionKey = resolveCartSelectionKey();
    if (!selectionKey) {
        return;
    }
    localStorage.setItem(selectionKey, JSON.stringify([...selection]));
}

function getSelectedCartItems() {
    const selection = getCartSelection();
    return getCart().filter((item) => selection.has(String(item.id)));
}

function setCartItemSelected(itemId, checked) {
    const selection = getCartSelection();
    const id = String(itemId);
    if (checked) {
        selection.add(id);
    } else {
        selection.delete(id);
    }
    saveCartSelection(selection);

    const row = document.querySelector(`.cart-item[data-id="${itemId}"]`);
    if (row) {
        row.classList.toggle('is-selected', checked);
    }

    updateCartSelectionUI();
    updateSelectAllState();
}

function setAllCartItemsSelected(checked) {
    const cart = getCart();
    saveCartSelection(checked ? new Set(cart.map((item) => String(item.id))) : new Set());
    document.querySelectorAll('.cart-item-checkbox').forEach((checkbox) => {
        checkbox.checked = checked;
        const row = checkbox.closest('.cart-item');
        if (row) {
            row.classList.toggle('is-selected', checked);
        }
    });
    updateCartSelectionUI();
    updateSelectAllState();
}

function updateSelectAllState() {
    const selectAll = document.getElementById('cartSelectAll');
    const checkboxes = [...document.querySelectorAll('.cart-item-checkbox')];
    if (!selectAll || checkboxes.length === 0) {
        return;
    }

    const checkedCount = checkboxes.filter((checkbox) => checkbox.checked).length;
    selectAll.checked = checkedCount === checkboxes.length;
    selectAll.indeterminate = checkedCount > 0 && checkedCount < checkboxes.length;
}

function updateCartSelectionUI() {
    const selectedItems = getSelectedCartItems();
    const subtotal = selectedItems.reduce(
        (sum, item) => sum + (item.price * (item.quantity || 1)),
        0
    );
    const summaryEl = document.getElementById('cartSelectedSummary');
    const proceedBtn = document.getElementById('proceedToCheckout');

    if (summaryEl) {
        summaryEl.textContent = selectedItems.length === 0
            ? 'Отметьте товары для заказа'
            : `Выбрано ${selectedItems.length} ${pluralizeGoods(selectedItems.length)} · ${formatPrice(subtotal)}`;
    }

    if (proceedBtn) {
        proceedBtn.disabled = selectedItems.length === 0;
        proceedBtn.innerHTML = selectedItems.length === 0
            ? 'Выберите товары'
            : `Перейти к оформлению (${selectedItems.length})`;
    }

    updateCartPageSummary();
}

function pluralizeGoods(count) {
    const mod10 = count % 10;
    const mod100 = count % 100;
    if (mod10 === 1 && mod100 !== 11) return 'товар';
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'товара';
    return 'товаров';
}

function renderSelectedItemsSummary(containerId, emptyText) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const selectedItems = getSelectedCartItems();
    if (selectedItems.length === 0) {
        container.innerHTML = `<p class="cart-summary-empty">${emptyText}</p>`;
        return;
    }

    container.innerHTML = selectedItems.map((item) => `
        <div class="summary-item">
            <div class="summary-item-info">
                <strong>${escapeCartHtml(item.name)}</strong>
                <div class="summary-item-meta">
                    ${item.params ? `Тираж: ${item.params.circulation || 0} шт.` : ''}
                    ${item.hasConstructorDesign ? ' · <span class="summary-template">макет из конструктора</span>' : ''}
                </div>
            </div>
            <div class="summary-item-price">
                ${formatPrice(item.price * (item.quantity || 1))}
            </div>
        </div>
    `).join('');
}

function updateCartPageSummary() {
    renderSelectedItemsSummary(
        'cartPageSummaryItems',
        'Отметьте галочками товары, которые хотите заказать сейчас. Остальные останутся в корзине.'
    );

    const selectedItems = getSelectedCartItems();
    const subtotal = selectedItems.reduce(
        (sum, item) => sum + (item.price * (item.quantity || 1)),
        0
    );
    const countEl = document.getElementById('cartPageSelectedCount');
    const subtotalEl = document.getElementById('cartPageSubtotal');
    const totalEl = document.getElementById('cartPageTotal');

    if (countEl) {
        countEl.textContent = selectedItems.length;
    }
    if (subtotalEl) {
        subtotalEl.textContent = formatPrice(subtotal);
    }
    if (totalEl) {
        totalEl.textContent = formatPrice(subtotal);
    }
}

function bindCartSelectionHandlers() {
    const selectAll = document.getElementById('cartSelectAll');
    if (selectAll && selectAll.dataset.bound !== 'true') {
        selectAll.addEventListener('change', function () {
            setAllCartItemsSelected(this.checked);
        });
        selectAll.dataset.bound = 'true';
    }

    document.querySelectorAll('.cart-item-checkbox').forEach((checkbox) => {
        if (checkbox.dataset.bound === 'true') {
            return;
        }

        checkbox.addEventListener('change', function (event) {
            event.stopPropagation();
            setCartItemSelected(this.dataset.itemId, this.checked);
        });
        checkbox.addEventListener('click', (event) => event.stopPropagation());
        checkbox.dataset.bound = 'true';
    });

    updateSelectAllState();
    updateCartSelectionUI();
}

function renderOrderFlowBanner(container, design, cartLength) {
    const existing = document.getElementById('constructorDesignBanner');
    if (existing) existing.remove();
    if (!design || !container) return;

    const name = escapeCartHtml(design.productName || 'продукция');
    const calcType = encodeURIComponent(design.calculatorType || design.productType || 'visiting-card');
    const banner = document.createElement('div');
    banner.id = 'constructorDesignBanner';
    banner.className = 'constructor-flow-banner';

    if (cartLength === 0) {
        banner.innerHTML = `
            <div class="order-flow-steps">
                <div class="order-flow-step is-done"><span>1</span> Макет готов</div>
                <div class="order-flow-step is-active"><span>2</span> <a href="calculator.html?type=${calcType}&from=constructor">Расчёт в калькуляторе</a></div>
                <div class="order-flow-step"><span>3</span> Оформление заказа</div>
            </div>
            <p class="constructor-flow-text">Макет «${name}» сохранён. Сначала добавьте товар из <a href="calculator.html?type=${calcType}&from=constructor">калькулятора</a>.</p>
        `;
    } else {
        banner.innerHTML = `
            <div class="order-flow-steps">
                <div class="order-flow-step is-done"><span>1</span> Макет</div>
                <div class="order-flow-step is-done"><span>2</span> Расчёт</div>
                <div class="order-flow-step is-active"><span>3</span> Оформление</div>
            </div>
            <p class="constructor-flow-text"><i class="fas fa-palette"></i> Макет «${name}» будет прикреплён к заказу при отправке.</p>
        `;
    }

    const pageHeader = container.querySelector('.page-header');
    if (pageHeader) {
        pageHeader.insertAdjacentElement('afterend', banner);
    }
}

function getCurrentUserSafe() {
    if (typeof getStoredCurrentUser === 'function') {
        return getStoredCurrentUser();
    }

    const raw = localStorage.getItem('currentUser');
    return raw ? JSON.parse(raw) : null;
}

function bindCheckoutForm() {
    const checkoutForm = document.getElementById('checkoutForm');
    if (!checkoutForm || checkoutForm.dataset.bound === 'true') {
        return;
    }

    checkoutForm.addEventListener('submit', handleCheckout);
    checkoutForm.dataset.bound = 'true';
}

function bindDeliveryMethodListeners() {
    document.querySelectorAll('input[name="deliveryMethod"]').forEach(radio => {
        if (radio.dataset.bound === 'true') {
            return;
        }

        radio.addEventListener('change', function () {
            if (lastDeliveryMethod === DELIVERY_METHOD_POST) {
                savePostAddressDraft();
            }
            lastDeliveryMethod = this.value;
            handleDeliveryMethodChange();
        });
        radio.dataset.bound = 'true';
    });

    const checkedMethod = document.querySelector('input[name="deliveryMethod"]:checked');
    lastDeliveryMethod = checkedMethod?.value || 'pickup';
    handleDeliveryMethodChange();
}

function getDeliveryFields() {
    return {
        city: document.getElementById('deliveryCity'),
        street: document.getElementById('deliveryStreet'),
        postcode: document.getElementById('deliveryPostcode'),
    };
}

function savePostAddressDraft() {
    const fields = getDeliveryFields();
    savedPostAddress = {
        city: fields.city?.value.trim() || '',
        street: fields.street?.value.trim() || '',
        postcode: fields.postcode?.value.trim() || '',
    };
}

function getDeliveryPriceForMethod(method) {
    if (method === DELIVERY_METHOD_POST || method === 'courier') {
        return POST_DELIVERY_PRICE;
    }
    return 0;
}

function buildMapUrlsFromQuery(query) {
    const encoded = encodeURIComponent(query);
    return {
        embed: `https://yandex.ru/map-widget/v1/?text=${encoded}&z=15&l=map`,
        external: `https://yandex.ru/maps/?text=${encoded}&z=15`,
    };
}

function buildMapUrlsFromCoords(lat, lon) {
    const ll = `${lon},${lat}`;
    return {
        embed: `https://yandex.ru/map-widget/v1/?ll=${ll}&z=16&pt=${ll},pm2rdm`,
        external: `https://yandex.ru/maps/?pt=${lon},${lat}&z=16`,
    };
}

function isPostDeliverySelected() {
    const method = document.querySelector('input[name="deliveryMethod"]:checked')?.value || 'pickup';
    return method === DELIVERY_METHOD_POST;
}

function setPostMapLoading(isLoading) {
    const loading = document.getElementById('postMapLoading');
    const canvas = document.getElementById('postMapCanvas');

    if (loading) {
        loading.hidden = !isLoading;
    }
    if (canvas && isPostDeliverySelected()) {
        canvas.hidden = false;
    }
}

function createPostMarkerIcon(selected = false) {
    return L.divIcon({
        className: selected
            ? 'leaflet-div-icon post-map-marker post-map-marker--selected'
            : 'leaflet-div-icon post-map-marker',
        html: '<span></span>',
        iconSize: [28, 28],
        iconAnchor: [14, 14],
        popupAnchor: [0, -12],
    });
}

function ensurePostLeafletMap() {
    const container = document.getElementById('postMapCanvas');
    if (!container || typeof L === 'undefined') {
        return null;
    }

    if (!postLeafletMap) {
        postLeafletMap = L.map(container, {
            scrollWheelZoom: true,
            zoomControl: true,
            attributionControl: false,
        }).setView([55.751244, 37.618423], 11);

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '',
        }).addTo(postLeafletMap);

        postOfficeMarkerLayer = L.layerGroup().addTo(postLeafletMap);
    }

    container.hidden = false;
    const canvas = document.getElementById('postMapCanvas');
    if (canvas) {
        canvas.hidden = false;
    }
    setTimeout(() => postLeafletMap.invalidateSize(), 120);

    return postLeafletMap;
}

function clearPostOfficeMarkers() {
    if (postOfficeMarkerLayer) {
        postOfficeMarkerLayer.clearLayers();
    }
    postOfficeMarkersById = {};
    if (postManualMarker && postLeafletMap) {
        postLeafletMap.removeLayer(postManualMarker);
        postManualMarker = null;
    }
}

function buildPostOfficePopupHtml(office) {
    const title = escapeCartHtml(office.name || 'Отделение Почты России');
    const meta = escapeCartHtml([
        office.postcode ? `индекс ${office.postcode}` : '',
        office.street || '',
    ].filter(Boolean).join(', '));

    return `
        <div class="post-map-popup">
            <strong>${title}</strong>
            <p>${meta || 'Нажмите, чтобы выбрать это отделение'}</p>
        </div>
    `;
}

function renderPostOfficeMarkers(offices) {
    const map = ensurePostLeafletMap();

    if (!map || !postOfficeMarkerLayer) {
        return;
    }

    clearPostOfficeMarkers();
    setPostMapLoading(false);
    ensurePostLeafletMap();

    const points = offices.filter((office) => office.lat && office.lon);

    if (!points.length) {
        if (typeof showNotification === 'function') {
            showNotification('Отделения не найдены. Проверьте название города.', 'warning');
        }
        return;
    }

    document.getElementById('postMapCanvas').hidden = false;

    points.forEach((office) => {
        const isSelected = selectedPostOffice && String(selectedPostOffice.id) === String(office.id);
        const marker = L.marker([office.lat, office.lon], {
            icon: createPostMarkerIcon(isSelected),
            title: office.name || 'Отделение Почты России',
        });

        marker.bindPopup(buildPostOfficePopupHtml(office));
        marker.on('click', () => {
            applyPostOfficeSelection(office);
        });

        marker.addTo(postOfficeMarkerLayer);
        postOfficeMarkersById[String(office.id)] = marker;
    });

    if (selectedPostOffice?.lat && selectedPostOffice?.lon) {
        map.setView([selectedPostOffice.lat, selectedPostOffice.lon], 16);
        postOfficeMarkersById[String(selectedPostOffice.id)]?.openPopup();
    } else {
        const bounds = points.map((office) => [office.lat, office.lon]);
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 13 });
    }

    setTimeout(() => {
        map.invalidateSize();
        if (!selectedPostOffice?.lat && points.length > 1) {
            map.fitBounds(points.map((office) => [office.lat, office.lon]), { padding: [36, 36], maxZoom: 13 });
        }
    }, 200);
}

function renderPostManualMarker(lat, lon) {
    const map = ensurePostLeafletMap();
    if (!map) {
        return;
    }

    clearPostOfficeMarkers();
    setPostMapLoading(false);

    postManualMarker = L.marker([lat, lon], {
        icon: createPostMarkerIcon(true),
    }).addTo(map);

    postManualMarker.bindPopup('<div class="post-map-popup"><strong>Адрес доставки</strong><p>Точка найдена по введённому адресу</p></div>');
    map.setView([lat, lon], 16);
}

function refreshSelectedPostOfficeMarker() {
    Object.entries(postOfficeMarkersById).forEach(([officeId, marker]) => {
        const isSelected = selectedPostOffice && String(selectedPostOffice.id) === officeId;
        marker.setIcon(createPostMarkerIcon(isSelected));
    });
}

function schedulePostOfficeSearch() {
    if (!isPostDeliverySelected()) {
        return;
    }
    clearTimeout(postOfficeSearchTimer);
    postOfficeSearchTimer = setTimeout(() => {
        searchPostOffices();
    }, 450);
}

function scheduleAddressGeocode() {
    schedulePostMapUpdate();
}

async function searchPostOffices() {
    const cityInput = document.getElementById('deliveryCity');
    const city = cityInput?.value.trim() || '';

    if (!isPostDeliverySelected() || city.length < 2) {
        clearPostOfficeMarkers();
        updatePostMap(true);
        return;
    }

    setPostMapLoading(true);
    updatePostMap(true);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 28000);

    try {
        const params = new URLSearchParams({ city });
        const response = await fetch(`/api/delivery/post-offices?${params.toString()}`, {
            credentials: 'same-origin',
            headers: { Accept: 'application/json' },
            signal: controller.signal,
        });

        const payload = await response.json();
        if (!response.ok) {
            throw new Error(payload?.message || 'Ошибка загрузки отделений');
        }

        if (payload.cityCenter?.lat && payload.cityCenter?.lon) {
            const map = ensurePostLeafletMap();
            if (map && !lastPostOfficeResults.length) {
                map.setView([payload.cityCenter.lat, payload.cityCenter.lon], 12);
            }
        }

        lastPostOfficeResults = Array.isArray(payload.offices) ? payload.offices : [];
        renderPostOfficeMarkers(lastPostOfficeResults);
    } catch (error) {
        console.error('Post office search failed', error);
        setPostMapLoading(false);
        ensurePostLeafletMap();
        const message = error.name === 'AbortError'
            ? 'Поиск отделений занял слишком много времени. Попробуйте ещё раз.'
            : (error.message || 'Не удалось загрузить отделения. Проверьте интернет.');
        if (typeof showNotification === 'function') {
            showNotification(message, 'warning');
        }
    } finally {
        clearTimeout(timeoutId);
    }
}

function renderPostOfficeSuggestions(offices) {
    renderPostOfficeMarkers(offices);
}

function resolveOfficePostcode(office) {
    const direct = String(office?.postcode || '').trim();
    if (/^\d{6}$/.test(direct)) {
        return direct;
    }

    for (const text of [office?.name, office?.street, office?.label]) {
        const match = String(text || '').match(/(?:№\s*)?(\d{6})\b/u);
        if (match) {
            return match[1];
        }
    }

    return '';
}

function cleanOfficeAddressPart(value, city, postcode) {
    let result = String(value || '').trim();
    if (!result) {
        return '';
    }

    if (city) {
        result = result.replace(new RegExp(city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '').trim();
    }
    if (postcode) {
        result = result.replace(new RegExp(postcode, 'g'), '').trim();
    }

    return result
        .replace(/^[,\s\-–—]+|[,\s\-–—]+$/g, '')
        .replace(/\s+/g, ' ');
}

function resolveOfficeStreet(office, city, postcode) {
    const streetCandidate = cleanOfficeAddressPart(office?.street, city, postcode);
    if (streetCandidate && streetCandidate.length >= 3 && !/^\d{6}$/.test(streetCandidate)) {
        return streetCandidate;
    }

    const nameCandidate = cleanOfficeAddressPart(office?.name, city, postcode);
    if (nameCandidate && nameCandidate.length >= 3 && !/^\d{6}$/.test(nameCandidate)) {
        return nameCandidate;
    }

    const rawName = String(office?.name || '').trim();
    if (/отделение|почт/i.test(rawName)) {
        return rawName;
    }

    return postcode ? `Отделение Почты России, ${postcode}` : 'Отделение Почты России';
}

async function applyPostOfficeSelection(office) {
    if (!office) {
        return;
    }

    selectedPostOffice = office;
    deliveryMapCoords = office.lat && office.lon
        ? { lat: office.lat, lon: office.lon }
        : null;
    const fields = getDeliveryFields();
    const city = office.city || fields.city?.value.trim() || '';
    let postcode = resolveOfficePostcode(office);
    let street = resolveOfficeStreet(office, city, postcode);

    if (fields.city && city) {
        fields.city.value = city;
    }

    if (!postcode && office.lat && office.lon) {
        try {
            const params = new URLSearchParams({
                lat: String(office.lat),
                lon: String(office.lon),
            });
            const response = await window.api.get(`/delivery/reverse-geocode?${params.toString()}`);
            const reversePostcode = resolveOfficePostcode(response.result || {});
            if (reversePostcode) {
                postcode = reversePostcode;
                street = resolveOfficeStreet(office, city, postcode);
            }
        } catch (error) {
            console.error('Reverse geocode failed', error);
        }
    }

    if (fields.postcode) {
        fields.postcode.value = postcode;
        fields.postcode.placeholder = '';
    }
    if (fields.street) {
        fields.street.value = street;
        fields.street.placeholder = '';
    }

    selectedPostOffice = {
        ...office,
        city,
        postcode,
        street,
    };

    setDeliveryFieldsReadonly(false);
    setPostAddressFieldsState(true);
    refreshSelectedPostOfficeMarker();
    if (postLeafletMap && office.lat && office.lon) {
        postLeafletMap.setView([office.lat, office.lon], 16);
        postOfficeMarkersById[String(office.id)]?.openPopup();
    }

    refreshAddressPreview();
    savePostAddressDraft();
}

async function geocodeDeliveryAddress() {
    if (!isPostDeliverySelected()) {
        return;
    }

    const fields = getDeliveryFields();
    const city = fields.city?.value.trim() || '';
    const street = fields.street?.value.trim() || '';
    const postcode = fields.postcode?.value.trim() || '';

    if (!city || (!street && !postcode)) {
        deliveryMapCoords = null;
        updatePostMap(true);
        return;
    }

    try {
        const params = new URLSearchParams({ city });
        if (street) {
            params.set('street', street);
        }
        if (postcode) {
            params.set('postcode', postcode);
        }
        const response = await window.api.get(`/delivery/geocode?${params.toString()}`);
        if (response.result?.lat && response.result?.lon) {
            deliveryMapCoords = {
                lat: response.result.lat,
                lon: response.result.lon,
            };
        } else {
            deliveryMapCoords = null;
        }
    } catch (error) {
        console.error('Address geocode failed', error);
        deliveryMapCoords = null;
    }

    updatePostMap(true);
}

function getPostAddressQuery() {
    const fields = getDeliveryFields();
    return [
        fields.postcode?.value.trim(),
        fields.city?.value.trim(),
        fields.street?.value.trim(),
    ].filter(Boolean).join(', ');
}

function setDeliveryFieldsReadonly(readonly) {
    const fields = getDeliveryFields();
    [fields.city, fields.street, fields.postcode].forEach((field) => {
        if (field) {
            field.readOnly = readonly;
            field.classList.toggle('is-readonly', readonly);
        }
    });
}

function buildPickupMapUrls() {
    return buildMapUrlsFromQuery(
        `${PICKUP_ADDRESS.postcode}, ${PICKUP_ADDRESS.city}, ${PICKUP_ADDRESS.street}`
    );
}

function updatePickupMap() {
    const pickupMapWrap = document.getElementById('pickupMapWrap');
    const pickupMapFrame = document.getElementById('pickupMapFrame');
    const pickupMapLink = document.getElementById('pickupMapLink');
    if (!pickupMapWrap || !pickupMapFrame) return;

    if (!pickupMapFrame.src) {
        const urls = buildPickupMapUrls();
        pickupMapFrame.src = urls.embed;
        if (pickupMapLink) pickupMapLink.href = urls.external;
    }
}

function updatePostMap(force = false) {
    const postMapWrap = document.getElementById('postMapWrap');
    const postMapCanvas = document.getElementById('postMapCanvas');

    if (!postMapWrap || !isPostDeliverySelected()) {
        if (postMapWrap) {
            postMapWrap.hidden = true;
        }
        return;
    }

    const fields = getDeliveryFields();
    const city = fields.city?.value.trim() || '';

    if (city.length < 2) {
        setPostMapLoading(false);
        postMapWrap.hidden = true;
        if (postMapCanvas) {
            postMapCanvas.hidden = true;
        }
        return;
    }

    postMapWrap.hidden = false;
    ensurePostLeafletMap();

    if (selectedPostOffice?.lat && selectedPostOffice?.lon) {
        setPostMapLoading(false);
        if (lastPostOfficeResults.length) {
            renderPostOfficeMarkers(lastPostOfficeResults);
        } else {
            renderPostManualMarker(selectedPostOffice.lat, selectedPostOffice.lon);
        }
        return;
    }

    if (lastPostOfficeResults.length) {
        renderPostOfficeMarkers(lastPostOfficeResults);
        return;
    }

    if (deliveryMapCoords?.lat && deliveryMapCoords?.lon) {
        setPostMapLoading(false);
        renderPostManualMarker(deliveryMapCoords.lat, deliveryMapCoords.lon);
        return;
    }

    if (force) {
        setPostMapLoading(true);
    }
}

function schedulePostMapUpdate() {
    clearTimeout(postMapTimer);
    postMapTimer = setTimeout(() => {
        if (isPostDeliverySelected() && !selectedPostOffice) {
            geocodeDeliveryAddress();
            return;
        }
        updatePostMap(true);
    }, 500);
}

function updateDeliveryMapVisibility(method) {
    const pickupMapWrap = document.getElementById('pickupMapWrap');
    const postMapWrap = document.getElementById('postMapWrap');

    if (pickupMapWrap) {
        pickupMapWrap.hidden = method !== 'pickup';
    }

    if (method === 'pickup') {
        if (postMapWrap) {
            postMapWrap.hidden = true;
        }
        updatePickupMap();
        return;
    }

    if (method === DELIVERY_METHOD_POST) {
        updatePostMap(true);
    }
}

function refreshAddressPreview() {
    const cityInput = document.getElementById('deliveryCity');
    const streetInput = document.getElementById('deliveryStreet');
    const postcodeInput = document.getElementById('deliveryPostcode');
    const addressPreview = document.getElementById('addressPreview');
    const addressText = document.getElementById('addressText');

    const city = cityInput ? cityInput.value : '';
    const street = streetInput ? streetInput.value : '';
    const postcode = postcodeInput ? postcodeInput.value : '';

    const method = document.querySelector('input[name="deliveryMethod"]:checked')?.value || 'pickup';
    updateDeliveryMapVisibility(method);

    if (method === DELIVERY_METHOD_POST) {
        if (addressPreview) {
            addressPreview.style.display = 'none';
        }
        return;
    }

    if (method === 'pickup') {
        const address = [postcode, city, street].filter(Boolean).join(', ');
        if (addressText) addressText.textContent = address;
        if (addressPreview) addressPreview.style.display = 'block';
        return;
    }

    if (city || street || postcode) {
        const address = [postcode, city, street].filter(Boolean).join(', ');
        if (addressText) addressText.textContent = address;
        if (addressPreview) addressPreview.style.display = 'block';
    } else if (addressPreview) {
        addressPreview.style.display = 'none';
    }
}

function applyPickupAddress() {
    const fields = getDeliveryFields();
    if (fields.city) fields.city.value = PICKUP_ADDRESS.city;
    if (fields.street) {
        fields.street.value = PICKUP_ADDRESS.street;
        fields.street.placeholder = PICKUP_ADDRESS.street;
    }
    if (fields.postcode) {
        fields.postcode.value = PICKUP_ADDRESS.postcode;
        fields.postcode.placeholder = PICKUP_ADDRESS.postcode;
    }
    setDeliveryFieldsReadonly(true);
}

function applyPostAddress() {
    const fields = getDeliveryFields();
    setDeliveryFieldsReadonly(false);

    if (savedPostAddress) {
        if (fields.city) fields.city.value = savedPostAddress.city;
        if (fields.street) fields.street.value = savedPostAddress.street;
        if (fields.postcode) fields.postcode.value = savedPostAddress.postcode;
        setPostAddressFieldsState(Boolean(savedPostAddress.street || savedPostAddress.postcode));
        return;
    }

    clearPostAddressFields();
    setPostAddressFieldsState(false);
}

function clearPostAddressFields() {
    const fields = getDeliveryFields();
    if (fields.city) fields.city.value = '';
    if (fields.street) fields.street.value = '';
    if (fields.postcode) fields.postcode.value = '';
}

function setPostAddressFieldsState(hasSelection) {
    if (!isPostDeliverySelected()) {
        return;
    }

    const fields = getDeliveryFields();
    const postcodePlaceholder = 'Выберите отделение на карте';

    if (fields.postcode) {
        fields.postcode.readOnly = hasSelection;
        fields.postcode.classList.toggle('is-readonly', hasSelection);
        if (!hasSelection && !fields.postcode.value.trim()) {
            fields.postcode.placeholder = postcodePlaceholder;
        }
    }
}

function parseUserAddress(address) {
    if (!address || typeof address !== 'string') {
        return { city: '', street: '', postcode: '' };
    }

    const postcodeMatch = address.match(/\b(\d{6})\b/);
    const postcode = postcodeMatch ? postcodeMatch[1] : '';
    let rest = address.replace(/\b\d{6}\b/, '').replace(/^[,\s]+|[,\s]+$/g, '');

    let city = '';
    const cityMatch = rest.match(/(?:^|[,\s]+)(?:г\.?\s*)?([А-ЯA-ZЁ][а-яa-zё\-]+)/i);
    if (cityMatch) {
        city = cityMatch[1];
        rest = rest.replace(cityMatch[0], '').replace(/^[,\s]+|[,\s]+$/g, '');
    }

    return {
        city,
        street: rest.replace(/^г\.\s*/i, '').trim(),
        postcode,
    };
}

function handleDeliveryMethodChange() {
    const method = document.querySelector('input[name="deliveryMethod"]:checked')?.value || 'pickup';
    const sectionTitle = document.getElementById('deliverySectionTitle');
    const pickupHint = document.getElementById('pickupAddressHint');
    const streetGroup = document.getElementById('deliveryStreetGroup');

    if (method === 'pickup') {
        if (sectionTitle) {
            sectionTitle.innerHTML = '<i class="fas fa-map-marker-alt"></i>Пункт самовывоза';
        }
        if (pickupHint) {
            pickupHint.textContent = 'Заказ можно забрать в нашей типографии по адресу ниже.';
            pickupHint.hidden = false;
        }
        if (streetGroup) streetGroup.hidden = false;
        selectedPostOffice = null;
        deliveryMapCoords = null;
        lastPostOfficeResults = [];
        clearPostOfficeMarkers();
        applyPickupAddress();
    } else if (method === DELIVERY_METHOD_POST) {
        if (sectionTitle) {
            sectionTitle.innerHTML = '<i class="fas fa-map-marker-alt"></i>Адрес доставки Почтой России';
        }
        if (pickupHint) {
            pickupHint.textContent = 'Введите город — на карте появятся точки отделений. Нажмите на точку: индекс подставится автоматически.';
            pickupHint.hidden = false;
        }
        if (streetGroup) streetGroup.hidden = true;
        setDeliveryFieldsReadonly(false);
        applyPostAddress();
        lastPostOfficeResults = [];
        clearPostOfficeMarkers();
        schedulePostOfficeSearch();
        setTimeout(() => postLeafletMap?.invalidateSize(), 200);
    }

    refreshAddressPreview();
    updateDeliveryMapVisibility(method);
    renderPaymentOptions(method);
    updateDeliveryPrice();
}

function getPaymentModeForDelivery() {
    return 'full';
}

function getPaymentOptionsForDelivery() {
    return [PAYMENT_OPTION];
}

function getSelectedPaymentMethod() {
    return 'sbp';
}

function renderPaymentOptions(deliveryMethod) {
    const container = document.getElementById('paymentMethodsContainer');
    const hint = document.getElementById('paymentSectionHint');
    if (!container) return;

    const method = deliveryMethod || document.querySelector('input[name="deliveryMethod"]:checked')?.value || 'pickup';
    const option = PAYMENT_OPTION;

    if (hint) {
        hint.innerHTML = method === 'pickup'
            ? `Оплата по <strong>СБП</strong>: отсканируйте <strong>QR-код</strong> в приложении банка и переведите <strong>полную сумму</strong>. После проверки оплаты заказ будет готов к выдаче.
               <span class="payment-flow-steps">1. Оформляете заказ → 2. Сканируете QR и оплачиваете → 3. Забираете заказ в типографии</span>`
            : `Оплата по <strong>СБП</strong>: отсканируйте <strong>QR-код</strong> и переведите <strong>полную сумму</strong> — отправка Почтой России только после поступления оплаты.
               <span class="payment-flow-steps">1. Оформляете заказ → 2. Сканируете QR и оплачиваете → 3. Менеджер проверяет оплату → 4. Отправляем посылку</span>`;
    }

    container.innerHTML = `
        <label class="payment-method payment-method-single">
            <input type="radio" name="paymentMethod" value="${option.value}" checked>
            <div class="payment-content">
                <i class="fas ${option.icon}"></i>
                <span>${option.label}</span>
                <small>${option.hint}</small>
            </div>
        </label>
    `;
}

function calculatePaymentBreakdown(total) {
    return { payNow: total, payLater: 0, mode: 'full' };
}

function initCheckout() {
    console.log('Инициализация оформления заказа...');
    
    const user = getCurrentUserSafe();
    if (!user) {
        if (typeof window.promptLoginForReturn === 'function') {
            window.promptLoginForReturn('cart.html');
        } else if (typeof window.redirectToLogin === 'function') {
            window.redirectToLogin('cart.html');
        } else {
            window.location.href = 'index.html?auth=login&return=cart.html';
        }
        return;
    }

    const cart = getCart();
    const design = typeof getConstructorDesign === 'function' ? getConstructorDesign() : null;
    const container = document.querySelector('.checkout-section .checkout-container');
    const cartItemsSection = document.getElementById('cartItemsSection');
    const checkoutLayout = document.getElementById('checkoutLayout');
    const proceedToCheckoutBtn = document.getElementById('proceedToCheckout');

    renderOrderFlowBanner(container, design, cart.length);

    if (cart.length === 0) {
        if (cartItemsSection) {
            cartItemsSection.style.display = 'block';
            loadCartItemsForCheckout();
        }
        if (checkoutLayout) checkoutLayout.style.display = 'none';
        sessionStorage.removeItem('checkoutStep');
        return;
    }

    const shouldOpenCheckout = sessionStorage.getItem('checkoutStep') === '1'
        && getSelectedCartItems().length > 0;

    if (shouldOpenCheckout) {
        openCheckoutStep();
    } else {
        sessionStorage.removeItem('checkoutStep');
        if (cartItemsSection) cartItemsSection.style.display = 'block';
        if (checkoutLayout) checkoutLayout.style.display = 'none';
        loadCartItemsForCheckout();
    }

    if (proceedToCheckoutBtn && proceedToCheckoutBtn.dataset.bound !== 'true') {
        proceedToCheckoutBtn.addEventListener('click', function(e) {
            e.preventDefault();
            if (getSelectedCartItems().length === 0) {
                if (typeof showNotification === 'function') {
                    showNotification('Отметьте галочками товары для заказа', 'warning');
                }
                return;
            }
            sessionStorage.setItem('checkoutStep', '1');
            openCheckoutStep();
        });
        proceedToCheckoutBtn.dataset.bound = 'true';
    }

    bindBackToCartButton();
}

function openCheckoutStep() {
    const cartItemsSection = document.getElementById('cartItemsSection');
    const checkoutLayout = document.getElementById('checkoutLayout');

    if (getSelectedCartItems().length === 0) {
        sessionStorage.removeItem('checkoutStep');
        if (cartItemsSection) cartItemsSection.style.display = 'block';
        if (checkoutLayout) checkoutLayout.style.display = 'none';
        loadCartItemsForCheckout();
        return;
    }

    if (cartItemsSection) cartItemsSection.style.display = 'none';
    if (checkoutLayout) checkoutLayout.style.display = 'grid';

    loadCheckoutItems();
    loadUserData();
    loadUploadedImages();
    setupAddressPreview();
    bindCheckoutForm();
    bindDeliveryMethodListeners();
    handleDeliveryMethodChange();
}

function bindBackToCartButton() {
    const backToCartBtn = document.getElementById('backToCartBtn');
    if (!backToCartBtn || backToCartBtn.dataset.bound === 'true') {
        return;
    }

    backToCartBtn.addEventListener('click', function() {
        sessionStorage.removeItem('checkoutStep');
        const cartItemsSection = document.getElementById('cartItemsSection');
        const checkoutLayout = document.getElementById('checkoutLayout');
        if (cartItemsSection) cartItemsSection.style.display = 'block';
        if (checkoutLayout) checkoutLayout.style.display = 'none';
        loadCartItemsForCheckout();
    });
    backToCartBtn.dataset.bound = 'true';
}

function renderEmptyCartMarkup(design) {
    const calcType = encodeURIComponent(design?.calculatorType || design?.productType || 'visiting-card');

    if (design?.storagePath) {
        return `
            <div class="cart-empty-state">
                <p class="cart-empty-title"><strong>Корзина пока пуста</strong></p>
                <a href="calculator.html?type=${calcType}&from=constructor" class="btn btn-primary">Рассчитать и добавить</a>
            </div>
        `;
    }

    return `
        <div class="cart-empty-state">
            <p class="cart-empty-title"><strong>Корзина пуста</strong></p>
            <a href="catalog.html" class="btn btn-primary">Перейти в каталог</a>
        </div>
    `;
}

function ensureCartItemsSelectedByDefault() {
    const cart = getCart();
    if (cart.length === 0) {
        return;
    }

    const selection = getCartSelection();
    if (selection.size > 0) {
        return;
    }

    const selectionKey = resolveCartSelectionKey();
    if (!selectionKey) {
        return;
    }

    localStorage.setItem(selectionKey, JSON.stringify(cart.map((item) => String(item.id))));
    localStorage.setItem(`${selectionKey}:version`, CART_SELECTION_VERSION);
}

function loadCartItemsForCheckout() {
    const cart = getCart();
    const cartItemsList = document.getElementById('cartItemsList');
    const toolbar = document.getElementById('cartItemsToolbar');
    const pageSummary = document.getElementById('cartPageSummary');
    const cartItemsCard = document.querySelector('.cart-items-card');
    
    if (!cartItemsList) return;

    if (toolbar) {
        toolbar.style.display = cart.length > 0 ? 'flex' : 'none';
    }

    if (pageSummary) {
        pageSummary.style.display = cart.length > 0 ? '' : 'none';
    }

    if (cartItemsCard) {
        cartItemsCard.classList.toggle('is-empty', cart.length === 0);
    }
    
    const design = typeof getConstructorDesign === 'function' ? getConstructorDesign() : null;

    if (cart.length === 0) {
        if (toolbar) toolbar.style.display = 'none';
        cartItemsList.innerHTML = renderEmptyCartMarkup(design);
        return;
    }

    ensureCartItemsSelectedByDefault();
    const selectionAfterInit = getCartSelection();
    
    cartItemsList.innerHTML = cart.map(item => {
        const previewSrc = typeof resolveCartItemPreviewSrc === 'function'
            ? resolveCartItemPreviewSrc(item)
            : (design?.previewDataUrl && item.hasConstructorDesign ? design.previewDataUrl : null);

        return `
        <div class="cart-item cart-item-selectable${selectionAfterInit.has(String(item.id)) ? ' is-selected' : ''}" data-id="${item.id}">
            <label class="cart-item-select" aria-label="Выбрать «${escapeCartHtml(item.name)}»">
                <input type="checkbox" class="cart-item-checkbox" data-item-id="${item.id}" ${selectionAfterInit.has(String(item.id)) ? 'checked' : ''}>
            </label>
            <div class="cart-item-preview">
                ${previewSrc
                    ? `<img src="${previewSrc}" alt="">`
                    : item.images && item.images.length > 0 && item.images[0].type && item.images[0].type.startsWith('image/') && item.images[0].data
                    ? `<img src="${item.images[0].data}" alt="">`
                    : `<i class="fas fa-${getProductIcon(item.type)}"></i>`
                }
            </div>
            <div class="cart-item-body">
                <h3>${escapeCartHtml(item.name)}</h3>
                <div class="cart-item-meta">
                    ${item.params ? `
                        <span>Бумага: ${item.params.paperType || 'Не указано'}</span>
                        <span>Цветность: ${item.params.colorType || 'Не указано'}</span>
                        <span>Тираж: ${item.params.circulation || 0} шт.</span>
                        ${item.params.readyDateLabel ? `<span>Готовность: ${escapeCartHtml(item.params.readyDateLabel)}</span>` : ''}
                    ` : ''}
                </div>
                ${item.hasConstructorDesign ? `
                    <div class="cart-item-badge">
                        <i class="fas fa-palette"></i> Макет из конструктора
                    </div>
                ` : ''}
                ${item.images && item.images.length > 0 ? `
                    <div class="cart-item-badge cart-item-badge-files">
                        <i class="fas fa-image"></i> Загружено макетов: ${item.images.length}
                    </div>
                ` : ''}
            </div>
            <div class="cart-item-price">
                ${formatPrice(item.price * (item.quantity || 1))}
            </div>
            <button type="button" class="remove-btn" onclick="removeCartItem(${item.id})" aria-label="Удалить">
                <i class="fas fa-trash"></i>
            </button>
        </div>
    `;
    }).join('');

    bindCartSelectionHandlers();
}


function initCart() {
    console.log('Инициализация корзины...');

    // Check authentication
    const user = getCurrentUserSafe();
    if (!user) {
        showAuthRequired();
        return;
    }

    // Load cart items
    loadCartItems();

    // Quantity controls
    document.querySelectorAll('.quantity-btn').forEach(btn => {
        btn.addEventListener('click', function () {
            const item = this.closest('.cart-item');
            const quantityElement = item.querySelector('.quantity');
            let quantity = parseInt(quantityElement.textContent);

            if (this.textContent === '+' && quantity < 999) {
                quantity++;
            } else if (this.textContent === '-' && quantity > 1) {
                quantity--;
            }

            quantityElement.textContent = quantity;
            updateItemPrice(item);
            updateCartSummary();
        });
    });

    // Remove items
    document.querySelectorAll('.remove-btn').forEach(btn => {
        btn.addEventListener('click', function () {
            const item = this.closest('.cart-item');
            const itemId = item.getAttribute('data-id');
            removeFromCart(itemId);
            item.remove();
            updateCartSummary();
            updateCartCount();
        });
    });

    // Checkout button
    const checkoutBtn = document.querySelector('.btn-primary.btn-large');
    if (checkoutBtn) {
        checkoutBtn.addEventListener('click', function() {
            window.location.href = 'cart.html';
        });
    }
}

// Global functions for cart item interaction
function selectCartItem(itemId) {
    saveCartSelection(new Set([String(itemId)]));
    loadCartItemsForCheckout();
}

function removeCartItem(itemId) {
    const cart = getCart();
    const updatedCart = cart.filter(item => item.id != itemId);
    saveCart(updatedCart);

    const selection = getCartSelection();
    selection.delete(String(itemId));
    saveCartSelection(selection);
    
    if (typeof updateCartCount === 'function') {
        updateCartCount();
    }
    
    loadCartItemsForCheckout();
    
    if (updatedCart.length === 0) {
        const cartItemsSection = document.getElementById('cartItemsSection');
        if (cartItemsSection) {
            cartItemsSection.style.display = 'block';
        }
        const checkoutLayout = document.getElementById('checkoutLayout');
        if (checkoutLayout) {
            checkoutLayout.style.display = 'none';
        }
    }
}

function loadCheckoutItems() {
    renderSelectedItemsSummary(
        'cartItemsSummary',
        'Выберите товары в корзине'
    );
    updateCheckoutSummary();
}

function loadUserData() {
    const user = getCurrentUserSafe();
    if (!user) return;

    if (document.getElementById('contactName')) {
        document.getElementById('contactName').value = user.name || '';
    }
    if (document.getElementById('contactPhone')) {
        document.getElementById('contactPhone').value = user.phone || '';
    }
    if (document.getElementById('contactEmail')) {
        document.getElementById('contactEmail').value = user.email || '';
    }
}

function loadUploadedImages() {
    const selectedItems = getSelectedCartItems();
    const imagesSection = document.getElementById('imagesSection');
    const uploadedImagesPreview = document.getElementById('uploadedImagesPreview');
    
    if (!imagesSection || !uploadedImagesPreview) return;
    
    let allImages = [];
    selectedItems.forEach(item => {
        if (item.images && item.images.length > 0) {
            allImages = allImages.concat(item.images);
        }
    });
    
    if (allImages.length === 0) {
        imagesSection.style.display = 'none';
        return;
    }
    
    imagesSection.style.display = 'block';
    uploadedImagesPreview.innerHTML = allImages.map((img, index) => {
        if (img.type && img.type.startsWith('image/')) {
            return `
                <div class="image-preview-item">
                    <img src="${img.data}" alt="${img.name}">
                    <button type="button" class="remove-image" onclick="removeImage(${index})">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
            `;
        } else {
            return `
                <div class="image-preview-item" style="display: flex; align-items: center; justify-content: center; background: #f7ede0;">
                    <i class="fas fa-file" style="font-size: 32px; color: #d6672a;"></i>
                </div>
            `;
        }
    }).join('');
}

function setupAddressPreview() {
    if (document.getElementById('checkoutForm')?.dataset.addressPreviewBound === 'true') {
        refreshAddressPreview();
        return;
    }

    const cityInput = document.getElementById('deliveryCity');
    const streetInput = document.getElementById('deliveryStreet');
    const postcodeInput = document.getElementById('deliveryPostcode');
    
    if (cityInput) {
        cityInput.addEventListener('input', function () {
            if (isPostDeliverySelected()) {
                selectedPostOffice = null;
                deliveryMapCoords = null;
                lastPostOfficeResults = [];
                clearPostOfficeMarkers();
                const fields = getDeliveryFields();
                if (fields.postcode) {
                    fields.postcode.value = '';
                    fields.postcode.readOnly = false;
                    fields.postcode.classList.remove('is-readonly');
                    fields.postcode.placeholder = 'Выберите отделение на карте';
                }
                if (fields.street) {
                    fields.street.value = '';
                }
                setPostAddressFieldsState(false);
                schedulePostOfficeSearch();
            }
            refreshAddressPreview();
        });
    }

    [streetInput, postcodeInput].forEach((input) => {
        if (input) {
            input.addEventListener('input', function () {
                if (isPostDeliverySelected()) {
                    selectedPostOffice = null;
                    deliveryMapCoords = null;
                }
                refreshAddressPreview();
                schedulePostMapUpdate();
            });
        }
    });

    const checkoutForm = document.getElementById('checkoutForm');
    if (checkoutForm) {
        checkoutForm.dataset.addressPreviewBound = 'true';
    }

    refreshAddressPreview();
}

function updateDeliveryPrice() {
    const deliveryMethod = document.querySelector('input[name="deliveryMethod"]:checked');
    const deliveryPriceEl = document.getElementById('deliveryPrice');
    
    if (!deliveryPriceEl) return;
    
    const deliveryPrice = getDeliveryPriceForMethod(deliveryMethod?.value || 'pickup');
    deliveryPriceEl.textContent = deliveryPrice === 0 ? '0 ₽' : formatPrice(deliveryPrice);
    
    updateCheckoutSummary();
}

function updateCheckoutSummary() {
    const selectedItems = getSelectedCartItems();
    const subtotal = selectedItems.reduce((sum, item) => sum + (item.price * (item.quantity || 1)), 0);
    
    const deliveryMethod = document.querySelector('input[name="deliveryMethod"]:checked');
    const method = deliveryMethod?.value || 'pickup';
    const deliveryPrice = getDeliveryPriceForMethod(method);
    
    const total = subtotal + deliveryPrice;
    
    const subtotalLabelEl = document.getElementById('subtotalLabel');
    const subtotalPriceEl = document.getElementById('subtotalPrice');
    const deliveryPriceEl = document.getElementById('deliveryPrice');
    const totalPriceEl = document.getElementById('totalPrice');
    
    if (subtotalLabelEl) {
        subtotalLabelEl.textContent = selectedItems.length
            ? `Товары (${selectedItems.length})`
            : 'Товары';
    }
    if (subtotalPriceEl) subtotalPriceEl.textContent = formatPrice(subtotal);
    if (deliveryPriceEl) deliveryPriceEl.textContent = deliveryPrice === 0 ? '0 ₽' : formatPrice(deliveryPrice);
    if (totalPriceEl) totalPriceEl.textContent = formatPrice(total);

    const qrMount = document.getElementById('checkoutSbpQrMount');
    if (qrMount && window.SbpPayment) {
        qrMount.dataset.sbpAmount = String(total);
        window.SbpPayment.mountSbpQr(document.getElementById('checkoutSbpQrPreview') || qrMount.parentElement);
    }
}

function isValidPostcode(value) {
    return /^\d{6}$/.test(String(value || '').trim());
}

function redirectAfterCheckout() {
    setTimeout(() => {
        window.location.replace('personal.html?orderCreated=1');
    }, 1500);
}

function showCheckoutPaymentModal(order, deliveryMethod) {
    const amount = order.total || 0;
    const isPost = deliveryMethod === DELIVERY_METHOD_POST;
    const amountFormatted = formatPrice(amount);
    const paymentBlock = window.SbpPayment.buildPaymentBlockHtml({
        orderId: order.id,
        amountRub: amount,
        amountFormatted,
        boxClass: 'sbp-payment-block-checkout',
    });
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.style.display = 'block';
    modal.innerHTML = `
        <div class="modal-content" style="max-width: 480px;">
            <span class="close">&times;</span>
            <h2 style="margin-bottom: 12px;">Заказ #${order.id} оформлен</h2>
            <p style="color:#42545f; margin-bottom: 16px;">
                ${isPost
                    ? 'Оплатите заказ по QR-коду — после проверки отправим Почтой России.'
                    : 'Оплатите заказ по QR-коду — после проверки он будет готов к выдаче в типографии.'}
            </p>
            ${paymentBlock}
            <div style="margin-top:20px;">
                <button type="button" class="btn btn-primary" id="checkoutPayConfirmBtn" style="width:100%;">Я оплатил</button>
            </div>
        </div>`;

    document.body.appendChild(modal);
    document.body.style.overflow = 'hidden';
    window.SbpPayment.mountSbpQr(modal);

    const close = () => {
        modal.remove();
        document.body.style.overflow = 'auto';
        redirectAfterCheckout();
    };

    modal.querySelector('.close').addEventListener('click', close);
    modal.querySelector('#checkoutPayConfirmBtn').addEventListener('click', async () => {
        try {
            await window.api.post(`/orders/${order.id}/confirm-payment`, {});
            if (typeof showNotification === 'function') {
                showNotification('Оплата зафиксирована. Спасибо!', 'success');
            }
        } catch (error) {
            if (typeof showNotification === 'function') {
                showNotification('Заказ создан. Оплату можно подтвердить в личном кабинете.', 'info');
            }
        }
        close();
    });
}

function enrichCheckoutItemsWithDesignPreview(items) {
    return items.map((item) => {
        if (item.designPreview?.builderPath) {
            return item;
        }

        if (!item.hasConstructorDesign) {
            return item;
        }

        let savedDesign = null;
        try {
            savedDesign = JSON.parse(localStorage.getItem('ph_constructor_design') || 'null');
        } catch {
            savedDesign = null;
        }

        if (!savedDesign?.storagePath) {
            return item;
        }

        return {
            ...item,
            designPreview: {
                builderPath: savedDesign.storagePath,
                dualSided: Boolean(savedDesign.dualSided),
                mockupType: savedDesign.mockupType || 'flat',
            },
        };
    });
}

async function handleCheckout(e) {
    e.preventDefault();
    
    const user = getCurrentUserSafe();
    if (!user) {
        if (typeof window.promptLoginForReturn === 'function') {
            window.promptLoginForReturn('cart.html');
        } else {
            window.location.href = 'index.html?auth=login&return=cart.html';
        }
        return;
    }
    
    const cart = getCart();
    const selectedItems = getSelectedCartItems();
    if (selectedItems.length === 0) {
        if (typeof showNotification === 'function') {
            showNotification('Выберите хотя бы один товар', 'warning');
        }
        return;
    }
    
    // Get form data
    const deliveryCity = document.getElementById('deliveryCity').value.trim();
    const deliveryStreet = document.getElementById('deliveryStreet').value.trim();
    const deliveryPostcode = document.getElementById('deliveryPostcode').value.trim();
    const deliveryMethod = document.querySelector('input[name="deliveryMethod"]:checked').value;
    const paymentMethod = getSelectedPaymentMethod();
    const paymentMode = getPaymentModeForDelivery();
    const contactNameInput = document.getElementById('contactName');
    const contactPhoneInput = document.getElementById('contactPhone');
    const contactEmailInput = document.getElementById('contactEmail');
    const contactName = typeof normalizeFullName === 'function'
        ? normalizeFullName(contactNameInput.value)
        : contactNameInput.value.trim();
    const contactPhone = typeof normalizePhone === 'function'
        ? normalizePhone(contactPhoneInput.value)
        : contactPhoneInput.value.trim();
    const contactEmail = contactEmailInput.value.trim().toLowerCase();
    const orderComment = document.getElementById('orderComment').value.trim().slice(0, 300);

    contactNameInput.value = contactName;
    contactPhoneInput.value = contactPhone;
    contactEmailInput.value = contactEmail;

    const contactNameError = typeof getFullNameValidationError === 'function'
        ? getFullNameValidationError(contactName)
        : (!contactName ? 'Введите фамилию и имя получателя' : null);
    if (contactNameError) {
        showNotification(contactNameError, 'warning');
        contactNameInput.focus();
        return;
    }

    if (!deliveryCity) {
        showNotification('Введите город', 'warning');
        document.getElementById('deliveryCity').focus();
        return;
    }

    if (!deliveryStreet) {
        const streetMessage = deliveryMethod === DELIVERY_METHOD_POST
            ? 'Выберите отделение на карте'
            : 'Введите улицу, дом и квартиру';
        showNotification(streetMessage, 'warning');
        if (deliveryMethod !== DELIVERY_METHOD_POST) {
            document.getElementById('deliveryStreet').focus();
        } else {
            document.getElementById('deliveryCity').focus();
        }
        return;
    }

    if (deliveryMethod === DELIVERY_METHOD_POST && !selectedPostOffice) {
        showNotification('Выберите отделение Почты России на карте', 'warning');
        document.getElementById('deliveryCity').focus();
        return;
    }

    if (!isValidPostcode(deliveryPostcode)) {
        showNotification('Индекс должен состоять из 6 цифр', 'warning');
        document.getElementById('deliveryPostcode').focus();
        return;
    }

    if (!contactPhone) {
        showNotification('Введите телефон получателя', 'warning');
        contactPhoneInput.focus();
        return;
    }

    if (typeof isValidPhone === 'function' && !isValidPhone(contactPhone)) {
        showNotification('Введите телефон в формате +7XXXXXXXXXX', 'warning');
        contactPhoneInput.focus();
        return;
    }

    if (typeof isValidEmail === 'function' && !isValidEmail(contactEmail)) {
        showNotification('Введите корректный email', 'warning');
        contactEmailInput.focus();
        return;
    }
    
    // Calculate totals
    const subtotal = selectedItems.reduce((sum, item) => sum + (item.price * (item.quantity || 1)), 0);
    const deliveryPrice = getDeliveryPriceForMethod(deliveryMethod);
    const total = subtotal + deliveryPrice;
    
    // Create order
    let clientDesignPath = null;
    try {
        const savedDesign = JSON.parse(localStorage.getItem('ph_constructor_design') || 'null');
        if (savedDesign?.storagePath) {
            clientDesignPath = savedDesign.storagePath;
        }
    } catch {
        clientDesignPath = null;
    }

    const order = {
        items: enrichCheckoutItemsWithDesignPreview(selectedItems),
        total: total,
        subtotal: subtotal,
        deliveryPrice: deliveryPrice,
        clientDesignPath,
        delivery: {
            city: deliveryCity,
            street: deliveryStreet,
            postcode: deliveryPostcode,
            comment: '',
            method: deliveryMethod
        },
        payment: {
            method: paymentMethod,
            mode: paymentMode,
        },
        contact: {
            name: contactName,
            phone: contactPhone,
            email: contactEmail
        },
        comment: orderComment
    };

    try {
        const response = await window.api.post('/orders', order);

        const selectedIds = new Set(selectedItems.map((item) => String(item.id)));
        const remainingCart = cart.filter((item) => !selectedIds.has(String(item.id)));
        if (remainingCart.length > 0) {
            saveCart(remainingCart);
            const previousSelection = getCartSelection();
            const remainingSelection = new Set(
                [...previousSelection].filter((id) =>
                    remainingCart.some((item) => String(item.id) === id)
                )
            );
            saveCartSelection(remainingSelection);
        } else {
            if (typeof clearCartStorage === 'function') {
                clearCartStorage();
            } else {
                saveCart([]);
            }
        }
        localStorage.removeItem('calculatorUploadedImages');
        sessionStorage.removeItem('checkoutStep');
        if (clientDesignPath) {
            localStorage.removeItem('ph_constructor_design');
        }
        updateCartCount();

        if (response.order && response.order.contact) {
            const refreshedUser = {
                ...user,
                name: response.order.contact.name || user.name,
                phone: response.order.contact.phone || user.phone,
                email: response.order.contact.email || user.email,
            };

            if (typeof persistCurrentUser === 'function') {
                persistCurrentUser(refreshedUser);
            } else {
                localStorage.setItem('currentUser', JSON.stringify(refreshedUser));
            }
        }

        if (typeof showNotification === 'function') {
            const msg = clientDesignPath
                ? 'Заказ создан. Макет из конструктора прикреплён — дизайнер увидит его в работе.'
                : 'Заказ успешно отправлен менеджеру!';
            showNotification(msg, 'success');
        }

        if (response.order) {
            showCheckoutPaymentModal(response.order, deliveryMethod);
        } else {
            redirectAfterCheckout();
        }
    } catch (error) {
        console.error('Checkout failed', error);
        if (typeof showNotification === 'function') {
            showNotification(error.message || 'Не удалось оформить заказ', 'error');
        }
    }
}

function loadCartItems() {
    const cart = getCart();
    const cartItemsContainer = document.querySelector('.cart-items');

    if (cart.length === 0) {
        if (cartItemsContainer) {
            cartItemsContainer.innerHTML = renderEmptyCartMarkup(
                typeof getConstructorDesign === 'function' ? getConstructorDesign() : null
            );
        }
        if (document.querySelector('.order-summary')) {
            document.querySelector('.order-summary').style.display = 'none';
        }
        return;
    }

    // Render cart items
    if (cartItemsContainer) {
        cartItemsContainer.innerHTML = cart.map(item => `
            <div class="cart-item" data-id="${item.id}">
                <div class="item-image">
                    ${item.images && item.images.length > 0 && item.images[0].type.startsWith('image/') 
                        ? `<img src="${item.images[0].data}" style="width: 60px; height: 60px; object-fit: cover; border-radius: 8px;">`
                        : `<i class="fas fa-${getProductIcon(item.type)}"></i>`
                    }
                </div>
                <div class="item-details">
                    <h3>${item.name}</h3>
                    <div class="item-params">
                        ${item.params ? `
                            <span>Бумага: ${item.params.paperType || 'Не указано'}</span>
                            <span>Цветность: ${item.params.colorType || 'Не указано'}</span>
                            <span>Тираж: ${item.params.circulation || 0} шт.</span>
                        ${item.params.readyDateLabel ? ` | <span>Готовность: ${escapeCartHtml(item.params.readyDateLabel)}</span>` : ''}
                        ` : ''}
                    </div>
                    ${item.images && item.images.length > 0 ? `
                        <div style="margin-top: 8px; font-size: 12px; color: #b4551d;">
                            <i class="fas fa-image"></i> Загружено макетов: ${item.images.length}
                        </div>
                    ` : ''}
                </div>
                <div class="item-quantity">
                    <button class="quantity-btn">-</button>
                    <span class="quantity">${item.quantity || 1}</span>
                    <button class="quantity-btn">+</button>
                </div>
                <div class="item-price">
                    <span class="price">${formatPrice(item.price * (item.quantity || 1))}</span>
                    <button class="remove-btn">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
        `).join('');
    }

    updateCartSummary();
}

function removeFromCart(itemId) {
    const cart = getCart();
    const updatedCart = cart.filter(item => item.id != itemId);
    saveCart(updatedCart);

    if (typeof showNotification === 'function') {
        showNotification('Товар удален из корзины', 'success');
    }
}

function updateItemPrice(item) {
    const quantity = parseInt(item.querySelector('.quantity').textContent);
    const basePrice = 3200; // This should come from item data
    const priceElement = item.querySelector('.price');

    priceElement.textContent = formatPrice(basePrice * quantity);
}

function updateCartSummary() {
    const items = document.querySelectorAll('.cart-item');
    let subtotal = 0;

    items.forEach(item => {
        const priceText = item.querySelector('.price').textContent;
        const price = parseInt(priceText.replace(/\s|₽/g, ''));
        subtotal += price;
    });

    const delivery = subtotal >= 5000 ? 0 : 300;
    const total = subtotal + delivery;

    const summaryDetails = document.querySelector('.summary-details');
    if (summaryDetails) {
        summaryDetails.innerHTML = `
            <div class="summary-row">
                <span>Товары (${items.length})</span>
                <span>${formatPrice(subtotal)}</span>
            </div>
            <div class="summary-row">
                <span>Доставка</span>
                <span>${delivery === 0 ? '0 ₽' : formatPrice(delivery)}</span>
            </div>
            <div class="summary-row total">
                <strong>Итого</strong>
                <strong>${formatPrice(total)}</strong>
            </div>
        `;
    }
}

function showAuthRequired() {
    const cartLayout = document.querySelector('.cart-layout');
    if (cartLayout) {
        cartLayout.innerHTML = `
            <div class="auth-required">
                <div class="auth-message">
                    <i class="fas fa-lock"></i>
                    <h3>Требуется авторизация</h3>
                    <p>Для добавления товаров в корзину необходимо войти в систему</p>
                    <div class="auth-buttons">
                        <button class="btn btn-primary" id="loginFromCart">Войти</button>
                        <button class="btn btn-outline" id="registerFromCart">Регистрация</button>
                    </div>
                </div>
            </div>
        `;

        document.getElementById('loginFromCart').addEventListener('click', function () {
            document.getElementById('loginModal').style.display = 'block';
        });

        document.getElementById('registerFromCart').addEventListener('click', function () {
            document.getElementById('registerModal').style.display = 'block';
        });
    }
}

function getProductIcon(type) {
    const icons = {
        'visiting-card': 'id-card',
        'flyer': 'file-alt',
        'booklet': 'book',
        'poster': 'image',
        'form': 'file-contract',
        'envelope': 'envelope',
        'calendar': 'calendar',
        'badge': 'id-badge'
    };
    return icons[type] || 'box';
}

function formatPrice(price) {
    return new Intl.NumberFormat('ru-RU').format(price) + ' ₽';
}

// Make functions global for onclick handlers
window.selectCartItem = selectCartItem;
window.removeCartItem = removeCartItem;

console.log('Корзина инициализирована');
