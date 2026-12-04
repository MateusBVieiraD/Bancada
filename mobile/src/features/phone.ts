import { AsYouType, getCountryCallingCode, getExampleNumber, isSupportedCountry, parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js/max';
import examples from 'libphonenumber-js/examples.mobile.json';

// Localized names are available offline, including on devices without Intl.DisplayNames.
import countryList from './phone-countries.json';

export type PhoneDraft = { country: CountryCode; text: string };
export const countries = countryList.map(({code, name, dial}) => ({
  code: code as CountryCode,
  name,
  dial,
  flag: String.fromCodePoint(...[...code].map(letter => letter.charCodeAt(0) + 0x1f1a5)),
}));
export const countryByCode = new Map(countries.map(country => [country.code, country]));

export function phonePlaceholder(country: CountryCode) {
  return getExampleNumber(country, examples)?.formatNational() ?? 'Número local';
}

export function readPhone(text: string, initialCountry?: string): PhoneDraft {
  const preferred = initialCountry && isSupportedCountry(initialCountry) ? initialCountry : undefined;
  const parsed = parsePhoneNumberFromString(text, {defaultCountry:preferred ?? 'BR', extract:false});
  if (parsed && preferred && parsed.countryCallingCode === getCountryCallingCode(preferred))
    return typePhone(preferred, parsed.formatNational());
  if (parsed?.country) return {country:parsed.country, text:parsed.formatNational()};
  return {country:preferred ?? 'BR',text};
}

export function typePhone(country: CountryCode, value: string): PhoneDraft {
  if (value.trim().startsWith('+')) {
    const formatter = new AsYouType();
    const international = formatter.input(value);
    const parsed = formatter.getNumber();
    if (parsed?.country && parsed.isPossible()) return {country:parsed.country, text:parsed.formatNational()};
    return {country:formatter.getCountry() ?? country, text:international};
  }
  const digits = value.replace(/\D/g,'');
  const local = new AsYouType(country).input(digits);
  if (local !== digits) return {country, text:local};

  // Some national formatters need a dialing prefix (for example, the leading 0 in France).
  // Use the international grouping while typing those numbers, keeping the selected DDI separate.
  const prefix = '+'+getCountryCallingCode(country);
  const international = new AsYouType().input(prefix+digits);
  const grouped = international.slice(prefix.length).trimStart();
  return {country, text:grouped.replace(/\D/g,'') === digits ? grouped : local};
}

function validPhone({country,text}: PhoneDraft) {
  const parsed = parsePhoneNumberFromString(text, {defaultCountry:country,extract:false});
  // Countries and territories can share a numbering plan and the same calling code.
  return parsed?.isValid() && parsed.countryCallingCode === getCountryCallingCode(country) ? parsed : undefined;
}

export function formatCompletedPhone(draft: PhoneDraft): PhoneDraft {
  const parsed = validPhone(draft);
  return parsed ? {...draft,text:parsed.formatNational()} : draft;
}

export function changePhoneCountry(draft: PhoneDraft, country: CountryCode): PhoneDraft {
  return typePhone(country,validPhone(draft)?.nationalNumber ?? draft.text.replace(/\D/g,''));
}

export function normalizePhone(draft: PhoneDraft) {
  return draft.text.trim() ? validPhone(draft)?.number : '';
}

export function displayPhone(value: string) {
  return parsePhoneNumberFromString(value, {defaultCountry:'BR',extract:false})?.formatInternational() ?? value;
}
