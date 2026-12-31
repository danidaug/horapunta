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
// Chat: se puede decir tacos, pero no insultos racistas u homófobos ni apología. Se tapan solo esas palabras.
const HATE = 'hitler himmler nigger nigga faggot maricon'.split(' '), HATES = new Set('negrata sudaca sudacas marica maricas bollera travelo nazis heil kkk nigg fag fags tranny kys viado frocio'.split(' '));
export const mild = t => clean(t, 400).split(' ').map(w => { for (const x of [...reads(plain(w)), ...reads(plain(w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')))]) if (HATES.has(x) || HATE.some(b => x.includes(b))) return '***'; return w; }).join(' ');
