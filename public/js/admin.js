// Admin Panel functionality
const CLIENTS_PAGE_SIZE = 4;
const ORDERS_PAGE_SIZE = 3;
const ADMIN_PANEL_ROLES = ['manager', 'admin', 'printer'];
const ORDER_FILTERS = [
    { id: 'active', label: 'Текущие', statuses: ['new', 'processing', 'ready'] },
    { id: 'new', label: 'Новые', statuses: ['new'] },
    { id: 'processing', label: 'В работе', statuses: ['processing'] },
    { id: 'ready', label: 'Готовы', statuses: ['ready'] },
    { id: 'completed', label: 'Завершённые', statuses: ['completed'] },
    { id: 'all', label: 'Все', statuses: null },
];
const PRINTER_ORDER_FILTERS = [
    { id: 'processing', label: 'В работе', statuses: ['processing'] },
    { id: 'ready', label: 'Готов', statuses: ['ready'] },
];
const ROLE_PANEL_TABS = {
    manager: ['orders', 'users'],
    admin: ['statistics', 'users'],
    printer: ['orders'],
};
let adminPanelRole = 'manager';
let lastSyncedAdminUserEmail = '';
let adminPanelBootToken = 0;
let adminClientsCache = [];
let adminClientsPage = 1;
let adminOrdersCache = [];
let adminOrdersPage = 1;
let adminOrdersFilter = 'active';
let adminOrdersSearch = '';

function isAdminHtmlPage() {
    if (document.body.classList.contains('admin-page')) {
        return true;
    }
    return /admin\.html/i.test(window.location.pathname);
}

document.addEventListener('DOMContentLoaded', function () {
    console.log('=== ADMIN PANEL INITIALIZATION STARTED ===');
    initializeAdminPanel().catch(function (error) {
        console.error('Error initializing admin panel:', error);
        if (typeof showAlertModal === 'function') {
            showAlertModal('Ошибка инициализации панели. Обновите страницу.', 'Ошибка', 'error');
        } else {
            alert('Ошибка инициализации панели. Обновите страницу.');
        }
    });
});

async function initializeAdminPanel() {
    console.log('Initializing admin panel...');

    const user = await ensureAdminUser();
    
    if (!user || !ADMIN_PANEL_ROLES.includes(user.role)) {
        return;
    }

    await bootAdminPanel(user, { reloadData: true });
}

async function bootAdminPanel(user, options = {}) {
    if (!user || !ADMIN_PANEL_ROLES.includes(user.role) || !isAdminHtmlPage()) {
        return;
    }

    const reloadData = options.reloadData !== false;
    const bootToken = ++adminPanelBootToken;

    applyAdminRoleUi(user);
    bindAdminNavigationOnce();

    activateAdminTab(getDefaultAdminTabName(user.role), user.role);

    if (reloadData) {
        try {
            await loadAdminDataForRole(user, bootToken);
        } catch (error) {
            console.error('Failed to load admin panel data', error);
            showAdminPanelError(error.message || 'Не удалось загрузить данные панели');
        }
    }
}

function getActiveAdminTabName(role) {
    const activeNav = document.querySelector('.cabinet-nav .nav-item.active[data-tab]');
    if (activeNav && roleCanAccessTab(role, activeNav.getAttribute('data-tab'))) {
        return activeNav.getAttribute('data-tab');
    }
    return getDefaultAdminTabName(role);
}

async function loadAdminDataForRole(user, bootToken) {
    if (user.role === 'manager') {
        bindOrdersTabEventsOnce();
        bindUsersTabEventsOnce();
        await loadAllOrders();
        if (bootToken !== adminPanelBootToken) {
            return;
        }
        await loadAllUsers();
        return;
    }

    if (user.role === 'printer') {
        bindOrdersTabEventsOnce();
        await loadAllOrders();
        return;
    }

    if (user.role === 'admin') {
        bindUsersTabEventsOnce();
        await loadStatistics();
        if (bootToken !== adminPanelBootToken) {
            return;
        }
        await loadAllUsers();
    }
}

function bindAdminNavigationOnce() {
    if (typeof initializeNavigation === 'function') {
        initializeNavigation();
    }
}

function bindOrdersTabEventsOnce() {
    if (typeof initializeOrdersTab === 'function') {
        initializeOrdersTab(false);
    }
}

function bindUsersTabEventsOnce() {
    if (typeof initializeUsersTab === 'function') {
        initializeUsersTab(false);
    }
}

function roleMatchesPanelAttr(attr, role) {
    if (!attr || !role) {
        return false;
    }
    return attr.trim().split(/\s+/).includes(role);
}

function updateAdminSidebarProfile(user) {
    const adminName = document.getElementById('adminName');
    const adminEmail = document.getElementById('adminEmail');
    const fallbackNames = {
        manager: 'Менеджер',
        admin: 'Администратор',
        printer: 'Печатник',
    };
    const displayName = fallbackNames[user.role] || user.name || 'Сотрудник';
    const displayEmail = user.email || '';

    if (adminName) {
        adminName.textContent = displayName;
    }
    if (adminEmail) {
        adminEmail.textContent = displayEmail;
    }

    const avatar = document.querySelector('.cabinet-sidebar .user-avatar');
    if (avatar) {
        avatar.classList.toggle('admin-avatar', user.role === 'admin');
        const icon = avatar.querySelector('i');
        if (icon) {
            icon.className = user.role === 'admin' ? 'fas fa-user-shield' : 'fas fa-user';
        }
    }
}

window.updateAdminSidebarProfile = updateAdminSidebarProfile;

function isLimitedOrdersStaff(role) {
    return role === 'printer';
}

function syncAdminPanelUser(user) {
    if (!user || !ADMIN_PANEL_ROLES.includes(user.role) || !isAdminHtmlPage()) {
        return;
    }

    const email = String(user.email || '').trim().toLowerCase();
    const prevRole = adminPanelRole;
    const roleChanged = prevRole !== user.role;
    const userChanged = Boolean(lastSyncedAdminUserEmail && lastSyncedAdminUserEmail !== email);
    adminPanelRole = user.role;
    lastSyncedAdminUserEmail = email;

    if (user.role === 'printer' && (roleChanged || userChanged)) {
        adminOrdersFilter = 'processing';
    }

    applyAdminRoleUi(user);

    const activeNav = document.querySelector('.cabinet-nav .nav-item.active[data-tab]');
    const activeTab = activeNav?.getAttribute('data-tab');
    if (!activeTab || !roleCanAccessTab(user.role, activeTab)) {
        activateAdminTab(getDefaultAdminTabName(user.role), user.role);
    }
}

async function reloadAdminPanelData(user) {
    if (!user || !ADMIN_PANEL_ROLES.includes(user.role)) {
        return;
    }
    await bootAdminPanel(user, { reloadData: true });
}

window.syncAdminPanelUser = syncAdminPanelUser;
window.reloadAdminPanelData = reloadAdminPanelData;
window.bootAdminPanel = bootAdminPanel;

function getDefaultAdminTabName(role) {
    if (role === 'admin') {
        return 'statistics';
    }
    return 'orders';
}

