// Nombres: se limpian y no se admiten insultos ni apología. Es un filtro sencillo: para lo evidente, sin castigar a quien se apellida Conde o viene de Níger.
export function clean(s, n = 14) { return String(s ?? '').normalize('NFC').replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim().slice(0, n).trim(); }
export const nick = s => clean(String(s ?? '').replace(/[#＃﹟]/g, '')); // la almohadilla es solo para el número de las primeras cuentas
// En cualquier sitio de una palabra: solo raíces que no salen en palabras normales.
const ANY = 'hijoput hijodeput hijaput gilipoll soplapoll comepoll chupapoll cabron maricon mierda follanin pedofil pederast pedophil paedo violador hitler himmler nigger nigga faggot fuck bitch asshole pornhub bukkake caralho hurensohn arschloch vaffanc puttana encule'.split(' ');
// Solo como palabra entera.
const WORD = 'puta puto putas putos putita putero putada zorra zorras coño coños polla pollas pollon verga vergas pene penes vagina culo culos teta tetas marica maricas bollera travelo sudaca sudacas negrata subnormal mongolo retrasado retrasada follar follada semen porno porn nazi nazis heil fuhrer kkk pedo cunt cunts slut sluts whore whores cock cocks dick dicks pussy penis rape rapist shit bullshit fag fags tranny retard retarded nigg kys pajero pajillero mamon mamada merda cony putain salope connard fotze cazzo stronzo frocio viado buceta'.split(' ');
const SET = new Set(WORD), LEET = { 0: 'o', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '€': 'e' }, TWIN = { а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', х: 'x', у: 'y', к: 'k', т: 't', м: 'm', н: 'h', і: 'i', ο: 'o', α: 'a', ε: 'e', ι: 'i' };
const plain = s => [...s.toLowerCase().replace(/ñ/g, '\u0001').normalize('NFKD').replace(/\p{M}/gu, '').replace(/\u0001/g, 'ñ')].map(c => TWIN[c] || c).join('');
const leet = (s, one) => [...s].map(c => c === '1' || c === '!' || c === '|' ? one : LEET[c] || c).join('');
// Las formas en que puede leerse: con cifras por letras, sin las cifras de alrededor y sin letras repetidas.
function* reads(t) { for (const s of new Set([t, t.replace(/^\d+|\d+$/g, '')])) for (const one of ['i', 'l']) { const x = leet(s, one).replace(/[^\p{L}]/gu, ''); if (!x) continue; yield x; yield x.replace(/(.)\1{2,}/gu, '$1$1'); yield x.replace(/(.)\1+/gu, '$1'); } }
const word = t => { for (const x of reads(t)) if (SET.has(x) || ANY.some(b => x.includes(b))) return true; return false; };
export function rude(name) {
  const s = String(name).normalize('NFC').replace(/ñ/gi, c => c), split = s.replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2'), parts = q => plain(q).split(/[^\p{L}\p{N}@$€!|]+/u).filter(Boolean);
  if (/(^|\D)1488(\D|$)/.test(s) || [...parts(s), ...parts(split)].some(word)) return true;
  const l = parts(s), all = l.join(''); for (const x of reads(all)) if (SET.has(x) || ANY.includes(x)) return true; // «ma ricon»
  return l.length > 2 && all.length / l.length < 1.6 && word(all); // «p u t a»
}
// Chat: las palabras inapropiadas salen con asteriscos y el resto del mensaje se lee igual. Se tapan tacos fuertes, insultos, sexo, odio y enlaces a otras páginas.
const RUDE = [...ANY, ...'putamadr putoam follam chupame chupamela chupala mamamela masturb pornograf conchatumad conchetumad conchetumar motherf dickhead jackass dumbass niggr blowjob handjob onlyfans scheiss scheiß wichser schlampe connasse'.split(' ')];
const FOUL = new Set([...WORD.filter(w => w !== 'kkk'), ...'joder jodete jodeos jodan jodido jodida jodidos jodidas cojones follo folla follas follan follen follando follado follador folleis pendejo pendeja pendejos pendejas chinga chingar chingada chingado chingados chingas chingate culero culeros culera malparido malparida carepicha mogolico mogolica hdp ptm ctm sexo pajas pajear pajearse correrse suicidate masturbar ass asses arse arsehole bastard bastards dildo dildos boob boobs tits titties cum cumming jizz anal hentai horny sex nude nudes orgasm twat twats wank wanker wankers bollocks prick pricks dyke dykes spic chink chinks gook kike beaner wetback paki rapists whores foda fodase merde pute putes batard niquer cazzi minchia ficken fick nutte'.split(' ')]); // «kkk» no: es como se ríen en Brasil
const SPLIT = RUDE.filter(b => b !== 'encule'), LONG = [...FOUL].filter(w => w.length > 3), ENDS = /^(a|as|e|es|s|os|o|ing|er|ers)?$/, SITE = /(?:https?:\/\/|www\.)\S+|[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+\.\p{L}{2,}|(?:[\p{L}\p{N}-]+\.)+(?:com|net|org|info|xxx|io|gg|tv|me|co|es|ru|xyz|site|online|app|link|top|club|live|ly)(?![\p{L}\p{N}])(?:\/\S*)?/giu;
const stars = w => '*'.repeat(Math.max(3, Math.min(12, [...w].length))), some = (t, f) => { if (/\p{L}/u.test(t)) for (const x of reads(plain(t))) if (f(x)) return true; return false; }, foul = t => some(t, x => FOUL.has(x) || RUDE.some(b => x.includes(b))); // un número suelto no es una palabra: 455 no es «ass»
export function mild(t) {
  let s = clean(t, 160).replace(SITE, m => /^(https?:\/\/)?(www\.)?gibbed\.io(\/\S*)?$/i.test(m) ? m : stars(m)); // se puede invitar a una sala
  s = s.replace(/(?<![\p{L}\p{N}])[\p{L}\p{N}@$](?:[\s.\-_*]+[\p{L}\p{N}@$](?![\p{L}\p{N}])){2,}/gu, m => { const l = m.replace(/[\s.\-_*]/g, ''); return foul(l) || some(l, x => LONG.some(w => x.includes(w))) ? stars(l) : m; }); // «p u t a»
  s = s.replace(/[\p{L}\p{N}@$€|]+(?:[.\-_*'’]+[\p{L}\p{N}@$€|]+)+/gu, m => foul(m.replace(/[.\-_*'’]/g, '')) ? stars(m) : m); // «pu.ta»
  s = s.replace(/[\p{L}\p{N}@$€!|]+/gu, m => { const w = m.replace(/^[^\p{L}\p{N}@$]+|[^\p{L}\p{N}]+$/gu, ''); return w && foul(w) ? m.replace(w, stars(w)) : foul(m) ? stars(m) : m; });
  const l = s.split(' '); for (let i = 0; i + 1 < l.length; i++) if (l[i].length > 1 && l[i + 1].length > 1 && some(l[i] + l[i + 1], x => SPLIT.some(b => x.startsWith(b) && ENDS.test(x.slice(b.length))))) { l[i] = stars(l[i]); l[i + 1] = stars(l[i + 1]); } // «ma ricon»
  return l.join(' ').replace(/kill\s+(yourself|urself)|k[iy]ll?\s+ur\s*self/gi, stars);
}
