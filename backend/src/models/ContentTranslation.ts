import { model, type Document } from '../db/odm.js';

/** One piece of product or blog text in another language, kept so that it is translated only once. */
export interface IContentTranslation extends Document {
  /** Hash of the language and the English text. Changed English text gets a new row. */
  key: string;
  language: string;
  translated: string;
}

export const ContentTranslation = model<IContentTranslation>({
  name: 'ContentTranslation',
  table: 'content_translations',
  timestamps: true,
  fields: {
    key: { type: 'string', required: true, unique: true, maxlength: 64 },
    language: { type: 'string', required: true, index: true, maxlength: 10 },
    translated: { type: 'string', default: '', long: true },
  },
});

export default ContentTranslation;
