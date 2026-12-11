import { ZodError } from 'zod';
import type { ErrorCode } from './i18n';

export class AppError extends Error {
  constructor(public readonly code: ErrorCode) {
    super(code);
  }
}

// Native commands currently return these strings; the UI translates them at its boundary.
const nativeCodes: Record<string, ErrorCode> = {
  'Tag inválida ou duplicada.': 'error.invalidTags',
  'Coleção inválida ou duplicada.': 'error.invalidCollections',
  'Caminho de coleção inválido.': 'error.invalidCollectionPath',
  'Estado de revisão inválido.': 'error.invalidSchedule',
  'Versão ou revisão da biblioteca não suportada.': 'error.invalidVersion',
  'Nota inválida ou identificador duplicado.': 'error.invalidNote',
  'Cartão sem nota correspondente ou identificador inválido.': 'error.cardWithoutNote',
  'Revisão inválida ou sem cartão correspondente.': 'error.invalidReview',
  'Número de revisão inválido.': 'error.invalidRevision',
  'A biblioteca mudou em outra janela. Recarregue antes de salvar.': 'error.conflict',
  'O banco foi criado por uma versão mais recente do aplicativo.': 'error.newerDatabase',
  'Não foi possível acessar o banco.': 'error.databaseUnavailable'
};

export function errorCode(cause: unknown): ErrorCode {
  if (cause instanceof AppError) return cause.code;
  if (cause instanceof ZodError) return 'error.invalidFields';
  if (cause instanceof Error && cause.name === 'QuotaExceededError') return 'error.storageFull';
  const text = cause instanceof Error ? cause.message : String(cause);
  return nativeCodes[text] ?? 'error.unexpected';
}
