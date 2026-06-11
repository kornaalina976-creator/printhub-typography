// Personal Cabinet functionality - COMPLETELY REWRITTEN
document.addEventListener('DOMContentLoaded', function () {
    console.log('=== PERSONAL CABINET INITIALIZATION STARTED ===');
    initializePersonalCabinet();
});

const selectedOrderIds = new Set();
let orderSelectionInitialized = false;

const CLIENT_ORDERS_PAGE_SIZE = 3;
const CLIENT_ORDER_FILTERS = [
    { id: 'active', label: 'Текущие', statuses: ['new', 'processing', 'ready'] },
    { id: 'new', label: 'Новые', statuses: ['new'] },
    { id: 'processing', label: 'В работе', statuses: ['processing'] },
    { id: 'ready', label: 'Готовы', statuses: ['ready'] },
    { id: 'completed', label: 'Завершённые', statuses: ['completed'] },
    { id: 'cancelled', label: 'Отменённые', statuses: ['cancelled'] },
    { id: 'all', label: 'Все', statuses: null },
];
let userOrdersCache = [];
let userOrdersPage = 1;
let userOrdersFilter = 'active';

function getCurrentUserData() {
    if (typeof getStoredCurrentUser === 'function') {
        return getStoredCurrentUser();
    }
    const raw = localStorage.getItem('currentUser');
    return raw ? JSON.parse(raw) : null;
}

function persistCurrentUserData(user) {
    if (!user) return;
    if (typeof persistCurrentUser === 'function') {
        persistCurrentUser(user);
    } else {
        localStorage.setItem('currentUser', JSON.stringify(user));
    }
}

async function initializePersonalCabinet() {
    console.log('Initializing personal cabinet...');

    const user = await ensurePersonalUser();
    if (!user) {
        return;
    }

    if (user.role === 'admin' || user.role === 'manager' || user.role === 'printer') {
        window.location.replace('admin.html');
        return;
    }

    initializeUserProfile(user);
    initializeNavigation();
    initializeOrdersTab();
    initializeProfileTab();
    initializeCalculationsTab();
    initializeSettingsTab();
    handlePostOrderRefresh();
    openOrdersTabFromHash();
    initializeSettingsTabLinks();

    console.log('Personal cabinet initialized');
}

async function openOrdersTabFromHash() {
    const hash = window.location.hash.replace('#', '');
    if (hash !== 'orders') {
        return;
    }

    const navItem = document.querySelector('.nav-item[data-tab="orders"]');
    if (navItem) {
        navItem.click();
    }
}

async function ensurePersonalUser() {
    if (typeof window.waitForAuthCheck === 'function') {
        await window.waitForAuthCheck();
    }

    let user = getCurrentUserData();

    if (!user) {
        try {
            const response = await window.api.get('/auth/me');
            if (response.user) {
                persistCurrentUserData(response.user);
                user = response.user;
            }
        } catch (error) {
            console.error('Personal auth restore failed', error);
        }
    }

    if (!user) {
        const returnPath = `personal.html${window.location.hash || ''}`;
        if (typeof window.redirectToLogin === 'function') {
            window.redirectToLogin(returnPath);
        } else {
            window.location.replace(`index.html?auth=login&return=${encodeURIComponent(returnPath)}`);
        }
        return null;
    }

    if (user.role === 'admin' || user.role === 'manager') {
        window.location.replace('admin.html');
        return null;
    }

    if (typeof window.refreshAuthHeader === 'function') {
        window.refreshAuthHeader(user);
    }

    return user;
}

function handlePostOrderRefresh() {
    const url = new URL(window.location.href);
    if (!url.searchParams.has('orderCreated')) {
        return;
    }

    url.searchParams.delete('orderCreated');
    window.history.replaceState({}, document.title, `${url.pathname}${url.search}`);

    setTimeout(() => {
        loadUserOrders();
    }, 150);
}

function initializeUserProfile(user) {
    console.log('Initializing user profile:', user.name);

    // Update user info
    const userName = document.getElementById('userName');
    const userEmail = document.getElementById('userEmail');

    if (userName) userName.textContent = user.name;
    if (userEmail) userEmail.textContent = user.email;

    // Load profile data into form
    loadProfileData(user);
}

function initializeNavigation() {
    console.log('Initializing navigation...');

    const navItems = document.querySelectorAll('.nav-item');
    const tabContents = document.querySelectorAll('.tab-content');

    navItems.forEach(item => {
        item.addEventListener('click', function (e) {
            const tabName = this.getAttribute('data-tab');
            if (!tabName) {
                return;
            }

            e.preventDefault();

            navItems.forEach(nav => nav.classList.remove('active'));
            tabContents.forEach(tab => tab.classList.remove('active'));

            this.classList.add('active');

            const targetTab = document.getElementById(`${tabName}Tab`);
            if (targetTab) {
                targetTab.classList.add('active');
            }
        });
    });
}

function initializeOrdersTab() {
    console.log('Initializing orders tab...');

    const ordersList = document.getElementById('userOrdersList');
    if (ordersList && !ordersList.dataset.paginationBound) {
        ordersList.dataset.paginationBound = '1';
        ordersList.addEventListener('click', handleUserOrdersListClick);
    }

    const filterChips = document.getElementById('userOrdersFilterChips');
    if (filterChips && !filterChips.dataset.bound) {
        filterChips.dataset.bound = '1';
        filterChips.addEventListener('click', (event) => {
            const chip = event.target.closest('[data-order-filter]');
            if (chip) {
                setUserOrdersFilter(chip.getAttribute('data-order-filter'));
            }
        });
    }

    loadUserOrders();
    initializeOrderActions();
    initializeOrderSelectionControls();
}

