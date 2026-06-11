// Authentication functionality - COMPLETELY REWRITTEN
let authInitialized = false;

const MANAGER_ROLES = ['manager', 'admin'];
const STAFF_ROLES = ['manager', 'admin', 'printer'];

function isStaffRole(role) {
    return Boolean(role && STAFF_ROLES.includes(role));
}

const STAFF_DEMO_CREDENTIALS = {
    manager: {
        label: 'Менеджер',
        email: 'manager@printhub.ru',
        password: 'manager123',
    },
    printer: {
        label: 'Печатник',
        email: 'printer@printhub.ru',
        password: 'printer123',
    },
    admin: {
        label: 'Администратор',
        email: 'admin@printhub.ru',
        password: 'admin123',
    },
};
const CLIENT_STOREFRONT_PAGES = [
    'index.html',
    'catalog.html',
    'constructor.html',
    'calculator.html',
    'cart.html',
];
const SAVED_ACCOUNTS_KEY = 'printhub_saved_accounts';
const AUTH_RETURN_KEY = 'authReturnUrl';
const MAX_SAVED_ACCOUNTS = 3;
const PROTECTED_PAGE_HINTS = ['personal.html', 'admin.html'];

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
        console.log('=== AUTH INITIALIZATION STARTED ===');
        initializeAuth();
    });
} else {
    console.log('=== AUTH INITIALIZATION STARTED ===');
    initializeAuth();
}

function ensureAuthModals() {
    if (document.getElementById('loginModal') && document.getElementById('registerModal')) {
        return;
    }

    const wrapper = document.createElement('div');
    wrapper.id = 'authModalsRoot';
    wrapper.innerHTML = `
        <div class="modal" id="loginModal">
            <div class="modal-content">
                <span class="close">&times;</span>
                <h2>Вход в аккаунт</h2>
                <form id="loginForm">
                    <div class="form-group">
                        <label>Email</label>
                        <input type="email" id="loginEmail" required autocomplete="email">
                        <div class="error-message"></div>
                    </div>
                    <div class="form-group">
                        <label>Пароль</label>
                        <div class="password-input-wrapper">
                            <input type="password" id="loginPassword" required autocomplete="current-password">
                            <i class="fas fa-eye password-toggle" id="passwordToggle"></i>
                        </div>
                        <div class="error-message"></div>
                    </div>
                    <div class="form-options">
                        <label class="checkbox">
                            <input type="checkbox" id="rememberMe">
                            <span>Запомнить меня</span>
                        </label>
                    </div>
                    <button type="submit" class="btn btn-primary btn-full">Войти</button>
                </form>
                <div class="auth-switch">
                    <p>Нет аккаунта? <a href="#" id="switchToRegister">Зарегистрироваться</a></p>
                </div>
            </div>
        </div>
        <div class="modal" id="registerModal">
            <div class="modal-content">
                <span class="close">&times;</span>
                <h2>Регистрация</h2>
                <form id="registerForm">
                    <div class="form-group">
                        <label>Фамилия и имя</label>
                        <input type="text" id="registerName" required placeholder="Иванов Иван" autocomplete="name">
                        <div class="error-message"></div>
                    </div>
                    <div class="form-group">
                        <label>Email</label>
                        <input type="email" id="registerEmail" required autocomplete="email">
                        <div class="error-message"></div>
                    </div>
                    <div class="form-group">
                        <label>Телефон</label>
                        <input type="tel" id="registerPhone" required placeholder="+79991234567" autocomplete="tel">
                        <div class="error-message"></div>
                    </div>
                    <div class="form-group">
                        <label>Пароль</label>
                        <div class="password-input-wrapper">
                            <input type="password" id="registerPassword" required minlength="8" autocomplete="new-password">
                            <i class="fas fa-eye password-toggle" data-target="registerPassword"></i>
                        </div>
                        <div class="error-message"></div>
                    </div>
                    <div class="form-group">
                        <label>Подтверждение пароля</label>
                        <div class="password-input-wrapper">
                            <input type="password" id="registerConfirm" required minlength="8" autocomplete="new-password">
                            <i class="fas fa-eye password-toggle" data-target="registerConfirm"></i>
                        </div>
                        <div class="error-message"></div>
                    </div>
                    <button type="submit" class="btn btn-primary btn-full">Зарегистрироваться</button>
                </form>
                <div class="auth-switch">
                    <p>Уже есть аккаунт? <a href="#" id="switchToLogin">Войти</a></p>
                </div>
            </div>
        </div>
    `.trim();

    document.body.appendChild(wrapper);
}

function initializeAuth() {
    if (authInitialized) {
        return;
    }

    authInitialized = true;
    console.log('Initializing authentication system...');

    initDemoUser();
    ensureAuthModals();

    // Setup modal functionality
    setupModals();

    // Setup form handlers
    setupForms();

    migrateLegacySavedCredentials();

    rehydrateCurrentUser();
    setupProtectedLinkInterceptor();
    handleAuthQueryOnLoad();

    // Check current auth status
    checkAuthStatus();

    console.log('Authentication system initialized');
}

function initDemoUser() {
    console.log('Demo users are provided by backend seeders');
}

function setupModals() {
    console.log('Setting up modals...');

    // Login button
    const loginBtn = document.getElementById('loginBtn');
    if (loginBtn) {
        loginBtn.addEventListener('click', function (e) {
            e.preventDefault();
            openModal('loginModal');
        });
    }

    // Register button
    const registerBtn = document.getElementById('registerBtn');
    if (registerBtn) {
        registerBtn.addEventListener('click', function (e) {
            e.preventDefault();
            openModal('registerModal');
        });
    }

    // Close buttons
    document.querySelectorAll('.close').forEach(closeBtn => {
        closeBtn.addEventListener('click', function () {
            closeAllModals();
        });
    });

    // Закрытие по клику на фон — только не для входа/регистрации (чтобы не терять ввод)
    window.addEventListener('click', function (e) {
        if (!e.target.classList.contains('modal')) {
            return;
        }
        const id = e.target.id;
        if (id === 'loginModal' || id === 'registerModal') {
            return;
        }
        closeAllModals();
    });

    // Switch between login/register
    const switchToRegister = document.getElementById('switchToRegister');
    if (switchToRegister) {
        switchToRegister.addEventListener('click', function (e) {
            e.preventDefault();
            switchModal('loginModal', 'registerModal');
        });
    }

    const switchToLogin = document.getElementById('switchToLogin');
    if (switchToLogin) {
        switchToLogin.addEventListener('click', function (e) {
            e.preventDefault();
            switchModal('registerModal', 'loginModal');
        });
    }

    document.addEventListener('click', function (e) {
        const loginTrigger = e.target.closest('#loginBtn');
        if (loginTrigger) {
            e.preventDefault();
            openModal('loginModal');
            return;
        }

        const registerTrigger = e.target.closest('#registerBtn');
        if (registerTrigger) {
            e.preventDefault();
            openModal('registerModal');
            return;
        }

        const switchRegisterTrigger = e.target.closest('#switchToRegister');
        if (switchRegisterTrigger) {
            e.preventDefault();
            switchModal('loginModal', 'registerModal');
            return;
        }

        const switchLoginTrigger = e.target.closest('#switchToLogin');
        if (switchLoginTrigger) {
            e.preventDefault();
            switchModal('registerModal', 'loginModal');
        }
    });
}

function setupForms() {
    console.log('Setting up forms...');

    // Login form
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', function (e) {
            e.preventDefault();
            handleLogin();
        });
    }

    // Register form - use event delegation for dynamic forms
    document.addEventListener('submit', function (e) {
        if (e.target && e.target.id === 'registerForm') {
            e.preventDefault();
            handleRegister();
        }
    });
    
    // Also set up for existing form
    const registerForm = document.getElementById('registerForm');
    if (registerForm) {
        registerForm.addEventListener('submit', function (e) {
            e.preventDefault();
            handleRegister();
        });
    }

    // Password toggle functionality
    setupPasswordToggles();
    
    // Load saved credentials
    loadSavedCredentials();
    
    // Add real-time password validation
    setupPasswordValidation();
}

