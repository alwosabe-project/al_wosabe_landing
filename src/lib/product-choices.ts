export type ChoiceValue = { id: string; ar: string; en: string; hex?: string };
export type Choice = {
  id: string;
  ar: string;
  en: string;
  type: 'color' | 'buttons' | 'select';
  required: boolean;
  values: ChoiceValue[];
};
export type Fact = { ar: string; en: string; valueAr: string; valueEn: string };
export type Selections = Record<string, string>;
