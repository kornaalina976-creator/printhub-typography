// Main application functionality
document.addEventListener('DOMContentLoaded', function () {
    console.log('Инициализация главного скрипта...');

    // Mobile menu toggle
    const mobileMenuBtn = document.querySelector('.mobile-menu-btn');
    const nav = document.querySelector('nav');

    if (mobileMenuBtn && nav) {
        mobileMenuBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            nav.classList.toggle('active');
            document.body.classList.toggle('mobile-nav-open', nav.classList.contains('active'));
        });

        document.addEventListener('click', function (e) {
            if (!nav.classList.contains('active')) {
                return;
            }
            if (!nav.contains(e.target) && !mobileMenuBtn.contains(e.target)) {
                nav.classList.remove('active');
                document.body.classList.remove('mobile-nav-open');
            }
        });

        window.addEventListener('resize', function () {
            if (window.innerWidth > 768) {
                nav.classList.remove('active');
                document.body.classList.remove('mobile-nav-open');
            }
        });
    }

    // Close mobile menu when clicking on links
    document.querySelectorAll('nav a').forEach(link => {
        link.addEventListener('click', function (e) {
            if (nav) {
                nav.classList.remove('active');
                document.body.classList.remove('mobile-nav-open');
            }
            
            // Check authentication for personal cabinet and cart
            const href = this.getAttribute('href');
            if (href && (href.includes('personal.html') || href.includes('cart.html'))) {
                const user = JSON.parse(localStorage.getItem('currentUser'));
                if (!user) {
                    e.preventDefault();
                    const loginModal = document.getElementById('loginModal');
                    if (loginModal) {
                        loginModal.style.display = 'block';
                    }
                }
            }
        });
    });

    // Check authentication for cart icon
    const cartIcons = document.querySelectorAll('.cart-icon');
    cartIcons.forEach(icon => {
        icon.addEventListener('click', function (e) {
            const user = getCurrentUserSafe();
            if (!user) {
                e.preventDefault();
                openAuthModal('loginModal');
            }
        });
    });

    document.addEventListener('click', function (e) {
        const loginTrigger = e.target.closest('#loginBtn');
        if (loginTrigger) {
            e.preventDefault();
            openAuthModal('loginModal');
            return;
        }

        const registerTrigger = e.target.closest('#registerBtn');
        if (registerTrigger) {
            e.preventDefault();
            openAuthModal('registerModal');
            return;
        }

        const switchToRegister = e.target.closest('#switchToRegister');
        if (switchToRegister) {
            e.preventDefault();
            closeAuthModals();
            openAuthModal('registerModal');
            return;
        }

        const switchToLogin = e.target.closest('#switchToLogin');
        if (switchToLogin) {
            e.preventDefault();
            closeAuthModals();
            openAuthModal('loginModal');
        }
    });

    // Check authentication status and update UI
    updateAuthUI();

    // Cart functionality
    updateCartCount();

    // Notification system
    initializeNotifications();

    // Initialize all modules based on current page
    initializePageModules();

    console.log('Главный скрипт инициализирован');
});

// Update authentication UI
function updateAuthUI() {
    const user = getCurrentUserSafe();
    const authButtons = document.querySelector('.auth-buttons');
    const userMenu = document.getElementById('userMenu');

    if (user && userMenu && userMenu.innerHTML.trim()) {
        if (authButtons) {
            authButtons.style.display = 'none';
        }
        userMenu.style.display = 'flex';
        return;
    }

    if (authButtons) {
        authButtons.style.display = 'flex';
    }
    if (userMenu) {
        userMenu.style.display = 'none';
    }
}

function getCurrentUserSafe() {
    if (typeof getStoredCurrentUser === 'function') {
        return getStoredCurrentUser();
    }

    const raw = localStorage.getItem('currentUser');
    return raw ? JSON.parse(raw) : null;
}

const LEGACY_CART_KEY = 'cart';

function getCartOwnerEmail() {
    const user = getCurrentUserSafe();
    if (!user?.email) {
        return null;
    }
    return String(user.email).trim().toLowerCase();
}

function getCartStorageKey() {
    const email = getCartOwnerEmail();
    return email ? `cart:${email}` : null;
}

function getCartSelectionStorageKey() {
    const email = getCartOwnerEmail();
    return email ? `cartSelectedIds:${email}` : null;
}

