/* ==========================================================================
   Roma Aroma Perfumaria — Interatividade completa do e-commerce
   ========================================================================== */

(function () {
  const CATALOG = window.ROMA_CATALOG || [];
  const WHATSAPP_NUM = "5541991444177";
  const FREE_SHIP_THRESHOLD = 399;
  const MIN_INSTALLMENT = 125;
  const MAX_INSTALLMENTS = 6;

  // ---------- Estado ----------
  const state = {
    category: "all",
    family: "all",
    search: "",
    sort: "featured",
    compare: [],
    cart: loadCart(),
    coupon: null,
    quizStep: 0,
    quizAnswers: { occasion: null, family: null, tier: null }
  };

  function loadCart() {
    try {
      const raw = localStorage.getItem("roma_previa_cart_v1");
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveCart() {
    try {
      localStorage.setItem("roma_previa_cart_v1", JSON.stringify(state.cart));
    } catch {}
  }

  // ---------- Helpers financeiros (regra oficial Roma Aroma) ----------
  const fmtBRL = (val) =>
    Number(val || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  const pixPrice = (price) => Math.round(price * 0.9 * 100) / 100;

  // Parcela mínima oficial de R$ 125, até 6x sem juros
  function calcInstallments(total) {
    if (total < MIN_INSTALLMENT * 2) {
      return { count: 1, value: total, text: `1x de ${fmtBRL(total)} no cartão` };
    }
    const count = Math.min(MAX_INSTALLMENTS, Math.floor(total / MIN_INSTALLMENT));
    const value = total / count;
    return { count, value, text: `ou ${count}x de ${fmtBRL(value)} s/ juros` };
  }

  function pricePerMl(prod) {
    const ml = parseInt(prod.volume, 10) || 100;
    return pixPrice(prod.price) / ml;
  }

  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.remove("show"), 2600);
  }

  // ---------- Render Atelier Nicho (5 ícones) ----------
  function renderNichoStrip() {
    const container = document.getElementById("nichoStrip");
    const items = CATALOG.filter((p) => p.featuredNicho);
    container.innerHTML = items
      .map((p) => {
        const pix = pixPrice(p.price);
        const inst = calcInstallments(p.price);
        const topNotes = p.notes.top.slice(0, 3).join(" · ");
        return `
          <article class="nicho-card">
            <div class="nicho-img-wrap" data-open-pdp="${p.id}">
              <span class="nicho-origin">${p.origin}</span>
              <img src="${p.image}" alt="${p.name} ${p.volume}" loading="lazy">
            </div>
            <div class="nicho-body">
              <div class="nicho-brand">${p.brand} · ${p.volume}</div>
              <h3 class="nicho-name" data-open-pdp="${p.id}">${p.name}</h3>
              <p class="nicho-notes-mini">${topNotes}</p>
              <div class="nicho-bars">
                <div>
                  <div class="mini-bar-label"><span>Fixação</span><span>${p.longevity}%</span></div>
                  <div class="mini-bar-track"><div class="mini-bar-fill" style="width:${p.longevity}%"></div></div>
                </div>
                <div>
                  <div class="mini-bar-label"><span>Projeção</span><span>${p.projection}%</span></div>
                  <div class="mini-bar-track"><div class="mini-bar-fill" style="width:${p.projection}%"></div></div>
                </div>
              </div>
              <div class="nicho-price-box">
                <div>
                  <span class="price-pix-dark">${fmtBRL(pix)}</span>
                  <span class="price-pix-tag">no Pix</span>
                </div>
                <span class="price-inst-dark">${fmtBRL(p.price)} ${inst.text}</span>
                <div class="nicho-actions">
                  <button type="button" class="btn btn-gold btn-sm" data-open-pdp="${p.id}">Ver pirâmide</button>
                  <button type="button" class="btn btn-outline-light btn-sm" data-add-cart="${p.id}" aria-label="Adicionar ${p.name}">+</button>
                </div>
              </div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  // ---------- Render Catálogo Completo ----------
  function getFilteredProducts() {
    let list = CATALOG.slice();

    if (state.category !== "all") {
      list = list.filter((p) => p.category === state.category);
    }
    if (state.family !== "all") {
      list = list.filter((p) => p.family === state.family);
    }
    if (state.search.trim()) {
      const q = state.search.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      list = list.filter((p) => {
        const hay = [
          p.name,
          p.brand,
          p.origin,
          p.familyLabel,
          p.concentration,
          p.story,
          ...p.notes.top,
          ...p.notes.heart,
          ...p.notes.base,
          ...p.tags
        ]
          .join(" ")
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "");
        return hay.includes(q);
      });
    }

    if (state.sort === "price-desc") list.sort((a, b) => b.price - a.price);
    else if (state.sort === "price-asc") list.sort((a, b) => a.price - b.price);
    else if (state.sort === "longevity") list.sort((a, b) => b.longevity - a.longevity);
    else list.sort((a, b) => a.bestsellerRank - b.bestsellerRank);

    return list;
  }

  function renderCatalog() {
    const grid = document.getElementById("productGrid");
    const countEl = document.getElementById("catalogCount");
    const clearBtn = document.getElementById("clearFiltersBtn");
    const items = getFilteredProducts();

    const hasFilter = state.category !== "all" || state.family !== "all" || state.search.trim() !== "";
    clearBtn.style.display = hasFilter ? "inline-block" : "none";
    countEl.textContent =
      items.length === 1
        ? "Mostrando 1 fragrância"
        : `Mostrando ${items.length} fragrâncias`;

    if (!items.length) {
      grid.innerHTML = `
        <div style="grid-column:1/-1; text-align:center; padding:48px 16px; background:#fff; border:1px solid var(--line); border-radius:12px;">
          <p style="font-family:var(--font-serif); font-size:26px; margin:0 0 8px;">Nenhuma fragrância encontrada com esses filtros</p>
          <p style="color:var(--ink-muted); margin:0 0 18px;">Tente outra nota olfativa ou limpe os filtros para ver todo o catálogo em estoque.</p>
          <button type="button" class="btn btn-primary btn-sm" id="resetEmptyFilters">Ver todos os perfumes</button>
        </div>
      `;
      const btn = document.getElementById("resetEmptyFilters");
      if (btn) btn.addEventListener("click", resetFilters);
      return;
    }

    grid.innerHTML = items
      .map((p) => {
        const pix = pixPrice(p.price);
        const inst = calcInstallments(p.price);
        const isComp = state.compare.includes(p.id);
        const badgeCls =
          p.category === "nicho" ? "nicho" : p.badge === "Voltou ao Estoque" ? "wine" : "";
        const notesPreview = [...p.notes.top.slice(0, 2), p.notes.base[0]];

        return `
          <article class="product-card">
            <div class="product-media" data-open-pdp="${p.id}">
              <span class="prod-badge ${badgeCls}">${p.badge}</span>
              <button
                type="button"
                class="compare-toggle ${isComp ? "active" : ""}"
                data-toggle-compare="${p.id}"
                aria-label="Comparar ${p.name}"
              >${isComp ? "✓ Comparando" : "+ Comparar"}</button>
              <img src="${p.image}" alt="${p.name} ${p.volume}" loading="lazy">
            </div>
            <div class="product-body">
              <div class="prod-brand-row">
                <span>${p.brand}</span>
                <span>${p.volume}</span>
              </div>
              <h3 class="prod-title" data-open-pdp="${p.id}">${p.name}</h3>
              <p class="prod-sub">${p.concentration} · ${p.familyLabel}</p>
              <div class="prod-notes-pills">
                ${notesPreview.map((n) => `<span>${n}</span>`).join("")}
              </div>
              <div class="prod-pricing">
                ${p.compareAt > p.price ? `<span class="price-compare">${fmtBRL(p.compareAt)}</span>` : ""}
                <div class="price-pix-line">
                  <span class="price-main">${fmtBRL(pix)}</span>
                  <span class="pix-label">no Pix</span>
                </div>
                <div class="price-card-line">${fmtBRL(p.price)} ${inst.text}</div>
                <div class="prod-actions">
                  <button type="button" class="btn btn-primary btn-sm" data-add-cart="${p.id}">Adicionar</button>
                  <button type="button" class="btn btn-soft btn-sm" data-open-pdp="${p.id}">Notas</button>
                </div>
              </div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function resetFilters() {
    state.category = "all";
    state.family = "all";
    state.search = "";
    document.getElementById("searchInput").value = "";
    syncFilterUI();
    renderCatalog();
  }

  function syncFilterUI() {
    document.querySelectorAll("#catTabs .cat-tab").forEach((b) => {
      b.classList.toggle("active", b.dataset.cat === state.category);
    });
    document.querySelectorAll("#notesBar .note-card").forEach((b) => {
      b.classList.toggle("active", b.dataset.family === state.family && state.family !== "all");
    });
  }

  // ---------- Consultor Olfativo (Quiz Interativo) ----------
  const QUIZ_STEPS = [
    {
      key: "occasion",
      title: "Onde você pretende usar mais este perfume?",
      hint: "Isso ajuda a calibrar a projeção e o frescor ideais para o clima do Brasil.",
      options: [
        { val: "dia", title: "Dia a dia & Calor", desc: "Escritório, sol, frescor elegante que nunca enjoa" },
        { val: "assinatura", title: "Assinatura Versátil", desc: "Um perfume marcante para qualquer hora do dia" },
        { val: "noite", title: "Noite & Encontros", desc: "Quente, envolvente, rastro inesquecível" },
        { val: "eventos", title: "Eventos & Ocasiões Especiais", desc: "Sofisticação máxima para se destacar" }
      ]
    },
    {
      key: "family",
      title: "Qual estilo de cheiro faz você virar a cabeça?",
      hint: "Escolha a família olfativa mais próxima do seu gosto.",
      options: [
        { val: "citrico", title: "Cítrico, Fresco & Limpo", desc: "Toranja, bergamota, gengibre e notas aquáticas" },
        { val: "amadeirado", title: "Amadeirado & Chipre Nobre", desc: "Abacaxi, cedro, patchouli e musgo de carvalho" },
        { val: "ambar", title: "Âmbar, Rum & Especiarias", desc: "Quente, resinoso, incensado e sofisticado" },
        { val: "gourmand", title: "Baunilha, Doce ou Floral Luxo", desc: "Baunilha Bourbon, pralinê, rosa ou almíscar" }
      ]
    },
    {
      key: "tier",
      title: "Qual faixa de curadoria você quer explorar hoje?",
      hint: "Temos desde campeões árabes de alto desempenho até casas europeias de nicho.",
      options: [
        { val: "nicho", title: "Alta Perfumaria & Nicho", desc: "Sospiro, Nishane, Gisada, Amouroud (R$ 849 a R$ 1.890)" },
        { val: "assinatura", title: "Assinatura & Extrait", desc: "LPDO, Swiss Arabian, Mykonos, Montblanc (R$ 259 a R$ 995)" },
        { val: "arabes", title: "Árabes Best-Sellers", desc: "Rayhaan, Rasasi, Armaf, French Avenue, AVEC (R$ 89 a R$ 399)" },
        { val: "any", title: "Quero ver os melhores no geral", desc: "Cruzar todo o catálogo pelo melhor match olfativo" }
      ]
    }
  ];

  function computeQuizMatches() {
    const { occasion, family, tier } = state.quizAnswers;
    return CATALOG.map((p) => {
      let score = 56;
      if (p.occasions.includes(occasion)) score += 18;
      if (
        p.family === family ||
        (family === "gourmand" && (p.family === "floral" || p.family === "gourmand"))
      ) {
        score += 17;
      }
      if (tier === "any" || p.category === tier) score += 8;
      // pequeno ajuste de desempate pela fixação
      score = Math.min(99, score + Math.round((p.longevity - 75) / 12));
      return { product: p, score };
    })
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
  }

  function renderQuiz() {
    const box = document.getElementById("quizContainer");

    if (state.quizStep >= QUIZ_STEPS.length) {
      const matches = computeQuizMatches();
      box.innerHTML = `
        <div class="quiz-progress">
          <div class="quiz-steps">
            <span class="quiz-step-dot active"></span>
            <span class="quiz-step-dot active"></span>
            <span class="quiz-step-dot active"></span>
          </div>
          <span class="quiz-step-label">Curadoria pronta</span>
        </div>
        <h3 class="quiz-question">Os 3 frascos perfeitos para o seu perfil</h3>
        <p class="quiz-hint">Seleção real do estoque da Roma Aroma com base nas suas respostas.</p>
        <div class="quiz-results">
          ${matches
            .map(({ product: p, score }) => {
              const pix = pixPrice(p.price);
              return `
                <div class="quiz-match-row">
                  <img src="${p.image}" alt="${p.name}">
                  <div>
                    <span class="match-score">${score}% de afinidade</span>
                    <h4>${p.name}</h4>
                    <p>${p.brand} · ${p.familyLabel} · <strong>${fmtBRL(pix)} no Pix</strong></p>
                  </div>
                  <button type="button" class="btn btn-primary btn-sm" data-open-pdp="${p.id}">Ver detalhes</button>
                </div>
              `;
            })
            .join("")}
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          <button type="button" class="btn btn-soft btn-sm" id="restartQuizBtn">Refazer consultoria</button>
          <button type="button" class="btn btn-outline btn-sm" id="compareQuizMatchesBtn">Comparar esses 3 lado a lado</button>
        </div>
      `;

      document.getElementById("restartQuizBtn").addEventListener("click", () => {
        state.quizStep = 0;
        state.quizAnswers = { occasion: null, family: null, tier: null };
        renderQuiz();
      });

      document.getElementById("compareQuizMatchesBtn").addEventListener("click", () => {
        state.compare = matches.map((m) => m.product.id);
        updateCompareUI();
        openCompareModal();
      });
      return;
    }

    const step = QUIZ_STEPS[state.quizStep];
    box.innerHTML = `
      <div class="quiz-progress">
        <div class="quiz-steps">
          ${QUIZ_STEPS.map((_, idx) => `<span class="quiz-step-dot ${idx <= state.quizStep ? "active" : ""}"></span>`).join("")}
        </div>
        <span class="quiz-step-label">Passo ${state.quizStep + 1} de ${QUIZ_STEPS.length}</span>
      </div>
      <h3 class="quiz-question">${step.title}</h3>
      <p class="quiz-hint">${step.hint}</p>
      <div class="quiz-options">
        ${step.options
          .map(
            (o) => `
          <button type="button" class="quiz-opt ${state.quizAnswers[step.key] === o.val ? "selected" : ""}" data-quiz-val="${o.val}">
            <strong>${o.title}</strong>
            <span>${o.desc}</span>
          </button>
        `
          )
          .join("")}
      </div>
      <div style="display:flex; justify-content:space-between; align-items:center;">
        ${
          state.quizStep > 0
            ? `<button type="button" class="btn btn-soft btn-sm" id="quizPrevBtn">← Voltar</button>`
            : `<span style="font-size:12px; color:var(--ink-muted);">Leva menos de 30 segundos</span>`
        }
      </div>
    `;

    box.querySelectorAll("[data-quiz-val]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.quizAnswers[step.key] = btn.dataset.quizVal;
        state.quizStep += 1;
        renderQuiz();
      });
    });

    const prev = document.getElementById("quizPrevBtn");
    if (prev) {
      prev.addEventListener("click", () => {
        state.quizStep = Math.max(0, state.quizStep - 1);
        renderQuiz();
      });
    }
  }

  // ---------- Modal de Produto (PDP) ----------
  function openProductModal(id) {
    const p = CATALOG.find((x) => x.id === id);
    if (!p) return;

    const pix = pixPrice(p.price);
    const savings = p.price - pix;
    const inst = calcInstallments(p.price);
    const perMl = pricePerMl(p);
    const wppMsg = encodeURIComponent(
      `Olá! Estava vendo o ${p.name} (${p.volume}) na Roma Aroma e gostaria de tirar uma dúvida antes de fechar.`
    );

    const content = document.getElementById("pdpContent");
    content.innerHTML = `
      <div class="pdp-visual">
        <img src="${p.image}" alt="${p.name}">
        <div class="pdp-perf-box">
          <div class="perf-row">
            <span>Fixação</span>
            <div class="perf-track"><div class="perf-fill" style="width:${p.longevity}%"></div></div>
            <strong>${p.longevity}%</strong>
          </div>
          <div class="perf-row">
            <span>Projeção</span>
            <div class="perf-track"><div class="perf-fill" style="width:${p.projection}%"></div></div>
            <strong>${p.projection}%</strong>
          </div>
          <div style="display:flex; justify-content:space-between; font-size:12px; color:var(--ink-muted); padding-top:6px;">
            <span>Clima: <strong style="color:var(--ink)">${p.climate}</strong></span>
            <span>Custo/ml: <strong style="color:var(--ink)">${fmtBRL(perMl)}/ml</strong></span>
          </div>
        </div>
      </div>

      <div class="pdp-info">
        <div class="section-kicker">${p.brand} · ${p.origin} · ${p.volume} · ${p.concentration}</div>
        <h2 id="pdpTitle">${p.name}</h2>
        <p class="pdp-story">${p.story}</p>

        <div class="pdp-price-card">
          ${p.compareAt > p.price ? `<div class="price-compare">De ${fmtBRL(p.compareAt)}</div>` : ""}
          <div>
            <span class="pdp-pix-big">${fmtBRL(pix)}</span>
            <span class="pdp-savings">Economize ${fmtBRL(savings)} no Pix (10% OFF)</span>
          </div>
          <div class="pdp-installments">
            Cartão: <strong>${fmtBRL(p.price)}</strong> ${inst.text} · <span style="color:var(--ink-muted)">(parcela mín. R$ 125)</span>
          </div>
        </div>

        <div class="pyramid">
          <div class="pyramid-title">Pirâmide Olfativa</div>
          <div class="pyramid-tier">
            <strong>Topo</strong>
            <span>${p.notes.top.join(", ")}</span>
          </div>
          <div class="pyramid-tier">
            <strong>Coração</strong>
            <span>${p.notes.heart.join(", ")}</span>
          </div>
          <div class="pyramid-tier">
            <strong>Fundo</strong>
            <span>${p.notes.base.join(", ")}</span>
          </div>
        </div>

        <div>
          <label for="cepInput" style="font-size:12px; font-weight:600; color:var(--ink-muted);">Simular entrega saindo de Curitiba-PR</label>
          <div class="cep-box">
            <input type="text" id="cepInput" maxlength="9" placeholder="Digite seu CEP (ex.: 80010-000)">
            <button type="button" class="btn btn-soft btn-sm" id="calcCepBtn">Calcular</button>
          </div>
          <div class="cep-result" id="cepResult"></div>
        </div>

        <div class="pdp-cta-stack">
          <button type="button" class="btn btn-primary" id="pdpAddBtn">Adicionar à sacola · ${fmtBRL(pix)} no Pix</button>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
            <a class="btn btn-outline btn-sm" href="https://wa.me/${WHATSAPP_NUM}?text=${wppMsg}" target="_blank" rel="noopener">Dúvida no WhatsApp</a>
            <a class="btn btn-soft btn-sm" href="${p.url}" target="_blank" rel="noopener">Ver na loja oficial ↗</a>
          </div>
        </div>
      </div>
    `;

    document.getElementById("pdpAddBtn").addEventListener("click", () => {
      addToCart(p.id);
      closeAllModals();
      openCart();
    });

    document.getElementById("calcCepBtn").addEventListener("click", () => {
      const raw = document.getElementById("cepInput").value.replace(/\D/g, "");
      const out = document.getElementById("cepResult");
      if (raw.length < 8) {
        out.style.color = "var(--wine)";
        out.textContent = "Digite um CEP válido com 8 dígitos.";
        return;
      }
      out.style.color = "var(--green)";
      const isCuritiba = /^8[012]/.test(raw);
      const isSulSudeste = /^[012389]/.test(raw);
      if (isCuritiba) {
        out.textContent = "Curitiba e Região: Sedex Expresso GRÁTIS (entrega em até 1 dia útil).";
      } else if (p.price >= FREE_SHIP_THRESHOLD) {
        out.textContent = isSulSudeste
          ? "Frete Grátis liberado para este frasco · Sedex estimado em 2 a 4 dias úteis."
          : "Frete Grátis liberado para este frasco · Entrega estimada em 4 a 7 dias úteis.";
      } else {
        out.textContent = isSulSudeste
          ? "Sedex estimado: R$ 22,90 (2 a 4 dias úteis) · Grátis acima de R$ 399."
          : "Sedex estimado: R$ 34,90 (4 a 7 dias úteis) · Grátis acima de R$ 399.";
      }
    });

    closeAllModals();
    document.getElementById("backdrop").classList.add("open");
    document.getElementById("productModal").classList.add("open");
  }

  // ---------- Comparador Lado a Lado ----------
  function toggleCompare(id) {
    const idx = state.compare.indexOf(id);
    if (idx >= 0) {
      state.compare.splice(idx, 1);
    } else {
      if (state.compare.length >= 3) {
        showToast("Você pode comparar até 3 fragrâncias por vez.");
        return;
      }
      state.compare.push(id);
      const p = CATALOG.find((x) => x.id === id);
      showToast(`${p.name} adicionado ao comparador.`);
    }
    updateCompareUI();
    renderCatalog();
  }

  function updateCompareUI() {
    const n = state.compare.length;
    document.getElementById("compareCountHeader").textContent = n;
    document.getElementById("compareDockCount").textContent = n;
    document.getElementById("compareDock").classList.toggle("open", n >= 2);
  }

  function openCompareModal() {
    if (state.compare.length < 2) {
      showToast("Selecione pelo menos 2 perfumes no catálogo para comparar.");
      return;
    }
    const items = state.compare.map((id) => CATALOG.find((x) => x.id === id)).filter(Boolean);
    const wrap = document.getElementById("compareTableWrap");

    wrap.innerHTML = `
      <table class="compare-table">
        <thead>
          <tr>
            <th>Fragrância</th>
            ${items
              .map(
                (p) => `
              <td class="compare-prod-head">
                <img src="${p.image}" alt="${p.name}">
                <div style="font-size:11px; color:var(--ink-muted); text-transform:uppercase; letter-spacing:0.1em;">${p.brand}</div>
                <strong style="font-family:var(--font-serif); font-size:21px; display:block; margin:2px 0 8px;">${p.name}</strong>
                <button type="button" class="btn btn-primary btn-sm" data-add-cart="${p.id}">Adicionar</button>
              </td>
            `
              )
              .join("")}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th>Preço no Pix (10% OFF)</th>
            ${items.map((p) => `<td><strong style="color:var(--green); font-size:16px;">${fmtBRL(pixPrice(p.price))}</strong></td>`).join("")}
          </tr>
          <tr>
            <th>Cartão (mín. R$ 125)</th>
            ${items.map((p) => `<td>${fmtBRL(p.price)} (${calcInstallments(p.price).text})</td>`).join("")}
          </tr>
          <tr>
            <th>Custo por ml (Pix)</th>
            ${items.map((p) => `<td>${fmtBRL(pricePerMl(p))}/ml (${p.volume})</td>`).join("")}
          </tr>
          <tr>
            <th>Concentração</th>
            ${items.map((p) => `<td>${p.concentration}</td>`).join("")}
          </tr>
          <tr>
            <th>Família Olfativa</th>
            ${items.map((p) => `<td>${p.familyLabel}</td>`).join("")}
          </tr>
          <tr>
            <th>Fixação / Projeção</th>
            ${items.map((p) => `<td><strong>${p.longevity}%</strong> fixação · ${p.projection}% projeção</td>`).join("")}
          </tr>
          <tr>
            <th>Clima ideal</th>
            ${items.map((p) => `<td>${p.climate}</td>`).join("")}
          </tr>
          <tr>
            <th>Notas de Topo</th>
            ${items.map((p) => `<td>${p.notes.top.join(", ")}</td>`).join("")}
          </tr>
          <tr>
            <th>Notas de Coração</th>
            ${items.map((p) => `<td>${p.notes.heart.join(", ")}</td>`).join("")}
          </tr>
          <tr>
            <th>Notas de Fundo</th>
            ${items.map((p) => `<td>${p.notes.base.join(", ")}</td>`).join("")}
          </tr>
        </tbody>
      </table>
    `;

    closeAllModals();
    document.getElementById("backdrop").classList.add("open");
    document.getElementById("compareModal").classList.add("open");
  }

  // ---------- Sacola (Cart Drawer) ----------
  function addToCart(id) {
    const prod = CATALOG.find((x) => x.id === id);
    if (!prod) return;
    const found = state.cart.find((i) => i.id === id);
    if (found) found.qty += 1;
    else state.cart.push({ id, qty: 1 });
    saveCart();
    renderCart();
    showToast(`${prod.name} adicionado à sacola.`);
  }

  function updateQty(id, delta) {
    const idx = state.cart.findIndex((i) => i.id === id);
    if (idx < 0) return;
    state.cart[idx].qty += delta;
    if (state.cart[idx].qty <= 0) state.cart.splice(idx, 1);
    saveCart();
    renderCart();
  }

  function calcCartTotals() {
    let subtotal = 0;
    let nichoSubtotal = 0;
    for (const item of state.cart) {
      const p = CATALOG.find((x) => x.id === item.id);
      if (!p) continue;
      subtotal += p.price * item.qty;
      if (p.category === "nicho") nichoSubtotal += p.price * item.qty;
    }

    let discount = 0;
    let discountLabel = "";
    if (state.coupon === "NICHO" && nichoSubtotal > 0) {
      discount = nichoSubtotal * 0.08;
      discountLabel = "Cupom NICHO (8% nos Nicho)";
    } else if (state.coupon === "ROMA5" && subtotal > 0) {
      discount = subtotal * 0.05;
      discountLabel = "Cupom ROMA5 (5% OFF)";
    }

    const cardTotal = Math.max(0, subtotal - discount);
    const pixTotal = pixPrice(cardTotal);
    return { subtotal, discount, discountLabel, cardTotal, pixTotal };
  }

  function renderCart() {
    const count = state.cart.reduce((s, i) => s + i.qty, 0);
    document.getElementById("cartCount").textContent = count;

    const { subtotal, discount, discountLabel, cardTotal, pixTotal } = calcCartTotals();

    // Barra de frete grátis
    const pct = Math.min(100, Math.round((subtotal / FREE_SHIP_THRESHOLD) * 100));
    document.getElementById("freeShipFill").style.width = `${pct}%`;
    const shipEl = document.getElementById("freeShipText");
    if (subtotal >= FREE_SHIP_THRESHOLD) {
      shipEl.innerHTML = `<strong style="color:var(--green)">✓ Frete Grátis desbloqueado</strong> para todo o Brasil!`;
    } else {
      shipEl.innerHTML = `Faltam <strong>${fmtBRL(FREE_SHIP_THRESHOLD - subtotal)}</strong> para ganhar Frete Grátis`;
    }

    // Lista de itens
    const listEl = document.getElementById("cartItems");
    if (!state.cart.length) {
      listEl.innerHTML = `
        <div class="cart-empty">
          <p style="font-family:var(--font-serif); font-size:24px; color:var(--ink); margin:0 0 8px;">Sua sacola está vazia</p>
          <p style="font-size:13px; margin:0 0 18px;">Explore o Atelier Nicho ou faça nossa consultoria de 30 segundos para descobrir sua assinatura.</p>
          <button type="button" class="btn btn-primary btn-sm" id="cartGoQuizBtn">Descobrir meu perfume</button>
        </div>
      `;
      document.getElementById("cartGoQuizBtn").addEventListener("click", () => {
        closeAllModals();
        document.getElementById("consultor").scrollIntoView({ behavior: "smooth" });
      });
    } else {
      listEl.innerHTML = state.cart
        .map((item) => {
          const p = CATALOG.find((x) => x.id === item.id);
          if (!p) return "";
          return `
            <div class="cart-item">
              <img src="${p.image}" alt="${p.name}">
              <div>
                <div class="cart-item-title">${p.name}</div>
                <div class="cart-item-sub">${p.brand} · ${p.volume} · ${fmtBRL(pixPrice(p.price))} no Pix</div>
                <div class="cart-qty-row">
                  <div class="qty-control">
                    <button type="button" data-qty-id="${p.id}" data-qty-delta="-1" aria-label="Diminuir">−</button>
                    <span>${item.qty}</span>
                    <button type="button" data-qty-id="${p.id}" data-qty-delta="1" aria-label="Aumentar">+</button>
                  </div>
                  <strong>${fmtBRL(p.price * item.qty)}</strong>
                </div>
              </div>
            </div>
          `;
        })
        .join("");
    }

    // Upsell inteligente (sugere AVEC Blu Portfino ou LPDO Hash Intense se ainda não estiver na sacola)
    const upsellBox = document.getElementById("cartUpsell");
    const inCartIds = new Set(state.cart.map((i) => i.id));
    const upsellCandidate = !inCartIds.has("avec-blu-portfino")
      ? CATALOG.find((p) => p.id === "avec-blu-portfino")
      : !inCartIds.has("lpdo-hash-intense")
      ? CATALOG.find((p) => p.id === "lpdo-hash-intense")
      : null;

    if (state.cart.length && upsellCandidate) {
      upsellBox.style.display = "block";
      upsellBox.innerHTML = `
        <div class="cart-upsell-label">Para usar no dia a dia sem gastar seu frasco de nicho</div>
        <div class="upsell-row">
          <img src="${upsellCandidate.image}" alt="${upsellCandidate.name}">
          <div>
            <div style="font-size:13px; font-weight:600;">${upsellCandidate.name}</div>
            <div style="font-size:11.5px; color:var(--ink-muted);">${fmtBRL(pixPrice(upsellCandidate.price))} no Pix · ${upsellCandidate.volume}</div>
          </div>
          <button type="button" class="btn btn-outline btn-sm" data-add-cart="${upsellCandidate.id}">+ Levar</button>
        </div>
      `;
    } else {
      upsellBox.style.display = "none";
    }

    // Totais
    document.getElementById("cartCardTotal").textContent = fmtBRL(cardTotal);
    document.getElementById("cartPixTotal").textContent = fmtBRL(pixTotal);
    const discRow = document.getElementById("cartDiscountRow");
    if (discount > 0) {
      discRow.style.display = "flex";
      document.getElementById("cartDiscountLabel").textContent = discountLabel;
      document.getElementById("cartDiscountVal").textContent = `- ${fmtBRL(discount)}`;
    } else {
      discRow.style.display = "none";
    }
    document.getElementById("cartInstallmentInfo").textContent =
      cardTotal > 0 ? calcInstallments(cardTotal).text : "—";
  }

  function openCart() {
    closeAllModals();
    renderCart();
    document.getElementById("backdrop").classList.add("open");
    document.getElementById("cartDrawer").classList.add("open");
  }

  function closeAllModals() {
    document.getElementById("backdrop").classList.remove("open");
    document.getElementById("productModal").classList.remove("open");
    document.getElementById("compareModal").classList.remove("open");
    document.getElementById("cartDrawer").classList.remove("open");
  }

  // ---------- Eventos ----------
  function bindEvents() {
    // Delegação global para botões dinâmicos
    document.addEventListener("click", (e) => {
      const pdpBtn = e.target.closest("[data-open-pdp]");
      if (pdpBtn) {
        openProductModal(pdpBtn.dataset.openPdp);
        return;
      }

      const addBtn = e.target.closest("[data-add-cart]");
      if (addBtn) {
        addToCart(addBtn.dataset.addCart);
        return;
      }

      const compBtn = e.target.closest("[data-toggle-compare]");
      if (compBtn) {
        e.stopPropagation();
        toggleCompare(compBtn.dataset.toggleCompare);
        return;
      }

      const qtyBtn = e.target.closest("[data-qty-id]");
      if (qtyBtn) {
        updateQty(qtyBtn.dataset.qtyId, Number(qtyBtn.dataset.qtyDelta));
        return;
      }

      const footerCat = e.target.closest("[data-footer-cat]");
      if (footerCat) {
        state.category = footerCat.dataset.footerCat;
        state.family = "all";
        syncFilterUI();
        renderCatalog();
      }
    });

    // Abas de categoria
    document.getElementById("catTabs").addEventListener("click", (e) => {
      const tab = e.target.closest(".cat-tab");
      if (!tab) return;
      state.category = tab.dataset.cat;
      syncFilterUI();
      renderCatalog();
    });

    // Explorar por notas
    document.getElementById("notesBar").addEventListener("click", (e) => {
      const card = e.target.closest(".note-card");
      if (!card) return;
      const fam = card.dataset.family;
      state.family = fam === state.family ? "all" : fam;
      syncFilterUI();
      renderCatalog();
      document.getElementById("catalogo").scrollIntoView({ behavior: "smooth" });
    });

    // Atalho "Ver todos os Nicho"
    document.getElementById("filterOnlyNichoBtn").addEventListener("click", () => {
      state.category = "nicho";
      state.family = "all";
      syncFilterUI();
      renderCatalog();
    });

    // Busca & ordenação
    document.getElementById("searchInput").addEventListener("input", (e) => {
      state.search = e.target.value;
      renderCatalog();
    });

    document.getElementById("sortSelect").addEventListener("change", (e) => {
      state.sort = e.target.value;
      renderCatalog();
    });

    document.getElementById("clearFiltersBtn").addEventListener("click", resetFilters);

    // Atalho buscar no header
    document.getElementById("openSearchShortcut").addEventListener("click", () => {
      document.getElementById("catalogo").scrollIntoView({ behavior: "smooth" });
      setTimeout(() => document.getElementById("searchInput").focus(), 350);
    });

    // Menu mobile
    document.getElementById("mobileMenuBtn").addEventListener("click", () => {
      document.getElementById("mobileNav").classList.toggle("open");
    });
    document.querySelectorAll("#mobileNav a").forEach((a) => {
      a.addEventListener("click", () => document.getElementById("mobileNav").classList.remove("open"));
    });

    // Modais & sacola
    document.getElementById("openCartBtn").addEventListener("click", openCart);
    document.getElementById("closeCartBtn").addEventListener("click", closeAllModals);
    document.getElementById("closeProductModal").addEventListener("click", closeAllModals);
    document.getElementById("closeCompareModal").addEventListener("click", closeAllModals);
    document.getElementById("backdrop").addEventListener("click", closeAllModals);

    document.getElementById("openCompareHeader").addEventListener("click", openCompareModal);
    document.getElementById("openCompareDockBtn").addEventListener("click", openCompareModal);
    document.getElementById("clearCompareBtn").addEventListener("click", () => {
      state.compare = [];
      updateCompareUI();
      renderCatalog();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeAllModals();
    });

    // Cupom na sacola
    document.getElementById("applyCouponBtn").addEventListener("click", () => {
      const code = document.getElementById("couponInput").value.trim().toUpperCase();
      const msg = document.getElementById("couponMsg");
      if (code === "NICHO") {
        state.coupon = "NICHO";
        msg.style.color = "var(--green)";
        msg.textContent = "Cupom NICHO aplicado: 8% OFF nos perfumes de nicho.";
      } else if (code === "ROMA5") {
        state.coupon = "ROMA5";
        msg.style.color = "var(--green)";
        msg.textContent = "Cupom ROMA5 aplicado: 5% OFF em todo o pedido.";
      } else {
        state.coupon = null;
        msg.style.color = "var(--wine)";
        msg.textContent = "Cupom não encontrado. Experimente NICHO ou ROMA5.";
      }
      renderCart();
    });

    // Finalizar pedido via WhatsApp da loja
    document.getElementById("checkoutBtn").addEventListener("click", () => {
      if (!state.cart.length) {
        showToast("Adicione pelo menos um perfume à sacola.");
        return;
      }
      const { cardTotal, pixTotal } = calcCartTotals();
      const lines = state.cart.map((i) => {
        const p = CATALOG.find((x) => x.id === i.id);
        return `• ${i.qty}x ${p.name} (${p.volume}) — ${fmtBRL(p.price * i.qty)}`;
      });
      const text = [
        "Olá! Montei este pedido na loja Roma Aroma:",
        ...lines,
        "",
        `Total no cartão: ${fmtBRL(cardTotal)} (${calcInstallments(cardTotal).text})`,
        `Total no Pix (10% OFF): ${fmtBRL(pixTotal)}`,
        state.coupon ? `Cupom aplicado: ${state.coupon}` : ""
      ]
        .filter(Boolean)
        .join("\n");

      window.open(`https://wa.me/${WHATSAPP_NUM}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
    });
  }

  // ---------- Init ----------
  renderNichoStrip();
  renderCatalog();
  renderQuiz();
  renderCart();
  updateCompareUI();
  bindEvents();
})();
