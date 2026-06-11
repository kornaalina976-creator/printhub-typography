const state = {
    user: null,
    products: [],
    cart: JSON.parse(localStorage.getItem("printhab_cart") || "[]"),
    calcPrice: 0,
};

const statusClass = (status) => `status status-${status || "new"}`;

async function apiSafe(method, path, body) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
        const response = await fetch(`/api${path}`, {
            method,
            credentials: "same-origin",
            headers: {
                Accept: "application/json",
                ...(body ? { "Content-Type": "application/json" } : {}),
            },
            body: body ? JSON.stringify(body) : undefined,
            signal: controller.signal,
        });
        const type = response.headers.get("content-type") || "";
        const payload = type.includes("application/json") ? await response.json() : {};
        if (!response.ok) {
            throw new Error(payload.message || "Ошибка API");
        }
        return payload;
    } finally {
        clearTimeout(timer);
    }
}

function saveCart() {
    localStorage.setItem("printhab_cart", JSON.stringify(state.cart));
}

function showMessage(text, isError = false) {
    const el = document.getElementById("message");
    el.className = `msg ${isError ? "err" : "ok"}`;
    el.textContent = text;
    el.classList.remove("hidden");
    setTimeout(() => el.classList.add("hidden"), 4000);
}

function switchTab(tabId) {
    document.querySelectorAll("[data-tab]").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.tab === tabId);
    });
    document.querySelectorAll(".tab").forEach((tab) => {
        tab.classList.toggle("hidden", tab.id !== tabId);
    });
}

function renderUserInfo() {
    const userInfo = document.getElementById("userInfo");
    if (!state.user) {
        userInfo.innerHTML = `<span class="muted">Гость</span>`;
        return;
    }
    userInfo.innerHTML = `
        <span class="badge">${state.user.name} (${state.user.role})</span>
        <button class="secondary" id="logoutBtn">Выйти</button>
    `;
    document.getElementById("logoutBtn").addEventListener("click", logout);
}

function renderProducts() {
    const wrap = document.getElementById("products");
    wrap.innerHTML = "";
    for (const p of state.products) {
        const card = document.createElement("div");
        card.className = "product";
        card.innerHTML = `
            <h3>${p.name}</h3>
            <p class="muted">${p.description || ""}</p>
            <p><b>от ${Math.round(p.price)} ₽</b></p>
            <button class="primary" data-product="${p.type}">В калькулятор</button>
        `;
        card.querySelector("button").addEventListener("click", () => {
            document.getElementById("calcProduct").value = p.type;
            calcPrice();
            switchTab("calculatorTab");
        });
        wrap.appendChild(card);
    }
}

function renderCart() {
    const wrap = document.getElementById("cartItems");
    const totalEl = document.getElementById("cartTotal");
    wrap.innerHTML = "";

    let total = 0;
    state.cart.forEach((item, index) => {
        total += Number(item.price || 0);
        const row = document.createElement("div");
        row.className = "card";
        row.innerHTML = `
            <div class="row" style="justify-content:space-between;">
                <div>
                    <b>${item.name}</b>
                    <div class="muted">Тираж: ${item.params.circulation}</div>
                    <div class="muted">Сумма: ${Math.round(item.price)} ₽</div>
                </div>
                <button class="danger" data-remove="${index}">Удалить</button>
            </div>
        `;
        row.querySelector("button").addEventListener("click", () => {
            state.cart.splice(index, 1);
            saveCart();
            renderCart();
        });
        wrap.appendChild(row);
    });

    totalEl.textContent = `${Math.round(total)} ₽`;
}

function calcPrice() {
    const product = document.getElementById("calcProduct").value;
    const circulation = Number(document.getElementById("calcCirculation").value || 100);
    const urgent = document.getElementById("calcUrgent").checked ? 1.3 : 1;

    const priceMap = {
        "visiting-card": 500,
        flyer: 1200,
        booklet: 2500,
        poster: 800,
    };
    const base = priceMap[product] || 1000;
    const result = (base * circulation / 100) * urgent;
    state.calcPrice = result;
    document.getElementById("calcResult").textContent = `${Math.round(result)} ₽`;
}

