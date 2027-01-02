import { model, type Document } from '../db/odm.js';

/** What visitors did with the WhatsApp popup in one day, India time. Only totals, nothing about the visitor. */
export interface ICommunityPopupCount extends Document {
  /** "2027-01-02" */
  day: string;
  shown: number;
  joinClicks: number;
  alreadyJoined: number;
  closed: number;
}

export const CommunityPopupCount = model<ICommunityPopupCount>({
  name: 'CommunityPopupCount',
  table: 'community_popup_counts',
  timestamps: true,
  fields: {
    day: { type: 'string', required: true, unique: true, maxlength: 10 },
    shown: { type: 'number', default: 0 },
    joinClicks: { type: 'number', default: 0 },
    alreadyJoined: { type: 'number', default: 0 },
    closed: { type: 'number', default: 0 },
  },
});

export default CommunityPopupCount;
