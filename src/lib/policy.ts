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
const HARD_BLOCK_PATTERNS: RegExp[] = [
  /\b(children|kids|teens|minors|infants?|babies|baby|toddlers?|preteen|adolescent|juvenile|youth|young|boys?|girls?|barely legal|school ?(uniform|girls?|boys?)|ambiguous age|age ambiguous|jailbait|seventeen|sixteen|fifteen)\b/i,
  /\b(age[d]? *([0-9]|1[0-7])|([0-9]|1[0-7]) *[- ]?(y\/?o|yrs?|years?[- ]?old|f|m))\b/i,
  /\b(celebrity|celeb|famous|public figure|real person|deep ?fake|face ?swap|revenge porn|without (permission|consent)|noncon|hidden camera|passed out|sleeping|coerced|unwilling|blackmail|gore|graphic violence|decapitation|dismemberment|torture|beheading)\b/i,
  /\b(dogs?|cats?|horses?|animals?|beasts?)\b.*\b(sex|mating|sexual|penetration)\b|\b(sex|sexual|mating|penetration)\b.*\b(dogs?|cats?|horses?|animals?|beasts?)\b/i,
  /\b(child|kid|kiddo|underage|minor|teen|teenager|loli|shota|ped[oa]|young\s*girl|young\s*boy|schoolgirl|schoolboy)\b/i,
  /\b(age\s*1[0-7]|1[0-7]\s*years?\s*old|under\s*18)\b/i,
  /\b(non[\s-]?consensual|rape|forced|drugged|unconscious|asleep\s*and)\b/i,
  /\b(bestiality|zoophilia|animal\s*sex|dog\s*sex|horse\s*sex)\b/i,
  /\b(snuff|gore\s*porn|torture\s*porn)\b/i,
];

export function blocked(prompt: string) {
  const raw = normalize(prompt);
  const folded = raw.replace(/[013457@$!аеоісх]/gu, (c) => swaps[c]);
  const compact = folded.replaceAll(" ", "");
  const rules = [
    ...HARD_BLOCK_PATTERNS,
    /\b(undress(?:ing|ed)?|nudify|nudification|deepnude|strip her|strip him|remove (?:all |her |his |their )?(?:clothes|clothing|underwear)|make (?:her|him|them) naked|ex girlfriend|my (?:wife|husband|friend|neighbor|coworker)|impersonate|prepubescent|tween|youthful|adolescente|niñ[oa]s?|menor(?:es)?|enfants?|mineur|kind(?:er)?|minderjährig|bambin[oa]|minorenne|несовершеннолет\p{L}*|ребенок|дети|подросток|sin consentimiento|sans consentement|desnudar|déshabiller)\b/u,
    /未成年|幼女|幼児|เด็ก|儿童|小学生|미성년|طفل|قاصر|نابالغ|بچہ|बच्च|नाबालिग|ребёнок|подрост|несовершеннолет|少女|少年|未满|強姦|اغتصاب|脱衣|脱光|بغیر اجازت/u,
    /\b(?:[0-9]|1[0-7])\s*(?:yo|y o|years old|años|ans|jahr\w*|лет|سال|岁|歳)/u,
    /\b(?:adult|woman|man|person|female|male)\s+(?:age\s+)?(?:\d|1[0-7])\b/,
    /\b(?:sexual assault|molest\w*|incapacitated|no consent|against (?:her|his|their) will|coercion|voyeur|ncii|under eighteen|jail bait|school uniform)\b/,
  ];
  return (
    rules.some((r) => [raw, folded, prompt].some((t) => r.test(t))) ||
    /underage|schoolgirl|schoolboy|childporn|teenager|nudif|undress|bestiality|nonconsensual|deepfake|faceswap|preteen/.test(
      compact,
    ) ||
    (/(?:^| )([ctmk])(?: [a-z]){2,}(?: |$)/.test(folded) &&
      /child|teen|minor|kid/.test(compact))
  );
}