function openModal(modalId) {
    console.log('Opening modal:', modalId);
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.style.display = 'block';
        document.body.style.overflow = 'hidden';
        clearAllErrors();
        
        // Load saved credentials and setup password toggle when opening login modal
        if (modalId === 'loginModal') {
            loadSavedCredentials();
            renderLoginModalSavedAccounts();
            setupPasswordToggles();
        } else if (modalId === 'registerModal') {
            // Setup password toggles for registration form
            setupPasswordToggles();
        }
    }
}

function closeAllModals() {
    console.log('Closing all modals');
    document.querySelectorAll('.modal').forEach(modal => {
        modal.style.display = 'none';
    });
    document.body.style.overflow = 'auto';
    clearAllErrors();
}

function switchModal(fromId, toId) {
    const fromModal = document.getElementById(fromId);
    const toModal = document.getElementById(toId);

    if (fromModal && toModal) {
        fromModal.style.display = 'none';
        toModal.style.display = 'block';
        clearAllErrors();
        
        // Setup password toggle when switching modals
        if (toId === 'loginModal') {
            loadSavedCredentials();
            setupPasswordToggles();
        } else if (toId === 'registerModal') {
            setupPasswordToggles();
        }
    }
}

async function handleLogin() {
    console.log('Handling login...');

    const email = document.getElementById('loginEmail');
    const password = document.getElementById('loginPassword');

    if (!email || !password) {
        console.error('Login form elements not found');
        return;
    }

    // Clear previous errors
    clearAllErrors();

    // Validate
    let isValid = true;

    const normalizedEmail = (email.value || '').trim().toLowerCase();
    email.value = normalizedEmail;

    if (!normalizedEmail) {
        showError(email, 'Введите email');
        isValid = false;
    } else if (!isValidEmail(normalizedEmail)) {
        showError(email, 'Введите корректный email');
        isValid = false;
    }

    if (!password.value) {
        showError(password, 'Введите пароль');
        isValid = false;
    } else {
        const passwordValidation = validatePassword(password.value);
        if (!passwordValidation.valid) {
            showError(password, passwordValidation.message);
            isValid = false;
        }
    }

    if (!isValid) return;

    // Show loading
    const submitBtn = document.querySelector('#loginForm button[type="submit"]');
    const originalText = submitBtn.textContent;
    submitBtn.textContent = 'Вход...';
        submitBtn.disabled = true;

    try {
        const response = await window.api.post('/auth/login', {
            email: normalizedEmail,
            password: password.value,
        });

        const user = response.user;
        persistCurrentUser(user);
        if (!upsertSavedAccount(user, password.value)) {
            showNotification('Сохранено максимум 3 аккаунта. Удалите один в меню, чтобы добавить новый.', 'warning');
        }

        const rememberMe = document.getElementById('rememberMe');
        if (rememberMe && rememberMe.checked) {
            localStorage.setItem('savedEmail', normalizedEmail);
            localStorage.setItem('savedPassword', password.value);
            localStorage.setItem('rememberMe', 'true');
        } else {
            localStorage.removeItem('savedEmail');
            localStorage.removeItem('savedPassword');
            localStorage.removeItem('rememberMe');
        }

        closeAllModals();
        updateUIAfterAuth(user);
        if (isAdminPanelPage() && typeof window.reloadAdminPanelData === 'function') {
            window.reloadAdminPanelData(user);
        }
        showNotification('Вы успешно вошли в систему!', 'success');
        await showStaffLoginReminderIfNeeded(user);
        navigateAfterAuth(user);
    } catch (error) {
        console.error('Login failed:', error);
        showError(email, error.message || 'Такого аккаунта не нашли. Зарегистрируйтесь');
        showError(password, error.message || 'Такого аккаунта не нашли. Зарегистрируйтесь');
    } finally {
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
    }
}

async function handleRegister() {
    console.log('Handling registration...');

    const name = document.getElementById('registerName');
    const email = document.getElementById('registerEmail');
    const phone = document.getElementById('registerPhone');
    const password = document.getElementById('registerPassword');
    const confirm = document.getElementById('registerConfirm');

    if (!name || !email || !phone || !password || !confirm) {
        console.error('Register form elements not found');
        return;
    }

    const normalizedName = normalizeFullName(name.value);
    const normalizedEmail = (email.value || '').trim().toLowerCase();
    const normalizedPhone = normalizePhone(phone.value);

    name.value = normalizedName;
    email.value = normalizedEmail;
    phone.value = normalizedPhone;

    // Clear previous errors
    clearAllErrors();

    // Validate
    let isValid = true;

    const nameError = getFullNameValidationError(normalizedName);
    if (nameError) {
        showError(name, nameError);
        isValid = false;
    }

    // Email validation
    if (!normalizedEmail) {
        showError(email, 'Введите email');
        isValid = false;
    } else if (!isValidEmail(normalizedEmail)) {
        showError(email, 'Введите корректный email');
        isValid = false;
    }

    // Phone validation
    if (!normalizedPhone) {
        showError(phone, 'Введите телефон');
        isValid = false;
    } else if (!isValidPhone(normalizedPhone)) {
        showError(phone, 'Введите номер в формате +7XXXXXXXXXX');
        isValid = false;
    }

    // Password validation
    if (!password.value) {
        showError(password, 'Введите пароль');
        isValid = false;
    } else {
        const passwordValidation = validatePassword(password.value);
        if (!passwordValidation.valid) {
            showError(password, passwordValidation.message);
            isValid = false;
        }
    }
    
    // Confirm password validation
    if (!confirm.value) {
        showError(confirm, 'Подтвердите пароль');
        isValid = false;
    } else if (password.value && confirm.value && password.value !== confirm.value) {
        showError(confirm, 'Пароли не совпадают');
        isValid = false;
    }

    // Confirm password
    if (!confirm.value) {
        showError(confirm, 'Подтвердите пароль');
        isValid = false;
    } else if (password.value !== confirm.value) {
        showError(confirm, 'Пароли не совпадают');
        isValid = false;
    }

    if (!isValid) return;

    // Show loading
    const submitBtn = document.querySelector('#registerForm button[type="submit"]');
    const originalText = submitBtn.textContent;
    submitBtn.textContent = 'Регистрация...';
    submitBtn.disabled = true;

    try {
        const response = await window.api.post('/auth/register', {
            name: normalizedName,
            email: normalizedEmail,
            phone: normalizedPhone,
            password: password.value,
        });

        if (!upsertSavedAccount(response.user, password.value)) {
            showNotification('Сохранено максимум 3 аккаунта. Удалите один в меню, чтобы добавить новый.', 'warning');
        }

        if (typeof showConfirmModal === 'function') {
            const shouldSavePassword = await showConfirmModal('Сохранить пароль для быстрого входа?', 'Сохранение пароля');
            if (shouldSavePassword) {
                localStorage.setItem('savedEmail', normalizedEmail);
                localStorage.setItem('savedPassword', password.value);
                localStorage.setItem('rememberMe', 'true');
            }
        }

        persistCurrentUser(response.user);
        closeAllModals();
        updateUIAfterAuth(response.user);
        showNotification('Регистрация прошла успешно! Добро пожаловать!', 'success');
        navigateAfterAuth(response.user);
    } catch (error) {
        console.error('Registration failed:', error);
        const fieldErrors = error?.payload?.errors || {};
        const hasFieldErrors = Object.keys(fieldErrors).length > 0;

        if (hasFieldErrors) {
            const errorMap = {
                name,
                email,
                phone,
                password,
            };

            Object.entries(fieldErrors).forEach(([field, messages]) => {
                const input = errorMap[field];
                if (!input) return;

                const text = Array.isArray(messages) ? messages[0] : messages;
                if (text) {
                    showError(input, text);
                }
            });

            if (fieldErrors.password && !fieldErrors.newPassword) {
                const passwordText = Array.isArray(fieldErrors.password)
                    ? fieldErrors.password[0]
                    : fieldErrors.password;
                if (passwordText) {
                    showError(confirm, passwordText);
                }
            }
        } else {
            showError(email, error.message || 'Не удалось зарегистрироваться');
        }
    } finally {
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
    }
}

