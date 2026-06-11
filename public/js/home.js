document.addEventListener('DOMContentLoaded', () => {
    loadPopularProducts();
});

function formatPrice(price) {
    return new Intl.NumberFormat('ru-RU').format(price) + '\u00a0₽';
}

function normalizePopularProduct(item) {
    const type = item.type || item.slug || 'visiting-card';
    return {
        name: item.name,
        description: item.description || '',
        price: Number(item.price || 0),
        type,
        calculatorType: item.calculatorType || item.metadata?.calculatorType || type,
        image: item.image || getProductIconByType(type),
        imageUrl: item.imageUrl || item.image_url || '',
        metadata: item.metadata || {},
        gallery: typeof resolveProductGallery === 'function'
            ? resolveProductGallery({ ...item, type })
            : (item.gallery || (typeof getProductGalleryByType === 'function' ? getProductGalleryByType(type) : [])),
    };
}

function createPopularSliderMarkup(product) {
    const gallery = product.gallery || [];
    const icon = product.image || getProductIconByType(product.type);

    if (gallery.length === 0) {
        return `<div class="product-image-fallback"><i class="fas fa-${icon}"></i></div>`;
    }

    const slidesMarkup = gallery
        .map((url, index) => `
            <div class="product-slide ${index === 0 ? 'is-active' : ''}" data-slide="${index}">
                <img src="${url}" alt="${product.name} - фото ${index + 1}" loading="lazy" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
                <div class="product-image-fallback" style="display:none;">
                    <i class="fas fa-${icon}"></i>
                </div>
            </div>
        `)
        .join('');

    const dotsMarkup = gallery
        .map((_, index) => `<button type="button" class="product-slider-dot ${index === 0 ? 'is-active' : ''}" data-dot="${index}" aria-label="Фото ${index + 1}"></button>`)
        .join('');

    return `
        <div class="product-slider" data-slider>
            <div class="product-slides">
                ${slidesMarkup}
            </div>
            ${gallery.length > 1 ? `
                <button type="button" class="product-slider-nav prev" data-nav="prev" aria-label="Предыдущее фото">
                    <i class="fas fa-chevron-left"></i>
                </button>
                <button type="button" class="product-slider-nav next" data-nav="next" aria-label="Следующее фото">
                    <i class="fas fa-chevron-right"></i>
                </button>
                <div class="product-slider-dots">${dotsMarkup}</div>
            ` : ''}
        </div>
    `;
}

function createPopularProductCard(product) {
    const calculatorType = product.calculatorType || product.type || 'visiting-card';

    return `
        <div class="product-card">
            <div class="product-image">${createPopularSliderMarkup(product)}</div>
            <div class="product-info">
                <div class="popular-card-body">
                    <h3>${product.name}</h3>
                    <p>${product.description}</p>
                    <div class="popular-card-price">
                        <span class="price">от ${formatPrice(product.price)}</span>
                    </div>
                </div>
                <div class="popular-card-actions">
                    <a href="calculator.html?product=${encodeURIComponent(calculatorType)}" class="btn btn-primary">Рассчитать</a>
                </div>
            </div>
        </div>
    `;
}

function initPopularSliders() {
    const section = document.querySelector('.popular-products');
    if (!section) return;

    section.querySelectorAll('[data-slider]').forEach((slider) => {
        const slides = Array.from(slider.querySelectorAll('.product-slide'));
        const dots = Array.from(slider.querySelectorAll('.product-slider-dot'));
        const prevBtn = slider.querySelector('[data-nav="prev"]');
        const nextBtn = slider.querySelector('[data-nav="next"]');

        if (slides.length <= 1) return;

        let currentIndex = 0;
        let autoplayTimer = null;

        const showSlide = (index) => {
            currentIndex = (index + slides.length) % slides.length;
            slides.forEach((slide, i) => {
                slide.classList.toggle('is-active', i === currentIndex);
            });
            dots.forEach((dot, i) => {
                dot.classList.toggle('is-active', i === currentIndex);
            });
        };

        if (prevBtn) prevBtn.addEventListener('click', () => showSlide(currentIndex - 1));
        if (nextBtn) nextBtn.addEventListener('click', () => showSlide(currentIndex + 1));
        dots.forEach((dot, dotIndex) => dot.addEventListener('click', () => showSlide(dotIndex)));

        const startAutoplay = () => {
            autoplayTimer = window.setInterval(() => showSlide(currentIndex + 1), 3500);
        };
        const stopAutoplay = () => {
            if (autoplayTimer) {
                window.clearInterval(autoplayTimer);
                autoplayTimer = null;
            }
        };

        slider.addEventListener('mouseenter', stopAutoplay);
        slider.addEventListener('mouseleave', startAutoplay);
        startAutoplay();
    });
}

function getFallbackPopularProducts() {
    return [
        { name: 'Визитки классические', description: 'Стандартные визитки 90×50 мм', price: 500, type: 'visiting-card', calculatorType: 'visiting-card', popular: true },
        { name: 'Листовки А4', description: 'Листовки для акций и меню', price: 1200, type: 'flyer', calculatorType: 'flyer', popular: true },
        { name: 'Календарь квартальный', description: 'Квартальный календарь ТРИО для офиса', price: 2100, type: 'calendar', calculatorType: 'calendar', popular: true },
        { name: 'Бейджи', description: 'Именные бейджи для мероприятий', price: 350, type: 'badge', calculatorType: 'badge', popular: true },
    ].map(normalizePopularProduct);
}

async function loadPopularProducts() {
    const grid = document.getElementById('popularProductsGrid');
    if (!grid) return;

    let popular = [];

    try {
        const response = await window.api.get('/products');
        popular = (response.products || [])
            .filter((item) => item.popular)
            .slice(0, 4)
            .map(normalizePopularProduct);
    } catch (error) {
        console.warn('Popular products API unavailable, using local data', error);
    }

    if (popular.length === 0) {
        popular = getFallbackPopularProducts();
    }

    grid.innerHTML = popular.map(createPopularProductCard).join('');
    initPopularSliders();
}
