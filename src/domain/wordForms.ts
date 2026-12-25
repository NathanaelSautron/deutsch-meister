import type { DrillItem } from '../components/DrillRunner';
import type { Gender, GrammaticalCase, Lexeme } from './schemas';
import { foldGermanAscii } from './answerChecker';
import { auxiliaryOf, buildPresentRows } from './verbConjugation';

/**
 * Toutes les formes d'un mot du lexique. Les formes de base (présent ich/du/er, prétérit, participe,
 * subjonctif II, cas des noms) sont vérifiées ; les autres personnes en découlent par règle.
 * Un mot absent du lexique n'a pas de tableau : aucune forme n'est devinée.
 */
export const PRONOUNS = ['ich', 'du', 'er / sie / es', 'wir', 'ihr', 'sie / Sie'] as const;
const REFLEXIVE = ['mich', 'dich', 'sich', 'uns', 'euch', 'sich'];

/** Verbes qui, dans le sens appris ici, s'emploient avec « sich ». */
const REFLEXIVE_VERBS = new Set(['einigen', 'erinnern', 'freuen', 'interessieren', 'kümmern']);
/** Verbes dont le sujet est une chose : on ne les conjugue pas à « ich ». */
const IMPERSONAL = new Set(['gelingen']);
/** Pas d'impératif courant. */
const NO_IMPERATIVE = new Set([
  'können', 'müssen', 'wollen', 'sollen', 'dürfen', 'mögen', 'gelingen', 'gefallen', 'gehören', 'kosten', 'schmecken',
  'heißen', 'klingen', 'scheitern', 'bekommen', 'kennen', 'erfordern', 'bewirken', 'widerspiegeln', 'wachsen',
]);
/** Subjonctif II à confirmer dans la source : on ne montre que « würde + infinitif ». */
const UNSURE_KONJUNKTIV = new Set(['einwenden']);
const MODALS = new Set(['können', 'müssen', 'wollen', 'sollen', 'dürfen', 'mögen']);
/** Verbes dont le subjonctif II s'emploie tel quel ; les autres préfèrent « würde + infinitif ». */
const DIRECT_KONJUNKTIV = new Set(['sein', 'haben', 'werden', 'können', 'müssen', 'wollen', 'sollen', 'dürfen', 'mögen']);

export type TenseId = 'praesens' | 'perfekt' | 'praeteritum' | 'plusquamperfekt' | 'futur' | 'konjunktiv2' | 'konjunktiv1' | 'imperativ';

export interface FormRow {
  /** Personne (« ich ») ou destinataire à l'impératif. */
  who: string;
  form: string;
  /** Autre forme tout aussi correcte. */
  also?: string;
}

export interface Tense {
  id: TenseId;
  label: string;
  /** Nom allemand du temps, tel qu'on le lit dans un manuel. */
  nameDe: string;
  use: string;
  rows: FormRow[];
}

const split = (form: string): [string, string] => {
  const i = form.indexOf(' ');
  return i < 0 ? [form, ''] : [form.slice(0, i), form.slice(i + 1)];
};
const join = (...parts: string[]) => parts.filter(Boolean).join(' ');

/** Prétérit et subjonctif II : tout se déduit de la forme « ich ». */
function fromPastIch(ich: string): string[] {
  if (ich === 'wäre') return ['wäre', 'wärst', 'wäre', 'wären', 'wärt', 'wären'];
  if (ich.endsWith('e')) return [ich, `${ich}st`, ich, `${ich}n`, `${ich}t`, `${ich}n`];
  const du = /[dt]$/.test(ich) ? `${ich}est` : /[sßz]$/.test(ich) ? `${ich}t` : `${ich}st`;
  const ihr = /[dt]$/.test(ich) ? `${ich}et` : `${ich}t`;
  return [ich, du, ich, `${ich}en`, ihr, `${ich}en`];
}

