import { createContext, useContext } from 'react';

import type { Language, Translations } from '@/i18n/translations';

export type { Language } from '@/i18n/config';
export type RuntimeTranslations = Translations & { lang: Language };

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: RuntimeTranslations;
}

export const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const useLanguage = (): LanguageContextType => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};