function migrateLegacyCartForUser(userKey) {
    const legacy = localStorage.getItem(LEGACY_CART_KEY);
    if (!legacy) {
        return;
    }

    try {
        const legacyCart = JSON.parse(legacy);
        if (Array.isArray(legacyCart) && legacyCart.length > 0) {
            const existing = localStorage.getItem(userKey);
            let userCart = [];
            try {
                userCart = existing ? JSON.parse(existing) : [];
            } catch {
                userCart = [];
            }
            if (!Array.isArray(userCart) || userCart.length === 0) {
                localStorage.setItem(userKey, JSON.stringify(legacyCart));
            }
        }
    } catch {
        // ignore broken legacy payload
    }

    localStorage.removeItem(LEGACY_CART_KEY);
}

function compactCartItemForStorage(item) {
    if (!item || typeof item !== 'object') {
        return item;
    }

    const compact = {
        ...item,
        params: item.params ? { ...item.params } : item.params,
    };

    if (Array.isArray(compact.images)) {
        compact.images = compact.images.map((img) => {
            if (!img || typeof img !== 'object') {
                return img;
            }
            if (img.data) {
                return {
                    name: img.name || 'file',
                    type: img.type || 'image/png',
                    size: img.size || 0,
                    previewRef: true,
                };
            }
            return img;
        });
    }

    if (compact.designPreview) {
        compact.designPreview = {
            builderPath: compact.designPreview.builderPath || compact.designPreview.path || null,
            dualSided: Boolean(compact.designPreview.dualSided),
            mockupType: compact.designPreview.mockupType || 'flat',
        };
    }

    return compact;
}

function slimConstructorDesignStorage() {
    try {
        const raw = localStorage.getItem('ph_constructor_design');
        if (!raw) {
            return false;
        }

        const design = JSON.parse(raw);
        if (!design?.storagePath) {
            return false;
        }

        let changed = false;
        const slim = { ...design };

        if (slim.previewDataUrl) {
            slim.previewDataUrl = null;
            changed = true;
        }
        if (slim.previewBackDataUrl) {
            slim.previewBackDataUrl = null;
            changed = true;
        }

        if (changed) {
            localStorage.setItem('ph_constructor_design', JSON.stringify(slim));
        }

        return changed;
    } catch (error) {
        console.warn('Не удалось уменьшить ph_constructor_design', error);
        return false;
    }
}

function tryFreeLocalStorageForCart() {
    slimConstructorDesignStorage();

    try {
        localStorage.removeItem('calculatorUploadedImages');
    } catch (error) {
        console.warn('Не удалось очистить calculatorUploadedImages', error);
    }
}

function resolveCartItemPreviewSrc(item) {
    if (!item) {
        return null;
    }

    const builderPath = item.designPreview?.builderPath
        || item.params?.constructorDesign?.storagePath
        || null;

    try {
        const design = JSON.parse(localStorage.getItem('ph_constructor_design') || 'null');
        if (design?.previewDataUrl && item.hasConstructorDesign) {
            if (!builderPath || design.storagePath === builderPath) {
                return design.previewDataUrl;
            }
        }
        if (builderPath && design?.storagePath === builderPath && design.previewDataUrl) {
            return design.previewDataUrl;
        }
    } catch {
        // ignore broken design payload
    }

    if (item.designPreview?.frontDataUrl) {
        return item.designPreview.frontDataUrl;
    }

    if (builderPath) {
        const normalized = String(builderPath).replace(/^\/+/, '');
        if (normalized.startsWith('storage/')) {
            return `/${normalized}`;
        }
        return `/storage/${normalized}`;
    }

    if (Array.isArray(item.images) && item.images.length > 0 && item.images[0].data) {
        return item.images[0].data;
    }

    return null;
}

function readCartFromStorage() {
    const key = getCartStorageKey();
    if (!key) {
        return [];
    }

    migrateLegacyCartForUser(key);

    try {
        const cart = JSON.parse(localStorage.getItem(key) || '[]');
        return Array.isArray(cart) ? cart : [];
    } catch {
        return [];
    }
}

function writeCartToStorage(cart) {
    const key = getCartStorageKey();
    if (!key) {
        return false;
    }

    const payload = (Array.isArray(cart) ? cart : []).map(compactCartItemForStorage);

    try {
        localStorage.setItem(key, JSON.stringify(payload));
        return true;
    } catch (error) {
        console.warn('Первая попытка сохранить корзину не удалась', error);
    }

    tryFreeLocalStorageForCart();

    try {
        localStorage.setItem(key, JSON.stringify(payload));
        return true;
    } catch (error) {
        console.error('Не удалось сохранить корзину', error);
        return false;
    }
}

