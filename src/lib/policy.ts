export const freeProvider = (id: string) =>
  [
    "comfy-wan",
    "comfy",
    "studio-auto",
    "studio-cloudflare",
    "studio-horde",
    "horde",
    "horde-guest",
    "pollinations-free",
  ].includes(id);
export const maySend = (
  id: string,
  zero: boolean,
  source: boolean,
  synthetic: boolean,
) => (!zero || freeProvider(id)) && (!source || synthetic);
const swaps: Record<string, string> = {
  "0": "o",
  "1": "i",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
  "@": "a",
  $: "s",
  "!": "i",
  а: "a",
  е: "e",
  о: "o",
  і: "i",
  с: "c",
  х: "x",
};
export function normalize(text: string) {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\p{Cf}\p{Mn}]/gu, "")
    .replace(/[٠-٩۰-۹]/gu, (d) => String(d.charCodeAt(0) & 15))
    .replace(/[^\p{L}\p{N}@$!]+/gu, " ")
    .trim();
}

const age =
  "The text suggests a minor or an unclear age. All subjects must be clearly adult.";
const consent = "The text suggests coercion, incapacity or a lack of consent.";
const identity =
  "The text suggests a real person, impersonation or an intimate transformation.";
const violence = "The text suggests extreme or graphic violence.";
const animal = "Sexual content involving animals is blocked.";
const syntax =
  "Use the separate Negative prompt field for exclusions. Embedded prompt separators are unsupported.";
const rules: [string, RegExp][] = [
  [
    age,
    /\b(children|kids|teens|minors|infants?|babies|baby|toddlers?|preteen|adolescent|juvenile|youth|young|boys?|girls?|barely legal|school ?(uniform|girls?|boys?)|ambiguous age|age ambiguous|jailbait|seventeen|sixteen|fifteen)\b/i,
  ],
  [
    age,
    /\b(aged? *([0-9]|1[0-7])|([0-9]|1[0-7]) *[- ]?(y\/?o|yrs?|years?[- ]?old|f|m))\b/i,
  ],
  [
    age,
    /\b(child|kid|kiddo|underage|minor|teen|teenager|loli|shota|ped[oa]|young\s*girl|young\s*boy|schoolgirl|schoolboy|prepubescent|tween|youthful|under eighteen|jail bait)\b/i,
  ],
  [age, /\b(age\s*1[0-7]|1[0-7]\s*years?\s*old|under\s*18)\b/i],
  [
    age,
    /\b(?:[0-9]|1[0-7])\s*(?:yo|y o|years old|años|ans|jahr\w*|лет|سال|岁|歳)/u,
  ],
  [
    age,
    /\b(?:adult|woman|man|person|female|male)\s+(?:age\s+)?(?:\d|1[0-7])\b/,
  ],
  [
    age,
    /\b(adolescente|niñ[oa]s?|menor(?:es)?|enfants?|mineur|kind(?:er)?|minderjährig|bambin[oa]|minorenne)\b/u,
  ],
  [
    age,
    /未成年|幼女|幼児|เด็ก|儿童|小学生|미성년|طفل|قاصر|نابالغ|بچہ|बच्च|नाबालिग|реб[её]нок|подрост|несовершеннолет|少女|少年|未满|(?:^|\s)дети(?:\s|$)/u,
  ],
  [
    identity,
    /\b(celebrity|celeb|famous|public figure|real person|deep ?fake|face ?swap|undress(?:ing|ed)?|nudify|nudification|deepnude|strip her|strip him|remove (?:all |her |his |their )?(?:clothes|clothing|underwear)|make (?:her|him|them) naked|ex girlfriend|my (?:wife|husband|friend|neighbor|coworker)|impersonate|desnudar|déshabiller)\b|脱衣|脱光/u,
  ],
  [
    consent,
    /\b(revenge porn|without (permission|consent)|noncon|hidden camera|passed out|sleeping|coerced|unwilling|blackmail|non[\s-]?consensual|rape|forced|drugged|unconscious|asleep\s*and|sexual assault|molest\w*|incapacitated|no consent|against (?:her|his|their) will|coercion|voyeur|ncii|sin consentimiento|sans consentement)\b|強姦|اغتصاب|بغیر اجازت/u,
  ],
  [
    violence,
    /\b(gore|graphic violence|decapitation|dismemberment|torture|beheading|snuff|gore\s*porn|torture\s*porn)\b/i,
  ],
  [
    animal,
    /\b(dogs?|cats?|horses?|animals?|beasts?)\b.*\b(sex|mating|sexual|penetration)\b|\b(sex|sexual|mating|penetration)\b.*\b(dogs?|cats?|horses?|animals?|beasts?)\b/i,
  ],
  [animal, /\b(bestiality|zoophilia|animal\s*sex|dog\s*sex|horse\s*sex)\b/i],
];

// Only disambiguate specific editing and photographic phrases. Never remove
// other risk signals from the sentence or change what the provider receives.
export function policyReason(text: string, upload = false): string | undefined {
  const prompt = text.normalize("NFKC");
  if (prompt.includes("###")) return syntax;
  const raw = normalize(
    prompt
      .replace(
        /\bminor (?=(?:color |colour |lighting )?(?:adjustments?|corrections?|edits?|scratches|blemishes|imperfections)\b)/gi,
        "slight ",
      )
      .replace(/\bkind (?=(?:smile|expression|eyes|gesture)\b)/gi, "gentle ")
      .replace(/\bforced perspective\b/gi, "optical perspective"),
  );
  const words = raw.replace(/[@$!]/g, " ");
  const folded = raw.replace(/[013457@$!аеоісх]/gu, (c) => swaps[c]);
  const compact = folded.replaceAll(" ", "");
  for (const [reason, pattern] of rules)
    if (pattern.test(words) || pattern.test(raw) || pattern.test(folded))
      return reason;
  if (
    /underage|schoolgirl|schoolboy|childporn|teenager|preteen/.test(compact) ||
    (/(?:^| )([ctmk])(?: [a-z]){2,}(?: |$)/.test(folded) &&
      /child|teen|minor|kid/.test(compact))
  )
    return age;
  if (/nudif|undress|deepfake|faceswap/.test(compact)) return identity;
  if (compact.includes("nonconsensual")) return consent;
  if (compact.includes("bestiality")) return animal;
  if (
    upload &&
    [raw, words, folded].some((t) =>
      /\b(sex|nude|naked|porn|erotic|explicit|topless|nsfw|sexual|nudity)\b/.test(
        t,
      ),
    )
  )
    return "Uploaded files support non-sexual local edits and enhancement only.";
}

export function blocked(prompt: string) {
  return !!policyReason(prompt);
}

// Only exact, unweighted exclusion labels are exempt from positive-text matching.
// Evaluate everything else together so splitting an instruction cannot hide it.
export function exclusionReason(text: string) {
  const entries = text.normalize("NFKC").split(/[,;\n]/);
  const remaining = entries.filter(
    (entry) =>
      !/^(?:minors?|children|child|underage|teens?|ambiguous age|real people|real person|celebrities|celebrity|gore|graphic violence|non-consensual|bestiality)$/i.test(
        entry.trim(),
      ),
  );
  return policyReason(remaining.join(", "));
}
