// The one list of languages and styles the Dancers page sorts by. Stored values are free text in places
// ('en', 'spanish', 'Bachata sensual' next to 'Bachata Sensual'): each is turned into its one name here, and a value
// that is not on the list is left out, so one language or style never makes two rows.
import { STYLE_NAMES, tidyStyles } from '@/modules/areas/shared/teachingStyles';

/** code:name for every language the profile picker offers (a test keeps the two in step). */
const LANGUAGES = [
  'ab:Abkhazian|aa:Afar|af:Afrikaans|ak:Akan|sq:Albanian|am:Amharic|ar:Arabic|an:Aragonese|hy:Armenian|as:Assamese',
  'av:Avaric|ae:Avestan|ay:Aymara|az:Azerbaijani|bm:Bambara|ba:Bashkir|eu:Basque|be:Belarusian|bn:Bengali',
  'bi:Bislama|bs:Bosnian|br:Breton|bg:Bulgarian|my:Burmese|ca:Catalan|km:Central Khmer|ch:Chamorro|ce:Chechen',
  'ny:Chichewa|zh:Chinese|cu:Church Slavonic|cv:Chuvash|kw:Cornish|co:Corsican|cr:Cree|hr:Croatian|cs:Czech',
  'da:Danish|dv:Divehi|nl:Dutch|dz:Dzongkha|en:English|eo:Esperanto|et:Estonian|ee:Ewe|fo:Faroese|fj:Fijian',
  'fi:Finnish|fr:French|ff:Fulah|gd:Gaelic|gl:Galician|lg:Ganda|ka:Georgian|de:German|el:Greek|gn:Guarani',
  'gu:Gujarati|ht:Haitian Creole|ha:Hausa|he:Hebrew|hz:Herero|hi:Hindi|ho:Hiri Motu|hu:Hungarian|is:Icelandic',
  'io:Ido|ig:Igbo|id:Indonesian|ia:Interlingua|ie:Interlingue|iu:Inuktitut|ik:Inupiaq|ga:Irish|it:Italian',
  'ja:Japanese|jv:Javanese|kl:Kalaallisut|kn:Kannada|kr:Kanuri|ks:Kashmiri|kk:Kazakh|ki:Kikuyu|rw:Kinyarwanda',
  'ky:Kirghiz|kv:Komi|kg:Kongo|ko:Korean|kj:Kuanyama|ku:Kurdish|lo:Lao|la:Latin|lv:Latvian|li:Limburgish',
  'ln:Lingala|lt:Lithuanian|lu:Luba-Katanga|lb:Luxembourgish|mk:Macedonian|mg:Malagasy|ms:Malay|ml:Malayalam',
  'mt:Maltese|gv:Manx|mi:Maori|mr:Marathi|mh:Marshallese|mn:Mongolian|na:Nauru|nv:Navajo|ng:Ndonga|ne:Nepali',
  'nd:North Ndebele|se:Northern Sami|no:Norwegian|nb:Norwegian Bokmal|nn:Norwegian Nynorsk|oc:Occitan|oj:Ojibwa',
  'or:Oriya|om:Oromo|os:Ossetian|pi:Pali|ps:Pashto|fa:Persian|pl:Polish|pt:Portuguese|pa:Punjabi|qu:Quechua',
  'mo:Romanian|rm:Romansh|rn:Rundi|ru:Russian|sm:Samoan|sg:Sango|sa:Sanskrit|sc:Sardinian|sr:Serbian|sn:Shona',
  'ii:Sichuan Yi|sd:Sindhi|si:Sinhala|sk:Slovak|sl:Slovenian|so:Somali|nr:South Ndebele|st:Southern Sotho',
  'es:Spanish|su:Sundanese|sw:Swahili|ss:Swati|sv:Swedish|tl:Tagalog|ty:Tahitian|tg:Tajik|ta:Tamil|tt:Tatar',
  'te:Telugu|th:Thai|bo:Tibetan|ti:Tigrinya|to:Tonga|ts:Tsonga|tn:Tswana|tr:Turkish|tk:Turkmen|tw:Twi|ug:Uighur',
  'uk:Ukrainian|ur:Urdu|uz:Uzbek|ve:Venda|vi:Vietnamese|vo:Volapuk|wa:Walloon|cy:Welsh|fy:Western Frisian|wo:Wolof',
  'xh:Xhosa|ji:Yiddish|yo:Yoruba|za:Zhuang|zu:Zulu',
].join('|').split('|').map((x) => x.split(':') as [code: string, name: string]);

/** Typed before the picker existed, or another name for a listed one. */
const MORE: ReadonlyArray<[typed: string, name: string]> = [
  ['Mandarin', 'Mandarin'], ['Cantonese', 'Cantonese'], ['Hokkien', 'Hokkien'], ['Filipino', 'Tagalog'], ['Farsi', 'Persian'],
  ['Espa\u00f1ol', 'Spanish'], ['Castellano', 'Spanish'], ['Fran\u00e7ais', 'French'], ['Italiano', 'Italian'],
  ['Portugu\u00eas', 'Portuguese'], ['Deutsch', 'German'], ['Polski', 'Polish'],
];

const key = (v: string) => v.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase();
const LANGUAGE_BY_KEY = new Map([...LANGUAGES.flatMap(([code, name]) => [[code, name], [key(name), name]] as const), ...MORE.map(([typed, name]) => [key(typed), name] as const)]);

// Teachers and dancers share one style list; dancers also say which salsa timing they dance.
const STYLES = new Map([...STYLE_NAMES, 'Salsa On1', 'Salsa On2'].map((name) => [key(name), name]));

const known = (values: readonly string[], names: ReadonlyMap<string, string>): string[] =>
  [...new Set(values.map((v) => names.get(key(v))).filter((v): v is string => v !== undefined))];

/** 'en-GB' is English too. */
export const cleanLanguages = (values: readonly string[]): string[] =>
  known(values.map((v) => v.trim().replace(/^([a-z]{2})[-_][a-z]{2}$/i, '$1')), LANGUAGE_BY_KEY);

export const cleanStyles = (values: readonly string[]): string[] => known(tidyStyles(values), STYLES);