function activateAdminTab(tabName, role) {
    if (!tabName || !roleCanAccessTab(role, tabName)) {
        tabName = getDefaultAdminTabName(role);
    }

    document.querySelectorAll('.cabinet-content .tab-content').forEach((tab) => {
        tab.classList.remove('active');
    });
    document.querySelectorAll('.cabinet-nav .nav-item').forEach((item) => {
        item.classList.remove('active');
    });

    const targetTab = document.getElementById(`${tabName}Tab`);
    const nav = document.querySelector(`.cabinet-nav .nav-item[data-tab="${tabName}"]`);

    if (targetTab) {
        targetTab.classList.add('active');
    }
    if (nav) {
        nav.classList.add('active');
    }
}

function applyAdminRoleUi(user) {
    updateAdminSidebarProfile(user);

    document.body.classList.remove('admin-role-manager', 'admin-role-admin', 'admin-role-printer');
    document.body.classList.add(`admin-role-${user.role}`);
    document.body.dataset.staffRole = user.role;

    if (typeof window.applyStaffPanelTitles === 'function') {
        window.applyStaffPanelTitles(user);
    }

    const allowedTabs = ROLE_PANEL_TABS[user.role] || [];

    document.querySelectorAll('.cabinet-nav .nav-item[data-tab]').forEach((item) => {
        const tabName = item.getAttribute('data-tab');
        const visible = allowedTabs.includes(tabName);
        item.classList.toggle('is-role-hidden', !visible);
        item.toggleAttribute('hidden', !visible);
        if (visible) {
            item.style.removeProperty('display');
        } else {
            item.style.setProperty('display', 'none', 'important');
        }
    });

    const searchWrap = document.querySelector('.admin-orders-search');
    if (searchWrap) {
        searchWrap.style.display = isLimitedOrdersStaff(user.role) ? 'none' : '';
    }

    const filterChips = document.getElementById('adminOrdersFilterChips');
    if (filterChips) {
        filterChips.style.display = '';
    }
}

function showAdminPanelError(message) {
    const role = adminPanelRole;
    let container = null;

    if (role === 'admin') {
        container = document.getElementById('statisticsTab');
    } else if (role === 'manager' || role === 'printer') {
        container = document.getElementById('ordersTab');
    }

    if (!container) {
        return;
    }

    const list = container.querySelector('#adminOrdersList, #usersList, .stats-grid');
    const target = list || container;
    target.innerHTML = `
        <div class="empty-state">
            <i class="fas fa-exclamation-circle"></i>
            <h3>Ошибка загрузки</h3>
            <p>${escapeAdminHtml(message)}</p>
        </div>
    `;
}

function ensureAdminPanelTabVisible(user) {
    const hash = window.location.hash.replace('#', '');
    const tabName = hash && roleCanAccessTab(user.role, hash)
        ? hash
        : getDefaultAdminTabName(user.role);
    activateAdminTab(tabName, user.role);
}

function getOrderFiltersConfig() {
    if (isLimitedOrdersStaff(adminPanelRole)) {
        return PRINTER_ORDER_FILTERS;
    }
    return ORDER_FILTERS;
}

function roleCanAccessTab(role, tabName) {
    const allowed = ROLE_PANEL_TABS[role] || [];
    return allowed.includes(tabName);
}

async function ensureAdminUser() {
    if (typeof window.waitForAuthCheck === 'function') {
        await window.waitForAuthCheck();
    }

    let user = null;

    try {
        const response = await window.api.get('/auth/me');
        if (response.user) {
            if (typeof persistCurrentUser === 'function') {
                persistCurrentUser(response.user);
            } else {
                localStorage.setItem('currentUser', JSON.stringify(response.user));
            }
            user = response.user;
        }
    } catch (error) {
        console.error('Admin auth restore failed', error);
    }

    if (!user) {
        if (typeof getStoredCurrentUser === 'function') {
            user = getStoredCurrentUser();
        } else {
            const userData = localStorage.getItem('currentUser');
            user = userData ? JSON.parse(userData) : null;
        }
    }

    if (!user) {
        if (typeof window.redirectToLogin === 'function') {
            window.redirectToLogin('admin.html');
        } else {
            window.location.replace('index.html?auth=login&return=admin.html');
        }
        return null;
    }

    if (!ADMIN_PANEL_ROLES.includes(user.role)) {
        window.location.replace('personal.html');
        return null;
    }

    return user;
}

function initializeNavigation() {
    console.log('Initializing navigation...');

    const cabinetNav = document.getElementById('cabinetNav');
    if (!cabinetNav || cabinetNav.dataset.bound === '1') {
        return;
    }
    cabinetNav.dataset.bound = '1';

    cabinetNav.addEventListener('click', function (event) {
        const item = event.target.closest('.nav-item[data-tab]');
        if (!item || item.hasAttribute('hidden') || item.classList.contains('is-role-hidden')) {
            return;
        }

        event.preventDefault();

        const tabName = item.getAttribute('data-tab');
        if (!tabName || !roleCanAccessTab(adminPanelRole, tabName)) {
            return;
        }

        activateAdminTab(tabName, adminPanelRole);
        history.replaceState(null, '', `#${tabName}`);
        loadAdminTabData(tabName);
    });
}

function loadAdminTabData(tabName) {
    if (tabName === 'orders' && typeof loadAllOrders === 'function') {
        loadAllOrders();
        return;
    }
    if (tabName === 'statistics' && typeof loadStatistics === 'function') {
        loadStatistics();
        return;
    }
    if (tabName === 'users' && typeof loadAllUsers === 'function') {
        loadAllUsers();
    }
}

function initializeStatisticsTab() {
    console.log('Initializing statistics tab...');
    return loadStatistics();
}

async function loadStatistics() {
    try {
        const response = await window.api.get('/admin/statistics');
        const stats = response.statistics || {};

        const totalOrdersEl = document.getElementById('totalOrders');
        const totalUsersEl = document.getElementById('totalUsers');
        const totalRevenueEl = document.getElementById('totalRevenue');
        const averageOrderEl = document.getElementById('averageOrder');
        
        if (totalOrdersEl) totalOrdersEl.textContent = stats.totalOrders || 0;
        if (totalUsersEl) totalUsersEl.textContent = stats.totalUsers || 0;
        if (totalRevenueEl) totalRevenueEl.textContent = formatPrice(stats.totalRevenue || 0);
        if (averageOrderEl) averageOrderEl.textContent = formatPrice(stats.averageOrder || 0);

        const newOrdersCountEl = document.getElementById('newOrdersCount');
        const processingOrdersCountEl = document.getElementById('processingOrdersCount');
        const readyOrdersCountEl = document.getElementById('readyOrdersCount');
        const completedOrdersCountEl = document.getElementById('completedOrdersCount');

        if (newOrdersCountEl) newOrdersCountEl.textContent = stats.newOrdersCount || 0;
        if (processingOrdersCountEl) processingOrdersCountEl.textContent = stats.processingOrdersCount || 0;
        if (readyOrdersCountEl) readyOrdersCountEl.textContent = stats.readyOrdersCount || 0;
        if (completedOrdersCountEl) completedOrdersCountEl.textContent = stats.completedOrdersCount || 0;
    } catch (error) {
        console.error('Failed to load statistics', error);
        showNotification(error.message || 'Не удалось загрузить статистику', 'error');
    }
}

