// Camada de sincronização das salas.
// - Com config.js preenchido: Firebase Realtime Database (cada um no seu celular).
// - Sem config: modo local (várias abas do mesmo navegador), só para testes.
//
// Interface: { modo, ler(codigo), observar(codigo, cb) -> parar, transacao(codigo, fn) -> Promise<{ok, sala}> }
// `fn(salaAtual|null)` devolve a nova sala, ou undefined para cancelar.

import { FIREBASE_CONFIG } from './config.js?v=8';

const FB_VER = '10.14.1';

function carregarScript(src) {
  return new Promise((ok, erro) => {
    const s = document.createElement('script');
    s.src = src; s.onload = ok; s.onerror = () => erro(new Error('Falha ao carregar ' + src));
    document.head.appendChild(s);
  });
}

async function criarFirebase() {
  await carregarScript(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-app-compat.js`);
  await carregarScript(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-database-compat.js`);
  const app = window.firebase.initializeApp(FIREBASE_CONFIG);
  const db = app.database();
  const ref = (c) => db.ref('salas/' + c);
  return {
    modo: 'online',
    observar(codigo, cb) {
      const r = ref(codigo);
      const h = (snap) => cb(ler(snap.val()));
      r.on('value', h);
      return () => r.off('value', h);
    },
    async ler(codigo) {
      return ler((await ref(codigo).once('value')).val());
    },
    async transacao(codigo, fn) {
      // O Firebase roda a transação primeiro com o que tem em cache. Sem um
      // ouvinte ativo, esse cache é vazio e a sala "não existe". Por isso
      // mantemos um ouvinte ligado e esperamos o valor real do servidor.
      const r = ref(codigo);
      const nada = () => {};
      r.on('value', nada);
      try {
        // Valor real do servidor. Se o cache local ainda vier vazio na
        // transação, usamos este valor; o Firebase confere com o servidor e
        // repete a transação se houver diferença.
        const conhecido = (await r.once('value')).val();
        let cancelou = false;
        const res = await r.transaction((atual) => {
          cancelou = false;
          const nova = fn(ler(atual ?? conhecido));
          if (nova === undefined) { cancelou = true; return; }
          return gravar(nova);
        });
        return { ok: res.committed && !cancelou, sala: ler(res.snapshot.val()) };
      } finally {
        r.off('value', nada);
      }
    },
  };
}

function criarLocal() {
  const chave = (c) => 'mexe-sala-' + c;
  const canal = 'BroadcastChannel' in window ? new BroadcastChannel('mexe') : null;
  const ouvintes = new Map();
  const avisar = (c) => (ouvintes.get(c) || []).forEach((cb) => cb(lerLocal(c)));
  const lerLocal = (c) => { try { return ler(JSON.parse(localStorage.getItem(chave(c)))); } catch { return null; } };
  canal?.addEventListener('message', (e) => avisar(e.data));
  window.addEventListener('storage', (e) => { if (e.key?.startsWith('mexe-sala-')) avisar(e.key.slice(10)); });
  return {
    modo: 'local',
    observar(codigo, cb) {
      const l = ouvintes.get(codigo) || [];
      l.push(cb); ouvintes.set(codigo, l);
      setTimeout(() => cb(lerLocal(codigo)), 0);
      return () => ouvintes.set(codigo, (ouvintes.get(codigo) || []).filter((x) => x !== cb));
    },
    async ler(codigo) { return lerLocal(codigo); },
    async transacao(codigo, fn) {
      const nova = fn(lerLocal(codigo));
      if (nova === undefined) return { ok: false, sala: lerLocal(codigo) };
      localStorage.setItem(chave(codigo), JSON.stringify(gravar(nova)));
      avisar(codigo); canal?.postMessage(codigo);
      return { ok: true, sala: lerLocal(codigo) };
    },
  };
}

// O estado da partida vai como texto JSON: o Firebase apaga listas vazias
// (mão vazia, mesa vazia), e o texto preserva tudo exatamente.
function gravar(sala) {
  return { ...sala, jogadores: JSON.stringify(sala.jogadores || []), partida: sala.partida ? JSON.stringify(sala.partida) : null };
}
function ler(v) {
  if (!v) return null;
  return {
    ...v,
    jogadores: typeof v.jogadores === 'string' ? JSON.parse(v.jogadores) : (v.jogadores || []),
    partida: typeof v.partida === 'string' ? JSON.parse(v.partida) : (v.partida || null),
  };
}

export async function criarSync() {
  if (FIREBASE_CONFIG && FIREBASE_CONFIG.databaseURL) {
    try { return await criarFirebase(); } catch (e) { console.error(e); }
  }
  return criarLocal();
}
