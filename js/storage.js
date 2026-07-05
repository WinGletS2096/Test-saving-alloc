// Persistance locale (localStorage) : profil financier + liste de projets.
// Aucune donnée ne quitte l'appareil.

const STORAGE_KEY = 'grandlivre.state.v1';

function etatParDefaut() {
  return {
    profil: {
      salaire: 0,
      charges: 0,
      dettes: 0,
      enveloppes: { livretA: 0, ldds: 0, av: 0, pea: 0, pel: 0, per: 0 },
    },
    projets: [],
    budget: {
      reponses: {},
      limiterProjets: false,
    },
  };
}

function chargerEtat() {
  try {
    const brut = localStorage.getItem(STORAGE_KEY);
    if (!brut) return etatParDefaut();
    const parsed = JSON.parse(brut);
    const def = etatParDefaut();
    return {
      profil: { ...def.profil, ...parsed.profil, enveloppes: { ...def.profil.enveloppes, ...(parsed.profil && parsed.profil.enveloppes) } },
      projets: Array.isArray(parsed.projets) ? parsed.projets : [],
      budget: { ...def.budget, ...parsed.budget, reponses: { ...(parsed.budget && parsed.budget.reponses) } },
    };
  } catch (e) {
    return etatParDefaut();
  }
}

function sauvegarderEtat(etat) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(etat));
}

function exporterEtatJSON(etat) {
  const blob = new Blob([JSON.stringify(etat, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `grand-livre-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function importerEtatJSON(texte) {
  const parsed = JSON.parse(texte);
  const def = etatParDefaut();
  if (!parsed || typeof parsed !== 'object') throw new Error('Fichier invalide');
  return {
    profil: { ...def.profil, ...parsed.profil, enveloppes: { ...def.profil.enveloppes, ...(parsed.profil && parsed.profil.enveloppes) } },
    projets: Array.isArray(parsed.projets) ? parsed.projets : [],
    budget: { ...def.budget, ...parsed.budget, reponses: { ...(parsed.budget && parsed.budget.reponses) } },
  };
}

function nouvelId() {
  return `p_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}
