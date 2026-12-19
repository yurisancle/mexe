// Motor do jogo Mexe — regras puras, sem tela e sem rede.
// Roda no navegador (PWA) e no Node (testes). Todas as funções são puras:
// recebem um estado e devolvem um novo estado, sem alterar o original.

export const NAIPES = ['C', 'E', 'O', 'P']; // copas, espadas, ouros, paus (vermelho e preto intercalados)
export const NOMES_NAIPE = { C: 'copas', O: 'ouros', E: 'espadas', P: 'paus' };
export const CARTAS_INICIAIS = 9;
export const BARALHOS = 2;

const NOMES_VALOR = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K' };

// ---------- Cartas e baralho ----------

/** Cria os 2 baralhos (104 cartas, sem coringas). Cada carta tem id único. */
export function criarBaralho() {
  const cartas = [];
  for (let b = 0; b < BARALHOS; b++) {
    for (const naipe of NAIPES) {
      for (let valor = 1; valor <= 13; valor++) {
        cartas.push({ id: `${NOMES_VALOR[valor] ?? valor}${naipe}-${b}`, valor, naipe });
      }
    }
  }
  return cartas;
}

/** Gerador pseudoaleatório com semente (para partidas reproduzíveis e testes). */
export function criarSorteio(semente = Date.now()) {
  let s = semente >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function embaralhar(cartas, sorteio = Math.random) {
  const c = [...cartas];
  for (let i = c.length - 1; i > 0; i--) {
    const j = Math.floor(sorteio() * (i + 1));
    [c[i], c[j]] = [c[j], c[i]];
  }
  return c;
}

export function nomeCarta(carta) {
  return `${NOMES_VALOR[carta.valor] ?? carta.valor} de ${NOMES_NAIPE[carta.naipe]}`;
}

// ---------- Validação de jogos ----------

/** Trinca: mesmo valor, sem repetir naipe (3 ou 4 cartas). */
export function ehTrinca(cartas) {
  if (cartas.length < 3 || cartas.length > 4) return false;
  if (!cartas.every((c) => c.valor === cartas[0].valor)) return false;
  return new Set(cartas.map((c) => c.naipe)).size === cartas.length;
}

/**
 * Sequência: mesmo naipe, valores seguidos, mínimo 3.
 * O Ás vale 1 (antes do 2) ou 14 (depois do Rei), sem dar a volta (K-A-2 não vale).
 */
export function ehSequencia(cartas) {
  if (cartas.length < 3) return false;
  if (!cartas.every((c) => c.naipe === cartas[0].naipe)) return false;

  const outros = cartas.filter((c) => c.valor !== 1).map((c) => c.valor);
  const ases = cartas.length - outros.length;

  // Possíveis valores para os ases: todos baixos, todos altos, ou um de cada (A..K..A).
  const opcoes = [];
  if (ases === 0) opcoes.push([]);
  else {
    opcoes.push(Array(ases).fill(1), Array(ases).fill(14));
    if (ases === 2) opcoes.push([1, 14]);
  }
  return opcoes.some((valoresAs) => consecutivos([...outros, ...valoresAs]));
}

function consecutivos(valores) {
  const v = [...valores].sort((a, b) => a - b);
  for (let i = 1; i < v.length; i++) if (v[i] !== v[i - 1] + 1) return false;
  return true;
}

export function ehJogoValido(cartas) {
  return ehTrinca(cartas) || ehSequencia(cartas);
}

// ---------- Partida ----------

/**
 * Cria uma partida. `jogadores` = [{ id, nome }] na ordem da mesa (sentido horário).
 * Quem começa é sorteado.
 */
export function novaPartida(jogadores, { semente } = {}) {
  if (jogadores.length < 2) throw new Error('São necessários pelo menos 2 jogadores.');
  if (jogadores.length * CARTAS_INICIAIS >= BARALHOS * 52) {
    throw new Error('Jogadores demais para 2 baralhos.');
  }
  const sorteio = criarSorteio(semente);
  const monte = embaralhar(criarBaralho(), sorteio);

  const js = jogadores.map((j) => ({ id: j.id, nome: j.nome, mao: [] }));
  for (let r = 0; r < CARTAS_INICIAIS; r++) for (const j of js) j.mao.push(monte.pop());

  const primeiro = Math.floor(sorteio() * js.length);
  return {
    jogadores: js,
    mesa: [], // lista de jogos; cada jogo é uma lista de cartas
    monte,
    vez: primeiro,
    primeiro,
    vencedor: null,
    rodada: 1,
  };
}

/**
 * Jogada de descer cartas. A jogadora envia como a mesa inteira deve ficar
 * depois de mexer: `novaMesa` = lista de jogos, cada um uma lista de ids de cartas.
 *
 * Regras verificadas:
 * - é a vez dela e a partida não acabou;
 * - nenhuma carta que estava na mesa sumiu (só pode rearranjar);
 * - as cartas novas vêm da mão dela e são exatamente 1 ou 3, nunca 2;
 * - todos os jogos da mesa ficam válidos (nenhuma carta sozinha ou em dupla).
 *
 * Se algo falhar, devolve { ok: false, erro } e o estado não muda
 * (a mesa "volta a ficar como estava").
 */
export function descer(estado, jogadorId, novaMesa) {
  const erroVez = checarVez(estado, jogadorId);
  if (erroVez) return { ok: false, erro: erroVez };

  const jogador = estado.jogadores[estado.vez];
  const naMesa = new Map(estado.mesa.flat().map((c) => [c.id, c]));
  const naMao = new Map(jogador.mao.map((c) => [c.id, c]));

  const usados = new Set();
  const novos = [];
  const jogos = [];
  for (const jogo of novaMesa) {
    const cartas = [];
    for (const id of jogo) {
      if (usados.has(id)) return { ok: false, erro: `Carta ${id} aparece duas vezes.` };
      usados.add(id);
      if (naMesa.has(id)) cartas.push(naMesa.get(id));
      else if (naMao.has(id)) {
        cartas.push(naMao.get(id));
        novos.push(id);
      } else return { ok: false, erro: `A carta ${id} não está na mesa nem na sua mão.` };
    }
    jogos.push(cartas);
  }

  for (const id of naMesa.keys()) {
    if (!usados.has(id)) return { ok: false, erro: 'Nenhuma carta da mesa pode sair dela.' };
  }
  if (novos.length !== 1 && novos.length !== 3) {
    return { ok: false, erro: `Você desceu ${novos.length} carta(s); só pode descer 1 ou 3.` };
  }
  const invalido = jogos.find((j) => !ehJogoValido(j));
  if (invalido) {
    return {
      ok: false,
      erro: `Jogo inválido na mesa: ${invalido.map(nomeCarta).join(', ') || '(vazio)'}.`,
    };
  }

  const novoEstado = clonar(estado);
  const eu = novoEstado.jogadores[novoEstado.vez];
  eu.mao = eu.mao.filter((c) => !novos.includes(c.id));
  novoEstado.mesa = jogos.map((j) => j.map((c) => ({ ...c })));
  if (eu.mao.length === 0) novoEstado.vencedor = eu.id;
  else passarVez(novoEstado);
  return { ok: true, estado: novoEstado, descidas: novos.length };
}

/**
 * Quem não consegue descer compra 1 carta do monte e a vez acaba
 * (a carta comprada não pode ser descida nessa vez). Monte vazio: só passa a vez.
 */
export function comprar(estado, jogadorId) {
  const erroVez = checarVez(estado, jogadorId);
  if (erroVez) return { ok: false, erro: erroVez };

  const novoEstado = clonar(estado);
  const carta = novoEstado.monte.pop() ?? null;
  if (carta) novoEstado.jogadores[novoEstado.vez].mao.push(carta);
  passarVez(novoEstado);
  return { ok: true, estado: novoEstado, carta };
}

/** O que cada jogadora pode ver: a própria mão, a mesa e quantas cartas os outros têm. */
export function visaoDoJogador(estado, jogadorId) {
  return {
    mesa: estado.mesa,
    cartasNoMonte: estado.monte.length,
    vez: estado.jogadores[estado.vez].id,
    vencedor: estado.vencedor,
    rodada: estado.rodada,
    jogadores: estado.jogadores.map((j) => ({
      id: j.id,
      nome: j.nome,
      cartas: j.mao.length,
      ...(j.id === jogadorId ? { mao: j.mao } : {}),
    })),
  };
}

/** Ordena a mão por naipe e valor, ou por valor e naipe. */
export function ordenarMao(mao, por = 'naipe') {
  const n = (c) => NAIPES.indexOf(c.naipe);
  return [...mao].sort((a, b) =>
    por === 'naipe' ? n(a) - n(b) || a.valor - b.valor : a.valor - b.valor || n(a) - n(b),
  );
}

// ---------- Auxiliares ----------

function checarVez(estado, jogadorId) {
  if (estado.vencedor) return 'A partida já terminou.';
  if (estado.jogadores[estado.vez].id !== jogadorId) return 'Não é a sua vez.';
  return null;
}

// Sentido horário: a vez passa para a próxima jogadora da lista.
function passarVez(estado) {
  estado.vez = (estado.vez + 1) % estado.jogadores.length;
  if (estado.vez === estado.primeiro) estado.rodada += 1;
}

function clonar(estado) {
  return structuredClone(estado);
}