/** Radical + préfixe séparé, à partir de l'infinitif. */
function baseInfinitive(lex: Lexeme): [string, string] {
  const prefix = lex.verb?.separablePrefix ?? '';
  return prefix && lex.lemma.startsWith(prefix) ? [lex.lemma.slice(prefix.length), prefix] : [lex.lemma, ''];
}

function konjunktiv1(lex: Lexeme): string[] {
  const [inf, prefix] = baseInfinitive(lex);
  if (inf === 'sein') return ['sei', 'seist', 'sei', 'seien', 'seiet', 'seien'];
  const ich = inf.endsWith('en') ? inf.slice(0, -1) : split(lex.verb!.praesensIch)[0];
  const wir = inf;
  const stem = inf.endsWith('en') ? ich.slice(0, -1) : inf.slice(0, -1);
  // ändern, kümmern… : du änderst, ihr ändert.
  const short = !inf.endsWith('en');
  return [ich, short ? `${stem}st` : `${stem}est`, ich, wir, short ? `${stem}t` : `${stem}et`, wir].map((f) => join(f, prefix));
}

function imperative(lex: Lexeme): FormRow[] {
  const v = lex.verb!;
  const [inf, prefix] = baseInfinitive(lex);
  const refl = REFLEXIVE_VERBS.has(lex.lemma);
  const make = (who: string, verb: string, pronoun = '', also?: string): FormRow => ({
    who,
    form: `${join(verb, pronoun, prefix)}!`,
    ...(also ? { also: `${join(also, pronoun, prefix)}!` } : {}),
  });
  const TO_ONE = 'à une personne (du)';
  const TO_MANY = 'à plusieurs (ihr)';
  const FORMAL = 'en vouvoyant (Sie)';
  if (inf === 'sein') return [make(TO_ONE, 'sei'), make(TO_MANY, 'seid'), make(FORMAL, 'seien Sie')];

  const duForm = split(v.praesensDu)[0];
  const ihrForm = split(presentForms(lex)[4])[0];
  const withE = split(v.praesensIch)[0];
  const stem = inf.endsWith('en') ? inf.slice(0, -2) : inf.slice(0, -1);
  // e → i / ie se garde (sprich!, lies!) ; a → ä ne se garde pas (fahr!).
  const vowelToI = v.irregular && inf !== 'werden' && !stem.includes('i') && duForm.includes('i');
  const needsE = inf === 'werden' || !inf.endsWith('en') || /([dt]|ig|[^aeiouäöülrhmn][mn])$/.test(stem);
  const duRow = vowelToI
    ? make(TO_ONE, /s$/.test(stem) ? duForm.replace(/t$/, '') : duForm.replace(/st$/, ''))
    : needsE
    ? make(TO_ONE, withE)
    : v.irregular
    ? make(TO_ONE, stem, refl ? 'dich' : '', withE)
    : make(TO_ONE, withE, refl ? 'dich' : '', stem);
  if (refl && !duRow.form.includes('dich')) duRow.form = `${join(duRow.form.replace('!', ''), 'dich')}!`;
  return [duRow, make(TO_MANY, ihrForm, refl ? 'euch' : ''), make(FORMAL, `${inf} Sie`, refl ? 'sich' : '')];
}

function presentForms(lex: Lexeme): string[] {
  return buildPresentRows(lex).map((r) => join(`${r.stem}${r.ending}`, r.suffix ?? ''));
}

const AUX = {
  haben: { present: ['habe', 'hast', 'hat', 'haben', 'habt', 'haben'], past: fromPastIch('hatte') },
  sein: { present: ['bin', 'bist', 'ist', 'sind', 'seid', 'sind'], past: fromPastIch('war') },
};
const WERDEN = ['werde', 'wirst', 'wird', 'werden', 'werdet', 'werden'];
const WUERDE = fromPastIch('würde');

