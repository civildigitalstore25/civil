import type { Request, Response } from 'express';
import { KINDS, LANGUAGES, queueTranslation, savedTranslations, textsFor, type Kind } from '../services/contentTranslator.js';

/** English text of a public page and its translation. `pending` means more is on its way: ask again shortly. */
export const getTranslations = async (req: Request, res: Response): Promise<void> => {
  const language = String(req.params.language);
  const kind = String(req.params.kind) as Kind;
  const slug = kind === 'store' ? '' : String(req.params.slug ?? '').toLowerCase();
  const texts = Object.hasOwn(LANGUAGES, language) && KINDS.includes(kind) ? await textsFor(kind, slug) : null;
  if (!texts) {
    res.status(404).json({ success: false, message: 'Not found' });
    return;
  }
  const saved = await savedTranslations(language, texts);
  const complete = texts.every((text) => saved[text]);
  const pending = !complete && queueTranslation(language, kind, slug, texts);
  res.json({ success: true, texts: saved, pending });
};
