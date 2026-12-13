window.EVoting = (() => {
  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function initials(name) {
    const parts = String(name || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function formatDateID(iso) {
    if (!iso) return '-';
    const normalized = iso.includes('T') ? iso : iso.replace(' ', 'T') + 'Z';
    const d = new Date(normalized);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  function formatTimeOnly(date = new Date()) {
    return date.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  }

  async function apiFetch(url, options = {}) {
    const headers = {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    };
    const res = await fetch(url, { ...options, headers });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res;
    }
    const data = await res.json();
    if (!res.ok || data.ok === false) {
      const err = new Error(data.error || `Permintaan gagal (${res.status})`);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  function showToast(message, type = 'info') {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'no-print fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0 pointer-events-none';
      document.body.appendChild(container);
    }

    const palette = {
      success: 'bg-emerald-700 text-white border-emerald-500',
      error: 'bg-rose-700 text-white border-rose-500',
      warning: 'bg-amber-600 text-white border-amber-400',
      info: 'bg-slate-900 text-white border-slate-700',
    };

    const el = document.createElement('div');
    el.className = `pointer-events-auto animate-pop rounded-xl border px-4 py-3 text-sm font-medium shadow-xl flex items-start gap-2.5 ${palette[type] || palette.info}`;
    el.innerHTML = `<span class="flex-1 leading-snug">${escapeHtml(message)}</span>`;
    container.appendChild(el);

    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 3600);
  }

  function pmiBadgeSvg(size = 28) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <rect width="40" height="40" rx="10" fill="#DC2626"/>
      <path d="M16.5 9.5H23.5V16.5H30.5V23.5H23.5V30.5H16.5V23.5H9.5V16.5H16.5V9.5Z" fill="#FFFFFF"/>
    </svg>`;
  }

  return {
    escapeHtml,
    initials,
    formatDateID,
    formatTimeOnly,
    apiFetch,
    showToast,
    pmiBadgeSvg,
  };
})();
