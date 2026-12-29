/* AJIET Pulse - tiny API client with an offline cache */
(function () {
  const TOKEN_KEY = 'ajiet.token';
  const CACHE_PREFIX = 'ajiet.cache.';

  const API = {
    token: localStorage.getItem(TOKEN_KEY) || null,
    offline: false,

    setToken(t) {
      this.token = t;
      if (t) localStorage.setItem(TOKEN_KEY, t);
      else localStorage.removeItem(TOKEN_KEY);
    },

    headers(extra) {
      const h = Object.assign({ 'Content-Type': 'application/json' }, extra || {});
      if (this.token) h.Authorization = 'Bearer ' + this.token;
      return h;
    },

    async request(method, path, body) {
      const init = { method, headers: this.headers(), cache: 'no-store' };
      if (body !== undefined) init.body = JSON.stringify(body);
      let res;
      try {
        res = await fetch(path, init);
      } catch (err) {
        // network failure -> serve last good copy when we have one
        const cached = localStorage.getItem(CACHE_PREFIX + path);
        if (cached && method === 'GET') {
          this.offline = true;
          return { data: JSON.parse(cached), cached: true };
        }
        throw new Error('You appear to be offline.');
      }
      this.offline = false;
      const text = await res.text();
      let data = null;
      try { data = text ? JSON.parse(text) : {}; } catch (e) { data = { error: 'Bad response' }; }
      if (!res.ok) {
        const err = new Error(data.error || 'Request failed');
        err.status = res.status;
        err.code = data.code;
        if (res.status === 401) {
          this.setToken(null);
          window.dispatchEvent(new CustomEvent('ajiet:signedout'));
        }
        throw err;
      }
      if (method === 'GET') {
        try { localStorage.setItem(CACHE_PREFIX + path, text); } catch (e) { /* quota */ }
      }
      return { data };
    },

    get(p) { return this.request('GET', p); },
    post(p, b) { return this.request('POST', p, b || {}); },
    patch(p, b) { return this.request('PATCH', p, b || {}); },
    del(p) { return this.request('DELETE', p, {}); },

    clearCache() {
      Object.keys(localStorage)
        .filter(k => k.startsWith(CACHE_PREFIX))
        .forEach(k => localStorage.removeItem(k));
    },
  };

  window.API = API;
})();