function appendToCartStorage(cartItem) {
    const key = getCartStorageKey();
    if (!key) {
        return { ok: false, reason: 'no_user' };
    }

    const item = compactCartItemForStorage({
        ...cartItem,
        id: cartItem?.id || Date.now(),
    });
    const cart = readCartFromStorage();
    cart.push(item);

    if (!writeCartToStorage(cart)) {
        return { ok: false, reason: 'save_failed' };
    }

    const selectionKey = getCartSelectionStorageKey();
    if (selectionKey) {
        try {
            let ids = [];
            try {
                ids = JSON.parse(localStorage.getItem(selectionKey) || '[]');
            } catch {
                ids = [];
            }
            if (!Array.isArray(ids)) {
                ids = [];
            }
            const id = String(item.id);
            if (!ids.includes(id)) {
                ids.push(id);
            }
            localStorage.setItem(selectionKey, JSON.stringify(ids));
            localStorage.setItem(`${selectionKey}:version`, '2');
        } catch (error) {
            console.warn('Не удалось отметить товар в корзине', error);
        }
    }

    return { ok: true, item };
}

function clearCartStorage() {
    const key = getCartStorageKey();
    const selectionKey = getCartSelectionStorageKey();
    if (key) {
        localStorage.removeItem(key);
    }
    if (selectionKey) {
        localStorage.removeItem(selectionKey);
    }
    localStorage.removeItem(LEGACY_CART_KEY);
    localStorage.removeItem('cartSelectedIds');
}

window.getCartOwnerEmail = getCartOwnerEmail;
window.getCartStorageKey = getCartStorageKey;
window.getCartSelectionStorageKey = getCartSelectionStorageKey;
window.readCartFromStorage = readCartFromStorage;
window.writeCartToStorage = writeCartToStorage;
window.appendToCartStorage = appendToCartStorage;
window.compactCartItemForStorage = compactCartItemForStorage;
window.slimConstructorDesignStorage = slimConstructorDesignStorage;
window.tryFreeLocalStorageForCart = tryFreeLocalStorageForCart;
window.resolveCartItemPreviewSrc = resolveCartItemPreviewSrc;
window.clearCartStorage = clearCartStorage;

function openAuthModal(modalId) {
    if (typeof window.openModal === 'function') {
        window.openModal(modalId);
        return;
    }

    const modal = document.getElementById(modalId);
    if (!modal) {
        return;
    }

    modal.style.display = 'block';
    document.body.style.overflow = 'hidden';
}

function closeAuthModals() {
    if (typeof window.closeAllModals === 'function') {
        window.closeAllModals();
        return;
    }

    document.querySelectorAll('.modal').forEach(modal => {
        modal.style.display = 'none';
    });
    document.body.style.overflow = 'auto';
}

// Update cart count
function updateCartCount() {
    const cart = readCartFromStorage();
    const totalItems = cart.reduce((sum, item) => sum + (item.quantity || 1), 0);

    const cartCountElements = document.querySelectorAll('.cart-count');
    cartCountElements.forEach(element => {
        element.textContent = totalItems;
        element.style.display = totalItems > 0 ? 'flex' : 'none';
    });
}

window.updateCartCount = updateCartCount;

window.addEventListener('auth-check-done', updateCartCount);

// Initialize notifications
function initializeNotifications() {
    // Notification system is already defined in the function below
}

