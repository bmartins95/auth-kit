import type { AuthStrings } from './types';
import arSA from './ar-SA';
import deDE from './de-DE';
import enUS from './en-US';
import esES from './es-ES';
import frFR from './fr-FR';
import hiIN from './hi-IN';
import jaJP from './ja-JP';
import ptBR from './pt-BR';
import ruRU from './ru-RU';
import zhCN from './zh-CN';

export type { AuthStrings };

export type AuthLocale = 'pt-BR' | 'en-US' | 'es-ES' | 'fr-FR' | 'de-DE' | 'zh-CN' | 'ja-JP' | 'ar-SA' | 'hi-IN' | 'ru-RU';

export const AUTH_STRINGS: Record<AuthLocale, AuthStrings> = {
  'pt-BR': ptBR,
  'en-US': enUS,
  'es-ES': esES,
  'fr-FR': frFR,
  'de-DE': deDE,
  'zh-CN': zhCN,
  'ja-JP': jaJP,
  'ar-SA': arSA,
  'hi-IN': hiIN,
  'ru-RU': ruRU,
};