function initializeOrderActions() {
    console.log('Initializing order actions...');

    // Cancel order buttons
    document.addEventListener('click', function (e) {
        if (e.target.closest('.btn-cancel-order')) {
            e.preventDefault();
            const orderCard = e.target.closest('.order-card');
            const orderId = orderCard ? orderCard.getAttribute('data-order-id') : null;
            cancelOrder(orderId, orderCard);
        }

        // Track order buttons
        if (e.target.closest('.btn-track-order')) {
            e.preventDefault();
            const orderCard = e.target.closest('.order-card');
            const orderId = orderCard ? orderCard.getAttribute('data-order-id') : null;
            trackOrder(orderId);
        }

        // Pickup order buttons
        if (e.target.closest('.btn-pickup-order')) {
            e.preventDefault();
            const orderCard = e.target.closest('.order-card');
            const orderId = orderCard ? orderCard.getAttribute('data-order-id') : null;
            pickupOrder(orderId, orderCard);
        }

        // Details buttons
        if (e.target.closest('.btn-order-details')) {
            e.preventDefault();
            const orderCard = e.target.closest('.order-card');
            showOrderDetails(orderCard);
        }

        if (e.target.closest('.btn-repeat-order')) {
            e.preventDefault();
            const btn = e.target.closest('.btn-repeat-order');
            const orderId = btn?.getAttribute('data-order-id');
            if (orderId) {
                repeatOrder(orderId);
            }
        }
    });
}

function initializeProfileTab() {
    console.log('Initializing profile tab...');

    const profileForm = document.querySelector('.profile-form');
    if (profileForm) {
        profileForm.addEventListener('submit', function (e) {
            e.preventDefault();
            saveProfileChanges();
        });
    }
}

function initializeCalculationsTab() {
    console.log('Initializing calculations tab...');

    // Load saved calculations
    loadSavedCalculations();

    // Initialize calculation actions
    initializeCalculationActions();
}

function initializeCalculationActions() {
    console.log('Initializing calculation actions...');

    document.addEventListener('click', function (e) {
        // Repeat calculation buttons
        if (e.target.closest('.btn-repeat-calculation')) {
            e.preventDefault();
            const btn = e.target.closest('.btn-repeat-calculation');
            const calcId = btn.getAttribute('data-calc-id');
            const productType = btn.getAttribute('data-product-type') || 'visiting-card';
            repeatCalculation(calcId, productType);
        }

        // Add to cart buttons
        if (e.target.closest('.btn-add-calculation-to-cart')) {
            e.preventDefault();
            const btn = e.target.closest('.btn-add-calculation-to-cart');
            const calcId = btn.getAttribute('data-calc-id');
            addCalculationToCart(calcId);
        }
    });
}

function initializeSettingsTab() {
    console.log('Initializing settings tab...');

    const changePasswordBtn = document.querySelector('.btn-change-password');
    if (changePasswordBtn) {
        changePasswordBtn.addEventListener('click', function (e) {
            e.preventDefault();
            showChangePasswordModal();
        });
    }

    const deleteAccountBtn = document.querySelector('.btn-delete-account');
    if (deleteAccountBtn) {
        deleteAccountBtn.addEventListener('click', function (e) {
            e.preventDefault();
            showDeleteAccountConfirmation();
        });
    }
}

function initializeSettingsTabLinks() {
    document.querySelectorAll('[data-tab-link]').forEach((link) => {
        link.addEventListener('click', (event) => {
            event.preventDefault();
            const tabName = link.getAttribute('data-tab-link');
            const navItem = document.querySelector(`.nav-item[data-tab="${tabName}"]`);
            if (navItem) {
                navItem.click();
            }
        });
    });
}

// ORDER FUNCTIONS
function countUserOrdersByFilter(filterId) {
    const config = CLIENT_ORDER_FILTERS.find((item) => item.id === filterId);
    if (!config) {
        return 0;
    }
    if (!config.statuses) {
        return userOrdersCache.length;
    }
    return userOrdersCache.filter((order) => config.statuses.includes(order.status)).length;
}

function renderUserOrdersFilterChips() {
    const container = document.getElementById('userOrdersFilterChips');
    if (!container) {
        return;
    }

    container.innerHTML = CLIENT_ORDER_FILTERS.map((filter) => {
        const count = countUserOrdersByFilter(filter.id);
        const isActive = userOrdersFilter === filter.id;
        return `
            <button
                type="button"
                class="personal-orders-filter-chip${isActive ? ' is-active' : ''}${filter.id === 'completed' || filter.id === 'cancelled' ? ' is-archive' : ''}"
                data-order-filter="${filter.id}"
                role="tab"
                aria-selected="${isActive ? 'true' : 'false'}"
            >
                <span>${filter.label}</span>
                <span class="personal-orders-filter-chip__count">${count}</span>
            </button>
        `;
    }).join('');
}

function setUserOrdersFilter(filterId) {
    if (!CLIENT_ORDER_FILTERS.some((item) => item.id === filterId)) {
        return;
    }
    userOrdersFilter = filterId;
    userOrdersPage = 1;
    resetOrderSelections();
    renderUserOrdersFilterChips();
    renderUserOrdersPanel();
}

function getFilteredUserOrders() {
    const config = CLIENT_ORDER_FILTERS.find((item) => item.id === userOrdersFilter) || CLIENT_ORDER_FILTERS[0];
    let list = userOrdersCache;
    if (config.statuses) {
        list = list.filter((order) => config.statuses.includes(order.status));
    }
    return list;
}

function getUserOrdersFilterLabel() {
    return CLIENT_ORDER_FILTERS.find((item) => item.id === userOrdersFilter)?.label || 'Заказы';
}