function initializeOrdersTab(loadImmediately = true) {
    console.log('Initializing orders tab...');

    const ordersList = document.getElementById('adminOrdersList');
    if (ordersList && !ordersList.dataset.clickBound) {
        ordersList.dataset.clickBound = '1';
        ordersList.addEventListener('click', handleAdminOrdersListClick);
    }

    const searchInput = document.getElementById('adminOrderSearch');
    if (searchInput && !searchInput.dataset.bound) {
        searchInput.dataset.bound = '1';
        searchInput.addEventListener('input', () => {
            adminOrdersSearch = searchInput.value.trim();
            adminOrdersPage = 1;
            renderOrdersFilterChips();
            renderOrdersPanel();
        });
    }

    const filterChips = document.getElementById('adminOrdersFilterChips');
    if (filterChips && !filterChips.dataset.bound) {
        filterChips.dataset.bound = '1';
        filterChips.addEventListener('click', (event) => {
            const chip = event.target.closest('[data-order-filter]');
            if (chip) {
                setOrdersFilter(chip.getAttribute('data-order-filter'));
            }
        });
    }

    if (loadImmediately) {
        return loadAllOrders();
    }
}

function countOrdersByFilter(filterId) {
    const config = getOrderFiltersConfig().find((item) => item.id === filterId);
    if (!config) {
        return 0;
    }
    if (!config.statuses) {
        return adminOrdersCache.length;
    }
    return adminOrdersCache.filter((order) => config.statuses.includes(order.status)).length;
}

function renderOrdersFilterChips() {
    const container = document.getElementById('adminOrdersFilterChips');
    if (!container) {
        return;
    }

    container.innerHTML = getOrderFiltersConfig().map((filter) => {
        const count = countOrdersByFilter(filter.id);
        const isActive = adminOrdersFilter === filter.id;
        return `
            <button
                type="button"
                class="admin-orders-filter-chip${isActive ? ' is-active' : ''}${filter.id === 'completed' && count > 0 ? ' is-archive' : ''}"
                data-order-filter="${filter.id}"
                role="tab"
                aria-selected="${isActive ? 'true' : 'false'}"
            >
                <span>${filter.label}</span>
                <span class="admin-orders-filter-chip__count">${count}</span>
            </button>
        `;
    }).join('');
}

function setOrdersFilter(filterId) {
    if (!getOrderFiltersConfig().some((item) => item.id === filterId)) {
        return;
    }
    adminOrdersFilter = filterId;
    adminOrdersPage = 1;
    renderOrdersFilterChips();
    renderOrdersPanel();
}

function renderOrdersListMeta(filteredCount, totalPages) {
    const meta = document.getElementById('adminOrdersListMeta');
    if (!meta) {
        return;
    }

    if (adminOrdersCache.length === 0) {
        meta.textContent = '';
        meta.hidden = true;
        return;
    }

    const parts = [];
    const searchQuery = getOrderSearchQuery();

    if (searchQuery) {
        parts.push(`Поиск «${searchQuery}»`);
        parts.push(`найдено ${filteredCount}`);
    } else {
        const label = getOrdersFilterLabel();
        parts.push(`${label}: ${countOrdersByFilter(adminOrdersFilter)}`);
        if (filteredCount !== countOrdersByFilter(adminOrdersFilter)) {
            parts.push(`показано ${filteredCount}`);
        }
    }

    if (totalPages > 1) {
        parts.push(`стр. ${adminOrdersPage} из ${totalPages}`);
    }

    meta.textContent = parts.join(' · ');
    meta.hidden = false;
}

function getDeliveryMethodLabel(method) {
    if (method === 'russian_post' || method === 'courier') {
        return 'Почта России';
    }
    if (method === 'pickup') {
        return 'Самовывоз';
    }
    return method || 'Не указано';
}

function renderAdminOrderCard(order) {
    const user = order.user || {};
    const userName = user.name || `Пользователь #${order.userId || '—'}`;
    const userPhone = user.phone || '';
    const userEmail = user.email || '';
    const deliveryAddress = order.delivery
        ? `${order.delivery.city || ''}, ${order.delivery.street || ''}`.trim()
        : 'Адрес не указан';
    const itemsCount = order.items?.length || 0;
    const safeName = escapeAdminHtml(userName);
    const safePhone = escapeAdminHtml(userPhone || 'Не указан');
    const safeEmail = escapeAdminHtml(userEmail || '—');
    const safeAddress = escapeAdminHtml(deliveryAddress);

    const itemsHtml = (order.items || []).map((item) => `
        <li class="admin-order-item">
            <div class="admin-order-item__main">
                <strong>${escapeAdminHtml(item.name)}</strong>
                ${item.params ? `
                    <span class="admin-order-item__params">
                        Тираж: ${escapeAdminHtml(String(item.params.circulation || 0))} шт.
                        · ${escapeAdminHtml(item.params.paperType || 'Бумага не указана')}
                        · ${escapeAdminHtml(item.params.colorType || 'Цвет не указан')}
                    </span>
                ` : ''}
            </div>
            <span class="admin-order-item__price">${escapeAdminHtml(formatPrice(item.price * (item.quantity || 1)))}</span>
        </li>
    `).join('');

    return `
        <article class="admin-order-card order-card status-${escapeAdminHtml(order.status)}" data-status="${escapeAdminHtml(order.status)}" data-order-id="${order.id}">
            <div class="admin-order-card__head">
                <div class="admin-order-card__title-block">
                    <h3 class="admin-order-card__id">Заказ #${order.id}</h3>
                    <p class="admin-order-card__date">
                        <i class="fas fa-calendar" aria-hidden="true"></i>
                        ${escapeAdminHtml(new Date(order.date).toLocaleDateString('ru-RU'))}
                        · ${itemsCount} ${itemsCount === 1 ? 'позиция' : itemsCount < 5 ? 'позиции' : 'позиций'}
                    </p>
                </div>
                <div class="order-status-badge order-status-badge--${escapeAdminHtml(order.status)}" role="status">
                    <span class="order-status-badge__label">Статус</span>
                    <span class="order-status-badge__value">${escapeAdminHtml(getOrderStatusText(order.status))}</span>
                </div>
            </div>

            <div class="admin-order-client">
                <div class="admin-order-client__avatar" aria-hidden="true">${escapeAdminHtml(getClientInitials(userName))}</div>
                <div class="admin-order-client__info">
                    <strong>${safeName}</strong>
                    <div class="admin-order-client__chips">
                        <span><i class="fas fa-phone"></i>${safePhone}</span>
                        <span><i class="fas fa-envelope"></i>${safeEmail}</span>
                        <span><i class="fas fa-map-marker-alt"></i>${safeAddress}</span>
                    </div>
                </div>
            </div>

            ${itemsHtml ? `
                <div class="admin-order-items">
                    <p class="admin-order-items__title">Состав заказа</p>
                    <ul class="admin-order-items__list">${itemsHtml}</ul>
                </div>
            ` : ''}

            ${typeof OrderMockupViewer !== 'undefined' ? OrderMockupViewer.buildOrderMockupsSection(order, true) : ''}

            <div class="admin-order-meta-grid">
                ${order.delivery ? `
                    <div class="admin-order-meta">
                        <span class="admin-order-meta__label"><i class="fas fa-truck"></i> Получение</span>
                        <span class="admin-order-meta__value">${escapeAdminHtml(getDeliveryMethodLabel(order.delivery.method))}</span>
                    </div>
                ` : ''}
                ${order.payment ? `
                    <div class="admin-order-meta">
                        <span class="admin-order-meta__label"><i class="fas fa-credit-card"></i> Оплата</span>
                        <span class="admin-order-meta__value">${escapeAdminHtml(getPaymentMethodText(order.payment.method))}</span>
                    </div>
                ` : ''}
                ${order.prepaymentStatus ? `
                    <div class="admin-order-meta">
                        <span class="admin-order-meta__label"><i class="fas fa-ruble-sign"></i> Статус оплаты</span>
                        <span class="admin-order-meta__value admin-payment-status admin-payment-status--${escapeAdminHtml(order.prepaymentStatus)}">${escapeAdminHtml(getPaymentStatusText(order.prepaymentStatus))}</span>
                    </div>
                ` : ''}
            </div>

            ${order.comment ? `
                <div class="admin-order-comment">
                    <i class="fas fa-comment-alt" aria-hidden="true"></i>
                    <span>${escapeAdminHtml(order.comment)}</span>
                </div>
            ` : ''}

            <div class="admin-order-total-bar">
                <span>Итого</span>
                <strong>${escapeAdminHtml(formatPrice(order.total))}</strong>
            </div>

            <div class="order-actions order-actions--manager${isLimitedOrdersStaff(adminPanelRole) ? ' order-actions--printer' : ''}">
                <select class="status-select" data-order-id="${order.id}">
                    ${renderStatusSelectOptions(order)}
                </select>
                <div class="order-actions-buttons">
                    <button type="button" class="btn btn-update-status" data-order-id="${order.id}">
                        <i class="fas fa-save" aria-hidden="true"></i>
                        <span>${isLimitedOrdersStaff(adminPanelRole) ? 'Отметить выполнение' : 'Обновить статус'}</span>
                    </button>
                    ${isLimitedOrdersStaff(adminPanelRole) ? '' : `
                    <button
                        type="button"
                        class="btn btn-contact-client"
                        data-order-id="${order.id}"
                        data-client-name="${safeName}"
                        data-client-email="${safeEmail}"
                        data-client-phone="${safePhone}">
                        <i class="fas fa-headset" aria-hidden="true"></i>
                        <span>Связаться с клиентом</span>
                    </button>
                    `}
                </div>
            </div>
        </article>
    `;
}