function addCalcToCart() {
    const productType = document.getElementById("calcProduct").value;
    const circulation = Number(document.getElementById("calcCirculation").value || 100);
    const product = state.products.find((p) => p.type === productType);
    const name = product ? product.name : productType;

    state.cart.push({
        productId: productType,
        type: productType,
        name,
        quantity: 1,
        price: state.calcPrice,
        params: {
            circulation,
            paperType: "coated",
            paperWeight: "300",
            colorType: "4+4",
        },
        images: [],
    });
    saveCart();
    renderCart();
    showMessage("Позиция добавлена в корзину");
    switchTab("cartTab");
}

async function login(e) {
    e.preventDefault();
    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;
    try {
        const res = await apiSafe("POST", "/auth/login", { email, password });
        state.user = res.user;
        renderUserInfo();
        showMessage("Вход выполнен");
        loadPrivateData();
    } catch (err) {
        const demoUser = { name: "Demo User", email, phone: "+79990000000", role: "client" };
        state.user = demoUser;
        localStorage.setItem("printhab_demo_user", JSON.stringify(demoUser));
        renderUserInfo();
        showMessage("API недоступен: включен демо-вход");
        loadPrivateData();
    }
}

async function register(e) {
    e.preventDefault();
    const body = {
        name: document.getElementById("regName").value.trim(),
        email: document.getElementById("regEmail").value.trim(),
        phone: document.getElementById("regPhone").value.trim(),
        password: document.getElementById("regPassword").value,
    };
    try {
        const res = await apiSafe("POST", "/auth/register", body);
        state.user = res.user;
        renderUserInfo();
        showMessage("Регистрация успешна");
        loadPrivateData();
    } catch (err) {
        const demoUser = { name: body.name, email: body.email, phone: body.phone, role: "client" };
        state.user = demoUser;
        localStorage.setItem("printhab_demo_user", JSON.stringify(demoUser));
        renderUserInfo();
        showMessage("API недоступен: создан демо-аккаунт");
        loadPrivateData();
    }
}

async function logout() {
    try {
        await apiSafe("POST", "/auth/logout", {});
    } catch (_) {
        // ignore
    }
    localStorage.removeItem("printhab_demo_user");
    state.user = null;
    renderUserInfo();
    document.getElementById("ordersBody").innerHTML = "";
    document.getElementById("adminBody").innerHTML = "";
    document.getElementById("adminStats").textContent = "Требуется вход под менеджером";
    showMessage("Вы вышли из системы");
}

async function createOrder() {
    if (!state.user) {
        showMessage("Сначала войдите в систему", true);
        return;
    }
    if (!state.cart.length) {
        showMessage("Корзина пустая", true);
        return;
    }

    const subtotal = state.cart.reduce((sum, i) => sum + Number(i.price || 0), 0);
    const deliveryPrice = 0;
    const total = subtotal + deliveryPrice;
    const body = {
        items: state.cart,
        subtotal,
        deliveryPrice,
        total,
        delivery: {
            city: "Москва",
            street: "Самовывоз",
            postcode: "000000",
            method: "pickup",
        },
        payment: { method: "cash" },
        contact: {
            name: state.user.name,
            phone: state.user.phone || "+79990000000",
            email: state.user.email,
        },
        comment: "Заказ с новой версии сайта",
    };

    try {
        await apiSafe("POST", "/orders", body);
        state.cart = [];
        saveCart();
        renderCart();
        showMessage("Заказ успешно оформлен");
        await loadOrders();
        switchTab("accountTab");
    } catch (err) {
        showMessage("API недоступен: заказ сохранен локально как демо");
        const demoOrders = JSON.parse(localStorage.getItem("printhab_demo_orders") || "[]");
        demoOrders.unshift({
            id: Date.now(),
            total,
            status: "new",
            date: new Date().toISOString(),
        });
        localStorage.setItem("printhab_demo_orders", JSON.stringify(demoOrders));
        state.cart = [];
        saveCart();
        renderCart();
        await loadOrders();
    }
}

