// Menajer maç motoru: dakika dakika simülasyon. Görselleştirmeden bağımsız (Node'da da çalışır: kalibrasyon testi).
// Her dakika: topa sahip olma orta saha gücünden, pozisyon sayısı hücum / savunma oranından, şut kalitesi (gol beklentisi)
// rastgele bir pozisyon türünden, gol de kalecinin gücünden. Taktik (diziliş, oyun stili, pres) ve yorgunluk bu güçleri değiştirir.
(function(root){
"use strict";

const FORMATIONS = {
  "4-4-2":   {D:[[.2,.14],[.2,.38],[.2,.62],[.2,.86]], O:[[.45,.14],[.43,.38],[.43,.62],[.45,.86]], F:[[.7,.38],[.7,.62]]},
  "4-3-3":   {D:[[.2,.14],[.2,.38],[.2,.62],[.2,.86]], O:[[.42,.3],[.4,.5],[.42,.7]], F:[[.7,.16],[.74,.5],[.7,.84]]},
  "4-2-3-1": {D:[[.2,.14],[.2,.38],[.2,.62],[.2,.86]], O:[[.37,.38],[.37,.62],[.56,.18],[.56,.5],[.56,.82]], F:[[.75,.5]]},
  "3-5-2":   {D:[[.2,.26],[.19,.5],[.2,.74]], O:[[.45,.08],[.4,.32],[.38,.5],[.4,.68],[.45,.92]], F:[[.7,.38],[.7,.62]]},
  "5-3-2":   {D:[[.24,.08],[.19,.3],[.18,.5],[.19,.7],[.24,.92]], O:[[.42,.3],[.4,.5],[.42,.7]], F:[[.68,.38],[.68,.62]]},
};
const STYLES = {savunma:{att:.84, def:1.12, tempo:.9}, dengeli:{att:1, def:1, tempo:1}, hucum:{att:1.1, def:.92, tempo:1.08}};
const PRESS = {dusuk:{mid:.95, tire:.8, leak:.97}, orta:{mid:1, tire:1, leak:1}, yuksek:{mid:1.05, tire:1.6, leak:1.07}};
const HOME = 1.035;                      // ev sahibi avantajı (orta saha ve hücum)
const BASE_SHOTS = .126;                 // eşit iki takımda dakikada takım başına şut ≈ 12 / 90

// Diziliş için en iyi 11: kaleci + mevki mevki en yüksek genel puan; eksikse en yakın mevkiden
function pickXI(team, formation){
  const f = FORMATIONS[formation], pool = team.oyuncular.slice(), used = new Set();
  const take = (pos, n, alt) => {
    const out = [];
    const byPos = p => p.m === pos ? 1000 + p.g : alt(p);
    while(out.length < n){
      const c = pool.filter(p => !used.has(p.id) && p.m !== "K").sort((a, b) => byPos(b) - byPos(a))[0];
      if(!c) break; used.add(c.id); out.push(c);
    }
    return out;
  };
  const gk = pool.filter(p => p.m === "K").sort((a, b) => b.ka - a.ka)[0] || pool[0];
  used.add(gk.id);
  const D = take("D", f.D.length, p => p.sa), O = take("O", f.O.length, p => p.pa), F = take("F", f.F.length, p => p.hu);
  return {gk, D, O, F, bench: pool.filter(p => !used.has(p.id)).sort((a, b) => b.g - a.g)};
}

// lineup: {gk: id, D: [id…], O: [id…], F: [id…]} — kullanıcının kurduğu 11 (dizilişin yer sayısına uymalı)
function fromLineup(team, formation, L){
  const f = FORMATIONS[formation], by = Object.fromEntries(team.oyuncular.map(p => [p.id, p]));
  if(!L || !by[L.gk] || ["D", "O", "F"].some(k => !L[k] || L[k].length !== f[k].length || L[k].some(id => !by[id]))) return null;
  const ids = [L.gk, ...L.D, ...L.O, ...L.F];
  if(new Set(ids).size !== ids.length) return null;
  return {gk: by[L.gk], D: L.D.map(i => by[i]), O: L.O.map(i => by[i]), F: L.F.map(i => by[i]),
          bench: team.oyuncular.filter(p => !ids.includes(p.id)).sort((a, b) => b.g - a.g)};
}
function makeSide(team, tac, lineup){
  const x = fromLineup(team, tac.formation, lineup) || pickXI(team, tac.formation), f = FORMATIONS[tac.formation];
  const mk = (p, line, slot) => ({p, line, slot, energy: 100, yellow: 0, off: false, goals: 0, assists: 0, shots: 0, saves: 0, phase: Math.random() * 6.28});
  const xi = [mk(x.gk, "K", [.04, .5]), ...x.D.map((p, k) => mk(p, "D", f.D[k])), ...x.O.map((p, k) => mk(p, "O", f.O[k])), ...x.F.map((p, k) => mk(p, "F", f.F[k]))];
  return {team, tac: {...tac}, xi, bench: x.bench.map(p => mk(p, p.m, null)), subs: 0, out: []};
}

// Taktik değişince oyuncular yeni dizilişin yerlerine (mevkiye göre) yeniden dağıtılır; kimse oyundan çıkmaz
function reshape(side, formation){
  const f = FORMATIONS[formation], on = side.xi.filter(s => !s.off && s.line !== "K");
  side.tac.formation = formation;
  const want = [...f.D.map(s => ["D", s]), ...f.O.map(s => ["O", s]), ...f.F.map(s => ["F", s])];
  const left = on.slice();
  const fit = (s, line) => (s.p.m === line ? 100 : 0) + {D: s.p.sa, O: s.p.pa, F: s.p.hu}[line];
  for(const [line, slot] of want){
    if(!left.length) break;
    left.sort((a, b) => fit(b, line) - fit(a, line));
    const s = left.shift(); s.line = line; s.slot = slot;
  }
}

const eff = s => 0.84 + 0.16 * s.energy / 100;                     // yorgunluk: %100 → tam güç, %0 → %84
const ATTR = {at: p => .72 * p.hu + .16 * (p.dr ?? p.hu) + .12 * (p.hz ?? p.hu), md: p => .82 * p.pa + .18 * (p.dr ?? p.pa)};
const val = (s, k) => {                                              // mevkisi dışında oynayan biraz düşer
  const v = (ATTR[k] ? ATTR[k](s.p) : s.p[k]) * eff(s);
  return s.line === "K" || s.line === s.p.m || s.p.m === "K" ? v : v * .93;
};

function strengths(side){
  const on = side.xi.filter(s => !s.off), L = l => on.filter(s => s.line === l);
  const D = L("D"), O = L("O"), F = L("F"), K = L("K")[0];
  const wavg = (parts) => { let a = 0, w = 0; for(const [arr, k, wt] of parts) for(const s of arr){ a += val(s, k) * wt; w += wt; } return w ? a / w : 40; };
  const st = STYLES[side.tac.style], pr = PRESS[side.tac.press];
  const attVol = (F.length + .5 * O.length + .15 * D.length) / 4.6;
  const defVol = (D.length + .5 * O.length + .1 * F.length) / 6.2;
  const midVol = (O.length + .4 * D.length + .4 * F.length) / 6.4;
  return {
    att: wavg([[F, "at", 1], [O, "at", .5], [D, "at", .15]]) * Math.pow(attVol, .35) * st.att,
    mid: wavg([[O, "md", 1], [D, "md", .4], [F, "md", .4]]) * Math.pow(midVol, .35) * pr.mid,
    def: wavg([[D, "sa", 1], [O, "sa", .5], [F, "sa", .1]]) * Math.pow(defVol, .35) * st.def,
    gk: K ? val(K, "ka") : 30, tempo: st.tempo, leak: pr.leak, n: on.length,
  };
}

function newMatch(homeTeam, homeTac, awayTeam, awayTac, homeLineup, awayLineup){
  return {sides: [makeSide(homeTeam, homeTac, homeLineup), makeSide(awayTeam, awayTac, awayLineup)], minute: 0, score: [0, 0], log: [],
    stats: {poss: [0, 0], shots: [0, 0], sot: [0, 0], xg: [0, 0], corners: [0, 0], yellow: [0, 0], red: [0, 0], fouls: [0, 0], offside: [0, 0]},
    auto: [true, true], done: false};
}

function pickW(arr, w, r = Math.random){
  const ws = arr.map(w), t = ws.reduce((a, b) => a + b, 0); let x = r() * t;
  for(let i = 0; i < arr.length; i++){ x -= ws[i]; if(x <= 0) return arr[i]; }
  return arr[arr.length - 1];
}

// Bir dakikayı oyna → bu dakikanın olayları. M.poss: dakikanın çoğunda topun kimde olduğu (görselleştirme için)
function simMinute(M, R = Math.random){
  const m = ++M.minute, ev = [];
  const S = M.sides.map(strengths);
  S[0].mid *= HOME; S[0].att *= HOME;
  const pm = [Math.pow(S[0].mid, 3), Math.pow(S[1].mid, 3)];
  const share0 = pm[0] / (pm[0] + pm[1]);
  M.poss = R() < share0 ? 0 : 1;
  M.stats.poss[M.poss]++;
  const tempo = S[0].tempo * S[1].tempo;
  for(const t of [0, 1]){
    const o = 1 - t, share = t ? 1 - share0 : share0;
    const ratio = S[t].att / S[o].def;
    const lam = BASE_SHOTS * tempo * (2 * share) * Math.pow(ratio, 1.7) * (S[o].leak) * (S[t].n / 11) / (S[o].n / 11 + .0001) ** .5;
    if(R() >= lam) continue;
    // pozisyon: net gol fırsatı / normal / uzaktan
    const kind = pickW(["net", "normal", "uzak"], k => ({net: .13 * ratio, normal: .6, uzak: .27 / ratio})[k], R);
    let xg = {net: .3 + .25 * R(), normal: .06 + .1 * R(), uzak: .02 + .04 * R()}[kind] * Math.min(1.5, Math.pow(ratio, .6));
    xg = Math.min(.8, xg);
    const side = M.sides[t], on = side.xi.filter(s => !s.off && s.line !== "K");
    const shooter = pickW(on, s => Math.pow(val(s, "hu"), 3) * ({F: 1, O: .42, D: .1}[s.line]), R);
    const assist = R() < .72 ? pickW(on.filter(s => s !== shooter), s => Math.pow(val(s, "pa"), 2.5) * ({F: .7, O: 1, D: .35}[s.line]), R) : null;
    const gkMod = Math.pow(75 / S[o].gk, 1.3);
    M.stats.shots[t]++; M.stats.xg[t] += xg; shooter.shots++;
    const gkSlot = M.sides[o].xi.find(s => s.line === "K" && !s.off);
    if(R() < xg * gkMod){
      M.score[t]++; M.stats.sot[t]++; shooter.goals++; if(assist) assist.assists++;
      ev.push({m, type: "gol", side: t, player: shooter, assist, xg, kind});
    } else {
      const onT = R() < .3 + .35 * xg + (kind === "net" ? .15 : 0);
      if(onT){ M.stats.sot[t]++; if(gkSlot) gkSlot.saves++; ev.push({m, type: "kurtaris", side: t, player: shooter, keeper: gkSlot, xg, kind}); }
      else ev.push({m, type: R() < .35 ? "blok" : "aut", side: t, player: shooter, xg, kind});
      if(R() < .36){ M.stats.corners[t]++; ev.push({m, type: "korner", side: t}); }
    }
  }
  // oyun içinden korner (orta kesildi, savunma auta attı): hücum eden tarafa, gücüyle orantılı
  for(const t of [0, 1]){
    const share = t ? 1 - share0 : share0;
    if(R() < .017 * 2 * share * Math.pow(S[t].att / S[1 - t].def, 1.2)){ M.stats.corners[t]++; ev.push({m, type: "korner", side: t, open: true}); }
  }
  // fauller ve kartlar: her faul bir olay (faul yapan oyuncuyla); kart o faulden çıkar
  for(const t of [0, 1]){
    const side = M.sides[t], pr = PRESS[side.tac.press];
    if(R() < .13 * pr.tire ** .6){
      M.stats.fouls[t]++;
      const on = side.xi.filter(s => !s.off);
      const s = pickW(on, s => ({K: .1, D: 1.3, O: 1, F: .6}[s.line]), R);
      const f = {m, type: "faul", side: t, player: s};
      ev.push(f);
      if(R() < .17){
        s.yellow++; M.stats.yellow[t]++;
        if(s.yellow >= 2){ s.off = true; M.stats.red[t]++; f.card = {m, type: "kirmizi", side: t, player: s, second: true}; }
        else f.card = {m, type: "sari", side: t, player: s};
        ev.push(f.card);
      } else if(R() < .0025 && s.line !== "K"){
        s.off = true; M.stats.red[t]++; f.card = {m, type: "kirmizi", side: t, player: s}; ev.push(f.card);
      }
    }
  }
  // yorgunluk
  for(const side of M.sides){
    const pr = PRESS[side.tac.press];
    for(const s of side.xi) if(!s.off && s.line !== "K")
      s.energy = Math.max(0, s.energy - (.26 + .3 * (100 - s.p.ko) / 40) * pr.tire * (side.tac.style === "hucum" ? 1.08 : 1));
  }
  // otomatik oyuncu değişikliği (60', 70', 80'; en yorgun → yedeklerden aynı mevkinin en iyisi)
  for(const t of [0, 1]) if(M.auto[t] && (m === 60 || m === 70 || m === 80)){
    const side = M.sides[t];
    for(let k = 0; k < 2 && side.subs < 5; k++){
      const tired = side.xi.filter(s => !s.off && s.line !== "K" && s.energy < 72).sort((a, b) => a.energy - b.energy)[0];
      if(!tired) break;
      const inn = bestSub(side, tired.line);
      if(!inn) break;
      ev.push(sub(M, t, tired, inn));
    }
  }
  if(m === 90){ M.done = true; ev.push({m, type: "bitis"}); }
  else if(m === 45) ev.push({m, type: "devre"});
  M.log.push(...ev);
  return ev;
}

function bestSub(side, line){
  const k = {D: "sa", O: "pa", F: "hu"}[line];
  return side.bench.filter(b => b.p.m !== "K").sort((a, b) => (b.p.m === line ? 100 : 0) + b.p[k] - ((a.p.m === line ? 100 : 0) + a.p[k]))[0];
}
function sub(M, t, out, inn){
  const side = M.sides[t];
  side.bench = side.bench.filter(b => b !== inn);
  const i = side.xi.indexOf(out);
  Object.assign(inn, {line: out.line, slot: out.slot, energy: 100});
  side.xi[i] = inn; side.out.push(out); side.subs++;
  return {m: M.minute, type: "degisiklik", side: t, player: inn, out};
}

// Maç puanı (6,0 tabanlı): gol, asist, şut, kurtarış, kart; kaleci yediği golle düşer
function rating(M, t, s){
  let r = 6.2 + 1.1 * s.goals + .6 * s.assists + .15 * s.shots + .35 * s.saves + .12 * (s.drb || 0) - .5 * s.yellow - (s.off && s.yellow < 2 ? 1.5 : s.off ? 1.2 : 0);
  if(s.line === "K" || s.line === "D") r -= .3 * M.score[1 - t] - (M.score[1 - t] === 0 ? .5 : 0);
  r += .25 * (M.score[t] - M.score[1 - t]);
  return Math.max(3, Math.min(10, r));
}

const API = {FORMATIONS, STYLES, PRESS, pickXI, fromLineup, makeSide, reshape, strengths, newMatch, simMinute, bestSub, sub, rating, val};
if(typeof module !== "undefined") module.exports = API; else root.Motor = API;
})(typeof window !== "undefined" ? window : globalThis);
