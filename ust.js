// Tahmin Masası ortak üst çubuk (19 Ara 2026). Her sayfada aynı: bölüm bağlantıları, site bağlantıları, Kupon Ligi hesabı.
// Aşağı kaydırınca gizlenir, yukarı kaydırınca hemen gelir; 1100px altında bağlantılar hamburger menüye girer.
// Kullanım: <script>window.UST_AYAR = {sayfa: "tahmin", bolumler: [["#maclar", "Maçlar", "maclar"], …]}</script><script src="/ust.js"></script>
//   sayfa: tahmin | oyun | kupa | kuponligi (kendi bağlantısı site listesinde gösterilmez)
//   kendi: true → hesap bilgisini sayfa verir (UST.set), çubuk /ben çağırmaz (Kupon Ligi)
//   temalar: true → 🎨 tema seçimi (renkleri sayfa tanımlar: :root[data-tema=…]; seçim localStorage kl_tema)
//   marka / markaHref: soldaki ad ve bağlantısı (varsayılan "Tahmin Masası", ana sayfa)
// Sayfaya açılan API: UST.aktif(anahtar) geçerli bölüm · UST.set(veri | null) hesap · UST.kapat() menüleri kapat.
// Çubuğun görünen yüksekliği CSS'te --tbh (0px ya da 56px): yapışkan öğeler top:var(--tbh,0px) kullanır.
(() => {
  const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const API = LOCAL ? "http://127.0.0.1:8787" : "https://kuponligi-api.kaankara.com.tr";
  const HOME = LOCAL ? "/tahmin.html" : "/", KL = "/oyun/kuponligi/", BOT = "Tahmin Masası";
  const cfg = window.UST_AYAR || {};
  const SITE = [[HOME, "Tahmin", "tahmin"], ["/oyun/", "Oyunlar", "oyun"], [KL, "Kupon Ligi", "kuponligi"],
    [KL + "#oyuncu/" + encodeURIComponent(BOT), "Bot", "bot", "Tahmin Masası modelinin Kupon Ligi kuponları"]];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"})[c]);
  const f2 = x => Number(x || 0).toLocaleString("tr-TR", {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const avColor = s => `hsl(${[...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 360} 45% 42%)`;

  const css = `
:root{--tb:56px}
body{padding-top:var(--tb)}
.tb{position:fixed;top:0;left:0;right:0;z-index:40;background:var(--surface);border-bottom:1px solid var(--line);transition:transform .22s ease,box-shadow .22s;font-family:var(--f-body)}
.tb.off{transform:translateY(-100%)}
.tb.sh{box-shadow:0 4px 18px rgb(0 0 0 / .08)}
.tb-in{max-width:1500px;margin:0 auto;height:var(--tb);display:flex;align-items:center;gap:10px;padding:0 max(14px,env(safe-area-inset-left,0px))}
.tb-brand{font-family:var(--f-display);font-weight:700;font-size:20px;line-height:1;color:var(--ink);text-decoration:none;white-space:nowrap;margin-right:8px}
.tb-brand i{font-style:normal;color:var(--model)}
.tb-nav{display:flex;align-items:center;gap:2px;flex:1;min-width:0}
.tb-nav a{color:var(--ink);text-decoration:none;font-size:14px;font-weight:600;line-height:1.3;padding:7px 11px;border-radius:7px;white-space:nowrap}
.tb-nav a:hover{background:var(--cell,rgb(127 127 127 / .13))}
.tb-nav a[aria-current]{color:var(--model);background:var(--model-soft)}
.tb-nav a:focus-visible,.tb-pb:focus-visible,.tb-ham:focus-visible{outline:2px solid var(--model);outline-offset:2px}
.tb-sep{width:1px;height:20px;background:var(--line);margin:0 6px;flex:none}
.tb-ham{display:none;border:1px solid var(--line);background:var(--surface);color:var(--ink);border-radius:8px;width:40px;height:38px;cursor:pointer;place-items:center;flex:none;padding:0}
.tb-ham i,.tb-ham i::before,.tb-ham i::after{display:block;width:18px;height:2px;background:currentColor;border-radius:2px;position:relative;transition:transform .2s}
.tb-ham i::before,.tb-ham i::after{content:"";position:absolute;left:0}
.tb-ham i::before{top:-6px} .tb-ham i::after{top:6px}
.tb-ham[aria-expanded="true"] i{background:transparent}
.tb-ham[aria-expanded="true"] i::before{transform:translateY(6px) rotate(45deg)}
.tb-ham[aria-expanded="true"] i::after{transform:translateY(-6px) rotate(-45deg)}
.tb-me{position:relative;margin-left:auto;display:flex;gap:6px;align-items:center;flex:none}
.tb-tema{position:relative;margin-left:auto;flex:none}
.tb-tema~.tb-me{margin-left:0}
.tb-tema .tb-tb{display:grid;font-size:18px}
.tb-tema .tb-menu{width:200px}
.tb-menu button[data-tema-k]{display:flex;align-items:center;gap:10px}
.tb-menu button[data-tema-k] i{width:18px;height:18px;border-radius:50%;border:1px solid var(--line);flex:none}
.tb-menu button[data-tema-k][aria-pressed="true"]{background:var(--model-soft);font-weight:600}
.tb-me .tb-b{font:600 13.5px var(--f-body);border:1px solid var(--line);background:var(--surface);color:var(--ink);border-radius:7px;padding:7px 12px;text-decoration:none;white-space:nowrap}
.tb-me .tb-b.pri{background:var(--model);border-color:var(--model);color:var(--surface)}
.tb-pb{display:flex;align-items:center;gap:8px;border:1px solid var(--line);background:var(--surface);border-radius:999px;padding:3px 12px 3px 3px;cursor:pointer;color:var(--ink);font:inherit;max-width:230px}
.tb-pb:hover,.tb-pb[aria-expanded="true"]{border-color:var(--model)}
.tb .av{width:38px;height:38px;border-radius:50%;display:grid;place-items:center;font-weight:700;color:#fff;flex:none;font-size:13px;overflow:hidden}
.tb .av img{width:100%;height:100%;object-fit:cover;display:block}
.tb-pt{display:grid;line-height:1.15;text-align:left;min-width:0}
.tb-pt b{font-size:13.5px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tb-pt small{font-size:11.5px;color:var(--muted);font-family:var(--f-num);white-space:nowrap}
.tb-pb .car{font-size:10px;color:var(--muted)}
.tb-menu{position:absolute;right:0;top:calc(100% + 8px);width:260px;background:var(--surface);border:1px solid var(--line);border-radius:10px;box-shadow:0 14px 36px rgb(0 0 0 / .2);padding:6px;display:grid}
.tb-menu[hidden]{display:none}
.tb-menu a,.tb-menu button{border:0;background:none;font:inherit;text-align:left;cursor:pointer;padding:9px 12px;border-radius:7px;font-size:14.5px;line-height:1.3;color:var(--ink);text-decoration:none}
.tb-menu a:hover,.tb-menu button:hover{background:var(--cell,rgb(127 127 127 / .13))}
.tb-menu .sil{color:var(--miss)}
.tb-menu hr{border:0;border-top:1px solid var(--line);margin:4px 6px}
.tb-mh{padding:8px 12px 10px;display:grid;gap:6px}
.tb-mh .who{display:flex;gap:10px;align-items:center}
.tb-mh .who b{font-size:15px}
.tb-mh dl{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:0}
.tb-mh dl div{background:var(--cell,rgb(127 127 127 / .13));border-radius:6px;padding:5px 8px;display:grid}
.tb-mh dt{font-size:11px;color:var(--muted)} .tb-mh dd{margin:0;font-family:var(--f-num);font-weight:600;font-size:14px}
.tb-mh small{font-size:12.5px;color:var(--muted)}
@media (max-width:1100px){
  .tb-ham{display:grid}
  .tb-nav{display:none;position:absolute;top:var(--tb);left:0;right:0;flex-direction:column;align-items:stretch;background:var(--surface);border-bottom:1px solid var(--line);padding:8px max(12px,env(safe-area-inset-left,0px)) 12px;box-shadow:0 14px 30px rgb(0 0 0 / .16);max-height:calc(100vh - var(--tb));overflow:auto}
  .tb-nav.open{display:flex}
  .tb-nav a{padding:12px;font-size:16px}
  .tb-sep{width:auto;height:1px;margin:6px 4px}
}
@media (max-width:480px){ .tb-brand{font-size:18px;margin-right:0} .tb-pt b{max-width:90px} .tb-pb{padding-right:8px} .tb-pb .car{display:none} .tb-me .tb-b{padding:7px 10px} }
@media print{ .tb{display:none} body{padding-top:0} }`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
  document.documentElement.style.setProperty("--tbh", "var(--tb)");

  const TEMALAR = [["", "Otomatik", "#f2f5f3", "#0f1613"], ["acik", "Açık", "#ffffff", "#0f6b5c"], ["koyu", "Koyu", "#16201b", "#4fc1a9"],
    ["cim", "Çim saha", "#11492c", "#ffffff"], ["altin", "Gece altın", "#0b0a07", "#e4b83c"], ["gs", "Sarı-kırmızı", "#a90432", "#fdb912"],
    ["fb", "Sarı-lacivert", "#0f1d4d", "#ffed00"], ["bjk", "Siyah-beyaz", "#0a0a0a", "#ffffff"], ["ts", "Bordo-mavi", "#7a1740", "#6cc6ee"]];
  const tema = () => document.documentElement.dataset.tema || "";
  const temaHtml = () => !cfg.temalar ? "" : `<div class="tb-tema"><button class="tb-ham tb-tb" id="tb-tb" type="button" aria-label="Tema seç" title="Tema" aria-haspopup="true" aria-expanded="false">🎨</button>
    <div class="tb-menu" id="tb-tm" hidden>${TEMALAR.map(([k, ad, a, b]) => `<button type="button" data-tema-k="${k}" aria-pressed="${tema() === k}"><i style="background:linear-gradient(135deg,${a} 50%,${b} 50%)"></i>${ad}</button>`).join("")}</div></div>`;
  function temaSec(k){
    if (k) document.documentElement.dataset.tema = k; else delete document.documentElement.dataset.tema;
    try { k ? localStorage.setItem("kl_tema", k) : localStorage.removeItem("kl_tema"); } catch (_) {}
    document.querySelectorAll("[data-tema-k]").forEach(b => b.setAttribute("aria-pressed", b.dataset.temaK === k));
  }
  let me = undefined, aktif = cfg.aktif || null, root = null;   // me: undefined = bilinmiyor, null = giriş yok

  function navHtml(){
    const b = (cfg.bolumler || []).map(([h, ad, k]) => `<a href="${h}" data-k="${k}">${esc(ad)}</a>`).join("");
    const s = SITE.filter(x => x[2] !== cfg.sayfa).map(([h, ad, k, t]) => `<a href="${h}" data-k="${k}"${t ? ` title="${t}"` : ""}>${ad}</a>`).join("");
    return b + (b ? `<span class="tb-sep" aria-hidden="true"></span>` : "") + s;
  }
  function meHtml(){
    if (me === undefined) return "";
    const on = cfg.sayfa === "kuponligi" ? "" : KL;
    if (!me) return `<a class="tb-b" href="${on}#giris">Giriş</a><a class="tb-b pri" href="${on}#kayit">Kayıt ol</a>`;
    const ilk = esc([...me.ad][0].toLocaleUpperCase("tr")), pp = /^[a-z0-9-]{1,30}\.(svg|png|webp|jpg)$/.test(me.pp || "") ? `<img src="/pp/${me.pp}" alt="" data-h="${ilk}" onerror="this.replaceWith(this.dataset.h)">` : ilk,
      av = `<span class="av" style="background:${avColor(me.ad)}">${pp}</span>`;
    const sira = me.sira === undefined ? "Kupon Ligi" : me.sira ? `#${me.sira} · ${f2(me.puan)} puan` : "henüz sıralamada değil";
    return `<button class="tb-pb" id="tb-pb" type="button" aria-haspopup="true" aria-expanded="false" aria-controls="tb-menu" title="Kupon Ligi hesabın">
        ${av}<span class="tb-pt"><b>${esc(me.ad)}</b><small>${sira}</small></span><span class="car" aria-hidden="true">▼</span></button>
      <div class="tb-menu" id="tb-menu" hidden>
        <div class="tb-mh"><div class="who">${av}<b>${esc(me.ad)}</b></div>
          <dl><div><dt>Genel</dt><dd>${me.sira ? "#" + me.sira : "–"}</dd></div><div><dt>Bu hafta</dt><dd>${me.hsira ? "#" + me.hsira : "–"}</dd></div><div><dt>Bugün</dt><dd>${me.bugun ?? 0}/${me.gunluk ?? 3}</dd></div></dl>
          <small>Kupon Ligi · ${f2(me.puan)} puan${me.oyuncu ? ` · ${me.oyuncu} oyuncu arasında` : ""}</small></div>
        <hr><a href="${on}#oyuncu/${encodeURIComponent(me.ad)}">👤 Profilim ve kuponlarım</a>
        ${cfg.sayfa === "kuponligi" ? "" : `<a href="${KL}">🎟️ Kupon yap</a>`}
        <a href="${on}#hesap:pp">🖼️ Profil resmim</a>
        <a href="${on}#hesap:fav">⭐ Favori takımlarım</a>
        <a href="${on}#hesap:sifre">🔑 Şifremi değiştir</a>
        <a href="${on}#hesap:kod">🧾 Kurtarma kodu</a>
        <a href="${on}#gizlilik">📄 Gizlilik</a>
        <hr><button type="button" data-tb="cikis">↩ Çıkış yap</button>
        <a href="${on}#hesap:sil" class="sil">Hesabı sil</a>
      </div>`;
  }
  function render(){
    if (!document.body) return;
    if (!root) {
      document.body.insertAdjacentHTML("afterbegin", `<div class="tb" id="tb"><div class="tb-in">
        <button class="tb-ham" id="tb-ham" type="button" aria-label="Menü" aria-expanded="false" aria-controls="tb-nav"><i></i></button>
        <a class="tb-brand" href="${cfg.markaHref || HOME}">${cfg.marka || "Tahmin <i>Masası</i>"}</a>
        <nav class="tb-nav" id="tb-nav" aria-label="Site menüsü">${navHtml()}</nav>
        ${temaHtml()}<div class="tb-me" id="tb-me"></div></div></div>`);
      root = document.getElementById("tb");
      bind();
    }
    document.getElementById("tb-me").innerHTML = meHtml();
    mark();
  }
  function mark(){
    if (!root) return;
    const botNow = cfg.sayfa === "kuponligi" && decodeURIComponent(location.hash) === "#oyuncu/" + BOT;
    root.querySelectorAll(".tb-nav a[data-k]").forEach(a => a.toggleAttribute("aria-current",
      a.dataset.k === "bot" ? botNow : !botNow && a.dataset.k === aktif));
  }
  function kapat(){
    if (!root) return;
    const mn = document.getElementById("tb-menu"), pb = document.getElementById("tb-pb");
    if (mn) mn.hidden = true; if (pb) pb.setAttribute("aria-expanded", "false");
    const tm = document.getElementById("tb-tm"); if (tm) { tm.hidden = true; document.getElementById("tb-tb").setAttribute("aria-expanded", "false"); }
    document.getElementById("tb-nav").classList.remove("open"); document.getElementById("tb-ham").setAttribute("aria-expanded", "false");
  }
  async function cikis(){
    const t = localStorage.getItem("kl_token");
    if (t) fetch(API + "/cikis", {method: "POST", headers: {"Content-Type": "application/json", Authorization: "Bearer " + t}, body: "{}"}).catch(() => {});
    localStorage.removeItem("kl_token"); localStorage.removeItem("kl_ad"); sessionStorage.removeItem("ust_ben");
    me = null; render();
    window.dispatchEvent(new Event("ust:cikis"));                // Kupon Ligi kendi durumunu temizler
  }
  function bind(){
    document.addEventListener("click", e => {
      const pb = e.target.closest("#tb-pb"), hm = e.target.closest("#tb-ham");
      const tb = e.target.closest("#tb-tb"), sec = e.target.closest("[data-tema-k]");
      if (tb) { const mn = document.getElementById("tb-tm"), open = mn.hidden; kapat(); mn.hidden = !open; tb.setAttribute("aria-expanded", open); return; }
      if (sec) { temaSec(sec.dataset.temaK); return; }                  // menü açık kalır: temalar denenebilsin
      if (pb) { const mn = document.getElementById("tb-menu"), open = mn.hidden; kapat(); mn.hidden = !open; pb.setAttribute("aria-expanded", open); return; }
      if (hm) { const nav = document.getElementById("tb-nav"), open = !nav.classList.contains("open"); kapat(); nav.classList.toggle("open", open); hm.setAttribute("aria-expanded", open); return; }
      if (e.target.closest("[data-tb=cikis]")) { kapat(); cikis(); return; }
      if (!e.target.closest(".tb-menu") || e.target.closest("a,button")) kapat();
    });
    document.addEventListener("keydown", e => { if (e.key === "Escape") kapat(); });
    window.addEventListener("hashchange", mark);
    let lastY = scrollY;
    const set = off => {
      if (root.classList.contains("off") === off) return;
      root.classList.toggle("off", off);
      document.documentElement.style.setProperty("--tbh", off ? "0px" : "var(--tb)");
      if (off) kapat();
    };
    addEventListener("scroll", () => {
      const y = Math.max(0, scrollY);
      if (y < lastY || y < 40) set(false);                       // nereden olursa olsun yukarı kaydırınca hemen gelir
      else if (y > lastY + 3) set(true);
      root.classList.toggle("sh", y > 4);
      lastY = y;
    }, {passive: true});
  }
  // Hesap: Kupon Ligi kendisi verir; öbür sayfalar /ben'i sorar (3 dk oturum önbelleği)
  async function yukle(){
    const t = localStorage.getItem("kl_token");
    if (!t) { me = null; return render(); }
    try {
      const c = JSON.parse(sessionStorage.getItem("ust_ben") || "null");
      if (c && c.tok === t.slice(0, 8) && Date.now() - c.t < 180e3) { me = c.d; return render(); }
    } catch (_) {}
    me = {ad: localStorage.getItem("kl_ad") || "Hesabım"}; render();   // ad hemen, sıra gelince
    try {
      const r = await fetch(API + "/ben", {headers: {Authorization: "Bearer " + t}});
      if (r.status === 401) { localStorage.removeItem("kl_token"); localStorage.removeItem("kl_ad"); me = null; return render(); }
      if (!r.ok) return;
      me = await r.json(); sessionStorage.setItem("ust_ben", JSON.stringify({tok: t.slice(0, 8), t: Date.now(), d: me})); render();
    } catch (_) {}
  }

  window.UST = {
    aktif(k){ aktif = k; mark(); },
    set(d){ me = d || null; if (d) sessionStorage.setItem("ust_ben", JSON.stringify({tok: (localStorage.getItem("kl_token") || "").slice(0, 8), t: Date.now(), d})); else sessionStorage.removeItem("ust_ben"); render(); },
    kapat,
  };
  if (document.body) render(); else document.addEventListener("DOMContentLoaded", render);
  if (!cfg.kendi) yukle();
})();