/** Verbe conjugué + pronom réfléchi + reste (préfixe, participe, infinitif). */
function rows(lex: Lexeme, forms: string[], tail = ''): FormRow[] {
  const refl = REFLEXIVE_VERBS.has(lex.lemma);
  const all = forms.map((f, i) => {
    const [verb, rest] = split(f);
    return { who: PRONOUNS[i] as string, form: join(verb, refl ? REFLEXIVE[i] : '', rest, tail) };
  });
  return IMPERSONAL.has(lex.lemma) ? [{ ...all[2], who: 'es' }, { ...all[5], who: 'sie (pluriel)' }] : all;
}

export function verbTenses(lex: Lexeme): Tense[] {
  const v = lex.verb;
  if (!v) return [];
  const aux = AUX[auxiliaryOf(lex)];
  const [praetVerb, prefix] = split(v.praeteritumIch);
  const [konjVerb, konjPrefix] = split(v.konjunktivII);
  const past = fromPastIch(praetVerb).map((f) => join(f, prefix));
  const konj = fromPastIch(konjVerb).map((f) => join(f, konjPrefix));
  const spoken = DIRECT_KONJUNKTIV.has(lex.lemma);

  const tenses: Tense[] = [
    { id: 'praesens', label: 'Présent', nameDe: 'Präsens', use: 'Maintenant, d’habitude, et souvent le futur proche.', rows: rows(lex, presentForms(lex)) },
    { id: 'perfekt', label: 'Passé', nameDe: 'Perfekt', use: MODALS.has(lex.lemma)
        ? `Avec un autre verbe, on dit l’infinitif à la place du participe : « ich habe arbeiten ${lex.lemma} ». À l’oral, on préfère le prétérit.`
        : 'Le passé de la conversation. Le participe va à la fin de la phrase.', rows: rows(lex, aux.present, v.partizipII) },
    {
      id: 'praeteritum',
      label: 'Prétérit',
      nameDe: 'Präteritum',
      use: spoken ? 'Le passé, courant aussi à l’oral pour ce verbe.' : 'Le passé des récits et des articles, surtout à l’écrit.',
      rows: rows(lex, past),
    },
    { id: 'plusquamperfekt', label: 'Plus-que-parfait', nameDe: 'Plusquamperfekt', use: 'Ce qui s’était passé avant un autre moment du passé.', rows: rows(lex, aux.past, v.partizipII) },
    { id: 'futur', label: 'Futur', nameDe: 'Futur I', use: 'Une prévision ou une promesse. Pour un projet, le présent suffit souvent.', rows: rows(lex, WERDEN, lex.lemma) },
    spoken
      ? { id: 'konjunktiv2', label: 'Conditionnel', nameDe: 'Konjunktiv II', use: 'Politesse, souhait, hypothèse. Ce verbe s’emploie sous cette forme.', rows: rows(lex, konj) }
      : {
          id: 'konjunktiv2',
          label: 'Conditionnel',
          nameDe: 'Konjunktiv II',
          use: UNSURE_KONJUNKTIV.has(lex.lemma)
            ? 'Politesse, souhait, hypothèse.'
            : `Politesse, souhait, hypothèse. À l’écrit soutenu, on trouve aussi « ${IMPERSONAL.has(lex.lemma) ? 'es' : 'ich'} ${rows(lex, konj)[0].form} ».`,
          rows: rows(lex, WUERDE, lex.lemma),
        },
    { id: 'konjunktiv1', label: 'Discours rapporté', nameDe: 'Konjunktiv I', use: 'Rapporter des paroles, surtout avec er / sie / es. Fréquent dans la presse.', rows: rows(lex, konjunktiv1(lex)) },
  ];
  if (!NO_IMPERATIVE.has(lex.lemma)) {
    tenses.push({ id: 'imperativ', label: 'Impératif', nameDe: 'Imperativ', use: 'Donner un ordre, un conseil, une consigne.', rows: imperative(lex) });
  }
  return tenses;
}

