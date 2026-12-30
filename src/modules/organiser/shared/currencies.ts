// Money for a venue in any country: which currency a country uses, its sign, and the server's price cap.
// The pairs are the database's own country_currency table (read 2026-12-30), which a browser may not read.
const BY_CURRENCY = 'AED:AE AFN:AF ALL:AL AMD:AM AOA:AO ARS:AR AUD:AUCCCXHMKINFNRTV AWG:AW AZN:AZ BAM:BA BBD:BB BDT:BD BHD:BH BIF:BI BMD:BM BND:BN BOB:BO BRL:BR BSD:BS BTN:BT BWP:BW BYN:BY BZD:BZ CAD:CA CDF:CD CHF:CHLI CLP:CL CNY:CN COP:CO CRC:CR CUP:CU CVE:CV CZK:CZ DJF:DJ DKK:DKFOGL DOP:DO DZD:DZ EGP:EG ERN:ER ETB:ET EUR:ADATAXBEBGBLCYDEEEESFIFRGFGPGRHRIEITLTLULVMCMEMFMQMTNLPMPTRESISKSMTFVAXKYT FJD:FJ FKP:FK GBP:GBGGGSIMJE GEL:GE GHS:GH GIP:GI GMD:GM GNF:GN GTQ:GT GYD:GY HKD:HK HNL:HN HTG:HT HUF:HU IDR:ID ILS:ILPS INR:IN IQD:IQ IRR:IR ISK:IS JMD:JM JOD:JO JPY:JP KES:KE KGS:KG KHR:KH KMF:KM KPW:KP KRW:KR KWD:KW KYD:KY KZT:KZ LAK:LA LBP:LB LKR:LK LRD:LR LSL:LS LYD:LY MAD:EHMA MDL:MD MGA:MG MKD:MK MMK:MM MNT:MN MOP:MO MRU:MR MUR:MU MVR:MV MWK:MW MXN:MX MYR:MY MZN:MZ NAD:NA NGN:NG NIO:NI NOK:BVNOSJ NPR:NP NZD:CKNUNZPNTK OMR:OM PAB:PA PEN:PE PGK:PG PHP:PH PKR:PK PLN:PL PYG:PY QAR:QA RON:RO RSD:RS RUB:RU RWF:RW SAR:SA SBD:SB SCR:SC SDG:SD SEK:SE SGD:SG SHP:SH SLE:SL SOS:SO SRD:SR SSP:SS STN:ST SYP:SY SZL:SZ THB:TH TJS:TJ TMT:TM TND:TN TOP:TO TRY:TR TTD:TT TWD:TW TZS:TZ UAH:UA UGX:UG USD:ASBQECFMGUIOMHMPPRPWSVTCTLUMUSVGVI UYU:UY UZS:UZ VES:VE VND:VN VUV:VU WST:WS XAF:CFCGCMGAGQTD XCD:AGAIDMGDKNLCMSVC XCG:CWSX XOF:BFBJCIGWMLNESNTG XPF:NCPFWF YER:YE ZAR:ZA ZMW:ZM ZWG:ZW';
const PAIRS = BY_CURRENCY.split(' ').map((x) => x.split(':') as [string, string]);
const KNOWN = new Set(PAIRS.map(([c]) => c));

export const isCurrency = (v: unknown): v is string => typeof v === 'string' && KNOWN.has(v);
/** The currency of an ISO country code; null when the country is not known. */
export function currencyOfCountry(country: string | null | undefined): string | null {
  if (!country || !/^[A-Z]{2}$/.test(country)) return null;
  return PAIRS.find(([, all]) => all.match(/../g)?.some((c) => c === country))?.[0] ?? null;
}
/** The short sign ("\u20b9"); the code itself where a currency has none. */
export function currencySign(code: string): string {
  try {
    return new Intl.NumberFormat('en-GB', { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol' }).formatToParts(0).find((p) => p.type === 'currency')?.value ?? code;
  } catch { return code; }
}
/** "\u20ac12", and "CHF 12" where the sign is letters. */
export const withSign = (code: string, amount: string): string => { const s = currencySign(code); return /[A-Za-z]$/.test(s) ? `${s} ${amount}` : `${s}${amount}`; };
/** "12,50" is 12.50: many phones have only a comma on the number keys. "1,500" stays as it is, and is refused. */
export const decimalPoint = (t: string): string => t.replace(/^(\d+),(\d{1,2})$/, '$1.$2');
/** The server's highest price. */
export const priceCap = (code: string): number => (['GBP', 'EUR', 'USD'].includes(code) ? 10000 : 999999);
const TYPED: Record<string, string> = { '\u00a3': 'GBP', '\u20ac': 'EUR', '\u20b9': 'INR' };
/** The currency a typed sign names. A sign shared by many ("$") keeps `now` when that is one of them. */
export function currencyTyped(text: string, now: string | null): string | null {
  const sign = /\p{Sc}/u.exec(text)?.[0];
  if (!sign || (now && currencySign(now).includes(sign))) return null;
  return TYPED[sign] ?? (sign === '$' ? 'USD' : null);
}
