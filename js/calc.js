// Moteur de calcul : besoin mensuel par projet, arbitrage par priorité,
// et répartition de l'épargne versée entre enveloppes (Livret A / LDDS / assurance-vie).

const PLAFONDS = { livretA: 22950, ldds: 12000 };

function euros(n) {
  return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Math.round(n));
}

function moisRestants(dateCibleStr, depuis = new Date()) {
  const cible = new Date(dateCibleStr);
  let mois = (cible.getFullYear() - depuis.getFullYear()) * 12 + (cible.getMonth() - depuis.getMonth());
  if (cible.getDate() < depuis.getDate()) mois -= 1;
  return Math.max(mois, 1);
}

function dateDansNMois(n, depuis = new Date()) {
  const d = new Date(depuis);
  d.setMonth(d.getMonth() + Math.ceil(n));
  return d;
}

function tauxAnnuelPour(n) {
  return n <= 24 ? 0.03 : (n <= 60 ? 0.028 : 0.025);
}

// Mensualité constante nécessaire pour atteindre `cible` en `n` mois,
// en partant d'un capital `existant` placé au taux annuel `tauxAnnuel`.
function mensualiteNecessaire(cible, existant, n, tauxAnnuel) {
  const r = tauxAnnuel / 12;
  const capitalFinExistant = existant * Math.pow(1 + r, n);
  const reste = cible - capitalFinExistant;
  if (reste <= 0) return 0;
  if (r === 0) return reste / n;
  const facteur = (Math.pow(1 + r, n) - 1) / r;
  return reste / facteur;
}

// Inverse : combien de mois faut-il pour atteindre `cible` avec un versement
// mensuel fixe `mensualite` (utilisé quand un projet est sous-financé par
// manque de priorité, pour afficher une date réaliste).
function moisPourAtteindre(cible, existant, mensualite, tauxAnnuel) {
  if (mensualite <= 0) return Infinity;
  const r = tauxAnnuel / 12;
  if (r === 0) {
    if (existant >= cible) return 0;
    return Math.ceil((cible - existant) / mensualite);
  }
  const numerateur = cible + mensualite / r;
  const denominateur = existant + mensualite / r;
  if (denominateur <= 0) return Infinity;
  const ratio = numerateur / denominateur;
  if (ratio <= 1) return 0;
  return Math.ceil(Math.log(ratio) / Math.log(1 + r));
}

// Répartit un montant de capital `capital` entre les enveloppes disponibles,
// en cascade : Livret A -> LDDS -> Assurance-vie (fonds euros), et met à jour
// les places restantes (partagées entre tous les projets).
function repartirDansEnveloppes(capital, placesRestantes) {
  const allocation = [];
  let restant = capital;

  const partLivretA = Math.min(restant, placesRestantes.livretA);
  if (partLivretA > 0.5) {
    allocation.push({ nom: 'Livret A', montant: partLivretA, pourquoi: 'Disponible immédiatement, capital garanti, aucun risque.' });
    placesRestantes.livretA -= partLivretA;
    restant -= partLivretA;
  }

  if (restant > 0.5) {
    const partLdds = Math.min(restant, placesRestantes.ldds);
    if (partLdds > 0.5) {
      allocation.push({ nom: 'LDDS', montant: partLdds, pourquoi: 'Même logique que le Livret A, plafond complémentaire.' });
      placesRestantes.ldds -= partLdds;
      restant -= partLdds;
    }
  }

  if (restant > 0.5) {
    allocation.push({ nom: 'Assurance-vie (fonds euros)', montant: restant, pourquoi: 'Capital garanti, sans plafond, une fois les livrets réglementés saturés.' });
  }

  return allocation;
}

// Calcule la répartition complète : capacité d'épargne globale, arbitrage
// entre projets selon leur priorité (1 = priorité la plus haute), et
// répartition par enveloppe pour chaque projet.
function calculerRepartition(profil, projets, options = {}) {
  const capaciteMensuelle = (profil.salaire || 0) - (profil.charges || 0) - (profil.dettes || 0);

  const ordonnes = [...projets].sort((a, b) => a.priorite - b.priorite);

  const placesRestantes = {
    livretA: Math.max(PLAFONDS.livretA - (profil.enveloppes.livretA || 0), 0),
    ldds: Math.max(PLAFONDS.ldds - (profil.enveloppes.ldds || 0), 0),
  };

  const capaciteUtilisable = options.capaciteMax != null
    ? Math.min(Math.max(capaciteMensuelle, 0), Math.max(options.capaciteMax, 0))
    : Math.max(capaciteMensuelle, 0);

  let capaciteRestante = capaciteUtilisable;
  const resultats = [];

  for (const projet of ordonnes) {
    const n = moisRestants(projet.date);
    const tauxAnnuel = tauxAnnuelPour(n);
    const besoin = mensualiteNecessaire(projet.montant, projet.epargneAllouee || 0, n, tauxAnnuel);

    const alloue = Math.min(besoin, capaciteRestante);
    capaciteRestante -= alloue;

    const suffisant = alloue >= besoin - 0.5;
    const manque = Math.max(besoin - alloue, 0);
    const moisReel = suffisant ? n : moisPourAtteindre(projet.montant, projet.epargneAllouee || 0, alloue, tauxAnnuel);

    const capitalAVerser = alloue * n;
    const enveloppeAlloc = repartirDansEnveloppes(capitalAVerser, placesRestantes);

    resultats.push({
      id: projet.id,
      nom: projet.nom,
      priorite: projet.priorite,
      montant: projet.montant,
      dateCible: projet.date,
      n, tauxAnnuel, besoin, alloue, suffisant, manque,
      moisReel,
      dateReelle: Number.isFinite(moisReel) ? dateDansNMois(moisReel) : null,
      enveloppeAlloc,
    });
  }

  return {
    capaciteMensuelle,
    capaciteUtilisable,
    capaciteRestante,
    plafonnee: options.capaciteMax != null && options.capaciteMax < capaciteMensuelle,
    projets: resultats,
  };
}