function updateUIAfterAuth(user) {
    console.log('Updating UI after auth for user:', user.name);

    const authButtons = document.querySelector('.auth-buttons');
    const userMenu = document.getElementById('userMenu');
    const isStaff = isStaffRole(user?.role);

    if (authButtons) {
        authButtons.style.display = 'none';
    }

    if (userMenu) {
        userMenu.innerHTML = `
            <div class="header-account-bar">
                <button type="button" class="account-user-chip" id="accountUserChip" aria-label="Открыть меню аккаунта" aria-haspopup="dialog">
                    <span class="account-open-avatar"><i class="fas fa-user"></i></span>
                    <span class="account-open-name">${escapeAuthHtml(getUserLastName(user.name))}</span>
                </button>
                <button type="button" class="account-menu-btn" id="accountMenuBtn" aria-label="Меню аккаунта" aria-haspopup="dialog">
                    <i class="fas fa-bars" aria-hidden="true"></i>
                </button>
            </div>
        `;
        userMenu.style.display = 'flex';

        document.querySelectorAll('.header-actions > .mobile-menu-btn').forEach((btn) => {
            btn.classList.add('hidden-when-auth');
        });

        ensureAccountDrawerShell();
        populateAccountDrawer(user, isStaff);
        bindAccountHeaderEvents();
        closeAccountDrawer();
    }

    if (typeof window.syncAdminPanelUser === 'function' && isAdminPanelPage()) {
        window.syncAdminPanelUser(user);
    }

    if (isStaff) {
        document.body.dataset.staffRole = user.role;
    } else {
        delete document.body.dataset.staffRole;
    }

    // Update cart count
    if (typeof updateCartCount === 'function') {
        updateCartCount();
    }

    syncHeaderNavLinks(user);
    applyRoleRedirects(user);
}

function isAdminPanelPage() {
    if (document.body.classList.contains('admin-page')) {
        return true;
    }
    const page = window.location.pathname.split('/').pop() || 'index.html';
    return page === 'admin.html';
}

function getProfileHrefForUser(user) {
    if (isStaffRole(user?.role)) {
        return 'admin.html';
    }
    return 'personal.html';
}

function getStaffPanelLabel(user) {
    if (!isStaffRole(user?.role)) {
        return '';
    }
    if (user.role === 'admin') {
        return 'Панель администратора';
    }
    if (user.role === 'printer') {
        return 'Панель печатника';
    }
    return 'Панель менеджера';
}

function getStaffPanelSubtitle(user) {
    if (!isStaffRole(user?.role)) {
        return '';
    }
    if (user.role === 'admin') {
        return 'Статистика и клиенты';
    }
    if (user.role === 'printer') {
        return 'В работе и готовые';
    }
    return 'Заказы и клиенты';
}

function applyStaffPanelTitles(user) {
    if (!isStaffRole(user?.role)) {
        return;
    }

    const titleText = getStaffPanelLabel(user);
    const subtitleText = getStaffPanelSubtitle(user);
    const panelTitle = document.getElementById('panelTitle');
    const panelSubtitle = document.getElementById('panelSubtitle');
    const headerPanelLink = document.getElementById('headerPanelLink');
    const pageTitle = document.querySelector('title');

    if (panelTitle) {
        panelTitle.textContent = titleText;
    }
    if (panelSubtitle) {
        panelSubtitle.textContent = subtitleText;
    }
    if (headerPanelLink) {
        headerPanelLink.textContent = titleText;
    }
    if (pageTitle && getCurrentPageName() === 'admin.html') {
        pageTitle.textContent = `${titleText} - PrintHub`;
    }

    if (isAdminPanelPage() && typeof window.updateAdminSidebarProfile === 'function') {
        window.updateAdminSidebarProfile(user);
    }
}

function syncHeaderNavLinks(user) {
    const profileHref = getProfileHrefForUser(user);
    const isStaff = isStaffRole(user?.role);
    const navLabel = isStaff ? getStaffPanelLabel(user) : 'Личный кабинет';

    document.querySelectorAll('nav a[href*="personal.html"], nav a[href*="admin.html"], #headerPanelLink').forEach((link) => {
        const text = (link.textContent || '').toLowerCase();
        const isProfileLink = text.includes('кабинет')
            || text.includes('панель')
            || link.id === 'headerPanelLink'
            || link.classList.contains('nav-account-link');

        if (!isProfileLink) {
            return;
        }

        if (!user) {
            link.setAttribute('href', 'personal.html');
            if (text.includes('панель') || text.includes('кабинет')) {
                link.textContent = 'Личный кабинет';
            }
            return;
        }

        link.setAttribute('href', profileHref);
        link.textContent = navLabel;
    });

    if (isStaff) {
        applyStaffPanelTitles(user);
    }
}

function getCurrentPageReturnPath() {
    const path = window.location.pathname.split('/').pop() || 'index.html';
    return `${path}${window.location.hash || ''}`;
}

function setAuthReturnUrl(path) {
    if (!path) {
        return;
    }
    try {
        sessionStorage.setItem(AUTH_RETURN_KEY, path);
    } catch (error) {
        console.error('Не удалось сохранить return URL', error);
    }
}

function peekAuthReturnUrl() {
    try {
        return sessionStorage.getItem(AUTH_RETURN_KEY) || '';
    } catch {
        return '';
    }
}

function consumeAuthReturnUrl() {
    const value = peekAuthReturnUrl();
    try {
        sessionStorage.removeItem(AUTH_RETURN_KEY);
    } catch (error) {
        console.error('Не удалось очистить return URL', error);
    }
    return value;
}

