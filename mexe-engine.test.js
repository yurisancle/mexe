// Testes do motor do Mexe. Rodar com: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  criarBaralho, ehTrinca, ehSequencia, novaPartida, descer, comprar, visaoDoJogador, ordenarMao,
} from './mexe-engine.js';

// Carta de teste: c('7C') = 7 de copas do baralho 0; c('7C', 1) = do baralho 1.
const V = { A: 1, J: 11, Q: 12, K: 13 };
const c = (txt, b = 0) => {
  const naipe = txt.slice(-1);
  const v = txt.slice(0, -1);
  return { id: `${v}${naipe}-${b}`, valor: V[v] ?? Number(v), naipe };
};
const ids = (...cs) => cs.map((x) => x.id);

// Estado montado à mão: 3 jogadoras, vez de "ana".
function estado({ mesa = [], maos = {}, monte = [c('2P', 1)] } = {}) {
  return {
    jogadores: ['ana', 'bia', 'cris'].map((id) => ({ id, nome: id, mao: maos[id] ?? [c('9E', 1)] })),
    mesa, monte, vez: 0, primeiro: 0, vencedor: null, rodada: 1,
  };
}

test('baralho tem 104 cartas, ids únicos, sem coringas', () => {
  const b = criarBaralho();
  assert.equal(b.length, 104);
  assert.equal(new Set(b.map((x) => x.id)).size, 104);
});

test('trinca: mesmo valor sem repetir naipe', () => {
  assert.ok(ehTrinca([c('7C'), c('7O'), c('7E')]));
  assert.ok(ehTrinca([c('7C'), c('7O'), c('7E'), c('7P')]));
  assert.ok(!ehTrinca([c('7C'), c('7C', 1), c('7E')]), 'naipe repetido');
  assert.ok(!ehTrinca([c('7C'), c('7O')]), 'só 2');
  assert.ok(!ehTrinca([c('7C'), c('8O'), c('7E')]));
});

test('sequência: mesmo naipe, seguida, mínimo 3, Ás baixo ou alto sem dar a volta', () => {
  assert.ok(ehSequencia([c('5O'), c('3O'), c('4O')]));
  assert.ok(ehSequencia([c('AO'), c('2O'), c('3O')]), 'Ás, 2, 3');
  assert.ok(ehSequencia([c('QO'), c('KO'), c('AO')]), 'Dama, Rei, Ás');
  assert.ok(!ehSequencia([c('KO'), c('AO'), c('2O')]), 'Rei, Ás, 2 não vale');
  assert.ok(!ehSequencia([c('5O'), c('6O')]), 'só 2');
  assert.ok(!ehSequencia([c('5O'), c('6C'), c('7O')]), 'naipe diferente');
  assert.ok(!ehSequencia([c('5O'), c('5O', 1), c('6O')]), 'valor repetido');
});

test('nova partida: 9 cartas cada, monte com o resto, primeira sorteada', () => {
  const p = novaPartida([{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }], { semente: 1 });
  p.jogadores.forEach((j) => assert.equal(j.mao.length, 9));
  assert.equal(p.monte.length, 104 - 36);
  const primeiros = new Set(
    Array.from({ length: 30 }, (_, s) => novaPartida([{ id: 'a' }, { id: 'b' }, { id: 'c' }], { semente: s }).vez),
  );
  assert.equal(primeiros.size, 3, 'o sorteio varia quem começa');
});

test('descer 3 cartas formando jogo novo', () => {
  const s = estado({ maos: { ana: [c('7C'), c('7O'), c('7E'), c('2P')] } });
  const r = descer(s, 'ana', [ids(c('7C'), c('7O'), c('7E'))]);
  assert.ok(r.ok, r.erro);
  assert.equal(r.estado.jogadores[0].mao.length, 1);
  assert.equal(r.estado.vez, 1, 'vez passa para a próxima (sentido horário)');
  assert.equal(s.jogadores[0].mao.length, 4, 'estado original não muda');
});

test('nunca descer 2 cartas', () => {
  const s = estado({ maos: { ana: [c('7C'), c('7O'), c('2P')] } });
  const r = descer(s, 'ana', [ids(c('7C'), c('7O'))]);
  assert.ok(!r.ok);
  assert.match(r.erro, /só pode descer 1 ou 3/);
});

test('descer 1 carta completando trinca com o naipe que falta (fica com 4)', () => {
  const trinca = [c('7C'), c('7O'), c('7E')];
  const s = estado({ mesa: [trinca], maos: { ana: [c('7P'), c('2C')] } });
  const r = descer(s, 'ana', [ids(...trinca, c('7P'))]);
  assert.ok(r.ok, r.erro);
  assert.equal(r.estado.mesa[0].length, 4);
});

test('3 cartas divididas entre jogos da mesa (2 num, 1 noutro)', () => {
  const seq = [c('4O'), c('5O'), c('6O')];
  const trinca = [c('9C'), c('9O'), c('9E')];
  const s = estado({ mesa: [seq, trinca], maos: { ana: [c('7O'), c('8O'), c('9P'), c('KC')] } });
  const r = descer(s, 'ana', [ids(...seq, c('7O'), c('8O')), ids(...trinca, c('9P'))]);
  assert.ok(r.ok, r.erro);
  assert.deepEqual(r.estado.jogadores[0].mao.map((x) => x.id), ['KC-0']);
});

