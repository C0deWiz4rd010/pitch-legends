import { ATTRIBUTE_DE } from '../data/talents';
import { AttributeKey } from '../models/enums';

/** Player attribute in the chosen language, ready to stand on its own in the interface. */
export function attributeName(key: string, locale: string): string {
  return locale === 'de' ? ATTRIBUTE_DE[key as AttributeKey] ?? key : key.charAt(0).toUpperCase() + key.slice(1);
}