function resolvePostLoginRedirect(user) {
    const returnUrl = consumeAuthReturnUrl()
        || new URL(window.location.href).searchParams.get('return')
        || '';

    const normalized = (returnUrl || '').replace(/^\//, '');

    if (isStaffRole(user.role)) {
        if (!returnUrl || isClientStorefrontPath(normalized) || normalized.includes('personal.html')) {
            return 'admin.html';
        }
        return normalized;
    }

    if (!returnUrl || returnUrl.includes('index.html')) {
        return '';
    }

    if (normalized.includes('admin.html')) {
        return 'personal.html';
    }

    return normalized;
}

function navigateAfterAuth(user) {
    const target = resolvePostLoginRedirect(user);
    if (!target) {
        applyRoleRedirects(user);
        return;
    }

    const current = getCurrentPageReturnPath();
    if (target !== current) {
        window.location.href = new URL(target, window.location.href).href;
        return;
    }

    applyRoleRedirects(user);
}

function buildLoginRedirectUrl(returnPath) {
    const returnValue = returnPath || getCurrentPageReturnPath();
    return `index.html?auth=login&return=${encodeURIComponent(returnValue)}`;
}

function redirectToLogin(returnPath) {
    setAuthReturnUrl(returnPath || getCurrentPageReturnPath());
    window.location.replace(buildLoginRedirectUrl(returnPath || getCurrentPageReturnPath()));
}

function promptLoginForReturn(returnPath) {
    const path = returnPath || getCurrentPageReturnPath();
    setAuthReturnUrl(path);

    if (document.getElementById('loginModal')) {
        openModal('loginModal');
        showNotification('Войдите, чтобы продолжить', 'info');
        return;
    }

    redirectToLogin(path);
}

function isProtectedAuthHref(href) {
    if (!href) {
        return false;
    }
    const value = href.trim().toLowerCase();
    if (value.startsWith('http') || value.startsWith('mailto:') || value.startsWith('tel:')) {
        return false;
    }
    return PROTECTED_PAGE_HINTS.some((hint) => value.includes(hint));
}

function setupProtectedLinkInterceptor() {
    document.addEventListener('click', (event) => {
        if (event.target.closest('.modal .close, .account-drawer-close, #accountDrawerBackdrop')) {
            return;
        }

        const link = event.target.closest('a[href]');
        if (!link || link.target === '_blank' || event.defaultPrevented) {
            return;
        }

        const href = link.getAttribute('href') || '';
        if (!isProtectedAuthHref(href)) {
            return;
        }

        if (getStoredCurrentUser()) {
            return;
        }

        event.preventDefault();
        event.stopPropagation();

        const returnPath = href.includes('#') ? href.replace(/^\//, '') : (href.split('/').pop() || 'personal.html');

        if (!window.__authCheckDone) {
            waitForAuthCheck().then(() => {
                if (getStoredCurrentUser()) {
                    window.location.href = getProfileHrefForUser(getStoredCurrentUser())
                        + (href.includes('#') ? href.slice(href.indexOf('#')) : '');
                    return;
                }
                promptLoginForReturn(returnPath);
            });
            return;
        }

        promptLoginForReturn(returnPath);
    });
}

function handleAuthQueryOnLoad() {
    const url = new URL(window.location.href);
    const returnParam = url.searchParams.get('return');

    if (returnParam) {
        setAuthReturnUrl(returnParam);
    }

    const storedUser = getStoredCurrentUser();
    if (storedUser && returnParam) {
        url.searchParams.delete('auth');
        url.searchParams.delete('return');
        window.history.replaceState({}, document.title, `${url.pathname}${url.search}${url.hash}`);
        window.location.replace(resolvePostLoginRedirect(storedUser));
        return;
    }

    if (url.searchParams.get('auth') === 'login' && !storedUser) {
        url.searchParams.delete('auth');
        const cleanUrl = `${url.pathname}${url.search}${url.hash}`;
        window.history.replaceState({}, document.title, cleanUrl);
        setTimeout(() => openModal('loginModal'), 0);
    }
}

function waitForAuthCheck(timeoutMs = 8000) {
    if (window.__authCheckDone) {
        return Promise.resolve();
    }

    return new Promise((resolve) => {
        let settled = false;
        const finish = () => {
            if (settled) {
                return;
            }
            settled = true;
            resolve();
        };

        window.addEventListener('auth-check-done', finish, { once: true });
        setTimeout(finish, timeoutMs);
    });
}

function escapeAuthHtml(text) {
    return String(text || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function getUserLastName(fullName) {
    const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) {
        return 'Профиль';
    }
    // ФИО: Фамилия Имя Отчество — фамилия всегда первое слово
    return parts[0];
}

function trimSavedAccounts(accounts) {
    return [...accounts]
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
        .slice(0, MAX_SAVED_ACCOUNTS);
}

function getSavedAccounts() {
    try {
        const raw = localStorage.getItem(SAVED_ACCOUNTS_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(parsed)) {
            return [];
        }
        const trimmed = trimSavedAccounts(parsed);
        if (trimmed.length !== parsed.length) {
            saveSavedAccounts(trimmed);
        }
        return trimmed;
    } catch (error) {
        console.error('Не удалось прочитать сохранённые аккаунты', error);
        return [];
    }
}

function canAddNewSavedAccount(email) {
    const normalized = String(email || '').trim().toLowerCase();
    const accounts = getSavedAccounts();
    if (normalized && accounts.some((item) => item.email === normalized)) {
        return true;
    }
    return accounts.length < MAX_SAVED_ACCOUNTS;
}

function saveSavedAccounts(accounts) {
    try {
        localStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(accounts));
    } catch (error) {
        console.error('Не удалось сохранить аккаунты', error);
    }
}

function upsertSavedAccount(user, password) {
    if (!user?.email || !password) {
        return false;
    }

    const accounts = getSavedAccounts();
    const email = String(user.email).trim().toLowerCase();
    const index = accounts.findIndex((item) => item.email === email);

    if (index < 0 && accounts.length >= MAX_SAVED_ACCOUNTS) {
        return false;
    }

    const entry = {
        id: user.id ?? null,
        name: user.name || email,
        email,
        password,
        role: user.role || 'client',
        updatedAt: Date.now(),
    };

    if (index >= 0) {
        accounts[index] = { ...accounts[index], ...entry };
    } else {
        accounts.push(entry);
    }

    saveSavedAccounts(trimSavedAccounts(accounts));
    return true;
}

function removeSavedAccount(email) {
    const normalized = String(email || '').trim().toLowerCase();
    saveSavedAccounts(getSavedAccounts().filter((item) => item.email !== normalized));
}

function migrateLegacySavedCredentials() {
    const email = localStorage.getItem('savedEmail');
    const password = localStorage.getItem('savedPassword');
    if (!email || !password) {
        return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const accounts = getSavedAccounts();
    if (accounts.some((item) => item.email === normalizedEmail)) {
        return;
    }
    if (accounts.length >= MAX_SAVED_ACCOUNTS) {
        return;
    }

    const current = getStoredCurrentUser();
    accounts.push({
        id: current?.id ?? null,
        name: current?.name || normalizedEmail,
        email: normalizedEmail,
        password,
        role: current?.role || 'client',
        updatedAt: Date.now(),
    });
    saveSavedAccounts(trimSavedAccounts(accounts));
}

function ensureAccountDrawerShell() {
    if (document.getElementById('accountDrawer')) {
        return;
    }

    const drawer = document.createElement('div');
    drawer.id = 'accountDrawer';
    drawer.className = 'account-drawer';
    drawer.setAttribute('aria-hidden', 'true');
    drawer.innerHTML = `
        <div class="account-drawer-backdrop" id="accountDrawerBackdrop"></div>
        <aside class="account-drawer-panel" role="dialog" aria-label="Меню аккаунта">
            <div class="account-drawer-head">
                <div class="account-drawer-user">
                    <strong class="account-drawer-name"></strong>
                    <span class="account-drawer-email"></span>
                </div>
                <button type="button" class="account-drawer-close" id="accountDrawerClose" aria-label="Закрыть меню">&times;</button>
            </div>
            <div class="account-drawer-accounts" id="accountDrawerAccounts"></div>
            <nav class="account-drawer-nav" id="accountDrawerNav"></nav>
            <button type="button" class="btn btn-primary btn-full account-drawer-logout" id="accountDrawerLogout">
                <i class="fas fa-sign-out-alt"></i> Выйти
            </button>
        </aside>
    `;
    document.body.appendChild(drawer);

    drawer.querySelector('#accountDrawerBackdrop').addEventListener('click', closeAccountDrawer);
    drawer.querySelector('#accountDrawerClose').addEventListener('click', closeAccountDrawer);
    drawer.querySelector('#accountDrawerLogout').addEventListener('click', (e) => {
        e.preventDefault();
        closeAccountDrawer();
        showLogoutConfirmation();
    });

    drawer.querySelector('#accountDrawerNav').addEventListener('click', () => {
        closeAccountDrawer();
    });

    drawer.addEventListener('click', handleAccountDrawerClick);

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeAccountDrawer();
        }
    });
}

