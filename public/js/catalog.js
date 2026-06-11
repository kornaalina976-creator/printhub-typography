// Catalog functionality
function initCatalog() {
    console.log('Инициализация каталога...');

    const productsGrid = document.getElementById('productsGrid');
    const searchInput = document.getElementById('searchInput');
    const categoryFilter = document.getElementById('categoryFilter');
    const sortSelect = document.getElementById('sortSelect');
    const pagination = document.querySelector('.pagination');
    const prevPageButton = pagination ? pagination.querySelector('button:first-child') : null;
    const nextPageButton = pagination ? pagination.querySelector('button:last-child') : null;
    const pageInfo = pagination ? pagination.querySelector('.page-info') : null;

    const ITEMS_PER_PAGE = 6;
    let currentPage = 1;
    let totalPages = 1;

    // Fallback products data
    let products = [
        {
            id: 1,
            name: 'Визитки классические',
            category: 'visiting-cards',
            description: 'Стандартные визитки 90x50мм',
            price: 500,
            popular: true,
            type: 'visiting-card',
            image: 'id-card',
            imageUrl: '/images/products/visiting-card-1.png',
            calculatorType: 'visiting-card',
            gallery: getProductGalleryByType('visiting-card')
        },
        {
            id: 2,
            name: 'Визитки Soft Touch',
            category: 'visiting-cards',
            description: 'Матовые визитки с ламинацией Soft Touch',
            price: 900,
            popular: true,
            type: 'visiting-card-soft-touch',
            image: 'id-card-clip',
            imageUrl: '/images/products/visiting-card-soft-1.png',
            calculatorType: 'visiting-card',
            gallery: getProductGalleryByType('visiting-card-soft-touch')
        },
        {
            id: 3,
            name: 'Визитки на плотном картоне',
            category: 'visiting-cards',
            description: 'Плотный картон 350 г/м2, деловой формат',
            price: 1100,
            popular: true,
            type: 'visiting-card-thick',
            image: 'address-card',
            imageUrl: '/images/products/visiting-card-thick-1.png',
            calculatorType: 'visiting-card',
            gallery: getProductGalleryByType('visiting-card-thick')
        },
        {
            id: 4,
            name: 'Листовки А4',
            category: 'flyers',
            description: 'Листовки формата А4 для акций и меню',
            price: 1200,
            popular: true,
            type: 'flyer',
            image: 'file-alt',
            imageUrl: '/images/products/flyer-1.png',
            calculatorType: 'flyer',
            gallery: getProductGalleryByType('flyer')
        },
        {
            id: 5,
            name: 'Листовки А5',
            category: 'flyers',
            description: 'Компактные рекламные листовки формата А5',
            price: 800,
            popular: true,
            type: 'flyer-a5',
            image: 'newspaper',
            imageUrl: '/images/products/flyer-a5-1.png',
            calculatorType: 'flyer',
            gallery: getProductGalleryByType('flyer-a5')
        },
        {
            id: 6,
            name: 'Еврофлаеры 210x100',
            category: 'flyers',
            description: 'Узкий формат для раздачи и стойки ресепшн',
            price: 950,
            popular: false,
            type: 'flyer-euro',
            image: 'file-lines',
            imageUrl: '/images/products/flyer-euro-1.png',
            calculatorType: 'flyer',
            gallery: getProductGalleryByType('flyer-euro')
        },
        {
            id: 7,
            name: 'Календарь квартальный',
            category: 'calendars',
            description: 'Квартальный календарь ТРИО для офиса',
            price: 2100,
            popular: true,
            type: 'calendar',
            image: 'calendar',
            imageUrl: '/images/products/calendar-1.png',
            calculatorType: 'calendar',
            gallery: getProductGalleryByType('calendar')
        },
        {
            id: 8,
            name: 'Календарь настольный домик',
            category: 'calendars',
            description: 'Настольный календарь для рабочих мест',
            price: 1600,
            popular: true,
            type: 'calendar-desk',
            image: 'table-cells',
            imageUrl: '/images/products/calendar-desk-1.png',
            calculatorType: 'calendar',
            gallery: getProductGalleryByType('calendar-desk')
        },
        {
            id: 9,
            name: 'Календарь карманный',
            category: 'calendars',
            description: 'Карманный календарь с фирменным дизайном',
            price: 700,
            popular: false,
            type: 'calendar-pocket',
            image: 'calendar-days',
            imageUrl: '/images/products/calendar-pocket-1.png',
            calculatorType: 'calendar',
            gallery: getProductGalleryByType('calendar-pocket')
        },
        {
            id: 10,
            name: 'Бейдж пластиковый',
            category: 'badges',
            description: 'Пластиковый бейдж с лентой или клипсой',
            price: 400,
            popular: true,
            type: 'badge',
            image: 'id-badge',
            imageUrl: '/images/products/badge-1.png',
            calculatorType: 'badge',
            gallery: getProductGalleryByType('badge')
        },
        {
            id: 11,
            name: 'Бейдж на магните',
            category: 'badges',
            description: 'Бейдж для сотрудников с магнитным креплением',
            price: 650,
            popular: true,
            type: 'badge-magnet',
            image: 'id-card',
            imageUrl: '/images/products/badge-magnet-1.png',
            calculatorType: 'badge',
            gallery: getProductGalleryByType('badge-magnet')
        },
        {
            id: 12,
            name: 'Бейдж ламинированный',
            category: 'badges',
            description: 'Экономичный ламинированный бейдж для мероприятий',
            price: 500,
            popular: false,
            type: 'badge-laminated',
            image: 'address-book',
            imageUrl: '/images/products/badge-laminated-1.png',
            calculatorType: 'badge',
            gallery: getProductGalleryByType('badge-laminated')
        }
    ];

    products = products.map((product) => ({
        ...product,
        gallery: resolveProductGallery(product),
    }));

    // Render products
    function renderProducts(productsToRender) {
        if (!productsGrid) return;

        productsGrid.innerHTML = '';

        if (productsToRender.length === 0) {
            productsGrid.innerHTML = '<p class="no-products">Товары не найдены</p>';
            updatePagination(0);
            return;
        }

        updatePagination(productsToRender.length);

        const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
        const endIndex = startIndex + ITEMS_PER_PAGE;
        const paginatedProducts = productsToRender.slice(startIndex, endIndex);

        paginatedProducts.forEach(product => {
            const productCard = document.createElement('div');
            productCard.className = 'product-card';
            productCard.innerHTML = `
                <div class="product-image">
                    ${createProductSliderMarkup(product)}
                </div>
                <div class="product-info">
                    <h3>${product.name}</h3>
                    <p>${product.description}</p>
                    <div class="product-price">
                        <button type="button" class="btn btn-primary btn-calculate product-cta" data-id="${product.id}">
                            <span class="product-cta__price">от ${formatPrice(product.price)}</span>
                            <span class="product-cta__label">Рассчитать</span>
                        </button>
                    </div>
                </div>
            `;
            productsGrid.appendChild(productCard);
        });

        // Add event listeners to calculate buttons
        document.querySelectorAll('.btn-calculate').forEach(button => {
            button.addEventListener('click', function () {
                const productId = parseInt(this.getAttribute('data-id'));
                const product = products.find(p => p.id === productId);
                if (product) {
                    // Redirect to calculator with product pre-selected
                    const calculatorProduct = product.calculatorType || product.type;
                    window.location.href = `calculator.html?product=${calculatorProduct}`;
                }
            });
        });

        initProductSliders();
    }

    function createProductSliderMarkup(product) {
        const gallery = typeof resolveProductGallery === 'function'
            ? resolveProductGallery(product)
            : (product.gallery || []);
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

    function initProductSliders() {
        document.querySelectorAll('[data-slider]').forEach((slider) => {
            const slides = Array.from(slider.querySelectorAll('.product-slide'));
            const dots = Array.from(slider.querySelectorAll('.product-slider-dot'));
            const prevBtn = slider.querySelector('[data-nav="prev"]');
            const nextBtn = slider.querySelector('[data-nav="next"]');

            if (slides.length <= 1) {
                return;
            }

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

            if (prevBtn) {
                prevBtn.addEventListener('click', () => showSlide(currentIndex - 1));
            }

            if (nextBtn) {
                nextBtn.addEventListener('click', () => showSlide(currentIndex + 1));
            }

            dots.forEach((dot, dotIndex) => {
                dot.addEventListener('click', () => showSlide(dotIndex));
            });

            const startAutoplay = () => {
                autoplayTimer = window.setInterval(() => {
                    showSlide(currentIndex + 1);
                }, 3500);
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

    function updatePagination(totalItems) {
        totalPages = Math.max(1, Math.ceil(totalItems / ITEMS_PER_PAGE));
        if (currentPage > totalPages) {
            currentPage = totalPages;
        }

        if (!pagination || !prevPageButton || !nextPageButton || !pageInfo) {
            return;
        }

        if (totalItems === 0) {
            pagination.style.display = 'none';
            return;
        }

        pagination.style.display = 'flex';
        prevPageButton.disabled = currentPage <= 1;
        nextPageButton.disabled = currentPage >= totalPages;
        pageInfo.textContent = `Страница ${currentPage} из ${totalPages}`;
    }

    // Filter and sort products
    function filterAndSortProducts() {
        let filteredProducts = [...products];

        // Apply search filter
        const searchTerm = searchInput ? searchInput.value.toLowerCase() : '';
        if (searchTerm) {
            filteredProducts = filteredProducts.filter(product =>
                product.name.toLowerCase().includes(searchTerm) ||
                product.description.toLowerCase().includes(searchTerm)
            );
        }

        // Apply category filter
        const category = categoryFilter ? categoryFilter.value : 'all';
        if (category !== 'all') {
            filteredProducts = filteredProducts.filter(product =>
                product.category === category
            );
        }

        // Apply sorting
        const sortBy = sortSelect ? sortSelect.value : 'popular';
        switch (sortBy) {
            case 'price-low':
                filteredProducts.sort((a, b) => a.price - b.price);
                break;
            case 'price-high':
                filteredProducts.sort((a, b) => b.price - a.price);
                break;
            case 'name':
                filteredProducts.sort((a, b) => a.name.localeCompare(b.name));
                break;
            case 'popular':
            default:
                filteredProducts.sort((a, b) => {
                    if (a.popular && !b.popular) return -1;
                    if (!a.popular && b.popular) return 1;
                    return a.name.localeCompare(b.name);
                });
                break;
        }

        renderProducts(filteredProducts);
    }

    // Helper functions
    function formatPrice(price) {
        return new Intl.NumberFormat('ru-RU').format(price) + '\u00a0₽';
    }

    // Event listeners
    if (searchInput) {
        searchInput.addEventListener('input', () => {
            currentPage = 1;
            filterAndSortProducts();
        });
    }

    if (categoryFilter) {
        categoryFilter.addEventListener('change', () => {
            currentPage = 1;
            filterAndSortProducts();
        });
    }

    if (sortSelect) {
        sortSelect.addEventListener('change', () => {
            currentPage = 1;
            filterAndSortProducts();
        });
    }

    if (prevPageButton) {
        prevPageButton.addEventListener('click', () => {
            if (currentPage > 1) {
                currentPage -= 1;
                filterAndSortProducts();
            }
        });
    }

    if (nextPageButton) {
        nextPageButton.addEventListener('click', () => {
            if (currentPage < totalPages) {
                currentPage += 1;
                filterAndSortProducts();
            }
        });
    }

    async function loadProductsFromApi() {
        try {
            const response = await window.api.get('/products');
            if (Array.isArray(response.products) && response.products.length > 0) {
                products = response.products.map((p, idx) => ({
                    id: p.id ?? idx + 1,
                    name: p.name,
                    category: p.category,
                    description: p.description || '',
                    price: Number(p.price || 0),
                    popular: Boolean(p.popular),
                    type: p.type || p.slug,
                    calculatorType: p.calculatorType || p.metadata?.calculatorType || null,
                    image: p.image || getProductIconByType(p.type),
                    imageUrl: p.imageUrl || p.image_url || '',
                    gallery: typeof resolveProductGallery === 'function'
                        ? resolveProductGallery({ ...p, type: p.type || p.slug })
                        : getProductGalleryByType(p.type || p.slug),
                }));
            }
        } catch (error) {
            console.error('Не удалось загрузить каталог из API, используем локальные данные', error);
        } finally {
            renderProducts(products);
            console.log('Каталог инициализирован');
        }
    }

    // Initial render (prefer API, fallback to local data)
    loadProductsFromApi();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCatalog);
} else {
    initCatalog();
}