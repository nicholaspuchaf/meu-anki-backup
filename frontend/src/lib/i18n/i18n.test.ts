import { describe, expect, it } from 'vitest';
import ptBR from './locales/pt-BR.json';
import en from './locales/en.json';
import { translate, translatePlural } from './index';
import { AppError, errorCode } from '../errors';

describe('catálogos i18n', () => {
  it('mantém as mesmas chaves e variáveis nas duas línguas', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(ptBR).sort());
    const variables = (text: string) =>
      [...text.matchAll(/(?<!\{)\{(\w+)\}(?!\})/g)].map((match) => match[1]).sort();
    for (const key of Object.keys(ptBR) as (keyof typeof ptBR)[]) {
      expect(en[key].trim()).not.toBe('');
      expect(variables(en[key])).toEqual(variables(ptBR[key]));
    }
  });

  it('interpola números e plurais sem alterar a sintaxe de lacunas', () => {
    expect(translatePlural('en', 'library.cards', 1)).toBe('1 card');
    expect(translatePlural('en', 'library.cards', 1200)).toBe('1,200 cards');
    expect(translatePlural('pt-BR', 'library.cards', 1200)).toBe('1.200 cartões');
    expect(translate('en', 'editor.clozeHint')).toContain('{{c1::answer}}');
    expect(translate('pt-BR', 'editor.clozeHint')).toContain('{{c1::resposta}}');
  });

  it('traduz falhas do domínio e da interface nativa na fronteira da interface', () => {
    expect(translate('en', errorCode(new AppError('error.missingAnswer')))).toBe(
      'Enter the expected answer.'
    );
    expect(errorCode('A biblioteca mudou em outra janela. Recarregue antes de salvar.')).toBe(
      'error.conflict'
    );
    expect(errorCode(new Error('unexpected private detail'))).toBe('error.unexpected');
  });
});