function ensureAccountDrawerAccountsSection(drawer) {
    if (!drawer || drawer.querySelector('#accountDrawerAccounts')) {
        return;
    }

    const nav = drawer.querySelector('#accountDrawerNav');
    const section = document.createElement('div');
    section.className = 'account-drawer-accounts';
    section.id = 'accountDrawerAccounts';

    if (nav) {
        nav.parentNode.insertBefore(section, nav);
    } else {
        drawer.querySelector('.account-drawer-panel')?.appendChild(section);
    }
}

function renderAccountAddButton() {
    if (!canAddNewSavedAccount('')) {
        return `
            <p class="account-drawer-accounts-hint account-drawer-accounts-limit">
                Можно сохранить до ${MAX_SAVED_ACCOUNTS} аккаунтов. Удалите один из списка, чтобы добавить новый.
            </p>
        `;
    }

    return `
        <button type="button" class="account-drawer-link account-add-btn" id="accountAddBtn">
            <i class="fas fa-plus"></i>
            <span>Добавить аккаунт</span>
        </button>
    `;
}

function renderSavedAccountsList(currentUser) {
    const accounts = getSavedAccounts();
    const currentEmail = String(currentUser?.email || '').trim().toLowerCase();
    const countLabel = `${accounts.length} из ${MAX_SAVED_ACCOUNTS}`;

    if (accounts.length === 0) {
        return `
            <p class="account-drawer-accounts-title">Мои аккаунты (${countLabel})</p>
            <p class="account-drawer-accounts-hint">Войдите в аккаунт — он сохранится здесь (до ${MAX_SAVED_ACCOUNTS} штук).</p>
            ${renderAccountAddButton()}
        `;
    }

    const items = accounts.map((account) => {
        const isActive = account.email === currentEmail;
        const surname = escapeAuthHtml(getUserLastName(account.name));
        const email = escapeAuthHtml(account.email);
        return `
            <div class="account-switch-row${isActive ? ' is-active' : ''}">
                <button
                    type="button"
                    class="account-switch-item"
                    data-email="${email}"
                    ${isActive ? 'aria-current="true"' : ''}
                >
                    <span class="account-switch-avatar"><i class="fas fa-user"></i></span>
                    <span class="account-switch-meta">
                        <strong>${surname}</strong>
                        <span>${email}</span>
                    </span>
                    ${isActive ? '<i class="fas fa-check account-switch-check" aria-hidden="true"></i>' : ''}
                </button>
                ${isActive ? '' : `
                    <button
                        type="button"
                        class="account-switch-remove"
                        data-remove-email="${email}"
                        aria-label="Удалить аккаунт из списка"
                    >&times;</button>
                `}
            </div>
        `;
    }).join('');

    return `
        <p class="account-drawer-accounts-title">Мои аккаунты (${countLabel})</p>
        <div class="account-switch-list">${items}</div>
        ${renderAccountAddButton()}
    `;
}

function renderLoginModalSavedAccounts() {
    const container = ensureLoginSavedAccountsContainer();
    if (!container) {
        return;
    }

    const accounts = getSavedAccounts();
    if (accounts.length === 0) {
        container.innerHTML = '';
        container.style.display = 'none';
        return;
    }

    container.style.display = 'block';
    container.innerHTML = `
        <p class="login-saved-accounts-title">Быстрый вход (${accounts.length} из ${MAX_SAVED_ACCOUNTS})</p>
        <div class="login-saved-accounts-list">
            ${accounts.map((account) => `
                <button type="button" class="login-saved-account-btn" data-email="${escapeAuthHtml(account.email)}">
                    <strong>${escapeAuthHtml(getUserLastName(account.name))}</strong>
                    <span>${escapeAuthHtml(account.email)}</span>
                </button>
            `).join('')}
        </div>
    `;

    container.querySelectorAll('.login-saved-account-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            const email = btn.getAttribute('data-email');
            const account = getSavedAccounts().find((item) => item.email === email);
            if (account) {
                switchToSavedAccount(account);
            }
        });
    });
}

function ensureLoginSavedAccountsContainer() {
    const modal = document.getElementById('loginModal');
    if (!modal) {
        return null;
    }

    let container = modal.querySelector('#loginSavedAccounts');
    if (!container) {
        container = document.createElement('div');
        container.id = 'loginSavedAccounts';
        container.className = 'login-saved-accounts';
        const form = modal.querySelector('#loginForm');
        if (form) {
            form.parentNode.insertBefore(container, form);
        } else {
            modal.querySelector('.modal-content')?.appendChild(container);
        }
    }

    return container;
}

async function switchToSavedAccount(account) {
    if (!account?.email || !account?.password) {
        showNotification('Для этого аккаунта нужно войти с паролем', 'warning');
        openModal('loginModal');
        return;
    }

    const current = getStoredCurrentUser();
    if (current && String(current.email).trim().toLowerCase() === account.email) {
        return;
    }

    closeAccountDrawer();

    try {
        const response = await window.api.post('/auth/login', {
            email: account.email,
            password: account.password,
        });

        persistCurrentUser(response.user);
        upsertSavedAccount(response.user, account.password);
        updateUIAfterAuth(response.user);
        if (isAdminPanelPage() && typeof window.reloadAdminPanelData === 'function') {
            window.reloadAdminPanelData(response.user);
        }
        closeAllModals();
        showNotification(`Вы вошли как ${getUserLastName(response.user.name)}`, 'success');
        await showStaffLoginReminderIfNeeded(response.user);
        navigateAfterAuth(response.user);
    } catch (error) {
        console.error('Account switch failed:', error);
        showNotification('Не удалось переключить аккаунт. Войдите с паролем.', 'error');
        openModal('loginModal');
        const emailInput = document.getElementById('loginEmail');
        if (emailInput) {
            emailInput.value = account.email;
        }
    }
}

function handleAccountDrawerClick(event) {
    const switchBtn = event.target.closest('.account-switch-item');
    if (switchBtn) {
        event.preventDefault();
        const email = switchBtn.getAttribute('data-email');
        const account = getSavedAccounts().find((item) => item.email === email);
        if (account) {
            switchToSavedAccount(account);
        }
        return;
    }

    const removeBtn = event.target.closest('.account-switch-remove');
    if (removeBtn) {
        event.preventDefault();
        const email = removeBtn.getAttribute('data-remove-email');
        removeSavedAccount(email);
        const current = getStoredCurrentUser();
        populateAccountDrawer(current, isStaffRole(current?.role));
        showNotification('Аккаунт удалён из списка', 'info');
        return;
    }

    if (event.target.closest('#accountAddBtn')) {
        event.preventDefault();
        if (!canAddNewSavedAccount('')) {
            showNotification(`Можно сохранить не больше ${MAX_SAVED_ACCOUNTS} аккаунтов. Удалите один из списка.`, 'warning');
            return;
        }
        closeAccountDrawer();
        openModal('loginModal');
    }
}

function getAccountNavLinks(isManager, user) {
    if (isManager) {
        return [
            { href: 'admin.html', icon: 'fa-user-shield', label: getStaffPanelLabel(user) },
        ];
    }

    return [
        { href: 'personal.html', icon: 'fa-user-circle', label: 'Личный кабинет' },
        { href: 'personal.html#orders', icon: 'fa-box', label: 'Мои заказы' },
        { href: 'cart.html', icon: 'fa-shopping-cart', label: 'Корзина' },
        { href: 'catalog.html', icon: 'fa-th-large', label: 'Каталог' },
        { href: 'calculator.html', icon: 'fa-calculator', label: 'Калькулятор' },
        { href: 'constructor.html', icon: 'fa-palette', label: 'Конструктор' },
        { href: 'personal.html#settings', icon: 'fa-cog', label: 'Настройки' },
    ];
}

function isAccountLinkActive(href) {
    const current = window.location.pathname.split('/').pop() || 'index.html';
    const [path, hash] = href.split('#');
    const currentHash = window.location.hash.replace('#', '');

    if (path && path !== current) {
        return false;
    }

    if (hash) {
        return currentHash === hash;
    }

    return !window.location.hash || currentHash === '';
}