function renderUserOrdersListMeta(filteredCount, totalPages) {
    const meta = document.getElementById('userOrdersListMeta');
    if (!meta) {
        return;
    }

    if (userOrdersCache.length === 0) {
        meta.textContent = '';
        meta.hidden = true;
        return;
    }

    const parts = [`${getUserOrdersFilterLabel()}: ${countUserOrdersByFilter(userOrdersFilter)}`];
    if (totalPages > 1) {
        parts.push(`стр. ${userOrdersPage} из ${totalPages}`);
    } else if (filteredCount > 0) {
        parts.push(`показано ${filteredCount}`);
    }

    meta.textContent = parts.join(' · ');
    meta.hidden = false;
}

function goToUserOrdersPage(page) {
    const filtered = getFilteredUserOrders();
    const totalPages = Math.max(1, Math.ceil(filtered.length / CLIENT_ORDERS_PAGE_SIZE));
    userOrdersPage = Math.min(Math.max(1, page), totalPages);
    resetOrderSelections();
    renderUserOrdersPanel();
    const list = document.getElementById('userOrdersList');
    if (list) {
        list.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
}

function handleUserOrdersListClick(event) {
    const pageBtn = event.target.closest('[data-user-orders-page]');
    if (!pageBtn) {
        return;
    }
    event.preventDefault();
    const action = pageBtn.getAttribute('data-user-orders-page');
    if (action === 'prev') {
        goToUserOrdersPage(userOrdersPage - 1);
    } else if (action === 'next') {
        goToUserOrdersPage(userOrdersPage + 1);
    } else {
        const page = parseInt(action, 10);
        if (!Number.isNaN(page)) {
            goToUserOrdersPage(page);
        }
    }
}

function renderUserOrdersPagination(totalItems, totalPages) {
    if (totalItems <= CLIENT_ORDERS_PAGE_SIZE) {
        return '';
    }

    const start = (userOrdersPage - 1) * CLIENT_ORDERS_PAGE_SIZE + 1;
    const end = Math.min(userOrdersPage * CLIENT_ORDERS_PAGE_SIZE, totalItems);

    const pages = [];
    for (let page = 1; page <= totalPages; page += 1) {
        pages.push(`
            <button
                type="button"
                class="personal-page-num${page === userOrdersPage ? ' is-active' : ''}"
                data-user-orders-page="${page}"
                aria-label="Страница ${page}"
                ${page === userOrdersPage ? 'aria-current="page"' : ''}
            >${page}</button>
        `);
    }

    return `
        <nav class="personal-orders-pagination" aria-label="Страницы списка заказов">
            <button type="button" class="personal-page-btn" data-user-orders-page="prev" ${userOrdersPage <= 1 ? 'disabled' : ''}>
                <i class="fas fa-chevron-left" aria-hidden="true"></i> Назад
            </button>
            <div class="personal-page-list">${pages.join('')}</div>
            <button type="button" class="personal-page-btn" data-user-orders-page="next" ${userOrdersPage >= totalPages ? 'disabled' : ''}>
                Вперёд <i class="fas fa-chevron-right" aria-hidden="true"></i>
            </button>
            <span class="personal-page-info">${start}–${end} из ${totalItems}</span>
        </nav>
    `;
}

function renderUserOrderCard(order) {
    const orderItems = Array.isArray(order.items) ? order.items : [];
    const mockupsSection = typeof OrderMockupViewer !== 'undefined'
        ? OrderMockupViewer.buildOrderMockupsSection(order)
        : '';

    return `
        <div class="order-card status-${order.status}" data-order-id="${order.id}">
            <div class="order-header">
                <div class="order-select">
                    <input type="checkbox" class="order-select-checkbox" data-order-id="${order.id}">
                </div>
                <div class="order-info">
                    <h3>Заказ #${order.id}</h3>
                    <div style="display: flex; flex-wrap: wrap; gap: 15px; margin-top: 10px; align-items: center;">
                        <span class="order-date">
                            <i class="fas fa-calendar"></i>
                            ${new Date(order.date).toLocaleDateString('ru-RU')}
                        </span>
                        <span class="order-status status-${order.status}" style="padding: 10px 18px; border-radius: 20px; font-weight: 600;">
                            <strong>Статус:</strong> ${getOrderStatusText(order.status)}
                        </span>
                        ${order.prepaymentStatus ? `
                            <span class="order-payment-status order-payment-status--${order.prepaymentStatus}" style="padding: 10px 18px; border-radius: 20px; font-weight: 600;">
                                <strong>Оплата:</strong> ${getPaymentStatusText(order.prepaymentStatus)}
                            </span>
                        ` : ''}
                        ${order.delivery ? `
                            <span class="order-user" style="color: #b4551d;">
                                <i class="fas fa-map-marker-alt"></i>
                                ${order.delivery.city || ''} ${order.delivery.street || ''}
                            </span>
                        ` : ''}
                    </div>
                </div>
            </div>
            <div class="order-details">
                ${orderItems.map((item) => `
                    <div class="product-item">
                        <div style="flex: 1;">
                            <span>${item.name} (${item.params ? item.params.circulation : 0} шт.)</span>
                            ${item.params?.designPreview?.frontUrl || (item.images && item.images.length > 0) ? `
                                <div style="font-size: 16px; color: #b4551d; margin-top: 5px;">
                                    <i class="fas fa-palette"></i> Макет прикреплён
                                </div>
                            ` : ''}
                        </div>
                        <span>${formatPrice(item.price)}</span>
                    </div>
                `).join('')}
                ${mockupsSection}
                ${order.delivery ? `
                    <div class="order-delivery-info">
                        <strong><i class="fas fa-truck"></i> Доставка:</strong> ${order.delivery.method === 'russian_post' || order.delivery.method === 'courier' ? 'Почта России' : 'Самовывоз'}<br>
                        ${order.delivery.city ? `<strong><i class="fas fa-map-marker-alt"></i> Адрес:</strong> ${order.delivery.city}, ${order.delivery.street || ''}` : ''}
                    </div>
                ` : ''}
                ${order.payment ? `
                    <div class="order-payment-info">
                        <strong><i class="fas fa-credit-card"></i> Способ оплаты:</strong> ${getPaymentMethodText(order.payment.method)}
                        ${order.prepaymentStatus ? `<br><strong><i class="fas fa-ruble-sign"></i> Статус:</strong> ${getPaymentStatusText(order.prepaymentStatus)}` : ''}
                    </div>
                ` : ''}
                <div class="order-total">
                    Итого: ${formatPrice(order.total)}
                </div>
            </div>
            <div class="order-actions">
                ${order.status === 'new' ? `
                    <button class="btn btn-outline btn-cancel-order">
                        <i class="fas fa-times"></i>Отменить заказ
                    </button>
                ` : ''}
                ${order.status === 'processing' ? `
                    <button class="btn btn-primary btn-track-order">
                        <i class="fas fa-map-marker-alt"></i>Отследить
                    </button>
                ` : ''}
                ${order.status === 'ready' ? `
                    <button class="btn btn-primary btn-pickup-order">
                        <i class="fas fa-box"></i>Забрать заказ
                    </button>
                ` : ''}
                <button class="btn btn-outline btn-repeat-order" data-order-id="${order.id}">
                    <i class="fas fa-redo"></i>Повторить
                </button>
                <button class="btn btn-outline btn-order-details">
                    <i class="fas fa-info-circle"></i>Подробнее
                </button>
            </div>
        </div>
    `;
}

function renderUserOrdersPanel() {
    const ordersList = document.getElementById('userOrdersList');
    if (!ordersList) {
        return;
    }

    const filtered = getFilteredUserOrders();
    const totalPages = Math.max(1, Math.ceil(filtered.length / CLIENT_ORDERS_PAGE_SIZE));

    if (userOrdersPage > totalPages) {
        userOrdersPage = totalPages;
    }

    renderUserOrdersListMeta(filtered.length, totalPages);

    if (userOrdersCache.length === 0) {
        ordersList.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-shopping-bag"></i>
                <h3>Заказов пока нет</h3>
                <p>Сделайте свой первый заказ в нашем каталоге</p>
                <a href="catalog.html" class="btn btn-primary">Перейти в каталог</a>
            </div>
        `;
        resetOrderSelections();
        return;
    }

    if (filtered.length === 0) {
        ordersList.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-filter"></i>
                <h3>В этой категории заказов нет</h3>
                <p>Выберите другую вкладку выше</p>
            </div>
        `;
        resetOrderSelections();
        return;
    }

    const startIndex = (userOrdersPage - 1) * CLIENT_ORDERS_PAGE_SIZE;
    const pageOrders = filtered.slice(startIndex, startIndex + CLIENT_ORDERS_PAGE_SIZE);

    ordersList.innerHTML = `
        <div class="personal-orders-grid">
            ${pageOrders.map((order) => renderUserOrderCard(order)).join('')}
        </div>
        ${renderUserOrdersPagination(filtered.length, totalPages)}
    `;
    if (typeof OrderMockupViewer !== 'undefined') {
        OrderMockupViewer.initAll(ordersList);
    }
    updateOrderSelectionUI();
}

async function loadUserOrders() {
    console.log('Loading user orders...');

    const ordersList = document.getElementById('userOrdersList');
    if (!ordersList) {
        return;
    }

    try {
        const response = await window.api.get('/orders');
        userOrdersCache = response.orders || [];
    } catch (error) {
        console.error('Failed to load orders', error);
        userOrdersCache = [];
        ordersList.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-exclamation-circle"></i>
                <h3>Не удалось загрузить заказы</h3>
                <p>${error.message || 'Попробуйте обновить страницу'}</p>
            </div>
        `;
        renderUserOrdersFilterChips();
        const meta = document.getElementById('userOrdersListMeta');
        if (meta) {
            meta.hidden = true;
        }
        resetOrderSelections();
        return;
    }

    renderUserOrdersFilterChips();
    renderUserOrdersPanel();
}

function initializeOrderSelectionControls() {
    if (orderSelectionInitialized) return;
    orderSelectionInitialized = true;

    const ordersList = document.getElementById('userOrdersList');
    if (ordersList) {
        ordersList.addEventListener('change', handleOrderCheckboxChange);
    }

    const selectAllCheckbox = document.getElementById('selectAllOrders');
    if (selectAllCheckbox) {
        selectAllCheckbox.addEventListener('change', handleSelectAllOrders);
    }

    const createOrderBtn = document.getElementById('createOrderFromSelected');
    if (createOrderBtn) {
        createOrderBtn.addEventListener('click', function () {
            if (createOrderBtn.disabled) return;
            createOrderFromSelectedOrders();
        });
    }

    updateOrderSelectionUI();
}

function handleOrderCheckboxChange(e) {
    const target = e.target;
    if (!target || !target.classList || !target.classList.contains('order-select-checkbox')) return;

    const orderId = target.getAttribute('data-order-id');
    if (!orderId) return;

    if (target.checked) {
        selectedOrderIds.add(orderId);
    } else {
        selectedOrderIds.delete(orderId);
        const selectAllCheckbox = document.getElementById('selectAllOrders');
        if (selectAllCheckbox) {
            selectAllCheckbox.checked = false;
        }
    }

    updateOrderSelectionUI();
}

function handleSelectAllOrders(e) {
    const checkbox = e.target;
    if (!checkbox || checkbox.disabled) return;

    const shouldSelectAll = checkbox.checked;
    selectedOrderIds.clear();

    document.querySelectorAll('.order-select-checkbox').forEach(itemCheckbox => {
        itemCheckbox.checked = shouldSelectAll;
        if (shouldSelectAll && itemCheckbox.dataset.orderId) {
            selectedOrderIds.add(itemCheckbox.dataset.orderId);
        }
    });

    if (!shouldSelectAll) {
        selectedOrderIds.clear();
    }

    updateOrderSelectionUI();
}

function resetOrderSelections() {
    selectedOrderIds.clear();
    document.querySelectorAll('.order-select-checkbox').forEach(checkbox => {
        checkbox.checked = false;
    });
    const selectAllCheckbox = document.getElementById('selectAllOrders');
    if (selectAllCheckbox) {
        selectAllCheckbox.checked = false;
    }
    updateOrderSelectionUI();
}

function updateOrderSelectionUI() {
    const count = selectedOrderIds.size;
    const createOrderBtn = document.getElementById('createOrderFromSelected');
    const counter = document.getElementById('selectedOrdersCount');
    const selectAllCheckbox = document.getElementById('selectAllOrders');
    const hasOrderCards = document.querySelectorAll('.order-select-checkbox').length > 0;

    if (createOrderBtn) {
        createOrderBtn.disabled = count === 0;
    }

    if (counter) {
        counter.textContent = count;
        counter.style.display = count > 0 ? 'inline-flex' : 'none';
    }

    if (selectAllCheckbox) {
        selectAllCheckbox.disabled = !hasOrderCards;
        if (!hasOrderCards) {
            selectAllCheckbox.checked = false;
        }
    }
}

async function repeatOrder(orderId) {
    let order = null;

    try {
        const response = await window.api.get('/orders');
        order = (response.orders || []).find(item => String(item.id) === String(orderId));
    } catch (error) {
        console.error('Failed to load order for repeat', error);
        showNotification(error.message || 'Не удалось загрузить заказ', 'error');
        return;
    }

    if (!order) {
        showNotification('Заказ не найден', 'warning');
        return;
    }

    await repeatOrders([order]);
}

async function createOrderFromSelectedOrders() {
    if (selectedOrderIds.size === 0) {
        showNotification('Выберите заказы для повторения', 'warning');
        return;
    }

    let selectedOrders = [];

    try {
        const response = await window.api.get('/orders');
        selectedOrders = (response.orders || []).filter(order => selectedOrderIds.has(String(order.id)));
    } catch (error) {
        console.error('Failed to load selected orders', error);
        showNotification(error.message || 'Не удалось загрузить выбранные заказы', 'error');
        return;
    }

    if (selectedOrders.length === 0) {
        showNotification('Выбранные заказы не найдены', 'warning');
        resetOrderSelections();
        return;
    }

    await repeatOrders(selectedOrders);
}

async function repeatOrders(selectedOrders) {
    const user = getCurrentUserData();
    if (!user) {
        showNotification('Не удалось определить пользователя', 'error');
        return;
    }

    const combinedItems = [];
    selectedOrders.forEach(order => {
        (order.items || []).forEach(item => {
            combinedItems.push({ ...item });
        });
    });

    if (combinedItems.length === 0) {
        showNotification('В заказе нет позиций для повторения', 'warning');
        return;
    }

    const itemsTotal = combinedItems.reduce((sum, item) => {
        return sum + (item.price * (item.quantity || 1));
    }, 0);

    const templateOrder = selectedOrders.find(order => order.delivery) || selectedOrders[0] || {};

    const newOrder = {
        items: combinedItems,
        total: itemsTotal,
        subtotal: itemsTotal,
        deliveryPrice: templateOrder.deliveryPrice || 0,
        delivery: templateOrder.delivery ? { ...templateOrder.delivery } : null,
        payment: templateOrder.payment ? { ...templateOrder.payment } : null,
        contact: templateOrder.contact ? { ...templateOrder.contact } : {
            name: user.name || '',
            phone: user.phone || '',
            email: user.email || ''
        },
        comment: `Повтор заказа: ${selectedOrders.map(o => '#' + o.id).join(', ')}`,
        createdFromSelection: true,
        sourceOrderIds: selectedOrders.map(o => o.id)
    };

    try {
        const response = await window.api.post('/orders', newOrder);
        showOrderCreatedModal(response.order.id);
        resetOrderSelections();
        loadUserOrders();
    } catch (error) {
        console.error('Failed to create repeated order', error);
        showNotification(error.message || 'Не удалось оформить повторный заказ', 'error');
    }
}

function showOrderCreatedModal(orderId) {
    const modal = document.createElement('div');
    modal.className = 'order-created-modal';
    modal.innerHTML = `
        <div class="modal-box">
            <i class="fas fa-check-circle"></i>
            <h3>Заказ оформлен</h3>
            <p>Новый заказ #${orderId} отправлен менеджеру</p>
            <button class="btn btn-primary btn-full" id="closeOrderCreatedModal">
                Понятно
            </button>
        </div>
    `;

    document.body.appendChild(modal);

    const closeModal = () => {
        if (modal && modal.parentNode) {
            modal.parentNode.removeChild(modal);
        }
    };

    const closeBtn = modal.querySelector('#closeOrderCreatedModal');
    if (closeBtn) {
        closeBtn.addEventListener('click', closeModal);
    }

    modal.addEventListener('click', function (e) {
        if (e.target === modal) {
            closeModal();
        }
    });

    setTimeout(closeModal, 4000);
}

function cancelOrder(orderId, orderCard) {
    if (!orderId || !orderCard) return;
    console.log('Cancelling order:', orderId);

    if (typeof showConfirmModal === 'function') {
        showConfirmModal('Вы уверены, что хотите отменить этот заказ?', 'Отмена заказа').then(confirmed => {
            if (confirmed) {
                window.api.patch(`/orders/${orderId}/status`, {
                    status: 'cancelled',
                    comment: 'Заказ отменен клиентом',
                }).then(() => {
                    loadUserOrders();
                    selectedOrderIds.delete(String(orderId));
                    updateOrderSelectionUI();
                    showNotification('Заказ успешно отменен', 'success');
                }).catch(error => {
                    console.error('Cancel order failed', error);
                    showNotification(error.message || 'Не удалось отменить заказ', 'error');
                });
            }
        });
    }
}

function trackOrder(orderId) {
    if (!orderId) return;
    console.log('Tracking order:', orderId);
    showNotification(`Отслеживание заказа #${orderId}. Статус: В обработке`, 'info');
}

function pickupOrder(orderId, orderCard) {
    if (!orderId || !orderCard) return;
    console.log('Picking up order:', orderId);

    if (typeof showConfirmModal === 'function') {
        showConfirmModal('Подтвердите получение заказа', 'Получение заказа').then(confirmed => {
            if (confirmed) {
                window.api.patch(`/orders/${orderId}/status`, {
                    status: 'completed',
                    comment: 'Клиент подтвердил получение заказа',
                }).then(() => {
                    loadUserOrders();
                    selectedOrderIds.delete(String(orderId));
                    updateOrderSelectionUI();
                    showNotification('Заказ получен. Спасибо за покупку!', 'success');
                }).catch(error => {
                    console.error('Pickup order failed', error);
                    showNotification(error.message || 'Не удалось завершить заказ', 'error');
                });
            }
        });
    }
}

function showOrderDetails(orderCard) {
    if (!orderCard) return;
    const orderId = orderCard.getAttribute('data-order-id');
    const statusElement = orderCard.querySelector('.order-status');
    const orderStatus = statusElement ? statusElement.textContent.trim() : 'Неизвестно';

    if (typeof showAlertModal === 'function') {
        showAlertModal(
            `Номер: #${orderId}<br>Статус: ${orderStatus}<br><br>Подробная информация доступна у менеджера.`,
            'Детали заказа',
            'info'
        );
    }
}

// PROFILE FUNCTIONS
function loadProfileData(user) {
    const profileName = document.getElementById('profileName');
    const profilePhone = document.getElementById('profilePhone');
    const profileEmail = document.getElementById('profileEmail');
    const profileAddress = document.getElementById('profileAddress');

    if (profileName) profileName.value = user.name || '';
    if (profilePhone) profilePhone.value = user.phone || '';
    if (profileEmail) profileEmail.value = user.email || '';
    if (profileAddress) profileAddress.value = user.address || '';
}

async function saveProfileChanges() {
    const storedUser = getCurrentUserData();
    if (!storedUser) {
        showNotification('Пользователь не найден', 'error');
        return;
    }

    // Get form values
    const profileNameInput = document.getElementById('profileName');
    const profilePhoneInput = document.getElementById('profilePhone');
    const profileEmailInput = document.getElementById('profileEmail');
    const profileAddressInput = document.getElementById('profileAddress');

    const newName = typeof normalizeFullName === 'function'
        ? normalizeFullName(profileNameInput.value)
        : profileNameInput.value.trim();
    const newPhone = typeof normalizePhone === 'function'
        ? normalizePhone(profilePhoneInput.value)
        : profilePhoneInput.value.trim();
    const newEmail = profileEmailInput.value.trim().toLowerCase();
    const newAddress = profileAddressInput.value.trim();

    profileNameInput.value = newName;
    profilePhoneInput.value = newPhone;
    profileEmailInput.value = newEmail;

    const nameError = typeof getFullNameValidationError === 'function'
        ? getFullNameValidationError(newName)
        : (!newName ? 'Введите фамилию и имя' : null);
    if (nameError) {
        showNotification(nameError, 'warning');
        profileNameInput.focus();
        return;
    }

    if (!newEmail || (typeof isValidEmail === 'function' && !isValidEmail(newEmail))) {
        showNotification('Введите корректный email', 'warning');
        profileEmailInput.focus();
        return;
    }

    if (!newPhone) {
        showNotification('Введите телефон', 'warning');
        profilePhoneInput.focus();
        return;
    }

    if (typeof isValidPhone === 'function' && !isValidPhone(newPhone)) {
        showNotification('Телефон должен быть в формате +7XXXXXXXXXX', 'warning');
        profilePhoneInput.focus();
        return;
    }

    try {
        const response = await window.api.patch('/profile', {
            name: newName,
            phone: newPhone,
            email: newEmail,
            address: newAddress,
        });

        persistCurrentUserData(response.user);
        initializeUserProfile(response.user);
        showNotification('Профиль успешно обновлен', 'success');
    } catch (error) {
        console.error('Profile update failed', error);
        showNotification(error.message || 'Не удалось обновить профиль', 'error');
    }
}

// CALCULATIONS FUNCTIONS
async function loadSavedCalculations() {
    console.log('Loading saved calculations...');

    const user = getCurrentUserData();
    const calculationsList = document.querySelector('.calculations-list');

    if (!calculationsList) return;

    if (!user) {
        calculationsList.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-user-lock"></i>
                <h3>Необходимо войти</h3>
                <p>Авторизуйтесь, чтобы просматривать сохраненные расчеты</p>
                <button class="btn btn-primary" id="openLoginFromCalculations">Войти</button>
            </div>
        `;
        const openLogin = document.getElementById('openLoginFromCalculations');
        if (openLogin) {
            openLogin.addEventListener('click', () => {
                const loginModal = document.getElementById('loginModal');
                if (loginModal) loginModal.style.display = 'block';
            });
        }
        return;
    }

    let userCalculations = [];

    try {
        const response = await window.api.get('/calculations');
        userCalculations = response.calculations || [];
    } catch (error) {
        console.error('Failed to load calculations', error);
        calculationsList.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-exclamation-circle"></i>
                <h3>Не удалось загрузить расчеты</h3>
                <p>${error.message || 'Попробуйте позже'}</p>
            </div>
        `;
        return;
    }

    if (userCalculations.length === 0) {
        calculationsList.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-calculator"></i>
                <h3>Сохраненных расчетов нет</h3>
                <p>Создайте расчеты в калькуляторе стоимости</p>
                <a href="calculator.html" class="btn btn-primary">Перейти к калькулятору</a>
            </div>
        `;
        return;
    }

    calculationsList.innerHTML = userCalculations.map(calc => `
        <div class="calculation-item" data-calc-id="${calc.id}">
            <div class="calc-info">
                <h4>${calc.name}</h4>
                <p>Тираж: ${calc.circulation} шт. | Бумага: ${calc.paperType} ${calc.paperWeight}г/м²</p>
                <span class="calc-date">
                    <i class="fas fa-clock"></i>${calc.date}
                </span>
            </div>
            <div class="calc-price">${formatPrice(calc.price)}</div>
            <div class="calc-actions">
                <button class="btn btn-outline btn-sm btn-repeat-calculation" data-calc-id="${calc.id}" data-product-type="${calc.productType || 'visiting-card'}">
                    <i class="fas fa-redo"></i>Повторить
                </button>
                <button class="btn btn-primary btn-sm btn-add-calculation-to-cart" data-calc-id="${calc.id}">
                    <i class="fas fa-cart-plus"></i>В корзину
                </button>
            </div>
        </div>
    `).join('');
}

async function repeatCalculation(calcId, productType) {
    console.log('Repeating calculation:', calcId);
    let calc = null;

    try {
        const response = await window.api.get('/calculations');
        calc = (response.calculations || []).find(c => String(c.id) === String(calcId));
    } catch (error) {
        console.error('Repeat calculation failed', error);
    }
    
    if (calc) {
        showNotification(`Расчет "${calc.name}" открыт в калькуляторе`, 'info');
        setTimeout(() => {
            window.location.href = `calculator.html?product=${productType}&calcId=${calcId}`;
        }, 500);
    } else {
        showNotification('Расчет не найден', 'error');
    }
}

async function addCalculationToCart(calcId) {
    console.log('Adding calculation to cart:', calcId);

    const user = getCurrentUserData();
    if (!user) {
        showNotification('Для добавления в корзину необходимо войти в систему', 'warning');
        return;
    }

    let calc = null;
    try {
        const response = await window.api.get('/calculations');
        calc = (response.calculations || []).find(c => String(c.id) === String(calcId));
    } catch (error) {
        console.error('Failed to load calculation for cart', error);
    }
    
    if (!calc) {
        showNotification('Расчет не найден', 'error');
        return;
    }

    // Create cart item from calculation
    const cartItem = {
        id: Date.now(),
        name: calc.name,
        type: calc.productType || 'custom-calculation',
        price: calc.price,
        quantity: 1,
        params: {
            paperType: calc.paperType,
            paperWeight: calc.paperWeight,
            colorType: calc.colorType,
            circulation: calc.circulation
        }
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
        showNotification('Не удалось сохранить корзину. Обновите страницу (Ctrl+Shift+R).', 'error');
        if (saveResult.reason === 'no_user' && typeof window.promptLoginForReturn === 'function') {
            window.promptLoginForReturn('personal.html');
        }
        return;
    }

    // Update cart count
    if (typeof updateCartCount === 'function') {
        updateCartCount();
    }

    // Minimal notification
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
    `;
    notification.textContent = 'Товар добавлен в корзину';
    document.body.appendChild(notification);
    setTimeout(() => notification.remove(), 2000);
}

// SETTINGS FUNCTIONS
function showChangePasswordModal() {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.innerHTML = `
        <div class="modal-content">
            <span class="close">&times;</span>
            <h2>Смена пароля</h2>
            <form id="changePasswordForm">
                <div class="form-group">
                    <label>Текущий пароль</label>
                    <div class="password-input-wrapper">
                        <input type="password" id="currentPassword" required>
                    </div>
                </div>
                <div class="form-group">
                    <label>Новый пароль</label>
                    <div class="password-input-wrapper">
                        <input type="password" id="newPassword" required>
                    </div>
                </div>
                <div class="form-group">
                    <label>Подтвердите новый пароль</label>
                    <div class="password-input-wrapper">
                        <input type="password" id="confirmNewPassword" required>
                    </div>
                </div>
                <button type="submit" class="btn btn-primary btn-full">Сменить пароль</button>
            </form>
        </div>
    `;

    document.body.appendChild(modal);
    modal.style.display = 'block';
    document.body.style.overflow = 'hidden';

    // Setup password toggles
    if (typeof setupPasswordToggles === 'function') {
        setupPasswordToggles(['currentPassword', 'newPassword', 'confirmNewPassword']);
    }

    // Close handlers
    const closeModal = () => {
        modal.remove();
        document.body.style.overflow = 'auto';
    };
    
    modal.querySelector('.close').addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal();
    });

    // Form submission
    const form = modal.querySelector('#changePasswordForm');
    if (form) {
        form.addEventListener('submit', async function(e) {
            e.preventDefault();
            const currentPassword = modal.querySelector('#currentPassword').value;
            const newPassword = modal.querySelector('#newPassword').value;
            const confirmPassword = modal.querySelector('#confirmNewPassword').value;

            // Validate
            if (!currentPassword) {
                showNotification('Введите текущий пароль', 'error');
                return;
            }

            if (newPassword !== confirmPassword) {
                showNotification('Новые пароли не совпадают', 'error');
                return;
            }

            if (typeof validatePassword === 'function') {
                const passwordValidation = validatePassword(newPassword);
                if (!passwordValidation.valid) {
                    showNotification(passwordValidation.message, 'error');
                    return;
                }
            } else {
                // Fallback validation
                if (newPassword.length < 8) {
                    showNotification('Пароль должен содержать не менее 8 символов', 'error');
                    return;
                }
                if (/^\d+$/.test(newPassword)) {
                    showNotification('Пароль не может состоять только из цифр', 'error');
                    return;
                }
            }

            const user = getCurrentUserData();
            if (!user) {
                showNotification('Пользователь не найден. Пожалуйста, войдите снова.', 'error');
                closeModal();
                return;
            }

            try {
                await window.api.patch('/profile/password', {
                    currentPassword,
                    newPassword,
                });

                const savedEmail = localStorage.getItem('savedEmail');
                if (savedEmail && savedEmail.toLowerCase() === user.email.toLowerCase()) {
                    localStorage.setItem('savedPassword', newPassword);
                }

                showNotification('Пароль успешно изменен', 'success');
                closeModal();
            } catch (error) {
                console.error('Password update failed', error);
                const fieldErrors = error.payload?.errors;
                const firstFieldError = fieldErrors
                    ? Object.values(fieldErrors).flat()[0]
                    : null;
                showNotification(firstFieldError || error.message || 'Не удалось изменить пароль', 'error');
            }
        });
    }
}

function showDeleteAccountConfirmation() {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.style.display = 'block';
    modal.innerHTML = `
        <div class="modal-content" style="max-width: 500px;">
            <span class="close">&times;</span>
            <h2 style="color: #e74c3c; margin-bottom: 20px;">
                <i class="fas fa-exclamation-triangle"></i> Удаление аккаунта
            </h2>
            <div style="padding: 20px; background: #fff3cd; border-radius: 8px; margin-bottom: 20px; border-left: 4px solid #ffc107;">
                <p style="margin: 0; color: #856404; font-weight: 600;">
                    ВНИМАНИЕ! Это действие нельзя отменить!
                </p>
            </div>
            <p style="margin-bottom: 20px; line-height: 1.6;">
                При удалении аккаунта будут безвозвратно удалены:
            </p>
            <ul style="margin-bottom: 20px; padding-left: 20px; line-height: 2;">
                <li>Все ваши персональные данные</li>
                <li>История заказов</li>
                <li>Сохраненные расчеты</li>
                <li>Настройки аккаунта</li>
            </ul>
            <div style="display: flex; gap: 10px; justify-content: flex-end;">
                <button class="btn btn-outline" id="cancelDelete">
                    Отмена
                </button>
                <button class="btn btn-danger" id="confirmDelete">
                    <i class="fas fa-trash-alt"></i> Удалить аккаунт
                </button>
            </div>
        </div>
    `;

    document.body.appendChild(modal);
    document.body.style.overflow = 'hidden';

    // Close handlers
    const closeBtn = modal.querySelector('.close');
    const cancelBtn = modal.querySelector('#cancelDelete');
    
    function closeModal() {
        modal.remove();
        document.body.style.overflow = 'auto';
    }

    closeBtn.addEventListener('click', closeModal);
    cancelBtn.addEventListener('click', closeModal);
    
    modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal();
    });

    // Confirm delete
    modal.querySelector('#confirmDelete').addEventListener('click', async function() {
        const user = getCurrentUserData();
        if (!user) {
            showNotification('Пользователь не найден', 'error');
            return;
        }

        try {
            await window.api.delete('/profile');

            const notifications = JSON.parse(localStorage.getItem('userNotifications')) || {};
            if (notifications[user.email]) {
                delete notifications[user.email];
                localStorage.setItem('userNotifications', JSON.stringify(notifications));
            }

            if (typeof clearCartStorage === 'function') {
                clearCartStorage();
            } else {
                const email = String(user.email || '').trim().toLowerCase();
                if (email) {
                    localStorage.removeItem(`cart:${email}`);
                    localStorage.removeItem(`cartSelectedIds:${email}`);
                }
                localStorage.removeItem('cart');
            }
            localStorage.removeItem('calculatorUploadedImages');
            if (typeof clearStoredCurrentUser === 'function') {
                clearStoredCurrentUser();
            } else {
                localStorage.removeItem('currentUser');
            }

            closeModal();
            showNotification('Аккаунт успешно удален', 'info');
            setTimeout(() => {
                window.location.href = 'index.html';
            }, 1500);
        } catch (error) {
            console.error('Account delete failed', error);
            showNotification(error.message || 'Не удалось удалить аккаунт', 'error');
        }
    });
}