/** Comment le verbe se construit, en clair. */
export function verbConstruction(lex: Lexeme): string | null {
  const v = lex.verb;
  if (!v) return null;
  const prep = v.fixedPreposition;
  if (prep) return prep.includes(lex.lemma) ? prep : `${lex.lemma} ${prep}`;
  return v.governedCase && v.governedCase !== 'Nominativ' ? `${lex.lemma} + ${v.governedCase}` : null;
}

// ---------- Noms ----------

export const CASES: GrammaticalCase[] = ['Nominativ', 'Akkusativ', 'Dativ', 'Genitiv'];
export const CASE_ROLE: Record<GrammaticalCase, string> = {
  Nominativ: 'sujet',
  Akkusativ: 'complément direct',
  Dativ: 'complément indirect',
  Genitiv: 'possession',
};

const DEFINITE: Record<Gender | 'plural', string[]> = {
  der: ['der', 'den', 'dem', 'des'],
  die: ['die', 'die', 'der', 'der'],
  das: ['das', 'das', 'dem', 'des'],
  plural: ['die', 'die', 'den', 'der'],
};
const INDEFINITE: Record<Gender, string[]> = {
  der: ['ein', 'einen', 'einem', 'eines'],
  die: ['eine', 'eine', 'einer', 'einer'],
  das: ['ein', 'ein', 'einem', 'eines'],
};
/** Pays sans article dans l'usage courant. */
const NO_ARTICLE = new Set(['Deutschland']);

export type ArticleKind = 'definite' | 'indefinite' | 'negative';

export interface NounRow {
  case: GrammaticalCase;
  singular: string;
  /** Autre génitif tout aussi correct (« des Ziels » à côté de « des Zieles »). */
  singularAlso?: string;
  /** Absent quand le nom n'a pas de pluriel courant. */
  plural: string | null;
}

export const nounHasPlural = (lex: Lexeme): boolean => Boolean(lex.noun && !['—', '?', ''].includes(lex.noun.plural));

export function nounRows(lex: Lexeme, kind: ArticleKind = 'definite'): NounRow[] {
  const n = lex.noun;
  if (!n) return [];
  const genitive = n.genitiveSg.replace('(e)', '');
  const singular = [lex.lemma, n.accusativeSg, n.dativeSg, genitive];
  const shortGenitive = genitive === `${lex.lemma}es` && !/([sßxz]|sch|st)$/.test(lex.lemma) ? `${lex.lemma}s` : undefined;
  const plural = nounHasPlural(lex) ? [n.plural, n.plural, n.dativePl, n.plural] : null;
  return CASES.map((c, i) => {
    const sgArticle = NO_ARTICLE.has(lex.lemma) ? '' : kind === 'definite' ? DEFINITE[n.gender][i] : `${kind === 'negative' ? 'k' : ''}${INDEFINITE[n.gender][i]}`;
    const plArticle = kind === 'definite' ? DEFINITE.plural[i] : kind === 'negative' ? ['keine', 'keine', 'keinen', 'keiner'][i] : '';
    // Sans article, le génitif pluriel ne s'emploie pas seul : on dit « von » + datif.
    const pl = plural && (kind === 'indefinite' && c === 'Genitiv' ? `von ${plural[2]}` : join(plArticle, plural[i]));
    return {
      case: c,
      singular: join(sgArticle, singular[i]),
      ...(c === 'Genitiv' && shortGenitive ? { singularAlso: join(sgArticle, shortGenitive) } : {}),
      plural: pl,
    };
  });
}

/** Articles proposés : « ein » et « kein » n'ont de sens que pour ce qui se compte. */
export const articleKinds = (lex: Lexeme): ArticleKind[] => (nounHasPlural(lex) ? ['definite', 'indefinite', 'negative'] : ['definite']);

// ---------- Recherche ----------

export interface WordEntry {
  key: string;
  lexeme: Lexeme;
  translationsFr: string[];
}

