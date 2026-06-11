const API_BASE = '/api';

async function apiRequest(path, options = {}) {
    const config = {
        method: options.method || 'GET',
        credentials: 'same-origin',
        headers: {
            'Accept': 'application/json',
            ...(options.body ? { 'Content-Type': 'application/json' } : {}),
            ...(options.headers || {}),
        },
        ...(options.body ? { body: JSON.stringify(options.body) } : {}),
    };

    const response = await fetch(`${API_BASE}${path}`, config);
    const contentType = response.headers.get('content-type') || '';
    const payload = contentType.includes('application/json')
        ? await response.json()
        : await response.text();

    if (!response.ok) {
        const message = payload?.message || 'Ошибка запроса к серверу.';
        const error = new Error(message);
        error.status = response.status;
        error.payload = payload;
        throw error;
    }

    return payload;
}

async function apiFormRequest(path, formData, method = 'POST') {
    const response = await fetch(`${API_BASE}${path}`, {
        method,
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
        body: formData,
    });
    const contentType = response.headers.get('content-type') || '';
    const payload = contentType.includes('application/json')
        ? await response.json()
        : await response.text();

    if (!response.ok) {
        const errors = payload?.errors;
        const firstError = errors ? Object.values(errors).flat()[0] : null;
        const message = firstError || payload?.message || 'Ошибка запроса к серверу.';
        const error = new Error(message);
        error.status = response.status;
        error.payload = payload;
        throw error;
    }

    return payload;
}

window.api = {
    get(path) {
        return apiRequest(path);
    },
    post(path, body) {
        return apiRequest(path, { method: 'POST', body });
    },
    postForm(path, formData) {
        return apiFormRequest(path, formData, 'POST');
    },
    patch(path, body) {
        return apiRequest(path, { method: 'PATCH', body });
    },
    delete(path) {
        return apiRequest(path, { method: 'DELETE' });
    },
};