async function loadOrders() {
    if (!state.user) {
        return;
    }
    try {
        const res = await apiSafe("GET", "/orders");
        const tbody = document.getElementById("ordersBody");
        tbody.innerHTML = "";
        for (const o of res.orders || []) {
            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td>#${o.id}</td>
                <td>${Math.round(o.total)} ₽</td>
                <td><span class="${statusClass(o.status)}">${o.status}</span></td>
                <td>${(o.date || "").slice(0, 10)}</td>
            `;
            tbody.appendChild(tr);
        }
    } catch (err) {
        const demoOrders = JSON.parse(localStorage.getItem("printhab_demo_orders") || "[]");
        const tbody = document.getElementById("ordersBody");
        tbody.innerHTML = "";
        for (const o of demoOrders) {
            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td>#${o.id}</td>
                <td>${Math.round(o.total)} ₽</td>
                <td><span class="${statusClass(o.status)}">${o.status}</span></td>
                <td>${(o.date || "").slice(0, 10)}</td>
            `;
            tbody.appendChild(tr);
        }
    }
}

async function loadAdmin() {
    if (!state.user || !["manager", "admin"].includes(state.user.role)) {
        return;
    }

    try {
        const [statsRes, ordersRes] = await Promise.all([
            apiSafe("GET", "/admin/statistics"),
            apiSafe("GET", "/admin/orders"),
        ]);
        const stats = statsRes.statistics;
        document.getElementById("adminStats").textContent =
            `Заказов: ${stats.totalOrders}, Клиентов: ${stats.totalUsers}, Выручка: ${Math.round(stats.totalRevenue)} ₽`;

        const tbody = document.getElementById("adminBody");
        tbody.innerHTML = "";
        for (const o of ordersRes.orders || []) {
            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td>#${o.id}</td>
                <td>${o.user?.name || "-"}</td>
                <td>${Math.round(o.total)} ₽</td>
                <td><span class="${statusClass(o.status)}">${o.status}</span></td>
            `;
            tbody.appendChild(tr);
        }
    } catch (err) {
        document.getElementById("adminStats").textContent = "Демо-режим: статистика API недоступна";
    }
}

async function loadProducts() {
    try {
        const res = await apiSafe("GET", "/products");
        state.products = res.products || [];
        renderProducts();
        const calcSel = document.getElementById("calcProduct");
        calcSel.innerHTML = "";
        for (const p of state.products) {
            const opt = document.createElement("option");
            opt.value = p.type;
            opt.textContent = p.name;
            calcSel.appendChild(opt);
        }
        calcPrice();
    } catch (err) {
        state.products = [
            { name: "Визитки", type: "visiting-card", description: "90x50 мм", price: 500 },
            { name: "Листовки", type: "flyer", description: "Формат A4", price: 1200 },
            { name: "Брошюры", type: "booklet", description: "Формат A5", price: 2500 },
            { name: "Плакаты", type: "poster", description: "Формат A3", price: 800 },
        ];
        renderProducts();
        const calcSel = document.getElementById("calcProduct");
        calcSel.innerHTML = state.products.map((p) => `<option value="${p.type}">${p.name}</option>`).join("");
        calcPrice();
        showMessage("API недоступен: включен демо-каталог");
    }
}

async function checkMe() {
    try {
        const res = await apiSafe("GET", "/auth/me");
        state.user = res.user;
    } catch (_) {
        state.user = JSON.parse(localStorage.getItem("printhab_demo_user") || "null");
    }
    renderUserInfo();
}

async function loadPrivateData() {
    await loadOrders();
    await loadAdmin();
}

document.addEventListener("DOMContentLoaded", async () => {
    document.querySelectorAll("[data-tab]").forEach((btn) => {
        btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });
    document.getElementById("loginForm").addEventListener("submit", login);
    document.getElementById("registerForm").addEventListener("submit", register);
    document.getElementById("calcForm").addEventListener("input", calcPrice);
    document.getElementById("addToCartBtn").addEventListener("click", addCalcToCart);
    document.getElementById("checkoutBtn").addEventListener("click", createOrder);

    renderCart();
    await checkMe();
    await loadProducts();
    await loadPrivateData();
    switchTab("catalogTab");
});