// Notification system
function showNotification(message, type = 'info') {
    // Remove existing notifications
    const existingNotifications = document.querySelectorAll('.notification');
    existingNotifications.forEach(notification => {
        notification.remove();
    });

    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
        <div class="notification-content">
            <i class="fas fa-${getNotificationIcon(type)}"></i>
            <span>${message}</span>
        </div>
    `;

    document.body.appendChild(notification);

    // Add styles if not already added
    if (!document.querySelector('#notification-styles')) {
        const styles = document.createElement('style');
        styles.id = 'notification-styles';
        styles.textContent = `
            .notification {
                position: fixed;
                top: 20px;
                right: 20px;
                background: white;
                padding: 15px 20px;
                border-radius: 4px;
                box-shadow: 0 4px 12px rgba(0,0,0,0.15);
                z-index: 3000;
                animation: slideInRight 0.3s ease;
                border-left: 4px solid #d6672a;
                max-width: 350px;
            }
            .notification-success {
                border-left-color: #2ecc71;
            }
            .notification-warning {
                border-left-color: #f39c12;
            }
            .notification-error {
                border-left-color: #e74c3c;
            }
            .notification-content {
                display: flex;
                align-items: center;
                gap: 10px;
            }
            @keyframes slideInRight {
                from {
                    transform: translateX(100%);
                    opacity: 0;
                }
                to {
                    transform: translateX(0);
                    opacity: 1;
                }
            }
            @keyframes slideOutRight {
                from {
                    transform: translateX(0);
                    opacity: 1;
                }
                to {
                    transform: translateX(100%);
                    opacity: 0;
                }
            }
        `;
        document.head.appendChild(styles);
    }

    // Auto remove after 5 seconds
    setTimeout(() => {
        notification.style.animation = 'slideOutRight 0.3s ease';
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 300);
    }, 5000);
}

function getNotificationIcon(type) {
    switch (type) {
        case 'success': return 'check-circle';
        case 'warning': return 'exclamation-triangle';
        case 'error': return 'exclamation-circle';
        default: return 'info-circle';
    }
}

// Modal confirmation dialog (replaces confirm)
function showConfirmModal(message, title = 'Подтверждение') {
    return new Promise((resolve) => {
        const modal = document.createElement('div');
        modal.className = 'modal';
        modal.style.display = 'block';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 450px;">
                <span class="close">&times;</span>
                <h2 style="margin-bottom: 20px; color: #173243;">
                    <i class="fas fa-question-circle"></i> ${title}
                </h2>
                <p style="margin-bottom: 25px; font-size: 16px; line-height: 1.6; color: #30424d;">
                    ${message}
                </p>
                <div style="display: flex; gap: 10px; justify-content: flex-end;">
                    <button class="btn btn-outline" id="modalCancel">
                        Отмена
                    </button>
                    <button class="btn btn-primary" id="modalConfirm">
                        <i class="fas fa-check"></i> Подтвердить
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
        document.body.style.overflow = 'hidden';

        const closeModal = (result) => {
            modal.remove();
            document.body.style.overflow = 'auto';
            resolve(result);
        };

        modal.querySelector('.close').addEventListener('click', () => closeModal(false));
        modal.querySelector('#modalCancel').addEventListener('click', () => closeModal(false));
        modal.querySelector('#modalConfirm').addEventListener('click', () => closeModal(true));
        
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeModal(false);
        });
    });
}

// Modal alert dialog (replaces alert)
function showAlertModal(message, title = 'Уведомление', type = 'info') {
    return new Promise((resolve) => {
        const icons = {
            'info': 'fa-info-circle',
            'warning': 'fa-exclamation-triangle',
            'error': 'fa-exclamation-circle',
            'success': 'fa-check-circle'
        };
        const colors = {
            'info': '#1f3a4a',
            'warning': '#b06d15',
            'error': '#c94f3d',
            'success': '#2f7d5b'
        };

        const modal = document.createElement('div');
        modal.className = 'modal';
        modal.style.display = 'block';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 450px;">
                <span class="close">&times;</span>
                <h2 style="margin-bottom: 20px; color: ${colors[type] || colors.info};">
                    <i class="fas ${icons[type] || icons.info}"></i> ${title}
                </h2>
                <div style="margin-bottom: 25px; font-size: 16px; line-height: 1.6; color: #30424d;">
                    ${message}
                </div>
                <div style="display: flex; justify-content: flex-end;">
                    <button class="btn btn-primary" id="modalOk">
                        <i class="fas fa-check"></i> Понятно
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
        document.body.style.overflow = 'hidden';

        const closeModal = () => {
            modal.remove();
            document.body.style.overflow = 'auto';
            resolve();
        };

        modal.querySelector('.close').addEventListener('click', closeModal);
        modal.querySelector('#modalOk').addEventListener('click', closeModal);
        
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeModal();
        });
    });
}

// Make functions global
window.showConfirmModal = showConfirmModal;
window.showAlertModal = showAlertModal;

// Initialize page-specific modules
function initializePageModules() {
    const currentPage = window.location.pathname;

    console.log('Инициализация модулей для страницы:', currentPage);

    if (currentPage.includes('catalog.html') && typeof initCatalog === 'function') {
        initCatalog();
    }

    if (currentPage.includes('calculator.html') && typeof initCalculator === 'function') {
        initCalculator();
    }

    if (currentPage.includes('personal.html') && typeof initPersonal === 'function') {
        initPersonal();
    }

    if (currentPage.includes('cart.html') && typeof initCart === 'function') {
        initCart();
    }

    // Auth module should be initialized on all pages
    if (typeof initAuth === 'function') {
        initAuth();
    }
}

// Utility function to format prices
function formatPrice(price) {
    return new Intl.NumberFormat('ru-RU').format(price) + ' ₽';
}

// Utility function to get product icon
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

function getConstructorDesign() {
    try {
        const data = JSON.parse(localStorage.getItem('ph_constructor_design') || 'null');
        return data && (data.storagePath || data.productName) ? data : null;
    } catch {
        return null;
    }
}
