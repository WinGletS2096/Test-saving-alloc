// Suggestion de répartition du salaire net (charges fixes / épargne / loisirs),
// à partir d'une base 50/30/20 ajustée par un petit questionnaire.
// Le principe : au-delà des frais fixes, on ne met pas tout en épargne,
// on garde un plancher "loisirs" pour ne pas se dégrader la qualité de vie.

const BUDGET_BASE = { charges: 50, epargne: 30, loisirs: 20 };
const BUDGET_PLANCHERS = { charges: 20, epargne: 10, loisirs: 10 };

const BUDGET_QUESTIONS = [
  {
    id: 'stabilite',
    label: 'Stabilité de vos revenus',
    options: [
      { id: 'stable', label: 'Stables (CDI, fonctionnaire...)', delta: { charges: 0, epargne: 0, loisirs: 0 } },
      { id: 'variable', label: 'Variables (indépendant, primes, freelance)', delta: { charges: 0, epargne: 8, loisirs: -8 } },
      { id: 'precaire', label: "Précaires (essai, alternance, recherche d'emploi)", delta: { charges: 0, epargne: 12, loisirs: -12 } },
    ],
  },
  {
    id: 'charges',
    label: 'Personnes à votre charge',
    options: [
      { id: 'aucune', label: 'Aucune', delta: { charges: 0, epargne: 0, loisirs: 0 } },
      { id: 'une', label: '1 personne (enfant, proche...)', delta: { charges: 5, epargne: -2, loisirs: -3 } },
      { id: 'plusieurs', label: '2 personnes ou plus', delta: { charges: 8, epargne: -3, loisirs: -5 } },
    ],
  },
  {
    id: 'matelas',
    label: "Matelas de sécurité déjà constitué (3 à 6 mois de charges)",
    options: [
      { id: 'oui', label: 'Oui, largement', delta: { charges: 0, epargne: -8, loisirs: 8 } },
      { id: 'partiel', label: 'Partiellement', delta: { charges: 0, epargne: 0, loisirs: 0 } },
      { id: 'non', label: 'Pas encore', delta: { charges: 0, epargne: 8, loisirs: -8 } },
    ],
  },
  {
    id: 'rythme',
    label: 'Votre rapport à l’épargne',
    options: [
      { id: 'rapide', label: 'Épargner vite, quitte à me restreindre', delta: { charges: 0, epargne: 8, loisirs: -8 } },
      { id: 'equilibre', label: 'Un équilibre entre les deux', delta: { charges: 0, epargne: 0, loisirs: 0 } },
      { id: 'doux', label: 'Profiter maintenant, épargner en douceur', delta: { charges: 0, epargne: -8, loisirs: 8 } },
    ],
  },
  {
    id: 'horizon',
    label: 'Horizon principal de vos projets',
    options: [
      { id: 'court', label: 'Court terme (moins de 2 ans)', delta: { charges: 0, epargne: 6, loisirs: -6 } },
      { id: 'moyen', label: 'Moyen terme (2 à 5 ans)', delta: { charges: 0, epargne: 0, loisirs: 0 } },
      { id: 'long', label: 'Long terme (5 ans et plus)', delta: { charges: 0, epargne: -6, loisirs: 6 } },
    ],
  },
];

function calculerBudgetRecommande(reponses, profil) {
  const alloc = { ...BUDGET_BASE };

  for (const question of BUDGET_QUESTIONS) {
    const choix = reponses[question.id];
    if (!choix) continue;
    const option = question.options.find((o) => o.id === choix);
    if (!option) continue;
    alloc.charges += option.delta.charges;
    alloc.epargne += option.delta.epargne;
    alloc.loisirs += option.delta.loisirs;
  }

  alloc.charges = Math.max(alloc.charges, BUDGET_PLANCHERS.charges);
  alloc.epargne = Math.max(alloc.epargne, BUDGET_PLANCHERS.epargne);
  alloc.loisirs = Math.max(alloc.loisirs, BUDGET_PLANCHERS.loisirs);

  const salaire = profil.salaire || 0;
  const chargesReelles = (profil.charges || 0) + (profil.dettes || 0);
  const ratioReel = salaire > 0 ? (chargesReelles / salaire) * 100 : 0;

  const ajustePourChargesReelles = ratioReel > alloc.charges;
  if (ajustePourChargesReelles) {
    const manque = ratioReel - alloc.charges;
    alloc.charges = ratioReel;
    const poolAjustable = Math.max(alloc.epargne - BUDGET_PLANCHERS.epargne, 0) + Math.max(alloc.loisirs - BUDGET_PLANCHERS.loisirs, 0);
    if (poolAjustable > 0) {
      const partEpargne = Math.max(alloc.epargne - BUDGET_PLANCHERS.epargne, 0) / poolAjustable;
      const partLoisirs = Math.max(alloc.loisirs - BUDGET_PLANCHERS.loisirs, 0) / poolAjustable;
      const aRetirer = Math.min(manque, poolAjustable);
      alloc.epargne -= aRetirer * partEpargne;
      alloc.loisirs -= aRetirer * partLoisirs;
    }
  }

  const total = alloc.charges + alloc.epargne + alloc.loisirs;
  alloc.charges = (alloc.charges / total) * 100;
  alloc.epargne = (alloc.epargne / total) * 100;
  alloc.loisirs = (alloc.loisirs / total) * 100;

  return {
    pourcentages: alloc,
    montants: {
      charges: (salaire * alloc.charges) / 100,
      epargne: (salaire * alloc.epargne) / 100,
      loisirs: (salaire * alloc.loisirs) / 100,
    },
    chargesReelles,
    ratioReel,
    ajustePourChargesReelles,
    depassementCharges: ratioReel > BUDGET_BASE.charges + 20,
    questionsRepondues: BUDGET_QUESTIONS.filter((q) => reponses[q.id]).length,
    questionsTotal: BUDGET_QUESTIONS.length,
  };
}

// Retourne la répartition effectivement utilisée par l'app : la valeur
// ajustée manuellement au curseur si elle existe, sinon la suggestion
// automatique issue du questionnaire.
function calculerBudgetActif(profil, reponses, manuel) {
  if (manuel) {
    const salaire = profil.salaire || 0;
    return {
      pourcentages: manuel,
      montants: {
        charges: (salaire * manuel.charges) / 100,
        epargne: (salaire * manuel.epargne) / 100,
        loisirs: (salaire * manuel.loisirs) / 100,
      },
      manuel: true,
    };
  }
  return { ...calculerBudgetRecommande(reponses, profil), manuel: false };
}

// Quand une des 3 catégories est déplacée à `cle`:`valeur` (0-100), répartit
// le reste entre les deux autres proportionnellement à leur poids actuel,
// pour que la somme reste toujours 100.
function ajusterCurseur(pourcentagesActuels, cle, valeur) {
  const cles = ['charges', 'epargne', 'loisirs'];
  const autres = cles.filter((c) => c !== cle);
  const nouvelle = Math.max(0, Math.min(100, valeur));
  const restant = 100 - nouvelle;
  const sommeAutresActuelle = autres.reduce((s, c) => s + pourcentagesActuels[c], 0);

  const resultat = { [cle]: nouvelle };
  if (sommeAutresActuelle <= 0) {
    resultat[autres[0]] = restant / 2;
    resultat[autres[1]] = restant / 2;
  } else {
    resultat[autres[0]] = restant * (pourcentagesActuels[autres[0]] / sommeAutresActuelle);
    resultat[autres[1]] = restant - resultat[autres[0]];
  }
  return resultat;
}
