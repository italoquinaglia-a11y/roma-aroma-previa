/* ==========================================================================
   ROMA AROMA PERFUMARIA — DIGITAL FLAGSHIP v3.4
   - Condições oficiais conferidas (19/12/2026):
     10% OFF no Pix · Cartão em até 10x sem juros (parcela mínima R$ 140)
     Frete Grátis acima de R$ 600 (Sul e Sudeste) · Cupom 1ª compra: PRIMEIRA5
   - Lazy loading real de vídeos (data-src via IntersectionObserver: não baixa
     vídeos fora da área visível)
   - Troca de variante por capítulo isolado em nicho.html (preserva scroll,
     foco de teclado e vídeos dos demais capítulos)
   - Rotulagem honesta: distingue vídeos específicos de vídeos de curadoria
     e sinaliza simulação de CEP / checkout demonstrativo.
   ========================================================================== */

(() => {
  const CATALOG = window.ROMA_CATALOG || [];
  const HOME_REELS = window.ROMA_HOME_REELS || [];
  const KITS = window.ROMA_KITS || [];

  const PAGE = document.body.dataset.page || "home";
  const WHATSAPP_NUM = "5541991444177";
  const PIX_DISCOUNT = 0.10;
  const FREE_SHIP_THRESHOLD = 600;
  const MIN_INSTALLMENT = 140;
  const MAX_INSTALLMENTS = 10;

  const STORAGE_CART = "roma_v3_cart";
  const STORAGE_COUPON = "roma_v3_coupon";
  const STORAGE_COMPARE = "roma_v3_compare";

  const state = {
    category: "all",
    family: "all",
    search: "",
    sort: "featured",
    cart: loadJSON(STORAGE_CART, []),
    coupon: localStorage.getItem(STORAGE_COUPON) || "",
    compare: loadJSON(STORAGE_COMPARE, []),
    quizStep: 0,
    quizAnswers: {},
    chapterActive: {
      sospiro: "sospiro-vibrato",
      nishane: "nishane-hacivat-100",
      gisada: "gisada-ambassador",
      privee: "montblanc-black-meisterstuck"
    }
  };

  const NICHO_CHAPTERS = [
    {
      key: "sospiro",
      id: "cap-sospiro",
      num: "01",
      house: "Casa Sospiro",
      origin: "Turim · Itália",
      alt: false,
      ids: ["sospiro-vibrato", "sospiro-il-padrino", "sospiro-dolce-melodia"]
    },
    {
      key: "nishane",
      id: "cap-nishane",
      num: "02",
      house: "Casa Nishane",
      origin: "Istambul · Turquia",
      alt: true,
      ids: ["nishane-hacivat-100", "nishane-hacivat-x"]
    },
    {
      key: "gisada",
      id: "cap-gisada",
      num: "03",
      house: "Casa Gisada",
      origin: "Zurique · Suíça",
      alt: false,
      ids: ["gisada-ambassador", "gisada-ambassador-intense"]
    },
    {
      key: "privee",
      id: "cap-privee",
      num: "04",
      house: "Montblanc Privée & Amouroud",
      origin: "França & Nova York",
      alt: true,
      ids: ["montblanc-black-meisterstuck", "amouroud-midnight-rose"]
    }
  ];

  // ---------- Helpers ----------
  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }
  function saveState() {
    try {
      localStorage.setItem(STORAGE_CART, JSON.stringify(state.cart));
      localStorage.setItem(STORAGE_COUPON, state.coupon || "");
      localStorage.setItem(STORAGE_COMPARE, JSON.stringify(state.compare));
    } catch { /* ignore */ }
  }
  function byId(id) { return CATALOG.find((p) => p.id === id); }
  function brl(val) { return val.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }); }
  function pixPrice(price) { return Math.round(price * (1 - PIX_DISCOUNT) * 100) / 100; }
  function calcInstallments(total) {
    const count = Math.max(1, Math.min(MAX_INSTALLMENTS, Math.floor(total / MIN_INSTALLMENT)));
    return { count, value: total / count };
  }
  function formatInstallmentText(total) {
    const { count, value } = calcInstallments(total);
    if (count <= 1) return `${brl(total)} no cartão à vista`;
    return `${count}x de ${brl(value)} s/ juros`;
  }
  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function renderDots(score) {
    let html = '<span class="qual-dots" aria-hidden="true">';
    for (let i = 1; i <= 5; i++) html += `<span class="qual-dot ${i <= score ? "on" : ""}"></span>`;
    return html + "</span>";
  }
  function specificVideoCount(p) {
    return (p.videos || []).filter((v) => !v.generic).length;
  }
  function videoHintLabel(p) {
    const spec = specificVideoCount(p);
    const total = (p.videos || []).length;
    if (spec > 0) return `▶ Ver ${spec} ${spec === 1 ? "vídeo do frasco" : "vídeos do frasco"}`;
    if (total > 0) return `▶ Vídeo de curadoria`;
    return "Ver ficha";
  }

  // ---------- Toast ----------
  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2800);
  }

  // ---------- Scroll Hairline ----------
  function initScrollLine() {
    const line = document.getElementById("scrollLine");
    if (!line) return;
    const update = () => {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      const pct = h > 0 ? Math.min(100, Math.max(0, (window.scrollY / h) * 100)) : 0;
      line.style.width = `${pct}%`;
    };
    window.addEventListener("scroll", update, { passive: true });
    update();
  }

  // ---------- Lazy Autoplay Video Engine (zero download fora da viewport) ----------
  let videoObserver = null;

  function hydrateVideoSource(video) {
    if (!video || video.dataset.loaded === "true") return;
    const src = video.dataset.src;
    if (src) {
      video.src = src;
      video.preload = "metadata";
      video.load();
    }
    video.dataset.loaded = "true";
  }

  function tryPlayMuted(video) {
    if (!video) return;
    hydrateVideoSource(video);
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.setAttribute("muted", "");
    video.setAttribute("playsinline", "");
    const p = video.play();
    if (p && typeof p.catch === "function") p.catch(() => {});
  }

  function observeAutoplayVideos(root = document) {
    const videos = Array.from(root.querySelectorAll('video[data-autoplay="true"]'));
    if (!videos.length) return;

    if (!videoObserver && "IntersectionObserver" in window) {
      videoObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            const vid = entry.target;
            if (entry.isIntersecting) {
              tryPlayMuted(vid);
            } else if (!vid.paused) {
              vid.pause();
            }
          });
        },
        { rootMargin: "120px 0px", threshold: 0.1 }
      );
    }

    videos.forEach((v) => {
      v.muted = true;
      v.defaultMuted = true;
      v.playsInline = true;
      if (videoObserver) videoObserver.observe(v);
      const rect = v.getBoundingClientRect();
      const inView = rect.width > 0 && rect.height > 0 && rect.bottom > -120 && rect.top < window.innerHeight + 120;
      if (inView) {
        tryPlayMuted(v);
      }
    });
  }

  // ---------- ACT I: Gliding Runway (index.html) ----------
  function renderRunway() {
    const track = document.getElementById("runwayTrack");
    if (!track) return;

    const runwayItems = CATALOG.filter((p) => p.runway);
    const makeCard = (p) => `
      <article class="runway-item" data-open-pdp="${p.id}" role="button" tabindex="0" aria-label="Inspecionar ${escapeHtml(p.name)}">
        <span class="runway-item-tag ${p.category === "nicho" ? "nicho" : ""}">${escapeHtml(p.badge)}</span>
        <div class="runway-bottle-wrap">
          <img src="${p.image}" alt="${escapeHtml(p.name)}" loading="eager">
        </div>
        <div class="runway-brand">${escapeHtml(p.brand)} · ${escapeHtml(p.volume)}</div>
        <h2 class="runway-name">${escapeHtml(p.name)}</h2>
        <div class="runway-price">${brl(pixPrice(p.price))} no Pix</div>
        <div class="runway-vid-hint">${videoHintLabel(p)}</div>
      </article>
    `;

    const cardsHTML = runwayItems.map(makeCard).join("");
    track.innerHTML = cardsHTML + cardsHTML;

    const pauseBtn = document.getElementById("runwayPause");
    if (pauseBtn) {
      pauseBtn.addEventListener("click", () => {
        const paused = track.classList.toggle("paused");
        pauseBtn.textContent = paused ? "▶" : "||";
        pauseBtn.setAttribute("aria-label", paused ? "Retomar passarela" : "Pausar passarela");
      });
    }
  }

  // ---------- ACT III: Home Lazy Autoplay Reels Scroller (index.html) ----------
  function renderHomeReels() {
    const scroller = document.getElementById("reelsScroller");
    if (!scroller) return;

    scroller.innerHTML = HOME_REELS.map((r) => {
      const prod = byId(r.productId);
      if (!prod) return "";
      return `
        <article class="reel-card" data-play-video="${r.video}" data-video-title="${escapeHtml(r.title)}" data-video-product="${prod.id}" role="button" tabindex="0" aria-label="Assistir vídeo com som: ${escapeHtml(r.title)}">
          <video muted loop playsinline preload="none" poster="${r.poster}" data-autoplay="true" data-src="${r.video}"></video>
          <div class="reel-top-row">
            <span class="reel-pill">${escapeHtml(r.tag)}</span>
            <span class="reel-sound-badge" title="Toque para abrir com som"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg></span>
          </div>
          <div class="reel-bottom">
            <h3 class="reel-title">${escapeHtml(r.title)}</h3>
            <p class="reel-sub">${escapeHtml(r.sub)}</p>
            <div class="reel-prod-chip" data-open-pdp="${prod.id}" role="button" tabindex="0">
              <img src="${prod.image}" alt="${escapeHtml(prod.name)}" loading="lazy">
              <div>
                <strong>${escapeHtml(prod.name)}</strong>
                <span>${brl(pixPrice(prod.price))} no Pix · Ver ficha</span>
              </div>
            </div>
          </div>
        </article>
      `;
    }).join("");

    observeAutoplayVideos(scroller);
  }

  // ---------- ACT IV: Clean Editorial Catalog (index.html) ----------
  function getFilteredCatalog() {
    const q = state.search.trim().toLowerCase();
    let list = CATALOG.filter((p) => {
      if (state.category !== "all" && p.category !== state.category) return false;
      if (state.family !== "all" && p.family !== state.family) return false;
      if (q) {
        const hay = [
          p.name, p.brand, p.origin, p.familyLabel, p.sensoryLine,
          ...(p.tags || []),
          ...(p.notes?.top || []), ...(p.notes?.heart || []), ...(p.notes?.base || [])
        ].join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (state.sort === "price-desc") list = [...list].sort((a, b) => b.price - a.price);
    else if (state.sort === "price-asc") list = [...list].sort((a, b) => a.price - b.price);
    else {
      list = [...list].sort((a, b) => {
        if (a.category === "nicho" && b.category !== "nicho") return -1;
        if (b.category === "nicho" && a.category !== "nicho") return 1;
        return a.bestsellerRank - b.bestsellerRank;
      });
    }
    return list;
  }

  function renderCatalog() {
    const grid = document.getElementById("productGrid");
    if (!grid) return;

    const list = getFilteredCatalog();
    const counter = document.getElementById("catalogCounter");
    if (counter) counter.textContent = `${list.length} ${list.length === 1 ? "fragrância" : "fragrâncias"}`;

    if (!list.length) {
      grid.innerHTML = `
        <div style="grid-column:1/-1; text-align:center; padding:44px 16px; border:1px dashed var(--line); border-radius:12px;">
          <p style="font-size:16px; margin-bottom:12px;">Nenhum perfume encontrado com esses filtros.</p>
          <button class="btn btn-outline-dark btn-sm" type="button" id="resetFiltersBtn">Limpar filtros</button>
        </div>
      `;
      document.getElementById("resetFiltersBtn")?.addEventListener("click", () => {
        state.category = "all";
        state.family = "all";
        state.search = "";
        const s1 = document.getElementById("catalogSearch");
        const s2 = document.getElementById("heroSearch");
        if (s1) s1.value = "";
        if (s2) s2.value = "";
        syncFilterUI();
        renderCatalog();
      });
      return;
    }

    grid.innerHTML = list.map((p) => {
      const inCmp = state.compare.includes(p.id);
      const specVids = specificVideoCount(p);
      const vidBadge = specVids > 0
        ? `▶ ${specVids} ${specVids === 1 ? "vídeo" : "vídeos"}`
        : "▶ Curadoria";
      const badgeClass = p.category === "nicho" ? "nicho" : (p.bestsellerRank <= 2 ? "wine" : "");
      return `
        <article class="product-card">
          <div class="product-media" data-open-pdp="${p.id}" role="button" tabindex="0" aria-label="Ver detalhes de ${escapeHtml(p.name)}">
            <span class="prod-badge ${badgeClass}">${escapeHtml(p.badge)}</span>
            <img src="${p.image}" alt="${escapeHtml(p.name)}" loading="lazy">
            <span class="prod-vid-count">${vidBadge}</span>
            <button class="compare-toggle ${inCmp ? "active" : ""}" type="button" data-toggle-compare="${p.id}">
              ${inCmp ? "✓ Comparando" : "+ Comparar"}
            </button>
          </div>
          <div class="prod-brand-row">
            <span>${escapeHtml(p.brand)}</span>
            <span>${escapeHtml(p.volume)}</span>
          </div>
          <h3 class="prod-title" data-open-pdp="${p.id}" role="button" tabindex="0">${escapeHtml(p.name)}</h3>
          <p class="prod-sub">${escapeHtml(p.familyLabel)} · ${escapeHtml(p.concentration)}</p>
          <div class="prod-pricing">
            <div class="price-pix-line">
              <span class="price-main">${brl(pixPrice(p.price))}</span>
              <span class="pix-label">no Pix (-10%)</span>
            </div>
            <div class="price-card-line">ou ${formatInstallmentText(p.price)}</div>
            <div class="prod-actions">
              <button class="btn btn-wine btn-sm" type="button" data-add-cart="${p.id}">Adicionar</button>
              <button class="btn btn-soft btn-sm" type="button" data-open-pdp="${p.id}">Ver ficha</button>
            </div>
          </div>
        </article>
      `;
    }).join("");
  }

  function syncFilterUI() {
    document.querySelectorAll(".cat-tab").forEach((b) => b.classList.toggle("active", b.dataset.cat === state.category));
    document.querySelectorAll(".fam-pill").forEach((b) => b.classList.toggle("active", b.dataset.family === state.family));
  }

  // ---------- Kits (index.html) ----------
  function renderKits() {
    const grid = document.getElementById("kitsGrid");
    if (!grid) return;

    grid.innerHTML = KITS.map((k) => {
      const items = k.items.map(byId).filter(Boolean);
      const total = items.reduce((s, p) => s + p.price, 0);
      return `
        <article class="kit-card">
          <span class="kicker wine" style="margin-bottom:0;">${escapeHtml(k.tag)}</span>
          <div class="kit-bottles">
            <img src="${items[0].image}" alt="${escapeHtml(items[0].name)}" loading="lazy">
            <span class="kit-plus">+</span>
            <img src="${items[1].image}" alt="${escapeHtml(items[1].name)}" loading="lazy">
          </div>
          <h3>${escapeHtml(k.title)}</h3>
          <p>${escapeHtml(k.desc)}</p>
          <div class="kit-bonus">✦ ${escapeHtml(k.bonus)}</div>
          <div class="kit-foot">
            <div>
              <strong style="font-size:20px; display:block;">${brl(pixPrice(total))} <small style="font-size:11px; color:var(--wine);">Pix</small></strong>
              <span style="font-size:11.5px; color:var(--ink-muted);">${formatInstallmentText(total)}</span>
            </div>
            <button class="btn btn-wine btn-sm" type="button" data-add-kit="${k.id}">Levar dupla</button>
          </div>
        </article>
      `;
    }).join("");
  }

  // ---------- Quiz 4 Passos (index.html) ----------
  const QUIZ_STEPS = [
    {
      key: "recipient",
      question: "Para quem é o perfume?",
      hint: "Começamos definindo se você busca uso próprio ou presente sem erro.",
      options: [
        { val: "self-masc", title: "Para mim (perfil masculino / compartilhável)", desc: "Quero uma assinatura que combine comigo." },
        { val: "self-fem", title: "Para mim (perfil feminino / compartilhável)", desc: "Busco elegância, rastro e elogios." },
        { val: "gift", title: "Presente marcante", desc: "Frasco bonito e alta chance de agradar." },
        { val: "collector", title: "Colecionador de Alta Perfumaria", desc: "Quero nicho raro ou concentração Extrait." }
      ]
    },
    {
      key: "occasion",
      question: "Em qual momento você mais vai usar?",
      hint: "Ajustamos projeção e frescor ao seu dia a dia.",
      options: [
        { val: "dia", title: "Calor, dia a dia e trabalho", desc: "Fresco, limpo e confortável mesmo no sol." },
        { val: "assinatura", title: "Assinatura versátil (qualquer hora)", desc: "Um único frasco que vai bem sempre." },
        { val: "noite", title: "Noites, jantares e encontros", desc: "Quente, envolvente e marcante." },
        { val: "eventos", title: "Casamentos e eventos especiais", desc: "Presença sofisticada de longa duração." }
      ]
    },
    {
      key: "family",
      question: "Qual estilo de cheiro te atrai mais?",
      hint: "Não precisa saber termos técnicos — escolha pela sensação.",
      options: [
        { val: "citrico", title: "Cítrico, fresco e limpo", desc: "Toranja, bergamota, brisa marinha e gengibre." },
        { val: "amadeirado", title: "Amadeirado nobre e elegante", desc: "Abacaxi, musgo, cedro, patchouli e madeiras." },
        { val: "ambar", title: "Quente, especiado e sensual", desc: "Âmbar, incenso, rum, cardamomo e baunilha." },
        { val: "floral", title: "Floral sofisticado ou Gourmand", desc: "Rosa aveludada, baunilha Bourbon ou pralinê." }
      ]
    },
    {
      key: "budget",
      question: "Qual faixa de investimento faz sentido hoje?",
      hint: "Mostramos o melhor encaixe dentro da sua faixa.",
      options: [
        { val: "entrada", title: "Até R$ 350", desc: "Best-sellers árabes e descobertas de alto impacto." },
        { val: "inter", title: "Entre R$ 350 e R$ 1.000", desc: "Extrait, Gisada, Montblanc Privée e Amouroud." },
        { val: "nicho", title: "Alta Perfumaria (acima de R$ 1.000)", desc: "Sospiro e Nishane em até 10x sem juros." },
        { val: "any", title: "Me mostre o melhor encaixe", desc: "Priorize o cheiro certo independente do valor." }
      ]
    }
  ];

  function scoreQuizProduct(p) {
    let score = 62;
    const ans = state.quizAnswers;
    if (ans.occasion && (p.occasions || []).includes(ans.occasion)) score += 14;
    if (ans.family) {
      if (p.family === ans.family) score += 16;
      else if (ans.family === "floral" && p.family === "gourmand") score += 14;
    }
    if (ans.recipient === "collector" && p.category === "nicho") score += 12;
    if (ans.recipient === "self-fem" && (p.family === "floral" || p.id === "sospiro-vibrato" || p.id === "mykonos-reflection")) score += 10;
    if (ans.budget === "entrada" && p.price <= 360) score += 14;
    if (ans.budget === "inter" && p.price > 350 && p.price <= 1050) score += 14;
    if (ans.budget === "nicho" && p.price > 1000) score += 16;
    return Math.min(99, score);
  }

  function renderQuiz() {
    const box = document.getElementById("quizContainer");
    if (!box) return;

    const totalSteps = QUIZ_STEPS.length;
    if (state.quizStep >= totalSteps) {
      const ranked = [...CATALOG]
        .map((p) => ({ p, score: scoreQuizProduct(p) }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 3);

      box.innerHTML = `
        <div class="quiz-progress">
          <div class="quiz-steps">${QUIZ_STEPS.map(() => '<span class="quiz-step-dot active"></span>').join("")}</div>
          <span class="quiz-step-label">Resultado Pronto</span>
        </div>
        <h3 class="quiz-question">Seus 3 melhores encaixes na Roma Aroma</h3>
        <p class="quiz-hint">Clique em qualquer opção para assistir aos vídeos ou adicionar direto à sacola.</p>
        <div class="quiz-results">
          ${ranked.map(({ p, score }) => `
            <div class="quiz-match-row">
              <img src="${p.image}" alt="${escapeHtml(p.name)}">
              <div>
                <span class="match-score">${score}% de afinidade</span>
                <h4>${escapeHtml(p.name)}</h4>
                <p>${escapeHtml(p.sensoryLine)}</p>
                <p style="color:var(--wine); font-weight:700; margin-top:4px;">${brl(pixPrice(p.price))} no Pix · ${formatInstallmentText(p.price)}</p>
              </div>
              <div style="display:flex; flex-direction:column; gap:6px;">
                <button class="btn btn-wine btn-sm" type="button" data-add-cart="${p.id}">Adicionar</button>
                <button class="btn btn-soft btn-sm" type="button" data-open-pdp="${p.id}">Ver ficha</button>
              </div>
            </div>
          `).join("")}
        </div>
        <button class="btn btn-outline-dark btn-sm" type="button" id="restartQuizBtn">Refazer consultoria</button>
      `;
      document.getElementById("restartQuizBtn")?.addEventListener("click", () => {
        state.quizStep = 0;
        state.quizAnswers = {};
        renderQuiz();
      });
      return;
    }

    const step = QUIZ_STEPS[state.quizStep];
    box.innerHTML = `
      <div class="quiz-progress">
        <div class="quiz-steps">
          ${QUIZ_STEPS.map((_, idx) => `<span class="quiz-step-dot ${idx <= state.quizStep ? "active" : ""}"></span>`).join("")}
        </div>
        <span class="quiz-step-label">Passo ${state.quizStep + 1} de ${totalSteps}</span>
      </div>
      <h3 class="quiz-question">${escapeHtml(step.question)}</h3>
      <p class="quiz-hint">${escapeHtml(step.hint)}</p>
      <div class="quiz-options">
        ${step.options.map((o) => `
          <button class="quiz-opt ${state.quizAnswers[step.key] === o.val ? "selected" : ""}" type="button" data-quiz-opt="${o.val}">
            <strong>${escapeHtml(o.title)}</strong>
            <span>${escapeHtml(o.desc)}</span>
          </button>
        `).join("")}
      </div>
      ${state.quizStep > 0 ? '<button class="btn btn-soft btn-sm" type="button" id="prevQuizBtn">← Voltar</button>' : ""}
    `;

    box.querySelectorAll("[data-quiz-opt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.quizAnswers[step.key] = btn.dataset.quizOpt;
        state.quizStep += 1;
        renderQuiz();
      });
    });
    document.getElementById("prevQuizBtn")?.addEventListener("click", () => {
      state.quizStep = Math.max(0, state.quizStep - 1);
      renderQuiz();
    });
  }

  // ---------- NICHO.HTML: Capítulos isolados (troca de variante SEM reconstruir outros capítulos!) ----------
  function chapterInnerHTML(ch) {
    const activeId = state.chapterActive[ch.key] || ch.ids[0];
    const p = byId(activeId) || byId(ch.ids[0]);
    if (!p) return "";
    const firstVid = (p.videos || [])[0];
    const vidCount = (p.videos || []).length;
    const inCmp = state.compare.includes(p.id);
    const vidLabel = firstVid?.generic ? `Curadoria · ${firstVid.title}` : (firstVid?.title || "");

    return `
      <div class="chapter-grid">
        <div class="chapter-visual-stack">
          <div class="chapter-bottle-stage" data-open-pdp="${p.id}" role="button" tabindex="0" aria-label="Abrir ficha de ${escapeHtml(p.name)}">
            <span class="prod-badge nicho">${escapeHtml(p.badge)}</span>
            <img src="${p.image}" alt="${escapeHtml(p.name)}" loading="lazy">
          </div>
          ${firstVid ? `
            <div class="chapter-reel-stage" data-play-video="${firstVid.src}" data-video-title="${escapeHtml(firstVid.title)}" data-video-product="${p.id}" role="button" tabindex="0" aria-label="Assistir vídeo com som: ${escapeHtml(firstVid.title)}">
              <video muted loop playsinline preload="none" poster="${firstVid.poster}" data-autoplay="true" data-src="${firstVid.src}"></video>
              <div class="chapter-reel-cap">
                <span><strong>${escapeHtml(vidLabel)}</strong></span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>
              </div>
            </div>
          ` : ""}
        </div>

        <div>
          <div class="chapter-head-meta">
            <span class="chapter-num">${ch.num}</span>
            <span class="chapter-origin">${escapeHtml(ch.house)} · ${escapeHtml(ch.origin)}</span>
          </div>

          <div class="variant-switcher" role="tablist" aria-label="Escolher perfume da ${escapeHtml(ch.house)}">
            ${ch.ids.map((id) => {
              const item = byId(id);
              if (!item) return "";
              const isSelected = item.id === p.id;
              return `
                <button class="var-btn ${isSelected ? "active" : ""}" type="button" role="tab" aria-selected="${isSelected}" data-chapter="${ch.key}" data-variant="${item.id}">
                  ${escapeHtml(item.name.replace(item.brand, "").trim() || item.name)} · ${escapeHtml(item.volume)}
                </button>
              `;
            }).join("")}
          </div>

          <h2 class="chapter-title">${escapeHtml(p.name)}</h2>
          <p class="chapter-story">${escapeHtml(p.story)}</p>

          <div class="chapter-sensory">
            <strong>Na pele:</strong> ${escapeHtml(p.sensoryLine)}
          </div>

          <div class="chapter-qual-row">
            <span>Fixação: <strong>${escapeHtml(p.longevityLabel)}</strong></span>
            <span>Projeção: <strong>${escapeHtml(p.projectionLabel)}</strong></span>
            <span>Clima: <strong>${escapeHtml(p.climate)}</strong></span>
          </div>

          <div class="dark-pyramid">
            <div class="dark-pyramid-row"><strong>Topo</strong><span>${escapeHtml(p.notes.top.join(", "))}</span></div>
            <div class="dark-pyramid-row"><strong>Coração</strong><span>${escapeHtml(p.notes.heart.join(", "))}</span></div>
            <div class="dark-pyramid-row"><strong>Fundo</strong><span>${escapeHtml(p.notes.base.join(", "))}</span></div>
          </div>

          <div class="chapter-sample-pill">
            ✦ Condição oficial: até 10x sem juros (mín. R$ 140/parcela) · 100% original com NF-e · Frete Grátis &gt; R$ 600 (Sul/Sudeste)
          </div>

          <div class="chapter-price-bar">
            <div>
              <div class="chapter-price-pix">${brl(pixPrice(p.price))} <small>no Pix (-10%)</small></div>
              <div class="chapter-price-card">No cartão: <strong style="color:#FAF7F2;">${brl(p.price)}</strong>${calcInstallments(p.price).count > 1 ? ` em até ${formatInstallmentText(p.price)}` : " à vista"}</div>
            </div>
            <div class="chapter-actions">
              <button class="btn btn-gold" type="button" data-add-cart="${p.id}">Adicionar à sacola</button>
              <button class="btn btn-outline-light btn-sm" type="button" data-open-pdp="${p.id}">
                Ver ficha &amp; vídeos (${vidCount})
              </button>
              <button class="btn btn-outline-light btn-sm" type="button" data-toggle-compare="${p.id}">
                ${inCmp ? "✓ Comparando" : "+ Comparar"}
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderNichoChapters() {
    const container = document.getElementById("nichoChapters");
    if (!container) return;

    container.innerHTML = NICHO_CHAPTERS.map((ch) => `
      <section class="house-chapter ${ch.alt ? "alt" : ""}" id="${ch.id}" data-chapter-section="${ch.key}">
        <div class="container">${chapterInnerHTML(ch)}</div>
      </section>
    `).join("");

    observeAutoplayVideos(container);
  }

  function updateSingleNichoChapter(chapterKey, focusVariantId = null) {
    const ch = NICHO_CHAPTERS.find((c) => c.key === chapterKey);
    const sec = document.querySelector(`[data-chapter-section="${chapterKey}"]`);
    if (!ch || !sec) return;
    const inner = sec.querySelector(".container");
    if (!inner) return;
    inner.innerHTML = chapterInnerHTML(ch);
    observeAutoplayVideos(inner);
    if (focusVariantId) {
      const btn = inner.querySelector(`[data-chapter="${chapterKey}"][data-variant="${focusVariantId}"]`);
      if (btn) btn.focus({ preventScroll: true });
    }
  }

  // ---------- PDP Modal (Só 1º vídeo em autoplay mudo; demais ao toque para não poluir!) ----------
  function openPDP(productId) {
    const p = byId(productId);
    if (!p) return;
    closeAllModals(false);

    const modal = document.getElementById("productModal");
    const body = document.getElementById("productModalBody");
    const backdrop = document.getElementById("backdrop");
    if (!modal || !body) return;

    const pix = pixPrice(p.price);
    const saving = p.price - pix;
    const vids = p.videos || [];
    const specCount = specificVideoCount(p);
    const vidsHeading = specCount > 0
      ? `Vídeos reais deste perfume (${specCount} específicos · toque para som)`
      : `Vídeos de curadoria & envio (${vids.length} · toque para som)`;

    body.innerHTML = `
      <div class="pdp-grid">
        <div class="pdp-visual-col">
          <div class="pdp-visual">
            <span class="prod-badge ${p.category === "nicho" ? "nicho" : "wine"}">${escapeHtml(p.badge)}</span>
            <img src="${p.image}" alt="${escapeHtml(p.name)}">
          </div>

          <div class="pdp-qual-card">
            <div class="qual-row">
              <span>Fixação</span>
              <strong>${escapeHtml(p.longevityLabel)} ${renderDots(p.longevityScore)}</strong>
            </div>
            <div class="qual-row">
              <span>Projeção</span>
              <strong>${escapeHtml(p.projectionLabel)} ${renderDots(p.projectionScore)}</strong>
            </div>
            <div class="qual-row">
              <span>Melhor clima</span>
              <strong>${escapeHtml(p.climate)}</strong>
            </div>
          </div>

          ${vids.length ? `
            <div>
              <div class="pdp-reels-title">${vidsHeading}</div>
              <div class="pdp-reels-grid">
                ${vids.map((v, idx) => `
                  <div class="pdp-reel-tile" data-play-video="${v.src}" data-video-title="${escapeHtml(v.title)}" data-video-product="${p.id}" role="button" tabindex="0" aria-label="Assistir ${escapeHtml(v.title)} com som">
                    ${idx === 0
                      ? `<video autoplay muted loop playsinline preload="metadata" poster="${v.poster}" data-autoplay="true" data-src="${v.src}"></video>`
                      : `<img src="${v.poster}" alt="${escapeHtml(v.title)}" style="width:100%; height:100%; object-fit:cover;"><span class="pdp-reel-play" aria-hidden="true">▶</span>`
                    }
                    <div class="pdp-reel-tile-cap">${v.generic ? "Curadoria · " : ""}${escapeHtml(v.title)}</div>
                  </div>
                `).join("")}
              </div>
            </div>
          ` : ""}
        </div>

        <div class="pdp-info">
          <span class="kicker wine" style="margin-bottom:4px;">${escapeHtml(p.brand)} · ${escapeHtml(p.origin)} · ${escapeHtml(p.volume)} · ${escapeHtml(p.concentration)}</span>
          <h2>${escapeHtml(p.name)}</h2>
          <p class="pdp-sensory"><strong>Na pele:</strong> ${escapeHtml(p.sensoryLine)}</p>

          <div class="pdp-price-card">
            <div>
              <span class="pdp-pix-big">${brl(pix)}</span>
              <span class="pdp-savings">10% OFF no Pix (economize ${brl(saving)})</span>
            </div>
            <div class="pdp-installments">No cartão: <strong>${brl(p.price)}</strong>${calcInstallments(p.price).count > 1 ? ` em até <strong>${formatInstallmentText(p.price)}</strong>` : " à vista"}</div>
          </div>

          <div class="pdp-cta-stack">
            <button class="btn btn-wine" type="button" data-add-cart="${p.id}">Adicionar à sacola</button>
            <a class="btn btn-soft" href="https://wa.me/${WHATSAPP_NUM}?text=${encodeURIComponent(`Olá! Quero tirar uma dúvida sobre o perfume ${p.name} (${p.volume}).`)}" target="_blank" rel="noopener">
              Tirar dúvida no WhatsApp (Curitiba)
            </a>
          </div>

          <div class="pdp-trust-row">
            <div><strong>100% Original</strong>Lacrado com NF-e</div>
            <div><strong>Envio Curitiba/PR</strong>Despacho em até 3 dias úteis</div>
            <div><strong>Cupom 1ª compra</strong>PRIMEIRA5 (5% OFF)</div>
          </div>

          <div class="pyramid">
            <div class="pyramid-title">Pirâmide Olfativa</div>
            <div class="pyramid-tier"><strong>Topo</strong><span>${escapeHtml(p.notes.top.join(", "))}</span></div>
            <div class="pyramid-tier"><strong>Coração</strong><span>${escapeHtml(p.notes.heart.join(", "))}</span></div>
            <div class="pyramid-tier"><strong>Fundo</strong><span>${escapeHtml(p.notes.base.join(", "))}</span></div>
          </div>

          <div>
            <label for="pdpCepInput" style="font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:0.08em; color:var(--ink-muted);">Simular prazo e frete (ilustrativo)</label>
            <div class="cep-box">
              <input id="pdpCepInput" type="text" inputmode="numeric" maxlength="9" placeholder="Digite seu CEP (ex: 80010-000)">
              <button class="btn btn-outline-dark btn-sm" type="button" id="pdpCepBtn">Simular</button>
            </div>
            <div class="cep-result" id="pdpCepResult"></div>
            <p class="demo-note">Simulação demonstrativa. Na loja final publicada, o cálculo consulta transportadoras e Correios em tempo real.</p>
          </div>
        </div>
      </div>
    `;

    backdrop.classList.add("open");
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";

    observeAutoplayVideos(body);

    const cepBtn = document.getElementById("pdpCepBtn");
    const cepInput = document.getElementById("pdpCepInput");
    const cepResult = document.getElementById("pdpCepResult");
    if (cepBtn && cepInput && cepResult) {
      cepBtn.addEventListener("click", () => {
        const digits = cepInput.value.replace(/\D/g, "");
        if (digits.length < 8) {
          cepResult.style.color = "var(--wine)";
          cepResult.textContent = "Informe os 8 números do CEP.";
          return;
        }
        const first = digits[0];
        const isSulSudeste = ["0", "1", "2", "3", "8", "9"].includes(first);
        const isFree = isSulSudeste && p.price >= FREE_SHIP_THRESHOLD;
        cepResult.style.color = "var(--green)";
        cepResult.textContent = isSulSudeste
          ? `Simulação Sul/Sudeste: ${isFree ? "Frete Grátis (> R$ 600)" : "frete calculado no carrinho"} · Separação até 3 dias úteis + transportadora.`
          : `Simulação outras regiões: frete calculado pelo CEP no carrinho · Separação até 3 dias úteis + transportadora.`;
      });
    }
  }

  // ---------- Video Player Modal (com som!) ----------
  function openVideoModal(src, title, productId) {
    closeAllModals(false);
    const modal = document.getElementById("videoModal");
    const player = document.getElementById("videoModalPlayer");
    const titleEl = document.getElementById("videoModalTitle");
    const foot = document.getElementById("videoModalFoot");
    const backdrop = document.getElementById("backdrop");
    if (!modal || !player) return;

    titleEl.textContent = title || "Vídeo Real Roma Aroma";
    player.src = src;
    player.muted = false;
    player.loop = true;
    player.currentTime = 0;

    const p = byId(productId);
    if (p && foot) {
      foot.innerHTML = `
        <img src="${p.image}" alt="${escapeHtml(p.name)}">
        <div>
          <strong style="display:block; font-size:13.5px; color:#FAF7F2;">${escapeHtml(p.name)}</strong>
          <span style="font-size:12px; color:var(--gold); font-weight:700;">${brl(pixPrice(p.price))} no Pix · ${formatInstallmentText(p.price)}</span>
        </div>
        <button class="btn btn-gold btn-sm" type="button" data-add-cart="${p.id}">Comprar</button>
      `;
    } else if (foot) {
      foot.innerHTML = "";
    }

    backdrop.classList.add("open");
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";

    const playPromise = player.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {
        player.muted = true;
        player.play().catch(() => {});
      });
    }
  }

  // ---------- Compare Modal ----------
  function toggleCompare(productId) {
    const idx = state.compare.indexOf(productId);
    if (idx >= 0) {
      state.compare.splice(idx, 1);
      showToast("Perfume removido da comparação.");
    } else {
      if (state.compare.length >= 3) {
        showToast("Você pode comparar até 3 perfumes por vez.");
        return;
      }
      state.compare.push(productId);
      showToast("Adicionado ao comparador.");
    }
    saveState();
    updateCompareUI();
    if (PAGE === "home") renderCatalog();
    if (PAGE === "nicho") {
      NICHO_CHAPTERS.forEach((ch) => {
        if (ch.ids.includes(productId)) updateSingleNichoChapter(ch.key);
      });
    }
  }

  function updateCompareUI() {
    const n = state.compare.length;
    const badge = document.getElementById("compareCountTop");
    const dock = document.getElementById("compareDock");
    const txt = document.getElementById("compareDockText");
    if (badge) badge.textContent = String(n);
    if (dock && txt) {
      txt.textContent = `${n} ${n === 1 ? "perfume selecionado" : "perfumes selecionados"}`;
      dock.classList.toggle("open", n >= 1);
    }
  }

  function openCompareModal() {
    closeAllModals(false);
    const modal = document.getElementById("compareModal");
    const body = document.getElementById("compareModalBody");
    const backdrop = document.getElementById("backdrop");
    if (!modal || !body) return;

    const items = (state.compare.length ? state.compare : ["sospiro-vibrato", "nishane-hacivat-100", "gisada-ambassador"])
      .map(byId).filter(Boolean);

    body.innerHTML = `
      <div class="compare-table-wrap">
        <span class="kicker wine" style="margin-bottom:4px;">Comparador Lado a Lado</span>
        <h2 style="font-family:var(--font-serif); font-size:34px; margin-bottom:16px;">Compare notas, fixação e rendimento</h2>
        <table class="compare-table">
          <thead>
            <tr>
              <th>Critério</th>
              ${items.map((p) => `
                <td>
                  <img src="${p.image}" alt="${escapeHtml(p.name)}" style="height:82px; object-fit:contain; margin-bottom:8px;">
                  <strong style="display:block; font-family:var(--font-serif); font-size:20px;">${escapeHtml(p.name)}</strong>
                  <span style="font-size:12px; color:var(--ink-muted);">${escapeHtml(p.brand)} · ${escapeHtml(p.volume)}</span>
                </td>
              `).join("")}
            </tr>
          </thead>
          <tbody>
            <tr><th>No Pix (-10%)</th>${items.map((p) => `<td><strong style="color:var(--wine);">${brl(pixPrice(p.price))}</strong></td>`).join("")}</tr>
            <tr><th>No Cartão</th>${items.map((p) => `<td>${brl(p.price)} (${formatInstallmentText(p.price)})</td>`).join("")}</tr>
            <tr><th>Custo por ml</th>${items.map((p) => {
              const ml = parseInt(p.volume, 10) || 100;
              return `<td>${brl(pixPrice(p.price) / ml)}/ml</td>`;
            }).join("")}</tr>
            <tr><th>Concentração</th>${items.map((p) => `<td>${escapeHtml(p.concentration)}</td>`).join("")}</tr>
            <tr><th>Fixação</th>${items.map((p) => `<td>${escapeHtml(p.longevityLabel)}</td>`).join("")}</tr>
            <tr><th>Projeção</th>${items.map((p) => `<td>${escapeHtml(p.projectionLabel)}</td>`).join("")}</tr>
            <tr><th>Na pele</th>${items.map((p) => `<td>${escapeHtml(p.sensoryLine)}</td>`).join("")}</tr>
            <tr><th>Ação</th>${items.map((p) => `<td><button class="btn btn-wine btn-sm" type="button" data-add-cart="${p.id}">Adicionar</button></td>`).join("")}</tr>
          </tbody>
        </table>
      </div>
    `;

    backdrop.classList.add("open");
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  // ---------- Cart Drawer (Condições oficiais + Checkout demonstrativo) ----------
  function addToCart(productId, openDrawer = true) {
    const p = byId(productId);
    if (!p) return;
    const existing = state.cart.find((c) => c.id === productId);
    if (existing) existing.qty += 1;
    else state.cart.push({ id: productId, qty: 1 });
    saveState();
    renderCart();
    showToast(`${p.name} adicionado à sacola.`);
    if (openDrawer) openCart();
  }

  function addKitToCart(kitId) {
    const kit = KITS.find((k) => k.id === kitId);
    if (!kit) return;
    kit.items.forEach((id) => addToCart(id, false));
    showToast(`Kit "${kit.title}" adicionado à sacola!`);
    openCart();
  }

  function updateQty(productId, delta) {
    const idx = state.cart.findIndex((c) => c.id === productId);
    if (idx < 0) return;
    state.cart[idx].qty += delta;
    if (state.cart[idx].qty <= 0) state.cart.splice(idx, 1);
    saveState();
    renderCart();
  }

  function openCart() {
    closeAllModals(false);
    const drawer = document.getElementById("cartDrawer");
    const backdrop = document.getElementById("backdrop");
    if (!drawer) return;
    renderCart();
    backdrop.classList.add("open");
    drawer.classList.add("open");
    drawer.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function renderCart() {
    const countEl = document.getElementById("cartCount");
    const totalItems = state.cart.reduce((s, c) => s + c.qty, 0);
    if (countEl) countEl.textContent = String(totalItems);

    const shipBar = document.getElementById("freeShipBar");
    const itemsEl = document.getElementById("cartItems");
    const upsellEl = document.getElementById("cartUpsell");
    const footEl = document.getElementById("cartFoot");
    if (!itemsEl || !footEl) return;

    const rows = state.cart.map((c) => ({ ...c, p: byId(c.id) })).filter((r) => r.p);
    const subtotal = rows.reduce((s, r) => s + r.p.price * r.qty, 0);

    const pct = Math.min(100, (subtotal / FREE_SHIP_THRESHOLD) * 100);
    if (shipBar) {
      shipBar.innerHTML = subtotal >= FREE_SHIP_THRESHOLD
        ? `<strong style="color:var(--green);">✓ Frete Grátis desbloqueado para Sul e Sudeste!</strong><div class="free-ship-track"><div class="free-ship-fill" style="width:100%;"></div></div>`
        : `Faltam <strong>${brl(Math.max(0, FREE_SHIP_THRESHOLD - subtotal))}</strong> para Frete Grátis (Sul/Sudeste · acima de R$ 600).<div class="free-ship-track"><div class="free-ship-fill" style="width:${pct}%;"></div></div>`;
    }

    if (!rows.length) {
      itemsEl.innerHTML = `
        <div style="text-align:center; padding:44px 12px; color:var(--ink-muted);">
          <p style="margin-bottom:14px;">Sua sacola ainda está vazia.</p>
          <a class="btn btn-wine btn-sm" href="nicho.html">Conhecer Atelier Nicho</a>
        </div>
      `;
      if (upsellEl) upsellEl.innerHTML = "";
      footEl.innerHTML = "";
      return;
    }

    itemsEl.innerHTML = rows.map(({ p, qty }) => `
      <div class="cart-item">
        <img src="${p.image}" alt="${escapeHtml(p.name)}">
        <div>
          <strong style="font-size:14px; display:block;">${escapeHtml(p.name)}</strong>
          <span style="font-size:12px; color:var(--ink-muted);">${escapeHtml(p.brand)} · ${escapeHtml(p.volume)}</span>
          <div class="cart-qty-row">
            <div class="qty-control">
              <button type="button" data-qty-dec="${p.id}" aria-label="Diminuir quantidade">−</button>
              <span>${qty}</span>
              <button type="button" data-qty-inc="${p.id}" aria-label="Aumentar quantidade">+</button>
            </div>
            <strong>${brl(p.price * qty)}</strong>
          </div>
        </div>
      </div>
    `).join("");

    if (upsellEl) {
      const hasNicho = rows.some((r) => r.p.category === "nicho");
      const cartIds = new Set(rows.map((r) => r.p.id));
      const candidates = hasNicho
        ? ["swiss-arabian-patchouli-01", "lpdo-hash-intense", "gisada-ambassador"]
        : ["lpdo-hash-intense", "rasasi-hawas-kobra", "rayhaan-aquatica"];
      const suggestion = candidates.map(byId).find((p) => p && !cartIds.has(p.id));
      upsellEl.innerHTML = suggestion ? `
        <div class="cart-upsell-label">${hasNicho ? "Harmoniza com sua seleção de Nicho" : "Complete sua rotação"}</div>
        <div class="upsell-row">
          <img src="${suggestion.image}" alt="${escapeHtml(suggestion.name)}">
          <div>
            <strong style="font-size:12.5px; display:block;">${escapeHtml(suggestion.name)}</strong>
            <span style="font-size:11.5px; color:var(--wine); font-weight:700;">${brl(pixPrice(suggestion.price))} no Pix</span>
          </div>
          <button class="btn btn-outline-dark btn-sm" type="button" data-add-cart="${suggestion.id}">+ Juntar</button>
        </div>
      ` : "";
    }

    const validCoupon = state.coupon === "PRIMEIRA5" || state.coupon === "ROMA5";
    const couponDiscount = validCoupon ? Math.round(subtotal * 0.05 * 100) / 100 : 0;
    const cardTotal = Math.max(0, subtotal - couponDiscount);
    const pixTotal = pixPrice(cardTotal);
    const waText = [
      "Olá Roma Aroma! Simulação feita na prévia do novo e-commerce:",
      ...rows.map((r) => `- ${r.qty}x ${r.p.name} (${r.p.volume})`),
      validCoupon ? `Cupom: ${state.coupon} (5% OFF)` : "",
      `Total no Pix (-10%): ${brl(pixTotal)} | Cartão: ${brl(cardTotal)} (${formatInstallmentText(cardTotal)})`
    ].filter(Boolean).join("\n");

    footEl.innerHTML = `
      <div class="coupon-row">
        <input id="couponInput" type="text" placeholder="Cupom 1ª compra: PRIMEIRA5" value="${escapeHtml(state.coupon)}" aria-label="Cupom de desconto">
        <button class="btn btn-outline-dark btn-sm" type="button" id="applyCouponBtn">Aplicar</button>
      </div>
      <div class="cart-summary-line">
        <span>Subtotal (${totalItems} ${totalItems === 1 ? "item" : "itens"})</span>
        <span>${brl(subtotal)}</span>
      </div>
      ${couponDiscount > 0 ? `
        <div class="cart-summary-line" style="color:var(--green);">
          <span>Cupom ${escapeHtml(state.coupon)} (5%)</span>
          <span>− ${brl(couponDiscount)}</span>
        </div>
      ` : ""}
      <div class="cart-summary-line card-total">
        <span>Total no cartão</span>
        <span>${brl(cardTotal)} (${formatInstallmentText(cardTotal)})</span>
      </div>
      <div class="cart-summary-line pix">
        <span>Total no Pix (10% OFF)</span>
        <span>${brl(pixTotal)}</span>
      </div>
      <a class="btn btn-wine" style="width:100%; margin-top:10px;" href="https://wa.me/${WHATSAPP_NUM}?text=${encodeURIComponent(waText)}" target="_blank" rel="noopener">
        Enviar pedido pelo WhatsApp (Demo)
      </a>
      <p class="demo-note" style="text-align:center;">Checkout demonstrativo. Na loja publicada, o cliente finaliza direto via Pix/Cartão nativo.</p>
    `;

    const applyBtn = document.getElementById("applyCouponBtn");
    const couponInput = document.getElementById("couponInput");
    if (applyBtn && couponInput) {
      applyBtn.addEventListener("click", () => {
        const code = couponInput.value.trim().toUpperCase();
        if (!code) {
          state.coupon = "";
          saveState();
          renderCart();
          showToast("Cupom removido.");
        } else if (code === "PRIMEIRA5" || code === "ROMA5") {
          state.coupon = code;
          saveState();
          renderCart();
          showToast(`Cupom ${code} aplicado (5% OFF).`);
        } else {
          showToast("Cupom não reconhecido. Use PRIMEIRA5 (5% OFF).");
        }
      });
    }
  }

  // ---------- Modal Closing ----------
  function closeAllModals(restoreOverflow = true) {
    ["productModal", "compareModal", "videoModal", "cartDrawer"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.classList.remove("open");
        el.setAttribute("aria-hidden", "true");
      }
    });
    const player = document.getElementById("videoModalPlayer");
    if (player) {
      player.pause();
      player.removeAttribute("src");
      player.load();
    }
    const backdrop = document.getElementById("backdrop");
    if (backdrop) backdrop.classList.remove("open");
    if (restoreOverflow) document.body.style.overflow = "";
  }

  // ---------- Global Event Delegation ----------
  function handleActionClick(e) {
    const target = e.target;

    const cmpBtn = target.closest("[data-toggle-compare]");
    if (cmpBtn) { e.stopPropagation(); toggleCompare(cmpBtn.dataset.toggleCompare); return; }

    const addBtn = target.closest("[data-add-cart]");
    if (addBtn) { e.stopPropagation(); addToCart(addBtn.dataset.addCart, true); return; }

    const kitBtn = target.closest("[data-add-kit]");
    if (kitBtn) { e.stopPropagation(); addKitToCart(kitBtn.dataset.addKit); return; }

    const incBtn = target.closest("[data-qty-inc]");
    if (incBtn) { updateQty(incBtn.dataset.qtyInc, 1); return; }

    const decBtn = target.closest("[data-qty-dec]");
    if (decBtn) { updateQty(decBtn.dataset.qtyDec, -1); return; }

    const varBtn = target.closest("[data-chapter][data-variant]");
    if (varBtn) {
      const chKey = varBtn.dataset.chapter;
      const varId = varBtn.dataset.variant;
      state.chapterActive[chKey] = varId;
      updateSingleNichoChapter(chKey, varId);
      return;
    }

    const pdpTrigger = target.closest("[data-open-pdp]");
    if (pdpTrigger) { e.stopPropagation(); openPDP(pdpTrigger.dataset.openPdp); return; }

    const vidTrigger = target.closest("[data-play-video]");
    if (vidTrigger) {
      e.stopPropagation();
      openVideoModal(vidTrigger.dataset.playVideo, vidTrigger.dataset.videoTitle, vidTrigger.dataset.videoProduct);
      return;
    }
  }

  function bindEvents() {
    document.addEventListener("click", handleActionClick);

    // Teclado (Enter / Espaço) em cards role="button"
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { closeAllModals(true); return; }
      if ((e.key === "Enter" || e.key === " ") && e.target.getAttribute?.("role") === "button") {
        e.preventDefault();
        e.target.click();
      }
    });

    document.getElementById("openCartBtn")?.addEventListener("click", openCart);
    document.getElementById("closeCartBtn")?.addEventListener("click", () => closeAllModals(true));
    document.getElementById("closeProductModal")?.addEventListener("click", () => closeAllModals(true));
    document.getElementById("closeCompareModal")?.addEventListener("click", () => closeAllModals(true));
    document.getElementById("closeVideoModal")?.addEventListener("click", () => closeAllModals(true));
    document.getElementById("backdrop")?.addEventListener("click", () => closeAllModals(true));

    document.getElementById("openCompareTop")?.addEventListener("click", openCompareModal);
    document.getElementById("openCompareDock")?.addEventListener("click", openCompareModal);
    document.getElementById("clearCompareDock")?.addEventListener("click", () => {
      state.compare = [];
      saveState();
      updateCompareUI();
      if (PAGE === "home") renderCatalog();
      if (PAGE === "nicho") NICHO_CHAPTERS.forEach((ch) => updateSingleNichoChapter(ch.key));
      showToast("Comparação limpa.");
    });

    const menuBtn = document.getElementById("menuToggle");
    const mobileDrawer = document.getElementById("mobileDrawer");
    if (menuBtn && mobileDrawer) {
      menuBtn.addEventListener("click", () => {
        const isOpen = mobileDrawer.classList.toggle("open");
        mobileDrawer.setAttribute("aria-hidden", String(!isOpen));
        menuBtn.textContent = isOpen ? "Fechar" : "Menu";
      });
      mobileDrawer.querySelectorAll("a").forEach((a) => {
        a.addEventListener("click", (ev) => {
          mobileDrawer.classList.remove("open");
          mobileDrawer.setAttribute("aria-hidden", "true");
          menuBtn.textContent = "Menu";
          if (a.dataset.openCompareDrawer === "true") {
            ev.preventDefault();
            openCompareModal();
          }
        });
      });
    }

    // Busca na primeira dobra sincronizada com o catálogo
    const heroSearch = document.getElementById("heroSearch");
    const heroSearchForm = document.getElementById("heroSearchForm");
    const catalogSearch = document.getElementById("catalogSearch");
    if (heroSearch) {
      heroSearch.addEventListener("input", (e) => {
        state.search = e.target.value;
        if (catalogSearch) catalogSearch.value = state.search;
        renderCatalog();
      });
    }
    if (heroSearchForm) {
      heroSearchForm.addEventListener("submit", (e) => {
        e.preventDefault();
        if (heroSearch) {
          state.search = heroSearch.value;
          if (catalogSearch) catalogSearch.value = state.search;
          renderCatalog();
        }
        document.getElementById("catalogo")?.scrollIntoView({ behavior: "smooth" });
      });
    }

    document.querySelectorAll(".cat-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.category = btn.dataset.cat;
        syncFilterUI();
        renderCatalog();
      });
    });
    document.querySelectorAll(".fam-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.family = btn.dataset.family;
        syncFilterUI();
        renderCatalog();
      });
    });
    catalogSearch?.addEventListener("input", (e) => {
      state.search = e.target.value;
      if (heroSearch) heroSearch.value = state.search;
      renderCatalog();
    });
    document.getElementById("catalogSort")?.addEventListener("change", (e) => {
      state.sort = e.target.value;
      renderCatalog();
    });

    document.getElementById("vipForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const input = document.getElementById("vipContact");
      if (input && input.value.trim()) {
        input.value = "";
        showToast("Cadastro demonstrativo registrado na prévia.");
      }
    });
  }

  // ---------- Boot ----------
  function init() {
    initScrollLine();
    bindEvents();
    updateCompareUI();
    renderCart();

    if (PAGE === "home") {
      renderRunway();
      renderHomeReels();
      renderCatalog();
      renderKits();
      renderQuiz();
    } else if (PAGE === "nicho") {
      renderNichoChapters();
    }

    observeAutoplayVideos(document);

    setTimeout(() => {
      document.querySelector(".intro-splash")?.remove();
    }, 700);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
