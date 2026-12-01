(() => {
  'use strict';
  const scripts = new Map();
  let startup;
  function authState(state) {
    window.SLAY_AUTH_STATE = state;
    document.querySelectorAll('[data-auth-submit]').forEach(button => {
      button.disabled = state === 'loading';
      button.textContent = state === 'loading' ? 'Подключаемся…' : state === 'error' ? 'Повторить подключение' : button.dataset.authLabel;
    });
    document.querySelectorAll('[data-auth-status]').forEach(message => {
      message.hidden = state === 'ready';
      message.textContent = state === 'error' ? 'Не удалось подключиться. Проверь интернет и нажми «Повторить подключение».' : 'Подключаем систему входа…';
    });
  }
  function load(src) {
    if (scripts.has(src)) return scripts.get(src);
    const promise = (async () => {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          await new Promise((resolve, reject) => {
            const script = document.createElement('script');
            const finish = error => {
              clearTimeout(timer);
              script.onload = script.onerror = null;
              if (error) { script.remove(); reject(error); } else resolve();
            };
            const timer = setTimeout(() => finish(new Error('Истекло время загрузки ' + src)), 15000);
            script.src = src;
            script.onload = () => finish();
            script.onerror = () => finish(new Error('Не удалось загрузить ' + src));
            document.head.appendChild(script);
          });
          return;
        } catch (error) {
          if (attempt === 1) throw error;
        }
      }
    })().catch(error => { scripts.delete(src); throw error; });
    scripts.set(src, promise);
    return promise;
  }
  async function initialize() {
    authState('loading');
    try {
      await Promise.all([load('self-vote.js?v=20261129-round16'), load('admin-test.js?v=20261129-round16'), load('admin-vote-audit.js?v=20261201-hidden')]);
      const config = window.SLAY_BACKEND;
      if (config.provider === 'firebase') {
        if (['apiKey','authDomain','projectId','appId'].some(key => !config.firebase[key])) throw new Error('Не заполнена конфигурация Firebase');
        for (const part of ['app','auth','firestore']) await load('https://www.gstatic.com/firebasejs/12.4.0/firebase-' + part + '-compat.js');
        await load('firebase-app.js?v=20261201-vote-audit');
      } else if (config.provider === 'supabase') {
        await load('vendor/supabase-2.120.0.js');
        if (typeof window.supabase?.createClient !== 'function') throw new Error('Модуль входа не запустился');
        await load('supabase-app.js?v=20261201-vote-audit');
      } else throw new Error('Неизвестный провайдер базы');
      authState('ready');
    } catch (error) {
      console.error('Authentication initialization failed:', error);
      authState('error');
      return;
    }
    try {
      await load('qualification-store.js?v=admin-test20261108');
      await load('qualification.js?v=20261130-preview');
      await load('design.js');
      await load('motion.js');
      await load('presentation-model.js?v=20261129-zavoz-round16');
      await load('playoff-model.js?v=20261108');
      await load('couple-film.js?v=daniil-tracks20261110');
      await load('presentation.js?v=20261129-zavoz-round16');
      await load('playoff-store.js?v=20261129-zavoz-round16');
      await load('playoff.js?v=20261129-zavoz-round16');
    } catch (error) {
      console.error('Site initialization failed:', error);
      window.toast('Не удалось загрузить часть сайта. Обнови страницу.');
    }
  }
  window.retrySlayBackend = () => {
    if (startup) return startup;
    startup = initialize().finally(() => { startup = null; });
    window.SLAY_BACKEND_READY = startup;
    return startup;
  };
  window.retrySlayBackend();
})();




