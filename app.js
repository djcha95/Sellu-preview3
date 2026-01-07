/* app.js */
/* Sellu - minimal interactions (tabs / quantity / copy invoice / status toggle / modal) */
(function () {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  // -------------------------
  // Tabs (detail)
  // -------------------------
  const tabsRoot = document.querySelector('[data-tabs]');
  if (tabsRoot) {
    const tabs = $$('[data-tab]', tabsRoot);
    const panels = $$('[data-panel]', tabsRoot);

    const activate = (name) => {
      tabs.forEach((t) => {
        const active = t.dataset.tab === name;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      panels.forEach((p) => p.classList.toggle('is-active', p.dataset.panel === name));
    };

    tabs.forEach((t) => {
      t.addEventListener('click', () => activate(t.dataset.tab));
    });
  }

  // -------------------------
  // Quantity controls (detail/cart)
  // -------------------------
  $$('.qty').forEach((qtyEl) => {
    const input = $('input', qtyEl);
    const minus = $('[data-qty-minus]', qtyEl);
    const plus = $('[data-qty-plus]', qtyEl);

    const clamp = (v) => {
      const min = input.min ? parseInt(input.min, 10) : 1;
      const max = input.max ? parseInt(input.max, 10) : 999;
      return Math.max(min, Math.min(max, v));
    };

    const setValue = (v) => {
      input.value = String(clamp(v));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    };

    minus?.addEventListener('click', () => setValue((parseInt(input.value || '1', 10) || 1) - 1));
    plus?.addEventListener('click', () => setValue((parseInt(input.value || '1', 10) || 1) + 1));

    input?.addEventListener('input', () => {
      const n = parseInt(input.value || '1', 10);
      if (!Number.isFinite(n)) return;
      input.value = String(clamp(n));
    });
  });

  // -------------------------
  // Copy invoice buttons (admin)
  // -------------------------
  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      // Fallback
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        return true;
      } catch (e2) {
        return false;
      }
    }
  }

  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-copy-text]');
    if (!btn) return;

    const text = btn.getAttribute('data-copy-text') || '';
    if (!text) return;

    const ok = await copyText(text);
    const prev = btn.textContent;
    btn.textContent = ok ? '복사됨' : '실패';
    btn.disabled = true;

    setTimeout(() => {
      btn.textContent = prev;
      btn.disabled = false;
    }, 900);
  });

  // -------------------------
  // Status toggle (admin)
  // -------------------------
  const statusOrder = ['WAIT', 'PREP', 'SHIP']; // 결제대기 -> 준비중 -> 발송완료
  const statusLabel = {
    WAIT: '결제대기',
    PREP: '준비중',
    SHIP: '발송완료',
  };

  document.addEventListener('click', (e) => {
    const st = e.target.closest('[data-status-toggle]');
    if (!st) return;

    const cur = st.getAttribute('data-status') || 'WAIT';
    const next = statusOrder[(statusOrder.indexOf(cur) + 1) % statusOrder.length];
    st.setAttribute('data-status', next);

    const textEl = st.querySelector('.status-text');
    if (textEl) textEl.textContent = statusLabel[next] || next;
  });

  // -------------------------
  // Invoice modal (admin)
  // -------------------------
  const modal = document.getElementById('invoiceModal');
  const modalOrder = document.getElementById('modalOrder');
  const mCarrier = document.getElementById('mCarrier');
  const mInvoice = document.getElementById('mInvoice');
  const mShipDate = document.getElementById('mShipDate');

  function openModal() {
    if (!modal) return;
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    if (!modal) return;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    modal.removeAttribute('data-target-order');
  }

  document.addEventListener('click', (e) => {
    const openBtn = e.target.closest('[data-open-invoice]');
    if (openBtn && modal) {
      const order = openBtn.getAttribute('data-order') || '-';
      const carrier = openBtn.getAttribute('data-carrier') || '';
      const invoice = openBtn.getAttribute('data-invoice') || '';
      const shipdate = openBtn.getAttribute('data-shipdate') || '';

      modalOrder.textContent = order;
      if (mCarrier) mCarrier.value = carrier;
      if (mInvoice) mInvoice.value = invoice;
      if (mShipDate) mShipDate.value = shipdate;

      modal.setAttribute('data-target-order', order);
      openModal();
      return;
    }

    if (e.target.closest('[data-close-modal]')) {
      closeModal();
      return;
    }
    if (e.target.closest('[data-close-modal]') || e.target.closest('[data-close-modal]')) return;
    if (e.target.matches('[data-close-modal]')) closeModal();
    if (e.target.closest('[data-close-modal]')) closeModal();

    if (e.target.closest('[data-close-modal], .modal-backdrop')) {
      closeModal();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal?.classList.contains('is-open')) {
      closeModal();
    }
  });

  document.addEventListener('click', (e) => {
    const saveBtn = e.target.closest('[data-save-invoice]');
    if (!saveBtn || !modal) return;

    const targetOrder = modal.getAttribute('data-target-order');
    if (!targetOrder) return;

    // Find row containing order number, then update invoice cell in-place (dummy)
    const rows = document.querySelectorAll('[data-order-row]');
    rows.forEach((row) => {
      const orderCell = row.querySelector('td');
      if (!orderCell) return;
      if (orderCell.textContent?.trim() !== targetOrder) return;

      const invoiceEl = row.querySelector('[data-invoice]');
      const copyBtn = row.querySelector('[data-copy-text]');
      const shipDateCell = row.querySelectorAll('td')[6];

      const newInvoice = (mInvoice?.value || '').trim();
      const newShipDate = (mShipDate?.value || '').trim();

      if (invoiceEl) {
        invoiceEl.textContent = newInvoice ? newInvoice : '-';
        invoiceEl.classList.toggle('muted', !newInvoice);
      }
      if (copyBtn) {
        if (newInvoice) {
          copyBtn.removeAttribute('disabled');
          copyBtn.setAttribute('data-copy-text', newInvoice);
        } else {
          copyBtn.setAttribute('disabled', 'true');
          copyBtn.setAttribute('data-copy-text', '');
        }
      }
      if (shipDateCell && newShipDate) {
        shipDateCell.textContent = newShipDate.replaceAll('-', '.');
      }
    });

    closeModal();
  });

  // Clicking backdrop should close
  if (modal) {
    const backdrop = modal.querySelector('.modal-backdrop');
    backdrop?.addEventListener('click', closeModal);
  }
})();