function normalizeOrderSearchQuery(raw) {
    return String(raw || '')
        .trim()
        .toLowerCase()
        .replace(/^заказ\s*/i, '')
        .replace(/^[#№]\s*/, '')
        .replace(/\s+/g, ' ')
        .trim();
}

function orderMatchesSearch(order, rawSearch) {
    const search = normalizeOrderSearchQuery(rawSearch);
    if (!search) {
        return true;
    }

    const user = order.user || {};
    const idStr = String(order.id ?? '');
    const contactPhone = String(order.contact?.phone || user.phone || '').replace(/\D/g, '');
    const searchDigits = search.replace(/\D/g, '');

    if (/^\d+$/.test(search)) {
        if (idStr === search || idStr.startsWith(search)) {
            return true;
        }
    }

    if (searchDigits.length >= 4 && contactPhone.includes(searchDigits)) {
        return true;
    }

    const haystack = [
        idStr,
        `#${idStr}`,
        `заказ #${idStr}`,
        user.name,
        user.phone,
        user.email,
        order.comment,
        order.contact?.name,
        order.contact?.phone,
        order.contact?.email,
    ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

    return haystack.includes(search);
}

function getOrderSearchQuery() {
    const fromInput = document.getElementById('adminOrderSearch')?.value?.trim() || '';
    return normalizeOrderSearchQuery(adminOrdersSearch || fromInput);
}

function getFilteredOrders() {
    const filters = getOrderFiltersConfig();
    const config = filters.find((item) => item.id === adminOrdersFilter) || filters[0];
    const search = getOrderSearchQuery();

    if (search) {
        return adminOrdersCache.filter((order) => orderMatchesSearch(order, search));
    }

    let list = adminOrdersCache;
    if (config.statuses) {
        list = list.filter((order) => config.statuses.includes(order.status));
    }
    return list;
}

function getOrdersFilterLabel() {
    return getOrderFiltersConfig().find((item) => item.id === adminOrdersFilter)?.label || 'Заказы';
}

function renderStatusSelectOptions(order) {
    if (isLimitedOrdersStaff(adminPanelRole)) {
        return `
            <option value="processing" ${order.status === 'processing' ? 'selected' : ''}>В работе</option>
            <option value="ready" ${order.status === 'ready' ? 'selected' : ''}>Готов</option>
        `;
    }

    return `
        <option value="new" ${order.status === 'new' ? 'selected' : ''}>Новый</option>
        <option value="processing" ${order.status === 'processing' ? 'selected' : ''}>В работе</option>
        <option value="ready" ${order.status === 'ready' ? 'selected' : ''}>Готов</option>
        <option value="completed" ${order.status === 'completed' ? 'selected' : ''}>Завершен</option>
    `;
}

function getStatusUpdateComment(role) {
    if (role === 'printer') {
        return 'Статус обновлен печатником';
    }
    if (role === 'admin') {
        return 'Статус обновлен администратором';
    }
    return 'Статус обновлен менеджером';
}

function goToOrdersPage(page) {
    const filtered = getFilteredOrders();
    const totalPages = Math.max(1, Math.ceil(filtered.length / ORDERS_PAGE_SIZE));
    adminOrdersPage = Math.min(Math.max(1, page), totalPages);
    renderOrdersPanel();
    const grid = document.querySelector('.admin-orders-grid');
    if (grid) {
        grid.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
}

function renderOrdersPagination(totalItems, totalPages) {
    if (totalItems <= ORDERS_PAGE_SIZE) {
        return '';
    }

    const start = (adminOrdersPage - 1) * ORDERS_PAGE_SIZE + 1;
    const end = Math.min(adminOrdersPage * ORDERS_PAGE_SIZE, totalItems);
    const pages = [];

    for (let page = 1; page <= totalPages; page += 1) {
        pages.push(`
            <button
                type="button"
                class="admin-page-num${page === adminOrdersPage ? ' is-active' : ''}"
                data-orders-page="${page}"
                aria-label="Страница ${page}"
                ${page === adminOrdersPage ? 'aria-current="page"' : ''}
            >${page}</button>
        `);
    }

    return `
        <nav class="admin-clients-pagination admin-orders-pagination" aria-label="Страницы списка заказов">
            <button type="button" class="admin-page-btn" data-orders-page="prev" ${adminOrdersPage <= 1 ? 'disabled' : ''}>
                <i class="fas fa-chevron-left" aria-hidden="true"></i> Назад
            </button>
            <div class="admin-page-list">${pages.join('')}</div>
            <button type="button" class="admin-page-btn" data-orders-page="next" ${adminOrdersPage >= totalPages ? 'disabled' : ''}>
                Вперёд <i class="fas fa-chevron-right" aria-hidden="true"></i>
            </button>
            <span class="admin-page-info">${start}–${end} из ${totalItems}</span>
        </nav>
    `;
}

function renderOrdersPanel() {
    const ordersList = document.getElementById('adminOrdersList');
    if (!ordersList) {
        return;
    }

    const filtered = getFilteredOrders();
    const totalPages = Math.max(1, Math.ceil(filtered.length / ORDERS_PAGE_SIZE));

    if (adminOrdersPage > totalPages) {
        adminOrdersPage = totalPages;
    }

    renderOrdersListMeta(filtered.length, totalPages);

    const startIndex = (adminOrdersPage - 1) * ORDERS_PAGE_SIZE;
    const pageOrders = filtered.slice(startIndex, startIndex + ORDERS_PAGE_SIZE);

    if (adminOrdersCache.length === 0) {
        ordersList.className = 'orders-list admin-orders-panel';
        const emptyTitle = isLimitedOrdersStaff(adminPanelRole)
            ? 'Нет заказов в работе'
            : 'Заказов пока нет';
        const emptyHint = isLimitedOrdersStaff(adminPanelRole)
            ? 'Менеджер передаст сюда заказы со статусом «В работе»'
            : 'Заказы будут отображаться здесь';
        ordersList.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-shopping-bag"></i>
                <h3>${emptyTitle}</h3>
                <p>${emptyHint}</p>
            </div>
        `;
        return;
    }

    const searchActive = Boolean(getOrderSearchQuery());

    if (filtered.length === 0) {
        ordersList.className = 'orders-list admin-orders-panel';
        ordersList.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-${searchActive ? 'search' : 'filter'}"></i>
                <h3>${searchActive ? 'Ничего не найдено' : 'В этой категории заказов нет'}</h3>
                <p>${searchActive ? 'Измените запрос или выберите другую вкладку' : 'Выберите другую вкладку выше'}</p>
            </div>
        `;
        return;
    }

    ordersList.className = 'orders-list admin-orders-panel';
    ordersList.innerHTML = `
        <div class="admin-orders-grid">
            ${pageOrders.map((order) => renderAdminOrderCard(order)).join('')}
        </div>
        ${renderOrdersPagination(filtered.length, totalPages)}
    `;
    if (typeof OrderMockupViewer !== 'undefined') {
        OrderMockupViewer.initAll(ordersList);
    }
}

function handleAdminOrdersListClick(event) {
    const pageBtn = event.target.closest('[data-orders-page]');
    if (pageBtn) {
        event.preventDefault();
        const action = pageBtn.getAttribute('data-orders-page');
        if (action === 'prev') {
            goToOrdersPage(adminOrdersPage - 1);
        } else if (action === 'next') {
            goToOrdersPage(adminOrdersPage + 1);
        } else {
            const page = parseInt(action, 10);
            if (!Number.isNaN(page)) {
                goToOrdersPage(page);
            }
        }
        return;
    }

    if (event.target.closest('.btn-update-status')) {
        const btn = event.target.closest('.btn-update-status');
        const orderId = btn.getAttribute('data-order-id');
        const orderCard = btn.closest('.admin-order-card, .order-card');

        let statusSelect = null;
        if (orderCard) {
            statusSelect = orderCard.querySelector(`.status-select[data-order-id="${orderId}"]`)
                || orderCard.querySelector('.status-select');
        }
        if (!statusSelect) {
            statusSelect = document.querySelector(`.status-select[data-order-id="${orderId}"]`);
        }

        if (statusSelect?.value) {
            updateOrderStatus(orderId, statusSelect.value);
        } else {
            showNotification('Не удалось найти выбранный статус', 'error');
        }
        return;
    }

    if (event.target.closest('.btn-contact-client')) {
        const contactBtn = event.target.closest('.btn-contact-client');
        openContactClientModal({
            orderId: contactBtn.dataset.orderId,
            name: contactBtn.dataset.clientName || 'Клиент',
            email: contactBtn.dataset.clientEmail || '',
            phone: contactBtn.dataset.clientPhone || '',
        });
    }
}

async function loadAllOrders() {
    const ordersList = document.getElementById('adminOrdersList');

    if (!ordersList) return;

    let orders = [];

    try {
        const response = await window.api.get('/admin/orders');
        orders = response.orders || [];
    } catch (error) {
        console.error('Failed to load admin orders', error);
        ordersList.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-exclamation-circle"></i>
                <h3>Не удалось загрузить заказы</h3>
                <p>${escapeAdminHtml(error.message || 'Попробуйте обновить страницу')}</p>
            </div>
        `;
        return;
    }

    adminOrdersCache = orders;
    renderOrdersFilterChips();
    renderOrdersPanel();
}

async function updateOrderStatus(orderId, newStatus) {
    if (!orderId || !newStatus) {
        showNotification('Ошибка: не указан ID заказа или статус', 'error');
        return;
    }

    try {
        const response = await window.api.patch(`/orders/${orderId}/status`, {
            status: newStatus,
            comment: getStatusUpdateComment(adminPanelRole),
        });
        const msg = response.message || 'Статус заказа обновлен';
        showNotification(msg, 'success');
        loadAllOrders();
        if (adminPanelRole === 'admin' && typeof loadStatistics === 'function') {
            loadStatistics();
        }
    } catch (error) {
        console.error('Failed to update order status', error);
        showNotification(error.message || 'Не удалось обновить статус заказа', 'error');
    }
}

function openContactClientModal({ orderId, name, email, phone }) {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.style.display = 'block';
    modal.innerHTML = `
        <div class="modal-content" style="max-width: 520px;">
            <span class="close">&times;</span>
            <h2 style="margin-bottom: 10px;">
                <i class="fas fa-headset"></i> Связаться с клиентом
            </h2>
            <p style="margin-bottom: 20px; color: #42545f;">
                Заказ #${orderId}
            </p>
            <div style="display: flex; flex-direction: column; gap: 15px;">
                <div style="padding: 14px; border-radius: 10px; background: rgba(255, 247, 238, 0.92); border: 1px solid rgba(31, 58, 74, 0.08);">
                    <div style="font-size: 13px; color: #42545f;">Клиент</div>
                    <div style="font-weight: 600; font-size: 16px;">${name}</div>
                </div>
                <div style="padding: 14px; border-radius: 10px; background: #e8f5e9;">
                    <div style="font-size: 13px; color: #388e3c;">Телефон</div>
                    ${phone ? `
                        <div style="display:flex; justify-content: space-between; align-items: center; margin-top:6px;">
                            <strong>${phone}</strong>
                            <a href="tel:${phone}" class="btn btn-primary" style="padding:8px 14px;">
                                <i class="fas fa-phone"></i> Позвонить
                            </a>
                        </div>
                    ` : '<div>Клиент не указал телефон</div>'}
                </div>
                <div style="padding: 14px; border-radius: 10px; background: #e3f2fd;">
                    <div style="font-size: 13px; color: #1976d2;">Email</div>
                    ${email ? `
                        <div style="display:flex; justify-content: space-between; align-items: center; margin-top:6px; flex-wrap:wrap; gap:10px;">
                            <strong>${email}</strong>
                            <a href="mailto:${email}?subject=По заказу%20%23${orderId}" class="btn btn-outline" style="padding:8px 14px;">
                                <i class="fas fa-envelope"></i> Написать письмо
                            </a>
                        </div>
                    ` : '<div>Клиент не указал email</div>'}
                </div>
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
    document.body.style.overflow = 'hidden';
    
    function closeModal() {
        modal.remove();
        document.body.style.overflow = 'auto';
    }
    
    modal.querySelector('.close').addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal();
    });
}

function initializeUsersTab(loadImmediately = true) {
    console.log('Initializing users tab...');
    
    const userSearch = document.getElementById('userSearch');
    if (userSearch && !userSearch.dataset.bound) {
        userSearch.dataset.bound = '1';
        userSearch.addEventListener('input', filterUsers);
    }

    const usersList = document.getElementById('usersList');
    if (usersList && !usersList.dataset.clickBound) {
        usersList.dataset.clickBound = '1';
        usersList.addEventListener('click', (event) => {
            const pageBtn = event.target.closest('[data-clients-page]');
            if (pageBtn) {
                event.preventDefault();
                const action = pageBtn.getAttribute('data-clients-page');
                if (action === 'prev') {
                    goToClientsPage(adminClientsPage - 1);
                } else if (action === 'next') {
                    goToClientsPage(adminClientsPage + 1);
                } else {
                    const page = parseInt(action, 10);
                    if (!Number.isNaN(page)) {
                        goToClientsPage(page);
                    }
                }
                return;
            }

            const card = event.target.closest('.admin-client-card');
            if (!card) {
                return;
            }
            const email = card.getAttribute('data-email');
            if (email) {
                viewClientCabinet(email);
            }
        });
        usersList.addEventListener('keydown', (event) => {
            if (event.key !== 'Enter' && event.key !== ' ') {
                return;
            }
            const card = event.target.closest('.admin-client-card');
            if (!card) {
                return;
            }
            event.preventDefault();
            const email = card.getAttribute('data-email');
            if (email) {
                viewClientCabinet(email);
            }
        });
    }

    if (loadImmediately) {
        return loadAllUsers();
    }
}

function escapeAdminHtml(text) {
    return String(text ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function getClientInitials(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) {
        return '?';
    }
    if (parts.length === 1) {
        return parts[0].charAt(0).toUpperCase();
    }
    return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
}

function getClientSurname(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    return parts[0] || 'Клиент';
}

function renderAdminClientCard(client) {
    const email = escapeAdminHtml(client.email);
    const name = escapeAdminHtml(client.name);
    const phone = escapeAdminHtml(client.phone || 'Не указан');
    const ordersCount = client.ordersCount || 0;
    const hasOrders = ordersCount > 0;
    const addressBlock = client.lastAddress && client.lastAddress !== 'Адрес не указан'
        ? `
            <div class="admin-client-address">
                <i class="fas fa-map-marker-alt" aria-hidden="true"></i>
                <span>${escapeAdminHtml(client.lastAddress)}</span>
            </div>
        `
        : '';

    return `
        <article class="admin-client-card" data-email="${email}" tabindex="0" role="button" aria-label="Открыть карточку клиента ${name}">
            <div class="admin-client-card-top">
                <div class="admin-client-avatar" aria-hidden="true">${escapeAdminHtml(getClientInitials(client.name))}</div>
                <div class="admin-client-heading">
                    <h3 class="admin-client-name">${escapeAdminHtml(getClientSurname(client.name))}</h3>
                    <p class="admin-client-subtitle">${name}</p>
                </div>
                <div class="admin-client-orders-pill${hasOrders ? '' : ' is-empty'}">
                    <i class="fas fa-shopping-bag" aria-hidden="true"></i>
                    <span>${ordersCount}</span>
                    <small>заказов</small>
                </div>
            </div>
            <div class="admin-client-details">
                <div class="admin-client-detail">
                    <span class="admin-client-detail-label"><i class="fas fa-envelope"></i> Email</span>
                    <span class="admin-client-detail-value">${email}</span>
                </div>
                <div class="admin-client-detail">
                    <span class="admin-client-detail-label"><i class="fas fa-phone"></i> Телефон</span>
                    <span class="admin-client-detail-value">${phone}</span>
                </div>
                <div class="admin-client-detail admin-client-detail--accent">
                    <span class="admin-client-detail-label"><i class="fas fa-ruble-sign"></i> Потрачено</span>
                    <span class="admin-client-detail-value">${escapeAdminHtml(formatPrice(client.totalSpent || 0))}</span>
                </div>
                <div class="admin-client-detail">
                    <span class="admin-client-detail-label"><i class="fas fa-calendar"></i> Последний заказ</span>
                    <span class="admin-client-detail-value">${escapeAdminHtml(client.lastOrderDate)}</span>
                </div>
            </div>
            ${addressBlock}
            <div class="admin-client-card-action">
                <span>Открыть профиль</span>
                <i class="fas fa-arrow-right" aria-hidden="true"></i>
            </div>
        </article>
    `;
}

async function loadAllUsers() {
    const usersList = document.getElementById('usersList');
    
    if (!usersList) return;

    let clients = [];
    let orders = [];

    try {
        const [usersResponse, ordersResponse] = await Promise.all([
            window.api.get('/admin/users'),
            window.api.get('/admin/orders'),
        ]);
        clients = (usersResponse.users || []).filter(u => u.role !== 'admin' && u.role !== 'manager');
        orders = ordersResponse.orders || [];
    } catch (error) {
        console.error('Failed to load users tab', error);
        usersList.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-exclamation-circle"></i>
                <h3>Не удалось загрузить клиентов</h3>
                <p>${error.message || 'Попробуйте обновить страницу'}</p>
            </div>
        `;
        return;
    }
    
    if (clients.length === 0) {
        usersList.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-users"></i>
                <h3>Клиентов пока нет</h3>
                <p>Зарегистрированные клиенты будут отображаться здесь</p>
            </div>
        `;
        return;
    }
    
    // Get orders for each client
    const clientsWithOrders = clients.map(client => {
        const clientOrders = orders.filter(o => o.user && o.user.email === client.email);
        const totalSpent = clientOrders.reduce((sum, o) => sum + (o.total || 0), 0);
        const lastOrder = clientOrders.length > 0 ? 
            clientOrders.sort((a, b) => new Date(b.date) - new Date(a.date))[0] : null;
        const lastAddress = lastOrder && lastOrder.delivery ? 
            `${lastOrder.delivery.city || ''}, ${lastOrder.delivery.street || ''}`.trim() : 
            'Адрес не указан';
        
        return {
            ...client,
            ordersCount: clientOrders.length,
            totalSpent: totalSpent,
            lastOrderDate: lastOrder ? new Date(lastOrder.date).toLocaleDateString('ru-RU') : 'Нет заказов',
            lastAddress: lastAddress
        };
    });
    
    adminClientsCache = clientsWithOrders;
    adminClientsPage = 1;
    renderClientsPanel();
}

function getClientsSearchTerm() {
    const searchInput = document.getElementById('userSearch');
    return (searchInput?.value || '').toLowerCase().trim();
}

function getFilteredClients() {
    const searchTerm = getClientsSearchTerm();
    if (!searchTerm) {
        return adminClientsCache;
    }
    return adminClientsCache.filter((client) => {
        const haystack = [
            client.name,
            client.email,
            client.phone,
            client.lastAddress,
        ].join(' ').toLowerCase();
        return haystack.includes(searchTerm);
    });
}

function goToClientsPage(page) {
    const filtered = getFilteredClients();
    const totalPages = Math.max(1, Math.ceil(filtered.length / CLIENTS_PAGE_SIZE));
    adminClientsPage = Math.min(Math.max(1, page), totalPages);
    renderClientsPanel();
    const grid = document.querySelector('.admin-clients-grid');
    if (grid) {
        grid.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
}

function renderClientsPagination(totalItems, totalPages) {
    if (totalItems <= CLIENTS_PAGE_SIZE) {
        return '';
    }

    const start = (adminClientsPage - 1) * CLIENTS_PAGE_SIZE + 1;
    const end = Math.min(adminClientsPage * CLIENTS_PAGE_SIZE, totalItems);
    const pages = [];

    for (let page = 1; page <= totalPages; page += 1) {
        pages.push(`
            <button
                type="button"
                class="admin-page-num${page === adminClientsPage ? ' is-active' : ''}"
                data-clients-page="${page}"
                aria-label="Страница ${page}"
                ${page === adminClientsPage ? 'aria-current="page"' : ''}
            >${page}</button>
        `);
    }

    return `
        <nav class="admin-clients-pagination" aria-label="Страницы списка клиентов">
            <button
                type="button"
                class="admin-page-btn"
                data-clients-page="prev"
                ${adminClientsPage <= 1 ? 'disabled' : ''}
            >
                <i class="fas fa-chevron-left" aria-hidden="true"></i>
                Назад
            </button>
            <div class="admin-page-list">${pages.join('')}</div>
            <button
                type="button"
                class="admin-page-btn"
                data-clients-page="next"
                ${adminClientsPage >= totalPages ? 'disabled' : ''}
            >
                Вперёд
                <i class="fas fa-chevron-right" aria-hidden="true"></i>
            </button>
            <span class="admin-page-info">${start}–${end} из ${totalItems}</span>
        </nav>
    `;
}

function renderClientsPanel() {
    const usersList = document.getElementById('usersList');
    if (!usersList) {
        return;
    }

    const filtered = getFilteredClients();
    const searchTerm = getClientsSearchTerm();
    const totalPages = Math.max(1, Math.ceil(filtered.length / CLIENTS_PAGE_SIZE));

    if (adminClientsPage > totalPages) {
        adminClientsPage = totalPages;
    }
    if (adminClientsPage < 1) {
        adminClientsPage = 1;
    }

    const startIndex = (adminClientsPage - 1) * CLIENTS_PAGE_SIZE;
    const pageClients = filtered.slice(startIndex, startIndex + CLIENTS_PAGE_SIZE);

    if (filtered.length === 0) {
        usersList.className = 'users-list admin-clients-panel';
        usersList.innerHTML = searchTerm
            ? `
                <div class="empty-state">
                    <i class="fas fa-search"></i>
                    <h3>Ничего не найдено</h3>
                    <p>Попробуйте другой запрос</p>
                </div>
            `
            : `
                <div class="empty-state">
                    <i class="fas fa-users"></i>
                    <h3>Клиентов пока нет</h3>
                    <p>Зарегистрированные клиенты будут отображаться здесь</p>
                </div>
            `;
        return;
    }

    const withOrdersCount = adminClientsCache.filter((c) => c.ordersCount > 0).length;
    const searchNote = searchTerm
        ? `<p class="admin-clients-summary-note">Найдено: ${filtered.length} из ${adminClientsCache.length}</p>`
        : '';

    usersList.className = 'users-list admin-clients-panel';
    usersList.innerHTML = `
        <div class="admin-clients-summary">
            <div class="admin-clients-summary-item">
                <span class="admin-clients-summary-value">${adminClientsCache.length}</span>
                <span class="admin-clients-summary-label">всего клиентов</span>
            </div>
            <div class="admin-clients-summary-item">
                <span class="admin-clients-summary-value">${withOrdersCount}</span>
                <span class="admin-clients-summary-label">с заказами</span>
            </div>
        </div>
        ${searchNote}
        <div class="admin-clients-grid">
            ${pageClients.map((client) => renderAdminClientCard(client)).join('')}
        </div>
        ${renderClientsPagination(filtered.length, totalPages)}
    `;

    document.querySelectorAll('.btn-delete-user').forEach((btn) => {
        btn.addEventListener('click', function (e) {
            e.stopPropagation();
            const userEmail = this.getAttribute('data-email');
            deleteUser(userEmail);
        });
    });
}

// View client cabinet function
async function viewClientCabinet(clientEmail) {
    let client = null;
    let clientOrders = [];

    try {
        const [usersResponse, ordersResponse] = await Promise.all([
            window.api.get('/admin/users'),
            window.api.get('/admin/orders'),
        ]);
        client = (usersResponse.users || []).find(u => u.email === clientEmail);
        clientOrders = (ordersResponse.orders || []).filter(o => o.user && o.user.email === clientEmail);
    } catch (error) {
        console.error('Failed to open client cabinet', error);
    }
    
    if (!client) {
        showNotification('Клиент не найден', 'error');
        return;
    }
    
    // Create modal with client cabinet view
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.style.display = 'block';
    modal.innerHTML = `
        <div class="modal-content" style="max-width: 900px; max-height: 90vh; overflow-y: auto;">
            <span class="close">&times;</span>
            <h2 style="margin-bottom: 20px; color: #173243;">
                <i class="fas fa-user"></i> Личный кабинет клиента
            </h2>
            
            <!-- Client Info -->
            <div style="background: rgba(255, 247, 238, 0.92); padding: 20px; border-radius: 12px; margin-bottom: 25px; border: 1px solid rgba(31, 58, 74, 0.08);">
                <h3 style="margin: 0 0 15px 0; color: #173243; font-size: 20px;">${client.name}</h3>
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 15px;">
                    <div>
                        <div style="color: #42545f; font-size: 13px; margin-bottom: 5px;"><i class="fas fa-envelope"></i> Email:</div>
                        <div style="color: #173243; font-weight: 600;">${client.email}</div>
                    </div>
                    <div>
                        <div style="color: #42545f; font-size: 13px; margin-bottom: 5px;"><i class="fas fa-phone"></i> Телефон:</div>
                        <div style="color: #173243; font-weight: 600;">${client.phone || 'Не указан'}</div>
                    </div>
                </div>
            </div>
            
            <!-- Client Orders -->
            <div>
                <h3 style="margin-bottom: 20px; color: #173243; font-size: 18px;">
                    <i class="fas fa-shopping-bag"></i> Заказы клиента (${clientOrders.length})
                </h3>
                ${clientOrders.length === 0 ? `
                    <div style="text-align: center; padding: 40px; color: #42545f;">
                        <i class="fas fa-shopping-bag" style="font-size: 48px; margin-bottom: 15px; opacity: 0.3;"></i>
                        <p>У клиента пока нет заказов</p>
                    </div>
                ` : `
                    <div style="display: flex; flex-direction: column; gap: 15px;">
                        ${clientOrders.map(order => `
                            <div class="order-card status-${order.status}" style="border: 1px solid rgba(31, 58, 74, 0.1); border-radius: 12px; padding: 20px; background: rgba(255, 251, 246, 0.94);">
                                <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 15px;">
                                    <div>
                                        <h4 style="margin: 0 0 8px 0; color: #173243;">Заказ #${order.id}</h4>
                                        <div style="color: #42545f; font-size: 14px;">
                                            <i class="fas fa-calendar"></i> ${new Date(order.date).toLocaleDateString('ru-RU')}
                                        </div>
                                    </div>
                                    <div class="order-status status-${order.status}" style="padding: 6px 12px; border-radius: 20px; font-size: 12px; font-weight: 600;">
                                        ${getOrderStatusText(order.status)}
                                    </div>
                                </div>
                                <div style="margin-bottom: 15px;">
                                    ${order.items ? order.items.map(item => `
                                        <div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid rgba(31, 58, 74, 0.08);">
                                            <span>${item.name} (${item.params ? item.params.circulation : 0} шт.)</span>
                                            <span style="font-weight: 600;">${formatPrice(item.price * (item.quantity || 1))}</span>
                                        </div>
                                    `).join('') : ''}
                                    <div style="margin-top: 10px; padding-top: 10px; border-top: 2px solid rgba(31, 58, 74, 0.08); text-align: right; font-size: 18px; font-weight: 700; color: #b4551d;">
                                        Итого: ${formatPrice(order.total)}
                                    </div>
                                </div>
                                ${order.delivery ? `
                                    <div style="padding: 12px; background: rgba(255, 242, 224, 0.95); border-radius: 8px; margin-bottom: 10px; font-size: 14px;">
                                        <strong><i class="fas fa-map-marker-alt"></i> Адрес доставки:</strong><br>
                                        ${order.delivery.city || ''}, ${order.delivery.street || ''} ${order.delivery.postcode ? `(${order.delivery.postcode})` : ''}
                                        ${order.delivery.method ? `<br><strong>Способ:</strong> ${order.delivery.method === 'russian_post' || order.delivery.method === 'courier' ? 'Почта России' : 'Самовывоз'}` : ''}
                                    </div>
                                ` : ''}
                                ${order.payment ? `
                                    <div style="padding: 12px; background: rgba(255, 247, 238, 0.92); border-radius: 8px; font-size: 14px;">
                                        <strong><i class="fas fa-credit-card"></i> Способ оплаты:</strong> ${getPaymentMethodText(order.payment.method)}
                                    </div>
                                ` : ''}
                            </div>
                        `).join('')}
                    </div>
                `}
            </div>
            
            <div style="margin-top: 25px; padding-top: 20px; border-top: 2px solid rgba(31, 58, 74, 0.08); text-align: right;">
                <button class="btn btn-outline" id="closeClientCabinet">
                    Закрыть
                </button>
            </div>
        </div>
    `;

    document.body.appendChild(modal);
    document.body.style.overflow = 'hidden';

    // Close handlers
    const closeBtn = modal.querySelector('.close');
    const closeClientBtn = modal.querySelector('#closeClientCabinet');
    
    function closeModal() {
        modal.remove();
        document.body.style.overflow = 'auto';
    }

    closeBtn.addEventListener('click', closeModal);
    if (closeClientBtn) closeClientBtn.addEventListener('click', closeModal);
    
    modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal();
    });
}

// Make function global
window.viewClientCabinet = viewClientCabinet;

function filterUsers() {
    adminClientsPage = 1;
    renderClientsPanel();
}

function deleteUser(userEmail) {
    if (typeof showConfirmModal === 'function') {
        showConfirmModal(`Вы уверены, что хотите удалить пользователя ${userEmail}?`, 'Удаление пользователя').then(confirmed => {
            if (confirmed) {
                window.api.get('/admin/users').then(response => {
                    const user = (response.users || []).find(item => item.email === userEmail);
                    if (!user) {
                        throw new Error('Пользователь не найден');
                    }
                    return window.api.delete(`/admin/users/${user.id}`);
                }).then(() => {
                    showNotification('Пользователь удален', 'success');
                    loadAllUsers();
                    loadStatistics();
                    loadAllOrders();
                    loadAllCalculations();
                }).catch(error => {
                    console.error('Delete user failed', error);
                    showNotification(error.message || 'Не удалось удалить пользователя', 'error');
                });
            }
        });
    }
}

function initializeCalculationsTab() {
    console.log('Initializing calculations tab...');
    
    const calculationSearch = document.getElementById('calculationSearch');
    if (calculationSearch) {
        calculationSearch.addEventListener('input', filterCalculations);
    }
    
    loadAllCalculations();
}

async function loadAllCalculations() {
    const calculationsList = document.getElementById('adminCalculationsList');
    
    if (!calculationsList) return;

    let calculations = [];

    try {
        const response = await window.api.get('/admin/calculations');
        calculations = response.calculations || [];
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
    
    if (calculations.length === 0) {
        calculationsList.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-calculator"></i>
                <h3>Расчетов пока нет</h3>
                <p>Сохраненные расчеты будут отображаться здесь</p>
            </div>
        `;
        return;
    }
    
    calculationsList.innerHTML = calculations.map(calc => {
        const ownerName = calc.user?.name || 'Не указан';
        const ownerEmail = calc.user?.email || '—';
        return `
        <div class="calculation-item" data-name="${calc.name}">
            <div class="calc-info">
                <h4>${calc.name}</h4>
                <p>Тираж: ${calc.circulation} шт. | Бумага: ${calc.paperType} ${calc.paperWeight}г/м²</p>
                <p style="color:#42545f; font-size:13px;">
                    <i class="fas fa-user"></i> ${ownerName} (${ownerEmail})
                </p>
                <span class="calc-date">
                    <i class="fas fa-clock"></i>${calc.date}
                </span>
            </div>
            <div class="calc-price">${formatPrice(calc.price)}</div>
        </div>
        `;
    }).join('');
}

function filterCalculations() {
    const searchTerm = document.getElementById('calculationSearch').value.toLowerCase();
    const calcItems = document.querySelectorAll('.calculation-item');
    
    calcItems.forEach(item => {
        const calcName = item.getAttribute('data-name').toLowerCase();
        if (calcName.includes(searchTerm)) {
            item.style.display = 'flex';
        } else {
            item.style.display = 'none';
        }
    });
}

function initializeSettingsTab() {
    console.log('Initializing settings tab...');
    
    const exportBtn = document.getElementById('exportDataBtn');
    if (exportBtn) {
        exportBtn.addEventListener('click', exportData);
    }
    
    const clearBtn = document.getElementById('clearDataBtn');
    if (clearBtn) {
        clearBtn.addEventListener('click', clearData);
    }
    
    const logoutBtn = document.getElementById('adminLogoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', handleAdminLogout);
    }
}

async function exportData() {
    try {
        const [usersResponse, ordersResponse, calculationsResponse, statsResponse] = await Promise.all([
            window.api.get('/admin/users'),
            window.api.get('/admin/orders'),
            window.api.get('/admin/calculations'),
            window.api.get('/admin/statistics'),
        ]);

        const data = {
            exportedAt: new Date().toISOString(),
            users: usersResponse.users || [],
            orders: ordersResponse.orders || [],
            calculations: calculationsResponse.calculations || [],
            statistics: statsResponse.statistics || {},
        };

        const dataStr = JSON.stringify(data, null, 2);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(dataBlob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'printhub_data_' + new Date().toISOString().split('T')[0] + '.json';
        link.click();

        showNotification('Данные экспортированы', 'success');
    } catch (error) {
        console.error('Export failed', error);
        showNotification(error.message || 'Не удалось экспортировать данные', 'error');
    }
}

function clearData() {
    showNotification('Очистка данных из интерфейса отключена. Для сброса демо используйте php artisan migrate:fresh --seed.', 'warning');
}

function handleAdminLogout() {
    if (typeof showConfirmModal === 'function') {
        showConfirmModal('Выйти из панели администратора?', 'Выход').then(async confirmed => {
            if (confirmed) {
                if (typeof handleLogout === 'function') {
                    await handleLogout();
                    return;
                }

                if (typeof clearStoredCurrentUser === 'function') {
                    clearStoredCurrentUser();
                } else {
                    localStorage.removeItem('currentUser');
                }

                window.location.replace('index.html?loggedOut=1');
            }
        });
    }
}

function pushUserNotification(userId, message, type = 'info') {
    if (!userId) return;

    const notifications = JSON.parse(localStorage.getItem('userNotifications')) || {};
    const userNotifications = notifications[userId] || [];

    userNotifications.push({
        id: Date.now(),
        message,
        type,
        read: false,
        date: new Date().toISOString()
    });

    notifications[userId] = userNotifications;
    localStorage.setItem('userNotifications', JSON.stringify(notifications));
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

function formatPrice(price) {
    return new Intl.NumberFormat('ru-RU').format(price) + '\u00a0₽';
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
