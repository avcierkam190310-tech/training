// Trainingsplan, Ausweichübungen und Gewichtsschritte. focus und hero: Überschrift und Bild des Tages auf der Startseite. Hier lassen sich Sätze, Wiederholungen und Pausen anpassen.
const t = (id, sets, min, max) => ({ id, sets, min, max });

export const DAYS = {
  A: { focus: 'Brust, Rücken, Beine', hero: 'schraegbankdruecken', items: [t('schraegbankdruecken', 3, 6, 10), t('trizeps-ueberkopf', 3, 10, 15), t('sz-curls', 3, 8, 12), t('latzug', 3, 8, 12), t('beinpresse', 3, 8, 12), t('seitheben', 3, 12, 20), t('kabel-crunches', 3, 10, 15)] },
  B: { focus: 'Arme, Brust, Rücken', hero: 'schraegbank-curls', items: [t('schraegbank-curls', 3, 8, 12), t('dips', 3, 6, 10), t('kabelrudern', 3, 8, 12), t('butterfly', 3, 10, 15), t('rdl', 3, 8, 10), t('hammercurls', 2, 10, 12), t('trizepsdruecken-kabel', 2, 10, 15)] },
  C: { focus: 'Brust, Schultern, Beine', hero: 'schulterdruecken', items: [t('flachbankdruecken', 3, 6, 10), t('preacher-curls', 3, 10, 12), t('trizepsdruecken-seil', 3, 10, 15), t('rudern-brustauflage', 3, 8, 12), t('schulterdruecken', 2, 8, 10), t('seitheben', 3, 12, 20), t('beinbeuger', 3, 10, 15), t('wadenheben', 3, 10, 15)] },
  D: { focus: 'Arme, Schultern, Bauch', hero: 'sz-curls', optional: true, items: [t('sz-curls', 3, 10, 15), t('trizepsdruecken-seil', 3, 10, 15), t('kabelfliegende', 3, 10, 15), t('seitheben', 3, 10, 15), t('kabel-crunches', 3, 10, 15)] },
};
export const ROTATION = ['A', 'B', 'C'];

export const REST_LONG = 150, REST_SHORT = 90;
const LONG = new Set(['schraegbankdruecken', 'flachbankdruecken', 'enges-bankdruecken', 'schulterdruecken', 'dips', 'beinpresse', 'rdl', 'beinbeuger', 'wadenheben', 'wadenheben-einbeinig', 'goblet-kniebeuge']);
export const restFor = id => (LONG.has(id) ? REST_LONG : REST_SHORT);

const CURLS = ['sz-curls', 'schraegbank-curls', 'preacher-curls', 'hammercurls'], TRI = ['trizepsdruecken-seil', 'trizepsdruecken-kabel', 'trizeps-ueberkopf', 'enges-bankdruecken'];
const ALT = {
  schraegbankdruecken: ['flachbankdruecken', 'kabelfliegende', 'butterfly', 'dips'], flachbankdruecken: ['schraegbankdruecken', 'dips', 'butterfly', 'kabelfliegende'],
  dips: ['enges-bankdruecken', 'flachbankdruecken', 'trizepsdruecken-seil'], 'enges-bankdruecken': ['dips', 'trizepsdruecken-seil', 'trizeps-ueberkopf'],
  butterfly: ['kabelfliegende', 'flachbankdruecken', 'schraegbankdruecken'], kabelfliegende: ['butterfly', 'schraegbankdruecken', 'flachbankdruecken'],
  latzug: ['kabelrudern', 'rudern-brustauflage'], kabelrudern: ['rudern-brustauflage', 'latzug'], 'rudern-brustauflage': ['kabelrudern', 'latzug'],
  beinpresse: ['goblet-kniebeuge'], 'goblet-kniebeuge': ['beinpresse'], rdl: ['beinbeuger'], beinbeuger: ['rdl'], wadenheben: ['wadenheben-einbeinig'], 'wadenheben-einbeinig': ['wadenheben'],
  seitheben: ['kabel-seitheben', 'schulterdruecken'], 'kabel-seitheben': ['seitheben', 'schulterdruecken'], schulterdruecken: ['seitheben', 'kabel-seitheben', 'schraegbankdruecken'],
  'kabel-crunches': ['crunches'], crunches: ['kabel-crunches'],
};
for (const g of [CURLS, TRI]) for (const id of g) ALT[id] ??= g.filter(x => x !== id);
export const alternatives = id => ALT[id] || [];

// Gewichtsschritt und Bezeichnung der Gewichtsspalte
const DB = new Set(['schraegbankdruecken', 'schraegbank-curls', 'seitheben', 'hammercurls', 'schulterdruecken']);
const BODY = new Set(['dips', 'crunches', 'wadenheben-einbeinig']);
export const stepFor = id => (id === 'seitheben' ? 1 : DB.has(id) ? 2 : id === 'beinpresse' || id === 'wadenheben' ? 5 : 2.5);
export const isBodyweight = id => BODY.has(id);
export const unitFor = id => (BODY.has(id) ? 'kg extra' : DB.has(id) ? 'kg je Hantel' : 'kg');