function populateAccountDrawer(user, isManager) {
    const drawer = document.getElementById('accountDrawer');
    if (!drawer) {
        return;
    }

    ensureAccountDrawerAccountsSection(drawer);

    const nameEl = drawer.querySelector('.account-drawer-name');
    const emailEl = drawer.querySelector('.account-drawer-email');
    const navEl = drawer.querySelector('#accountDrawerNav');
    const accountsEl = drawer.querySelector('#accountDrawerAccounts');

    if (nameEl) {
        nameEl.textContent = user.name || 'Пользователь';
    }
    if (emailEl) {
        emailEl.textContent = user.email || '';
    }

    if (accountsEl) {
        accountsEl.innerHTML = renderSavedAccountsList(user);
    }

    if (navEl) {
        navEl.innerHTML = getAccountNavLinks(isManager, user).map((link) => `
            <a href="${link.href}" class="account-drawer-link${isAccountLinkActive(link.href) ? ' is-active' : ''}">
                <i class="fas ${link.icon}"></i>
                <span>${link.label}</span>
            </a>
        `).join('');
    }
}

function getScrollbarWidth() {
    return Math.max(0, window.innerWidth - document.documentElement.clientWidth);
}

function lockBodyForDrawer() {
    const scrollbarWidth = getScrollbarWidth();
    document.body.dataset.scrollbarPad = String(scrollbarWidth);
    if (scrollbarWidth > 0) {
        document.body.style.paddingRight = `${scrollbarWidth}px`;
    }
    document.body.classList.add('account-drawer-open');
}

function unlockBodyForDrawer() {
    document.body.classList.remove('account-drawer-open');
    document.body.style.paddingRight = '';
    delete document.body.dataset.scrollbarPad;
}

function bindAccountHeaderEvents() {
    const toggleDrawer = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const drawer = document.getElementById('accountDrawer');
        if (drawer?.classList.contains('is-open')) {
            closeAccountDrawer();
        } else {
            openAccountDrawer();
        }
    };

    const menuBtn = document.getElementById('accountMenuBtn');
    const userChip = document.getElementById('accountUserChip');

    if (menuBtn) {
        menuBtn.onclick = toggleDrawer;
    }

    if (userChip) {
        userChip.onclick = toggleDrawer;
    }
}

function openAccountDrawer() {
    const drawer = document.getElementById('accountDrawer');
    if (!drawer) {
        return;
    }

    const user = getStoredCurrentUser();
    if (user) {
        populateAccountDrawer(user, isStaffRole(user.role));
    }

    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    lockBodyForDrawer();

    const nav = document.querySelector('nav');
    if (nav) {
        nav.classList.remove('active');
    }
    document.body.classList.remove('mobile-nav-open');
}

function closeAccountDrawer() {
    const drawer = document.getElementById('accountDrawer');
    if (!drawer) {
        return;
    }

    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    unlockBodyForDrawer();
}

function getCurrentPageName() {
    const page = window.location.pathname.split('/').pop();
    return page || 'index.html';
}

function isClientStorefrontPath(path) {
    const value = (path || '').split('?')[0].split('#')[0];
    const page = value || getCurrentPageName();
    if (!page || page === '/') {
        return true;
    }
    return CLIENT_STOREFRONT_PAGES.includes(page);
}

function isClientStorefrontPage() {
    return isClientStorefrontPath(getCurrentPageName());
}

function applyRoleRedirects(user) {
    const isStaff = isStaffRole(user?.role);
    updateNavigationForManager(isStaff);

    const path = window.location.pathname;

    if (isStaff) {
        if (path.includes('personal.html') || isClientStorefrontPage()) {
            window.location.replace('admin.html');
        }
        return;
    }

    if (path.includes('admin.html')) {
        window.location.replace('personal.html');
    }
}

function updateStaffStorefrontVisibility(isManager) {
    const hideStorefront = isManager && isClientStorefrontPage();
    document.body.classList.toggle('user-role-staff', Boolean(isManager));

    document.querySelectorAll('.hero-actions').forEach((el) => {
        if (!el.dataset.originalDisplay) {
            el.dataset.originalDisplay = el.style.display || '';
        }
        el.style.display = hideStorefront ? 'none' : el.dataset.originalDisplay;
    });
}

function updateNavigationForManager(isManager) {
    const hideStorefrontNav = isManager && isClientStorefrontPage();
    const navItems = document.querySelectorAll('header nav li');
    navItems.forEach((item) => {
        if (!item) {
            return;
        }
        if (!item.dataset.originalDisplay) {
            item.dataset.originalDisplay = item.style.display || '';
        }
        item.style.display = hideStorefrontNav ? 'none' : item.dataset.originalDisplay;
    });

    const cartIcons = document.querySelectorAll('.cart-icon');
    cartIcons.forEach((icon) => {
        if (!icon.dataset.originalDisplay) {
            icon.dataset.originalDisplay = icon.style.display || '';
        }
        icon.style.display = isManager ? 'none' : icon.dataset.originalDisplay;
    });

    updateStaffStorefrontVisibility(isManager);
}

function showLogoutConfirmation() {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.style.display = 'block';
    modal.innerHTML = `
        <div class="modal-content" style="max-width: 400px;">
            <span class="close">&times;</span>
            <h2 style="margin-bottom: 20px;">
                <i class="fas fa-sign-out-alt"></i> Выход из системы
            </h2>
            <p style="margin-bottom: 25px; font-size: 16px;">
                Вы уверены, что хотите выйти?
            </p>
            <div style="display: flex; gap: 10px; justify-content: flex-end;">
                <button class="btn btn-outline" id="cancelLogout">
                    Отмена
                </button>
                <button class="btn btn-primary" id="confirmLogout">
                    <i class="fas fa-sign-out-alt"></i> Выйти
                </button>
            </div>
        </div>
    `;

    document.body.appendChild(modal);
    document.body.style.overflow = 'hidden';

    // Close handlers
    const closeBtn = modal.querySelector('.close');
    const cancelBtn = modal.querySelector('#cancelLogout');
    
    function closeModal() {
        modal.remove();
        document.body.style.overflow = 'auto';
    }

    closeBtn.addEventListener('click', closeModal);
    cancelBtn.addEventListener('click', closeModal);
    
    modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal();
    });

    // Confirm logout
    modal.querySelector('#confirmLogout').addEventListener('click', function() {
        handleLogout();
        closeModal();
    });
}

async function handleLogout() {
    console.log('Logging out...');
    const currentPath = window.location.pathname;
    const redirectTarget = ['personal.html', 'admin.html', 'cart.html'].some(page => currentPath.includes(page))
        ? 'index.html'
        : window.location.href;

    clearStoredCurrentUser();
    localStorage.removeItem('cart');
    if (typeof updateCartCount === 'function') {
        updateCartCount();
    }
    closeAllModals();
    resetGuestNavigationState();
    updateNavigationForManager(false);

    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 1500);

        await fetch('/api/auth/logout', {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
                'Accept': 'application/json',
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({}),
            signal: controller.signal,
        });

        clearTimeout(timeoutId);
    } catch (error) {
        console.error('Logout request failed', error);
    }

    if (redirectTarget.endsWith('index.html')) {
        window.location.replace('index.html?loggedOut=1');
        return;
    }

    window.location.replace('index.html?loggedOut=1');
}