function getOrderStatusText(status) {
    const statusMap = {
        'new': 'Новый',
        'processing': 'В работе',
        'ready': 'Готов',
        'completed': 'Завершен',
        'cancelled': 'Отменен'
    };
    return statusMap[status] || status;
}

function getPaymentMethodText(method) {
    const methods = {
        'sbp': 'СБП',
        'card': 'Банковская карта',
        'cash': 'Наличными',
        'online': 'Онлайн оплата',
        'invoice': 'По счету'
    };
    return methods[method] || method;
}

function getPaymentStatusText(status) {
    const statuses = {
        paid: 'Оплачен',
        pending: 'Ожидает оплаты',
    };
    return statuses[status] || status;
}

function formatPrice(price) {
    return new Intl.NumberFormat('ru-RU').format(price) + ' ₽';
}

function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
        <div class="notification-content">
            <span>${message}</span>
        </div>
    `;
    Object.assign(notification.style, {
        position: 'fixed',
        top: '20px',
        right: '20px',
        background: '#fff',
        borderLeft: type === 'error' ? '4px solid #e74c3c' : type === 'success' ? '4px solid #2ecc71' : '4px solid #d6672a',
        borderRadius: '6px',
        padding: '12px 16px',
        boxShadow: '0 8px 20px rgba(0,0,0,0.15)',
        zIndex: '4000',
        maxWidth: '340px',
    });
    document.body.appendChild(notification);
    setTimeout(() => notification.remove(), 3500);
}
