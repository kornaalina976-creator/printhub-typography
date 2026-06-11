(function (global) {
    const PRODUCT_GALLERIES = {
        'visiting-card': [
            '/images/products/visiting-card-1.png',
            '/images/products/visiting-card-2.png',
        ],
        'visiting-card-soft-touch': [
            '/images/products/visiting-card-soft-1.png',
            '/images/products/visiting-card-soft-2.png',
        ],
        'visiting-card-thick': [
            '/images/products/visiting-card-thick-1.png',
            '/images/products/visiting-card-thick-2.png',
        ],
        flyer: [
            '/images/products/flyer-1.png',
            '/images/products/flyer-2.png',
        ],
        'flyer-a5': [
            '/images/products/flyer-a5-1.png',
            '/images/products/flyer-a5-2.png',
        ],
        'flyer-euro': [
            '/images/products/flyer-euro-1.png',
            '/images/products/flyer-euro-2.png',
        ],
        calendar: [
            '/images/products/calendar-1.png',
            '/images/products/calendar-2.png',
        ],
        'calendar-desk': [
            '/images/products/calendar-desk-1.png',
            '/images/products/calendar-desk-2.png',
        ],
        'calendar-pocket': [
            '/images/products/calendar-pocket-1.png',
            '/images/products/calendar-pocket-2.png',
        ],
        badge: [
            '/images/products/badge-1.png',
            '/images/products/badge-2.png',
        ],
        'badge-magnet': [
            '/images/products/badge-magnet-1.png',
            '/images/products/badge-magnet-2.png',
        ],
        'badge-laminated': [
            '/images/products/badge-laminated-1.png',
            '/images/products/badge-laminated-2.png',
        ],
    };

    const PRODUCT_ICONS = {
        'visiting-card': 'id-card',
        'visiting-card-soft-touch': 'id-card-clip',
        'visiting-card-thick': 'address-card',
        flyer: 'file-alt',
        'flyer-a5': 'newspaper',
        'flyer-euro': 'file-lines',
        calendar: 'calendar',
        'calendar-desk': 'table-cells',
        'calendar-pocket': 'calendar-days',
        badge: 'id-badge',
        'badge-magnet': 'id-card',
        'badge-laminated': 'address-book',
    };

    function isUsableImageUrl(url) {
        return typeof url === 'string' && url.length > 0;
    }

    function getProductGalleryByType(type) {
        return PRODUCT_GALLERIES[type] ? [...PRODUCT_GALLERIES[type]] : [];
    }

    function getProductIconByType(type) {
        return PRODUCT_ICONS[type] || 'box';
    }

    function resolveProductGallery(product) {
        const type = product?.type || product?.slug;
        const fromType = getProductGalleryByType(type);
        if (fromType.length > 0) {
            return fromType;
        }

        const fromMeta = (Array.isArray(product?.metadata?.gallery) ? product.metadata.gallery : [])
            .filter(isUsableImageUrl);
        if (fromMeta.length > 0) {
            return fromMeta;
        }

        const fromProduct = (Array.isArray(product?.gallery) ? product.gallery : [])
            .filter(isUsableImageUrl);
        if (fromProduct.length > 0) {
            return fromProduct;
        }

        const imageUrl = product?.imageUrl || product?.image_url;
        return isUsableImageUrl(imageUrl) ? [imageUrl] : [];
    }

    global.PRODUCT_GALLERIES = PRODUCT_GALLERIES;
    global.getProductGalleryByType = getProductGalleryByType;
    global.getProductIconByType = getProductIconByType;
    global.resolveProductGallery = resolveProductGallery;
}(window));
