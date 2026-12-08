// Banderas: país (como lo guarda la web, en español; también algunos nombres en inglés) → emoji.
// Generado desde front/src/components/countryFlag/countryFlag.tsx de la web.
const CODES: Record<string, string> = {"afganistan": "AF", "albania": "AL", "alemania": "DE", "andorra": "AD", "angola": "AO", "antiguaybarbuda": "AG", "arabiasaudita": "SA", "argentina": "AR", "armenia": "AM", "australia": "AU", "austria": "AT", "azerbaiyan": "AZ", "bahamas": "BS", "banglades": "BD", "barbados": "BB", "barein": "BH", "belgica": "BE", "belgium": "BE", "belice": "BZ", "benin": "BJ", "bielorrusia": "BY", "birmania": "MM", "bolivia": "BO", "bosniayherzegovina": "BA", "botsuana": "BW", "brasil": "BR", "brazil": "BR", "brunei": "BN", "bulgaria": "BG", "burkinafaso": "BF", "burundi": "BI", "butan": "BT", "caboverde": "CV", "camboya": "KH", "camerun": "CM", "canada": "CA", "catar": "QA", "chad": "TD", "chile": "CL", "china": "CN", "chipre": "CY", "colombia": "CO", "comoras": "KM", "congo": "CG", "coreadelnorte": "KP", "coreadelsur": "KR", "costademarfil": "CI", "costarica": "CR", "croacia": "HR", "cuba": "CU", "dinamarca": "DK", "dominica": "DM", "ecuador": "EC", "egipto": "EG", "elsalvador": "SV", "emiratosarabesunidos": "AE", "england": "GB", "eritrea": "ER", "escocia": "GB", "eslovaquia": "SK", "eslovenia": "SI", "espana": "ES", "estadosunidos": "US", "estonia": "EE", "etiopia": "ET", "filipinas": "PH", "finlandia": "FI", "fiyi": "FJ", "france": "FR", "francia": "FR", "gabon": "GA", "gales": "GB", "gambia": "GM", "georgia": "GE", "germany": "DE", "ghana": "GH", "granada": "GD", "grecia": "GR", "guatemala": "GT", "guinea": "GN", "guineabissau": "GW", "guineaecuatorial": "GQ", "guyana": "GY", "haiti": "HT", "holanda": "NL", "holland": "NL", "honduras": "HN", "hungria": "HU", "india": "IN", "indonesia": "ID", "inglaterra": "GB", "irak": "IQ", "iran": "IR", "irlanda": "IE", "islandia": "IS", "islasmarshall": "MH", "islassalomon": "SB", "israel": "IL", "italia": "IT", "italy": "IT", "jamaica": "JM", "japon": "JP", "jordania": "JO", "kazajistan": "KZ", "kenia": "KE", "kirguistan": "KG", "kiribati": "KI", "kuwait": "KW", "laos": "LA", "lesoto": "LS", "letonia": "LV", "libano": "LB", "liberia": "LR", "libia": "LY", "liechtenstein": "LI", "lituania": "LT", "luxemburgo": "LU", "macedoniadelnorte": "MK", "madagascar": "MG", "malasia": "MY", "malaui": "MW", "maldivas": "MV", "mali": "ML", "malta": "MT", "marruecos": "MA", "mauricio": "MU", "mauritania": "MR", "mexico": "MX", "micronesia": "FM", "moldavia": "MD", "monaco": "MC", "mongolia": "MN", "montenegro": "ME", "mozambique": "MZ", "namibia": "NA", "nauru": "NR", "nepal": "NP", "netherlands": "NL", "nicaragua": "NI", "niger": "NE", "nigeria": "NG", "noruega": "NO", "nuevazelanda": "NZ", "oman": "OM", "paisesbajos": "NL", "pakistan": "PK", "palaos": "PW", "palestina": "PS", "panama": "PA", "papuanuevaguinea": "PG", "paraguay": "PY", "peru": "PE", "polonia": "PL", "portugal": "PT", "reinounido": "GB", "republicacentroafricana": "CF", "republicacheca": "CZ", "republicadominicana": "DO", "ruanda": "RW", "rumania": "RO", "rusia": "RU", "samoa": "WS", "sancristobalynieves": "KN", "sanmarino": "SM", "santalucia": "LC", "santotomeyprincipe": "ST", "sanvicenteylasgranadinas": "VC", "senegal": "SN", "serbia": "RS", "seychelles": "SC", "sierraleona": "SL", "singapur": "SG", "siria": "SY", "somalia": "SO", "spain": "ES", "srilanka": "LK", "sudafrica": "ZA", "sudan": "SD", "sudandelsur": "SS", "suecia": "SE", "suiza": "CH", "surinam": "SR", "sweden": "SE", "switzerland": "CH", "tailandia": "TH", "taiwan": "TW", "tanzania": "TZ", "tayikistan": "TJ", "timororiental": "TL", "togo": "TG", "tonga": "TO", "trinidadytobago": "TT", "tunez": "TN", "turkmenistan": "TM", "turquia": "TR", "tuvalu": "TV", "ucrania": "UA", "uganda": "UG", "unitedkingdom": "GB", "unitedstates": "US", "uruguay": "UY", "usa": "US", "uzbekistan": "UZ", "vanuatu": "VU", "vaticano": "VA", "venezuela": "VE", "vietnam": "VN", "yemen": "YE", "yibuti": "DJ", "zambia": "ZM", "zimbabue": "ZW"};

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\s_-]/g, "");

export function countryCode(country?: string | null): string | null {
  if (!country) return null;
  const raw = country.trim();
  if (/^[A-Za-z]{2}$/.test(raw)) return raw.toUpperCase();
  const c = CODES[norm(raw)];
  return c && c.length === 2 ? c : c ? "GB" : null;
}

export function emojiFlag(country?: string | null): string {
  const code = countryCode(country);
  if (!code) return "🌍";
  return String.fromCodePoint(...[...code].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65));
}