export interface WordMatch {
  entry: WordEntry;
  /** Ce que la forme cherchée représente (« prétérit · ich, er / sie / es »), vide pour la forme de base. */
  labels: string[];
}

const fold = (s: string) => foldGermanAscii(s).toLowerCase().replace(/[!?.]/g, '').replace(/\s+/g, ' ').trim();
const foldFr = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/’/g, "'").trim();

/** Un seul tableau par mot, même s'il apparaît à deux niveaux avec deux sens. */
export function buildWordEntries(lexicon: Lexeme[]): WordEntry[] {
  const map = new Map<string, WordEntry>();
  for (const lexeme of lexicon) {
    if (!lexeme.verb && !lexeme.noun) continue;
    const key = `${lexeme.pos}:${lexeme.lemma}`;
    const known = map.get(key);
    if (known) known.translationsFr = [...new Set([...known.translationsFr, ...lexeme.translationsFr])];
    else map.set(key, { key, lexeme, translationsFr: [...lexeme.translationsFr] });
  }
  return [...map.values()];
}

/** Formes utiles à la recherche : celles d'un seul mot (ou verbe + préfixe), sans auxiliaire. */
function searchableForms(entry: WordEntry): Array<[string, string]> {
  const { lexeme } = entry;
  const out: Array<[string, string]> = [];
  if (lexeme.verb) {
    const prefix = lexeme.verb.separablePrefix;
    const add = (form: string, label: string) => {
      const plain = form.replace(/ (mich|dich|sich|uns|euch)(?= |!|$)/, '');
      out.push([plain, label]);
      const [verb, rest] = split(plain.replace('!', ''));
      // Dans une subordonnée, le préfixe se recolle : « wenn ich aufstehe ».
      if (prefix && rest === prefix) out.push([`${prefix}${verb}`, label]);
    };
    for (const t of verbTenses(lexeme)) {
      if (['praesens', 'praeteritum', 'konjunktiv1', 'imperativ'].includes(t.id)) {
        for (const r of t.rows) for (const f of [r.form, r.also]) if (f) add(f.replace(' Sie', ''), `${t.label.toLowerCase()} · ${r.who}`);
      }
    }
    if (!UNSURE_KONJUNKTIV.has(lexeme.lemma)) fromPastIch(split(lexeme.verb.konjunktivII)[0]).forEach((f, i) => add(join(f, split(lexeme.verb!.konjunktivII)[1]), `conditionnel · ${PRONOUNS[i]}`));
    out.push([lexeme.verb.partizipII, 'participe passé']);
  } else {
    for (const r of nounRows(lexeme)) {
      out.push([r.singular, `${r.case} singulier`]);
      if (r.singularAlso) out.push([r.singularAlso, `${r.case} singulier`]);
      if (r.plural) out.push([r.plural, `${r.case} pluriel`]);
    }
  }
  return out;
}

const ARTICLE_RE = /^(der|die|das|den|dem|des|ein|eine|einen|einem|einer|eines) /;
const PRONOUN_RE = /^(ich|du|er|sie|es|wir|ihr|man) /;

export type WordIndex = Array<{ entry: WordEntry; lemma: string; forms: Array<{ form: string; bare: string; label: string }>; fr: string[] }>;

export function buildWordIndex(entries: WordEntry[]): WordIndex {
  return entries.map((entry) => ({
    entry,
    lemma: fold(entry.lexeme.lemma),
    forms: searchableForms(entry).map(([f, label]) => ({ form: fold(f), bare: fold(f).replace(ARTICLE_RE, ''), label })),
    fr: entry.translationsFr.map(foldFr),
  }));
}