test('mexer na mesa: separar uma sequência para encaixar cartas da mão', () => {
  // Mesa: 3 a 7 de copas. Ana tira o 7 de copas da sequência e forma
  // uma trinca de 7 com 3 cartas da mão (ouros, espadas, paus).
  const seq = [c('3C'), c('4C'), c('5C'), c('6C'), c('7C')];
  const s = estado({ mesa: [seq], maos: { ana: [c('7O'), c('7E'), c('7P'), c('KP')] } });
  const r = descer(s, 'ana', [
    ids(c('3C'), c('4C'), c('5C'), c('6C')),
    ids(c('7C'), c('7O'), c('7E'), c('7P')),
  ]);
  assert.ok(r.ok, r.erro);
  assert.equal(r.estado.mesa.length, 2);
  assert.deepEqual(r.estado.jogadores[0].mao.map((x) => x.id), ['KP-0']);

  // O mesmo mexe com só 2 cartas da mão é recusado.
  const r2 = descer(s, 'ana', [
    ids(c('3C'), c('4C'), c('5C'), c('6C')),
    ids(c('7C'), c('7O'), c('7E')),
  ]);
  assert.ok(!r2.ok);
});

test('mexer deixando carta sozinha ou em dupla é recusado e a mesa não muda', () => {
  const seq = [c('3C'), c('4C'), c('5C'), c('6C')];
  const s = estado({ mesa: [seq], maos: { ana: [c('6O'), c('6E'), c('KP')] } });
  const r = descer(s, 'ana', [ids(c('3C'), c('4C'), c('5C')), ids(c('6C'), c('6O'), c('6E'))]);
  assert.ok(!r.ok, 'só 2 cartas novas');
  const s2 = estado({ mesa: [seq], maos: { ana: [c('5O'), c('5E'), c('5P'), c('KP')] } });
  const r2 = descer(s2, 'ana', [ids(c('3C'), c('4C')), ids(c('6C')), ids(c('5C'), c('5O'), c('5E'), c('5P'))]);
  assert.ok(!r2.ok);
  assert.match(r2.erro, /Jogo inválido/);
  assert.equal(s2.mesa[0].length, 4, 'mesa original intacta');
});

test('não pode tirar carta da mesa nem usar carta que não tem', () => {
  const seq = [c('3C'), c('4C'), c('5C'), c('6C')];
  const s = estado({ mesa: [seq], maos: { ana: [c('7C'), c('KP')] } });
  const r = descer(s, 'ana', [ids(c('4C'), c('5C'), c('6C'), c('7C'))]);
  assert.ok(!r.ok);
  assert.match(r.erro, /mesa pode sair/);
  const r2 = descer(s, 'ana', [ids(...seq, c('7C', 1))]);
  assert.ok(!r2.ok);
});

test('comprar: pega 1 do monte e a vez acaba; monte vazio só passa a vez', () => {
  const s = estado({ maos: { ana: [c('KP')] }, monte: [c('2O'), c('3O')] });
  const r = comprar(s, 'ana');
  assert.ok(r.ok);
  assert.equal(r.carta.id, '3O-0');
  assert.equal(r.estado.jogadores[0].mao.length, 2);
  assert.equal(r.estado.vez, 1);
  const r2 = comprar(r.estado, 'ana');
  assert.ok(!r2.ok, 'não pode jogar fora da vez');
  const vazio = comprar(estado({ monte: [] }), 'ana');
  assert.ok(vazio.ok);
  assert.equal(vazio.carta, null);
});

test('vence quem esvazia a mão; depois disso ninguém joga', () => {
  const s = estado({ maos: { ana: [c('7C'), c('7O'), c('7E')] } });
  const r = descer(s, 'ana', [ids(c('7C'), c('7O'), c('7E'))]);
  assert.ok(r.ok);
  assert.equal(r.estado.vencedor, 'ana');
  assert.ok(!comprar(r.estado, 'bia').ok);
});

test('visão da jogadora esconde a mão das outras', () => {
  const v = visaoDoJogador(estado(), 'bia');
  assert.ok(v.jogadores[1].mao);
  assert.equal(v.jogadores[0].mao, undefined);
  assert.equal(v.jogadores[0].cartas, 1);
});

test('ordenar mão por naipe e por valor', () => {
  const mao = [c('KO'), c('2C'), c('AO'), c('2O')];
  assert.deepEqual(ordenarMao(mao, 'naipe').map((x) => x.id), ['2C-0', 'AO-0', '2O-0', 'KO-0']);
  assert.deepEqual(ordenarMao(mao, 'valor').map((x) => x.id), ['AO-0', '2C-0', '2O-0', 'KO-0']);
});

test('simulação: partida aleatória respeita contagem de cartas', () => {
  let p = novaPartida([{ id: 'a' }, { id: 'b' }, { id: 'c' }], { semente: 42 });
  for (let i = 0; i < 60 && !p.vencedor; i++) p = comprar(p, p.jogadores[p.vez].id).estado;
  const total = p.monte.length + p.mesa.flat().length + p.jogadores.reduce((n, j) => n + j.mao.length, 0);
  assert.equal(total, 104);
});
