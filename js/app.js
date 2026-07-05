(function () {
  const state = chargerEtat();
  let editingId = null;

  const headerTitles = {
    profil: ['Votre situation', "Salaire, charges, épargne déjà placée."],
    budget: ['Répartir votre salaire', "Charges fixes, épargne et loisirs : une base personnalisée."],
    projets: ['Vos projets', "Classés par priorité : le premier est financé en premier chaque mois."],
    repartition: ['Répartition mensuelle', "Comment votre capacité d'épargne se répartit entre vos projets."],
  };

  // ---------- Profil ----------
  const profilFields = [
    ['salaire', () => state.profil.salaire, (v) => (state.profil.salaire = v)],
    ['charges', () => state.profil.charges, (v) => (state.profil.charges = v)],
    ['dettes', () => state.profil.dettes, (v) => (state.profil.dettes = v)],
    ['env-livretA', () => state.profil.enveloppes.livretA, (v) => (state.profil.enveloppes.livretA = v)],
    ['env-ldds', () => state.profil.enveloppes.ldds, (v) => (state.profil.enveloppes.ldds = v)],
    ['env-av', () => state.profil.enveloppes.av, (v) => (state.profil.enveloppes.av = v)],
    ['env-pea', () => state.profil.enveloppes.pea, (v) => (state.profil.enveloppes.pea = v)],
    ['env-pel', () => state.profil.enveloppes.pel, (v) => (state.profil.enveloppes.pel = v)],
    ['env-per', () => state.profil.enveloppes.per, (v) => (state.profil.enveloppes.per = v)],
  ];

  function initProfilForm() {
    for (const [id, getter, setter] of profilFields) {
      const el = document.getElementById(id);
      const val = getter();
      el.value = val ? val : '';
      el.addEventListener('input', () => {
        setter(parseFloat(el.value) || 0);
        sauvegarderEtat(state);
        if (currentView === 'repartition') renderRepartition();
        if (currentView === 'budget') renderBudget();
      });
    }
  }

  // ---------- Navigation ----------
  let currentView = 'profil';

  function switchView(view) {
    currentView = view;
    document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
    document.getElementById(`view-${view}`).classList.add('active');
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.view === view));
    document.getElementById('header-title').textContent = headerTitles[view][0];
    document.getElementById('header-sub').textContent = headerTitles[view][1];
    document.getElementById('fab-add').style.display = view === 'projets' ? 'flex' : 'none';
    if (view === 'projets') renderProjets();
    if (view === 'repartition') renderRepartition();
    if (view === 'budget') renderBudget();
  }

  function initTabBar() {
    document.querySelectorAll('.tab').forEach((tab) => {
      tab.addEventListener('click', () => switchView(tab.dataset.view));
    });
  }

  // ---------- Projets : liste ----------
  function normaliserPriorites() {
    state.projets.forEach((p, i) => (p.priorite = i + 1));
  }

  function formatDateFr(dateLike) {
    const d = typeof dateLike === 'string' ? new Date(dateLike) : dateLike;
    return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function renderProjets() {
    const list = document.getElementById('projets-list');
    const empty = document.getElementById('projets-empty');
    if (state.projets.length === 0) {
      list.innerHTML = '';
      empty.style.display = 'block';
      return;
    }
    empty.style.display = 'none';

    list.innerHTML = state.projets
      .map((p, i) => {
        const isFirst = i === 0;
        const isLast = i === state.projets.length - 1;
        return `
        <div class="projet-item" data-id="${p.id}">
          <div class="projet-rank">${i + 1}</div>
          <div class="projet-info" data-action="edit">
            <div class="nom">${escapeHtml(p.nom)}</div>
            <div class="meta">${euros(p.montant)} € · ${formatDateFr(p.date)}</div>
          </div>
          <div class="projet-order">
            <button class="icon-btn" data-action="up" ${isFirst ? 'disabled' : ''} aria-label="Monter en priorité">▲</button>
            <button class="icon-btn" data-action="down" ${isLast ? 'disabled' : ''} aria-label="Descendre en priorité">▼</button>
          </div>
        </div>`;
      })
      .join('');

    list.querySelectorAll('.projet-item').forEach((row) => {
      const id = row.dataset.id;
      row.querySelector('[data-action="edit"]').addEventListener('click', () => openModal(id));
      const upBtn = row.querySelector('[data-action="up"]');
      const downBtn = row.querySelector('[data-action="down"]');
      if (upBtn) upBtn.addEventListener('click', () => moveProjet(id, -1));
      if (downBtn) downBtn.addEventListener('click', () => moveProjet(id, 1));
    });
  }

  function moveProjet(id, delta) {
    const idx = state.projets.findIndex((p) => p.id === id);
    const swapIdx = idx + delta;
    if (idx < 0 || swapIdx < 0 || swapIdx >= state.projets.length) return;
    [state.projets[idx], state.projets[swapIdx]] = [state.projets[swapIdx], state.projets[idx]];
    normaliserPriorites();
    sauvegarderEtat(state);
    renderProjets();
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // ---------- Modale projet ----------
  const modalOverlay = document.getElementById('modal-projet');
  const mNom = document.getElementById('m-nom');
  const mMontant = document.getElementById('m-montant');
  const mDate = document.getElementById('m-date');
  const mAlloue = document.getElementById('m-alloue');

  function openModal(id) {
    editingId = id || null;
    const projet = id ? state.projets.find((p) => p.id === id) : null;
    document.getElementById('modal-title').textContent = projet ? 'Modifier le projet' : 'Nouveau projet';
    document.getElementById('modal-delete-row').style.display = projet ? 'block' : 'none';
    mNom.value = projet ? projet.nom : '';
    mMontant.value = projet ? projet.montant : '';
    mDate.value = projet ? projet.date : '';
    mAlloue.value = projet ? projet.epargneAllouee : '';
    modalOverlay.classList.add('open');
  }

  function closeModal() {
    modalOverlay.classList.remove('open');
    editingId = null;
  }

  function saveModal() {
    const nom = mNom.value.trim();
    const montant = parseFloat(mMontant.value) || 0;
    const date = mDate.value;
    const epargneAllouee = parseFloat(mAlloue.value) || 0;

    if (!nom || montant <= 0 || !date) {
      alert('Merci de renseigner un nom, un montant cible et une date.');
      return;
    }

    if (editingId) {
      const projet = state.projets.find((p) => p.id === editingId);
      Object.assign(projet, { nom, montant, date, epargneAllouee });
    } else {
      state.projets.push({
        id: nouvelId(),
        nom, montant, date, epargneAllouee,
        priorite: state.projets.length + 1,
      });
    }
    normaliserPriorites();
    sauvegarderEtat(state);
    closeModal();
    renderProjets();
  }

  function deleteModal() {
    if (!editingId) return;
    if (!confirm('Supprimer ce projet ?')) return;
    state.projets = state.projets.filter((p) => p.id !== editingId);
    normaliserPriorites();
    sauvegarderEtat(state);
    closeModal();
    renderProjets();
  }

  function initModal() {
    document.getElementById('fab-add').addEventListener('click', () => openModal(null));
    document.getElementById('modal-cancel').addEventListener('click', closeModal);
    document.getElementById('modal-save').addEventListener('click', saveModal);
    document.getElementById('modal-delete').addEventListener('click', deleteModal);
    modalOverlay.addEventListener('click', (e) => {
      if (e.target === modalOverlay) closeModal();
    });
  }

  // ---------- Répartition ----------
  function renderRepartition() {
    const container = document.getElementById('repartition-content');
    const budgetActif = state.budget.limiterProjets;
    const budgetCalc = budgetActif ? calculerBudgetActif(state.profil, state.budget.reponses, state.budget.manuel) : null;
    const resultat = calculerRepartition(state.profil, state.projets, budgetActif ? { capaciteMax: budgetCalc.montants.epargne } : {});

    let html = `
      <div class="card">
        <h2>Capacité d'épargne mensuelle</h2>
        <div class="headline-stat">
          <div class="num">${euros(resultat.capaciteUtilisable)}<small> €/mois</small></div>
        </div>
        <div class="desc" style="color:var(--text-lo); font-size:13px;">
          ${resultat.plafonnee
            ? `Plafonnée à votre budget épargne recommandé (capacité réelle : ${euros(resultat.capaciteMensuelle)} €/mois, dont ${euros(resultat.capaciteMensuelle - resultat.capaciteUtilisable)} € réservés aux loisirs).`
            : 'Salaire net − charges fixes − mensualités de dettes.'}
        </div>
        ${resultat.capaciteMensuelle < 0 ? `<div class="note-box alert">Vos charges et dettes dépassent votre salaire net : aucune épargne possible en l'état.</div>` : ''}
        ${resultat.plafonnee ? `<div class="note-box info">Réglage actif depuis l'onglet Budget. Désactivez-le là-bas pour utiliser toute votre capacité réelle.</div>` : ''}
      </div>
    `;

    if (state.projets.length === 0) {
      html += `<div class="empty-state">Ajoutez un projet dans l'onglet « Projets » pour voir la répartition.</div>`;
      container.innerHTML = html;
      return;
    }

    for (const r of resultat.projets) {
      const anneesRestantes = (r.n / 12).toFixed(1);
      const barColors = ['var(--gold)', 'var(--gold-strong)', 'var(--green)'];
      const total = r.enveloppeAlloc.reduce((s, a) => s + a.montant, 0) || 1;
      const rowsHTML = r.enveloppeAlloc
        .map(
          (a, i) => `
        <div class="allocation-row">
          <div class="left">
            <span class="swatch" style="background:${barColors[i % barColors.length]};"></span>
            <div class="name">${a.nom}</div>
          </div>
          <div class="amount">${euros(a.montant)} €</div>
        </div>`
        )
        .join('');

      html += `
        <div class="result-card">
          <h3>#${r.priorite} · ${escapeHtml(r.nom)}</h3>
          <div class="cible">Objectif ${euros(r.montant)} € au ${formatDateFr(r.dateCible)} (dans ${r.n} mois, ~${anneesRestantes} ans)</div>
          <span class="status-pill ${r.suffisant ? 'ok' : 'warn'}">
            <span class="dot"></span>
            ${r.suffisant ? 'Objectif finançable au rythme actuel' : 'Priorités actuelles insuffisantes pour tenir ce délai'}
          </span>
          <div class="mensualite-row">
            <div class="num">${euros(r.alloue)} €</div>
            <div class="label">alloués chaque mois à ce projet</div>
          </div>
          ${
            r.suffisant
              ? ''
              : `<div class="note-box alert">
                  Il faudrait <strong>${euros(r.besoin)} €/mois</strong> pour tenir l'échéance (manque ${euros(r.manque)} €/mois).
                  ${
                    Number.isFinite(r.moisReel)
                      ? `Au rythme actuel, l'objectif serait plutôt atteint vers <strong>${formatDateFr(r.dateReelle)}</strong>.`
                      : `Au rythme actuel, cet objectif n'est pas finançable : augmentez sa priorité, réduisez son montant, ou repoussez son échéance.`
                  }
                </div>`
          }
          ${r.enveloppeAlloc.length ? `<div class="allocation-list">${rowsHTML}</div>` : ''}
        </div>
      `;
    }

    if (resultat.capaciteRestante > 1) {
      html += `
        <div class="surplus-card">
          <div class="num">${euros(resultat.capaciteRestante)} €</div>
          <div style="font-size:12.5px; color:var(--text-lo); margin-top:4px;">de marge mensuelle restante une fois tous vos projets financés</div>
        </div>
      `;
    }

    container.innerHTML = html;
  }

  // ---------- Budget (questionnaire + curseurs) ----------
  const BUDGET_PARTS = [
    { key: 'charges', label: 'Charges fixes', color: 'var(--blue)' },
    { key: 'epargne', label: 'Épargne / projets', color: 'var(--gold-strong)' },
    { key: 'loisirs', label: 'Loisirs', color: 'var(--green)' },
  ];

  function renderBudget() {
    renderBudgetQuestions();
    renderBudgetResult();
    document.getElementById('budget-toggle').classList.toggle('on', state.budget.limiterProjets);
  }

  function renderBudgetQuestions() {
    const questionsContainer = document.getElementById('budget-questions');
    questionsContainer.innerHTML = BUDGET_QUESTIONS.map(
      (q) => `
      <div class="question-block">
        <div class="q-label">${escapeHtml(q.label)}</div>
        <div class="q-options">
          ${q.options
            .map(
              (o) => `
            <button type="button" class="q-chip ${state.budget.reponses[q.id] === o.id ? 'selected' : ''}" data-q="${q.id}" data-o="${o.id}">
              <span class="ring"></span>${escapeHtml(o.label)}
            </button>`
            )
            .join('')}
        </div>
      </div>`
    ).join('');

    questionsContainer.querySelectorAll('.q-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.budget.reponses[btn.dataset.q] = btn.dataset.o;
        sauvegarderEtat(state);
        renderBudgetResult();
      });
    });
  }

  function renderBudgetResult() {
    const auto = calculerBudgetRecommande(state.budget.reponses, state.profil);
    const calc = calculerBudgetActif(state.profil, state.budget.reponses, state.budget.manuel);
    const barHTML = BUDGET_PARTS.map(
      (p) => `<div id="bar-${p.key}" style="width:${calc.pourcentages[p.key].toFixed(1)}%; background:${p.color};"></div>`
    ).join('');

    const legendHTML = BUDGET_PARTS.map(
      (p) => `
      <div class="budget-legend-row">
        <div class="left">
          <span class="swatch" style="background:${p.color};"></span>
          <div>
            <div class="name">${p.label}</div>
            <div class="pct" id="legend-pct-${p.key}">${calc.pourcentages[p.key].toFixed(0)} %</div>
          </div>
        </div>
        <div class="amount" id="legend-amt-${p.key}">${euros(calc.montants[p.key])} €</div>
      </div>`
    ).join('');

    const slidersHTML = BUDGET_PARTS.map(
      (p) => `
      <div class="slider-row">
        <div class="slider-label"><span>${p.label}</span><span id="sliderval-${p.key}">${Math.round(calc.pourcentages[p.key])} %</span></div>
        <input type="range" class="glass-range" min="0" max="100" step="1" value="${Math.round(calc.pourcentages[p.key])}" data-key="${p.key}" id="slider-${p.key}" style="--track-color:${p.color};">
      </div>`
    ).join('');

    const resultTitle = calc.manuel ? "Votre répartition (ajustée manuellement)" : "Votre répartition suggérée";
    const resultCard = document.getElementById('budget-result-card');
    resultCard.innerHTML = `
      <h2>${resultTitle}</h2>
      <p class="sub">${auto.questionsRepondues}/${auto.questionsTotal} question(s) renseignée(s), base 50/30/20 ajustée à votre situation.</p>
      <div class="budget-bar">${barHTML}</div>
      <div class="budget-legend">${legendHTML}</div>
      <div class="divider"></div>
      <div class="q-label" style="margin-bottom:10px;">Ajuster manuellement</div>
      <div class="budget-sliders">${slidersHTML}</div>
      <button type="button" class="btn secondary" id="budget-reset" ${calc.manuel ? '' : 'disabled'} style="margin-top:14px;">Revenir à la suggestion automatique</button>
      ${(state.profil.salaire || 0) <= 0 ? `<div class="note-box info">Renseignez votre salaire net dans l'onglet Profil pour voir des montants en €.</div>` : ''}
      ${!calc.manuel && auto.ajustePourChargesReelles ? `<div class="note-box info">Vos charges fixes réelles pèsent déjà ${auto.ratioReel.toFixed(0)} % de votre salaire : la part « charges » a été ajustée en conséquence.</div>` : ''}
      ${auto.depassementCharges ? `<div class="note-box alert">Vos charges fixes dépassent 70 % de votre salaire : il reste très peu de marge pour l'épargne et les loisirs.</div>` : ''}
    `;

    resultCard.querySelectorAll('.glass-range').forEach((input) => {
      input.addEventListener('input', () => {
        const key = input.dataset.key;
        const actif = calculerBudgetActif(state.profil, state.budget.reponses, state.budget.manuel).pourcentages;
        state.budget.manuel = ajusterCurseur(actif, key, parseFloat(input.value));
        sauvegarderEtat(state);
        updateBudgetDisplay(calculerBudgetActif(state.profil, state.budget.reponses, state.budget.manuel));
      });
    });

    document.getElementById('budget-reset').addEventListener('click', () => {
      state.budget.manuel = null;
      sauvegarderEtat(state);
      renderBudgetResult();
    });

    document.getElementById('budget-toggle').classList.toggle('on', state.budget.limiterProjets);
  }

  function updateBudgetDisplay(calc) {
    for (const p of BUDGET_PARTS) {
      const pct = calc.pourcentages[p.key];
      document.getElementById(`bar-${p.key}`).style.width = pct.toFixed(1) + '%';
      document.getElementById(`legend-pct-${p.key}`).textContent = pct.toFixed(0) + ' %';
      document.getElementById(`legend-amt-${p.key}`).textContent = euros(calc.montants[p.key]) + ' €';
      document.getElementById(`sliderval-${p.key}`).textContent = Math.round(pct) + ' %';
      const slider = document.getElementById(`slider-${p.key}`);
      if (document.activeElement !== slider) slider.value = Math.round(pct);
    }
    document.getElementById('budget-reset').disabled = !calc.manuel;
    document.querySelector('#budget-result-card h2').textContent = calc.manuel ? 'Votre répartition (ajustée manuellement)' : 'Votre répartition suggérée';
  }

  function initBudgetToggle() {
    document.getElementById('budget-toggle').addEventListener('click', () => {
      state.budget.limiterProjets = !state.budget.limiterProjets;
      sauvegarderEtat(state);
      renderBudget();
    });
  }

  // ---------- Export / import ----------
  function initExportImport() {
    document.getElementById('btn-export').addEventListener('click', () => exporterEtatJSON(state));
    const fileInput = document.getElementById('input-import-file');
    document.getElementById('btn-import').addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', () => {
      const file = fileInput.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const imported = importerEtatJSON(reader.result);
          Object.assign(state, imported);
          sauvegarderEtat(state);
          initProfilForm();
          renderProjets();
          renderRepartition();
          alert('Sauvegarde importée avec succès.');
        } catch (e) {
          alert("Ce fichier n'est pas une sauvegarde valide.");
        }
      };
      reader.readAsText(file);
      fileInput.value = '';
    });
  }

  // ---------- Service worker ----------
  function initServiceWorker() {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  }

  // ---------- Boot ----------
  initProfilForm();
  initTabBar();
  initModal();
  initBudgetToggle();
  initExportImport();
  initServiceWorker();
  switchView('profil');
})();