/** Cherche un mot par n'importe laquelle de ses formes, ou par sa traduction. */
export function searchWordForms(query: string, index: WordIndex, limit = 12): WordMatch[] {
  const q = fold(query).replace(PRONOUN_RE, '');
  const withoutArticle = q.replace(ARTICLE_RE, '');
  const qFr = foldFr(query);
  if (withoutArticle.length < 2) return [];
  const scored: Array<{ match: WordMatch; score: number }> = [];
  for (const { entry, lemma, forms, fr } of index) {
    const isLemma = lemma === withoutArticle;
    const hits = isLemma ? [] : forms.filter((f) => f.form === q || f.bare === withoutArticle);
    const frWords = fr.flatMap((t) => t.split(/[^a-z']+/));
    let score = 0;
    if (isLemma) score = 100;
    else if (hits.length) score = 90;
    else if (fr.some((t) => t === qFr || t.replace(/\s*\(.*$/, '') === qFr)) score = 85;
    else if (lemma.startsWith(withoutArticle)) score = 70;
    else if (frWords.includes(qFr)) score = 60;
    else if (qFr.length >= 3 && fr.some((t) => t.startsWith(qFr))) score = 50;
    if (score) scored.push({ score, match: { entry, labels: [...new Set(hits.map((h) => h.label))] } });
  }
  return scored
    .sort((a, b) => b.score - a.score || a.match.entry.lexeme.lemma.localeCompare(b.match.entry.lexeme.lemma, 'de'))
    .slice(0, limit)
    .map((s) => s.match);
}

// ---------- Entraînement ----------

export function tenseDrills(lex: Lexeme, tense: Tense): DrillItem[] {
  return tense.rows.map((r, i) => ({
    id: `forms-${lex.id}-${tense.id}-${i}`,
    conceptId: `forms-${lex.id}`,
    instruction: `${tense.label} (${tense.nameDe}) de « ${lex.lemma} » :`,
    sentence: tense.id === 'imperativ' ? '___' : `${r.who.split(' ')[0]} ___`,
    cue: tense.id === 'imperativ' ? r.who : r.who === 'sie / Sie' ? 'pluriel, ou vouvoiement' : r.who === 'er / sie / es' ? 'er, sie ou es' : undefined,
    accepted: [r.form, r.also].flatMap((f) => (f ? [f.replace('!', '')] : [])),
    explanation: tense.id === 'imperativ' ? `${r.form} ${tense.use}` : `${r.who} ${r.form}. ${tense.use}`,
    errorCategory: 'verbe',
    pos: r.form.includes(' ') ? 'phrase' : 'verb',
  }));
}

/** « des Tischs » et « des Tisches » se disent tous les deux : les deux sont acceptés. */
function genitiveVariants(lex: Lexeme, form: string): string[] {
  if (/(e[lrn]|chen|[aeiouy]|[sßxz])$/.test(lex.lemma)) return [];
  const base = form.slice(0, form.lastIndexOf(' ') + 1) + lex.lemma;
  return form === `${base}es` ? [`${base}s`] : form === `${base}s` ? [`${base}es`] : [];
}

export function nounDrills(lex: Lexeme, kind: ArticleKind): DrillItem[] {
  return nounRows(lex, kind).flatMap((r) =>
    [
      { n: 'singulier', form: r.singular, others: r.case === 'Genitiv' ? genitiveVariants(lex, r.singular) : [] },
      { n: 'pluriel', form: r.plural, others: [] as string[] },
    ].flatMap(({ n, form, others }) =>
      form === null || (r.case === 'Nominativ' && n === 'singulier') || (kind === 'indefinite' && n === 'pluriel')
        ? []
        : [
            {
              id: `forms-${lex.id}-${kind}-${r.case}-${n}`,
              conceptId: `forms-${lex.id}`,
              instruction: `Décline « ${nounRows(lex, kind)[0].singular} » :`,
              cue: `${r.case} ${n} (${CASE_ROLE[r.case]})`,
              sentence: '___',
              accepted: [form, ...others],
              explanation: `${r.case} ${n} : ${form}.`,
              errorCategory: 'cas' as const,
              pos: 'phrase' as const,
            },
          ]
    )
  );
}
