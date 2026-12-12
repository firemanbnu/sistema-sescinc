// Ponte única com o banco do quadro (Neon, via hub). Fora do quadro, usa a cópia do navegador.
(function () {
  const pend = {};
  window.addEventListener('message', e => {
    const d = e.data;
    if (!d || d.tipo !== 'sesc-db-resp') return;
    const p = pend[d.id];
    if (!p) return;
    delete pend[d.id];
    p(d.ok ? (d.valor ?? null) : null);
  });
  function ler(chave, chaveLocal) {
    if (window.parent === window) {
      try { return Promise.resolve(JSON.parse(localStorage.getItem(chaveLocal || chave))); } catch (e) { return Promise.resolve(null); }
    }
    return new Promise(res => {
      const id = Math.random().toString(36).slice(2);
      pend[id] = res;
      window.parent.postMessage({ tipo: 'sesc-db', id, op: 'get', path: chave }, '*');
      setTimeout(() => { if (pend[id]) { delete pend[id]; res(null); } }, 5000);
    });
  }
  function gravar(chave, valor, chaveLocal) {
    try { localStorage.setItem(chaveLocal || chave, JSON.stringify(valor)); } catch (e) {}
    if (window.parent !== window) {
      window.parent.postMessage({ tipo: 'sesc-db', id: 'g' + Date.now() + Math.random().toString(36).slice(2), op: 'set', path: chave, valor }, '*');
    }
  }
  // Rascunho de formulário: guarda e recupera os campos com id da tela (sesc/tela/<slug>)
  function formulario(slug) {
    const chave = 'sesc/tela/' + slug;
    const local = 'sesc-tela-' + slug;
    const campos = () => [...document.querySelectorAll('input[id], select[id], textarea[id]')]
      .filter(el => !['file', 'password', 'button', 'submit', 'reset', 'image'].includes(el.type));
    let tmr = null;
    const salvar = () => {
      clearTimeout(tmr);
      tmr = setTimeout(() => {
        const dados = {};
        campos().forEach(el => { dados[el.id] = el.type === 'checkbox' ? el.checked : el.value; });
        gravar(chave, dados, local);
      }, 500);
    };
    ler(chave, local).then(dados => {
      if (!dados || typeof dados !== 'object') return;
      campos().forEach(el => {
        if (!(el.id in dados)) return;
        if (el.type === 'checkbox') { el.checked = !!dados[el.id]; return; }
        const v = dados[el.id];
        if (el.tagName === 'SELECT' && v && !Array.from(el.options).some(o => o.value === v || o.text === v)) el.add(new Option(v, v));
        el.value = v;
      });
    });
    document.addEventListener('input', salvar);
    document.addEventListener('change', salvar);
  }
  // Registro de envio: cada envio vira um item da lista sesc/registros/<slug>
  function registrar(slug) {
    const chave = 'sesc/registros/' + slug;
    const local = 'sesc-registros-' + slug;
    const campos = {};
    document.querySelectorAll('input[id], select[id], textarea[id]').forEach(el => {
      if (['file', 'password', 'button', 'submit', 'reset', 'image'].includes(el.type)) return;
      campos[el.id] = el.type === 'checkbox' ? el.checked : el.value;
    });
    return ler(chave, local).then(lista => {
      const base = Array.isArray(lista) ? lista : [];
      const novo = { id: Date.now(), criadoEm: new Date().toISOString(), campos };
      const nova = [...base, novo];
      gravar(chave, nova, local);
      return nova.length;
    });
  }
  window.SESC = { ler, gravar, formulario, registrar };
})();
