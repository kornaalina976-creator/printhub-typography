(function (global) {
    /**
     * Настройки оплаты по СБП.
     *
     * Вариант 1 (рекомендуется): staticQrImage — QR из приложения банка (Т‑Банк, Сбер и др.)
     * Вариант 2: receiveUrl — постоянная ссылка приёма платежей из приложения банка
     * Вариант 3: реквизиты ниже — динамический QR (ST00012) с суммой заказа
     */
    const SBP_CONFIG = {
        phone: '+7 (999) 123-45-67',
        merchantName: 'PrintHub',
        staticQrImage: '',
        receiveUrl: '',
        personalAcc: '',
        bankName: '',
        bic: '',
        correspAcc: '',
        payeeInn: '',
    };

    function normalizePhoneDigits(phone) {
        return String(phone || SBP_CONFIG.phone).replace(/\D/g, '');
    }

    function buildSt00012Payload(amountRub, purpose) {
        const c = SBP_CONFIG;
        if (!c.personalAcc || !c.bic || !c.bankName || !c.correspAcc) {
            return null;
        }

        const sumKopecks = Math.round(Number(amountRub) * 100);
        const fields = [
            ['Name', c.merchantName],
            ['PersonalAcc', c.personalAcc],
            ['BankName', c.bankName],
            ['BIC', c.bic],
            ['CorrespAcc', c.correspAcc],
        ];

        if (c.payeeInn) {
            fields.push(['PayeeINN', c.payeeInn]);
        }

        fields.push(['Sum', String(sumKopecks)]);
        fields.push(['Purpose', purpose]);

        return `ST00012|${fields.map(([key, value]) => `${key}=${value}`).join('|')}`;
    }

    function buildQrPayload(amountRub, orderId) {
        const purpose = orderId === 'preview'
            ? 'Оплата PrintHub'
            : `Заказ #${orderId}`;

        if (SBP_CONFIG.receiveUrl) {
            return SBP_CONFIG.receiveUrl;
        }

        const stPayload = buildSt00012Payload(amountRub, purpose);
        if (stPayload) {
            return stPayload;
        }

        const phone = normalizePhoneDigits();
        const sumKopecks = Math.round(Number(amountRub) * 100);
        return `ST00012|Name=${SBP_CONFIG.merchantName}|Phone=${phone}|Sum=${sumKopecks}|Purpose=${purpose}`;
    }

    function hasAutoAmountQr() {
        return Boolean(
            SBP_CONFIG.receiveUrl
            || (SBP_CONFIG.personalAcc && SBP_CONFIG.bic && SBP_CONFIG.bankName && SBP_CONFIG.correspAcc)
        );
    }

    function getSbpPhone() {
        return SBP_CONFIG.phone;
    }

    function buildPaymentBlockHtml({ orderId, amountRub, amountFormatted, boxClass = '' }) {
        const phone = getSbpPhone();
        const hint = hasAutoAmountQr()
            ? 'Отсканируйте QR-код в приложении банка — сумма и назначение подставятся автоматически.'
            : 'Отсканируйте QR-код в приложении банка: «Платежи» → «Оплата по QR». Укажите сумму и комментарий, если банк не подставил их сам.';

        const staticQr = SBP_CONFIG.staticQrImage
            ? `<img src="${SBP_CONFIG.staticQrImage}" alt="QR-код для оплаты по СБП" class="sbp-qr-static-img">`
            : '';

        return `
            <div class="sbp-payment-block ${boxClass}">
                <p class="sbp-pay-amount">К оплате: <strong>${amountFormatted}</strong></p>
                <p class="sbp-pay-hint">${hint}</p>
                <div class="sbp-qr-stack">
                    ${staticQr}
                    <div class="sbp-qr-wrap" data-sbp-order-id="${orderId}" data-sbp-amount="${amountRub}"></div>
                </div>
                <p class="sbp-pay-alt">Или переведите по номеру: <strong class="sbp-phone">${phone}</strong></p>
                <p class="sbp-pay-purpose">В комментарии к переводу: <strong>Заказ #${orderId}</strong></p>
            </div>`;
    }

    async function mountSbpQr(root) {
        const scope = root?.querySelector ? root : document;
        const wraps = scope.querySelectorAll('.sbp-qr-wrap');

        if (!wraps.length) {
            return;
        }

        if (typeof QRCode === 'undefined') {
            wraps.forEach((wrap) => {
                wrap.innerHTML = '<p class="sbp-qr-error">QR-код недоступен — обновите страницу</p>';
            });
            return;
        }

        await Promise.all(Array.from(wraps).map(async (wrap) => {
            const orderId = wrap.dataset.sbpOrderId;
            const amountRub = parseFloat(wrap.dataset.sbpAmount) || 0;
            const payload = buildQrPayload(amountRub, orderId);

            wrap.innerHTML = '';
            const canvas = document.createElement('canvas');
            canvas.className = 'sbp-qr-canvas';
            canvas.setAttribute('role', 'img');
            canvas.setAttribute('aria-label', `QR-код для оплаты заказа ${orderId}`);
            wrap.appendChild(canvas);

            try {
                await new Promise((resolve, reject) => {
                    QRCode.toCanvas(canvas, payload, {
                        width: 240,
                        margin: 2,
                        color: { dark: '#173243', light: '#ffffff' },
                    }, (error) => {
                        if (error) reject(error);
                        else resolve();
                    });
                });
            } catch (error) {
                wrap.innerHTML = '<p class="sbp-qr-error">Не удалось сгенерировать QR-код</p>';
            }
        }));
    }

    global.SBP_CONFIG = SBP_CONFIG;
    global.SbpPayment = {
        getSbpPhone,
        buildPaymentBlockHtml,
        mountSbpQr,
        hasAutoAmountQr,
    };
}(window));