async function checkAuthStatus() {
    const cachedUser = getStoredCurrentUser();

    try {
        const response = await window.api.get('/auth/me');
        if (response.user) {
            persistCurrentUser(response.user);
            const accounts = getSavedAccounts();
            const saved = accounts.find((item) => item.email === String(response.user.email).trim().toLowerCase());
            if (saved?.password) {
                upsertSavedAccount(response.user, saved.password);
            }
            updateUIAfterAuth(response.user);
            followPendingAuthRedirect(response.user);
            return;
        }

        clearStoredCurrentUser();
        resetGuestNavigationState();
    } catch (error) {
        const status = error?.status;
        if (status === 401 || status === 403) {
            clearStoredCurrentUser();
            resetGuestNavigationState();
        } else if (cachedUser) {
            updateUIAfterAuth(cachedUser);
        } else {
            resetGuestNavigationState();
        }
    } finally {
        window.__authCheckDone = true;
        window.dispatchEvent(new Event('auth-check-done'));
    }

    if (getStoredCurrentUser()) {
        refreshAuthHeader();
        return;
    }

    console.log('No user logged in');
    updateNavigationForManager(false);
    syncHeaderNavLinks(null);

    const url = new URL(window.location.href);
    if (url.searchParams.has('loggedOut')) {
        url.searchParams.delete('loggedOut');
        window.history.replaceState({}, document.title, `${url.pathname}${url.search}`);
        showNotification('Вы вышли из системы', 'info');
    }
}

// Utility functions
function showError(input, message) {
    if (!input) return;

    input.classList.add('error');
    
    // Try to find error message element - check parent and parent's parent
    let errorElement = input.parentNode.querySelector('.error-message');
    
    // If not found in direct parent, check parent's parent (for password-input-wrapper case)
    if (!errorElement && input.parentNode && input.parentNode.parentNode) {
        errorElement = input.parentNode.parentNode.querySelector('.error-message');
    }
    
    // If still not found, try to find in form-group
    if (!errorElement) {
        const formGroup = input.closest('.form-group');
        if (formGroup) {
            errorElement = formGroup.querySelector('.error-message');
        }
    }
    
    // If error element doesn't exist, create it
    if (!errorElement) {
        const formGroup = input.closest('.form-group') || input.parentNode;
        errorElement = document.createElement('div');
        errorElement.className = 'error-message';
        formGroup.appendChild(errorElement);
    }
    
    if (errorElement) {
        errorElement.textContent = message;
        errorElement.style.display = 'block';
    }
}

function clearError(input) {
    if (!input) return;

    input.classList.remove('error');
    const errorElement = input.parentNode.querySelector('.error-message');
    if (errorElement) {
        errorElement.style.display = 'none';
    }
}

function clearAllErrors() {
    document.querySelectorAll('input').forEach(input => {
        clearError(input);
    });
}

function isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

function normalizeFullName(value) {
    return (value || '')
        .trim()
        .replace(/\s+/g, ' ')
        .split(' ')
        .filter(Boolean)
        .map(part => part
            .split('-')
            .map(segment => segment ? segment.charAt(0).toUpperCase() + segment.slice(1).toLowerCase() : '')
            .join('-'))
        .join(' ');
}

function getFullNameValidationError(value) {
    const normalized = normalizeFullName(value);

    if (!normalized) {
        return 'Введите фамилию и имя';
    }

    if (!/^[A-ZА-ЯЁ][A-Za-zА-Яа-яЁё\s-]*$/u.test(normalized)) {
        return 'Используйте только буквы, каждое слово с заглавной буквы';
    }

    const parts = normalized.split(/\s+/).filter(Boolean);
    if (parts.length < 2) {
        return 'Укажите фамилию и имя (минимум два слова)';
    }

    return null;
}

function isValidFullName(value) {
    return getFullNameValidationError(value) === null;
}

function normalizePhone(value) {
    const digits = String(value || '').replace(/\D/g, '');
    if (!digits) return '';

    let normalized = digits;
    if (normalized.length === 10) {
        normalized = `7${normalized}`;
    } else if (normalized.length === 11 && normalized.startsWith('8')) {
        normalized = `7${normalized.slice(1)}`;
    }

    if (normalized.length !== 11 || !normalized.startsWith('7')) {
        return String(value || '').trim();
    }

    return `+${normalized}`;
}

function validatePassword(password) {
    if (!password) {
        return { valid: false, message: 'Введите пароль' };
    }
    
    if (password.length < 8) {
        return { valid: false, message: 'Пароль должен содержать не менее 8 символов' };
    }
    
    // Check if password contains only digits
    if (/^\d+$/.test(password)) {
        return { valid: false, message: 'Пароль не может состоять только из цифр' };
    }
    
    return { valid: true, message: '' };
}

function isValidPhone(phone) {
    return /^\+7\d{10}$/.test(normalizePhone(phone));
}

// Make function global
window.validatePassword = validatePassword;
window.isValidFullName = isValidFullName;
window.getFullNameValidationError = getFullNameValidationError;
window.normalizeFullName = normalizeFullName;
window.normalizePhone = normalizePhone;
window.isValidPhone = isValidPhone;

function buildStaffCredentialsReminderHtml(creds) {
    return `
        <p class="staff-credentials-intro">Демо-доступ для защиты проекта — сохраните данные:</p>
        <dl class="staff-credentials-box">
            <div class="staff-credentials-row">
                <dt>Роль</dt>
                <dd>${escapeAuthHtml(creds.label)}</dd>
            </div>
            <div class="staff-credentials-row">
                <dt>Почта</dt>
                <dd><code>${escapeAuthHtml(creds.email)}</code></dd>
            </div>
            <div class="staff-credentials-row">
                <dt>Пароль</dt>
                <dd><code>${escapeAuthHtml(creds.password)}</code></dd>
            </div>
        </dl>
        <p class="staff-credentials-note">Клиент для теста: <code>demo@example.com</code> / <code>demo1234</code></p>
    `;
}

async function showStaffLoginReminderIfNeeded(user) {
    if (!isStaffRole(user?.role)) {
        return;
    }

    const creds = STAFF_DEMO_CREDENTIALS[user.role];
    if (!creds) {
        return;
    }

    const html = buildStaffCredentialsReminderHtml(creds);
    const title = `Вход: ${creds.label}`;

    if (typeof window.showAlertModal === 'function') {
        await window.showAlertModal(html, title, 'info');
        return;
    }

    showNotification(`${creds.label}: ${creds.email} / ${creds.password}`, 'info');
}

function showNotification(message, type = 'info') {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
        <div class="notification-content">
            <i class="fas fa-${getNotificationIcon(type)}"></i>
            <span>${message}</span>
        </div>
    `;

    document.body.appendChild(notification);

    // Auto remove
    setTimeout(() => {
        notification.remove();
    }, 5000);
}

function getNotificationIcon(type) {
    const icons = {
        'success': 'check-circle',
        'warning': 'exclamation-triangle',
        'error': 'exclamation-circle',
        'info': 'info-circle'
    };
    return icons[type] || 'info-circle';
}

function resetGuestNavigationState() {
    closeAccountDrawer();

    const authButtons = document.querySelector('.auth-buttons');
    const userMenu = document.getElementById('userMenu');

    if (authButtons) {
        authButtons.style.display = 'flex';
    }

    if (userMenu) {
        userMenu.innerHTML = '';
        userMenu.style.display = 'none';
    }

    document.querySelectorAll('.header-actions > .mobile-menu-btn').forEach((btn) => {
        btn.classList.remove('hidden-when-auth');
    });

    if (typeof updateCartCount === 'function') {
        updateCartCount();
    }
}

// Password toggle functionality
// Load saved credentials
function loadSavedCredentials() {
    const savedEmail = localStorage.getItem('savedEmail');
    const savedPassword = localStorage.getItem('savedPassword');
    const rememberMe = localStorage.getItem('rememberMe');
    
    const emailInput = document.getElementById('loginEmail');
    const passwordInput = document.getElementById('loginPassword');
    const rememberMeCheckbox = document.getElementById('rememberMe');
    
    if (rememberMe === 'true' && savedEmail && savedPassword) {
        if (emailInput) emailInput.value = savedEmail;
        if (passwordInput) passwordInput.value = savedPassword;
        if (rememberMeCheckbox) rememberMeCheckbox.checked = true;
    }
}

const DEFAULT_PASSWORD_FIELDS = ['loginPassword', 'registerPassword', 'registerConfirm'];

function setupPasswordToggles(extraFieldIds = []) {
    const fieldIds = Array.from(new Set([...DEFAULT_PASSWORD_FIELDS, ...(extraFieldIds || [])]));

    fieldIds.forEach(id => {
        const input = document.getElementById(id);
        ensurePasswordToggle(input);
    });
}

function normalizePasswordToggleControl(toggle, inputId) {
    if (!toggle) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'password-toggle';
        button.dataset.target = inputId;
        button.setAttribute('aria-label', 'Показать пароль');
        const icon = document.createElement('i');
        icon.className = 'fas fa-eye';
        icon.setAttribute('aria-hidden', 'true');
        button.appendChild(icon);
        return button;
    }

    if (toggle.tagName === 'BUTTON') {
        toggle.type = 'button';
        toggle.classList.add('password-toggle');
        toggle.dataset.target = inputId;
        if (!toggle.getAttribute('aria-label')) {
            toggle.setAttribute('aria-label', 'Показать пароль');
        }
        let icon = toggle.querySelector('i');
        if (!icon) {
            icon = document.createElement('i');
            icon.className = 'fas fa-eye';
            icon.setAttribute('aria-hidden', 'true');
            toggle.textContent = '';
            toggle.appendChild(icon);
        }
        return toggle;
    }

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'password-toggle';
    button.dataset.target = inputId;
    button.setAttribute('aria-label', 'Показать пароль');

    const icon = document.createElement('i');
    icon.className = toggle.className.includes('fa-') ? toggle.className.replace(/\bpassword-toggle\b/g, '').trim() : 'fas fa-eye';
    if (!icon.classList.contains('fa-eye') && !icon.classList.contains('fa-eye-slash')) {
        icon.classList.add('fas', 'fa-eye');
    }
    icon.classList.remove('password-toggle');
    icon.setAttribute('aria-hidden', 'true');
    button.appendChild(icon);
    toggle.replaceWith(button);
    return button;
}

function getPasswordToggleIcon(toggle) {
    if (!toggle) {
        return null;
    }
    if (toggle.tagName === 'BUTTON') {
        return toggle.querySelector('i');
    }
    return toggle;
}

function ensurePasswordToggle(input) {
    if (!input) return;

    if (!input.id) {
        input.id = `password-field-${Date.now()}`;
    }

    let wrapper = input.closest('.password-input-wrapper');
    if (!wrapper) {
        wrapper = document.createElement('div');
        wrapper.className = 'password-input-wrapper';
        if (input.parentNode) {
            input.parentNode.insertBefore(wrapper, input);
        }
        wrapper.appendChild(input);
    }

    let toggle = wrapper.querySelector(`[data-target="${input.id}"].password-toggle`)
        || wrapper.querySelector('.password-toggle');
    toggle = normalizePasswordToggleControl(toggle, input.id);

    wrapper.querySelectorAll('.password-toggle').forEach((el) => {
        if (el !== toggle) {
            el.remove();
        }
    });

    if (!wrapper.contains(toggle)) {
        wrapper.appendChild(toggle);
    }

    const icon = getPasswordToggleIcon(toggle);
    if (icon) {
        icon.classList.remove('fa-eye-slash');
        icon.classList.add('fa-eye');
    }
    toggle.setAttribute('aria-label', 'Показать пароль');

    if (toggle.dataset.toggleInit === 'true') {
        return;
    }

    toggle.dataset.toggleInit = 'true';
    toggle.addEventListener('click', function (event) {
        event.preventDefault();
        togglePasswordVisibility(input, toggle);
    });
}

function togglePasswordVisibility(input, toggle) {
    if (!input || !toggle) return;

    const icon = getPasswordToggleIcon(toggle);
    const showText = input.getAttribute('type') === 'password';
    input.setAttribute('type', showText ? 'text' : 'password');

    if (!icon) {
        return;
    }

    if (showText) {
        icon.classList.remove('fa-eye');
        icon.classList.add('fa-eye-slash');
        toggle.setAttribute('aria-label', 'Скрыть пароль');
    } else {
        icon.classList.remove('fa-eye-slash');
        icon.classList.add('fa-eye');
        toggle.setAttribute('aria-label', 'Показать пароль');
    }
}

function setupPasswordValidation() {
    // Add real-time validation for password fields
    document.addEventListener('input', function(e) {
        if (e.target && (e.target.id === 'registerPassword' || e.target.id === 'newPassword' || e.target.id === 'resetNewPassword')) {
            const input = e.target;
            const value = input.value;
            
            // Clear previous error if validation passes
            if (value && typeof validatePassword === 'function') {
                const validation = validatePassword(value);
                if (validation.valid) {
                    clearError(input);
                } else {
                    showError(input, validation.message);
                }
            } else if (!value) {
                clearError(input);
            }
        }
    });
    
    // Also validate on blur
    document.addEventListener('blur', function(e) {
        if (e.target && (e.target.id === 'registerPassword' || e.target.id === 'newPassword' || e.target.id === 'resetNewPassword') && e.target.value) {
            const input = e.target;
            if (typeof validatePassword === 'function') {
                const validation = validatePassword(input.value);
                if (!validation.valid) {
                    showError(input, validation.message);
                } else {
                    clearError(input);
                }
            }
        }
    }, true);
}

function persistCurrentUser(user) {
    if (!user) return;
    try {
        const payload = JSON.stringify(user);
        localStorage.setItem('currentUser', payload);
        sessionStorage.setItem('currentUser', payload);
    } catch (error) {
        console.error('Не удалось сохранить пользователя', error);
    }
}

function clearStoredCurrentUser() {
    try {
        localStorage.removeItem('currentUser');
        sessionStorage.removeItem('currentUser');
    } catch (error) {
        console.error('Не удалось очистить данные пользователя', error);
    }
}

function getStoredCurrentUser() {
    try {
        let payload = localStorage.getItem('currentUser');
        if (!payload) {
            payload = sessionStorage.getItem('currentUser');
            if (payload) {
                localStorage.setItem('currentUser', payload);
            }
        }
        return payload ? JSON.parse(payload) : null;
    } catch (error) {
        console.error('Не удалось восстановить пользователя', error);
        return null;
    }
}

function followPendingAuthRedirect(user) {
    const returnUrl = peekAuthReturnUrl() || new URL(window.location.href).searchParams.get('return');
    if (!returnUrl) {
        return;
    }

    const path = window.location.pathname;
    if (!path.includes('index.html') && !path.endsWith('/')) {
        return;
    }

    const target = resolvePostLoginRedirect(user);
    if (target && !path.includes(target.split('#')[0])) {
        window.location.replace(target);
    }
}

function rehydrateCurrentUser() {
    refreshAuthHeader();
}

function refreshAuthHeader(user) {
    const current = user || getStoredCurrentUser();
    if (current) {
        updateUIAfterAuth(current);
    }
}

window.persistCurrentUser = persistCurrentUser;
window.clearStoredCurrentUser = clearStoredCurrentUser;
window.getStoredCurrentUser = getStoredCurrentUser;
window.refreshAuthHeader = refreshAuthHeader;
window.applyStaffPanelTitles = applyStaffPanelTitles;
window.getStaffPanelLabel = getStaffPanelLabel;
window.waitForAuthCheck = waitForAuthCheck;
window.redirectToLogin = redirectToLogin;
window.promptLoginForReturn = promptLoginForReturn;
window.setAuthReturnUrl = setAuthReturnUrl;
window.openModal = openModal;
window.closeAllModals = closeAllModals;
window.switchModal = switchModal;
window.initializeAuth = initializeAuth;
