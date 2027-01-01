import type { Dictionary } from './languages';

/**
 * Shows the page in another language by changing the words inside the text React has drawn. It only
 * ever changes the value of a text or an attribute and never adds, moves or removes an element, so
 * React keeps working as usual. When React later writes new English text, that is translated too.
 */

const ATTRIBUTES = ['placeholder', 'title', 'aria-label', 'alt'];
const SKIP = 'script, style, textarea, code, svg, iframe, [contenteditable="true"], [translate="no"]';

interface Shown {
  english: string;
  translated: string;
}

interface Pattern {
  match: RegExp;
  order: string[];
  translated: string;
}

const PLACEHOLDER = /\{(n?\d)\}/g;
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const toPattern = ([english, translated]: [string, string]): Pattern => {
  const order: string[] = [];
  let source = '';
  let from = 0;
  for (const found of english.matchAll(PLACEHOLDER)) {
    source += escape(english.slice(from, found.index)) + (found[1].startsWith('n') ? '([\\d,.]+)' : '(.+?)');
    order.push(found[1]);
    from = found.index + found[0].length;
  }
  return { match: new RegExp(`^${source}${escape(english.slice(from))}$`), order, translated };
};

export const createTranslate = (dictionary: Dictionary) => {
  const exact = new Map<string, string>();
  const patterns: Pattern[] = [];
  const entries = Object.entries(dictionary);
  // The most specific pattern goes first.
  entries.sort((a, b) => b[0].length - a[0].length);
  for (const entry of entries) {
    if (/\{n?\d\}/.test(entry[0])) patterns.push(toPattern(entry));
    else exact.set(entry[0], entry[1]);
  }
  const fromPatterns = new Map<string, string | undefined>();

  const viaPattern = (text: string): string | undefined => {
    if (fromPatterns.has(text)) return fromPatterns.get(text);
    let result: string | undefined;
    for (const pattern of patterns) {
      const found = pattern.match.exec(text);
      if (!found) continue;
      result = pattern.translated.replace(PLACEHOLDER, (_, name: string) => {
        const value = found[pattern.order.indexOf(name) + 1] ?? '';
        return exact.get(value) ?? value;
      });
      break;
    }
    if (fromPatterns.size > 2000) fromPatterns.clear();
    fromPatterns.set(text, result);
    return result;
  };

  return {
    add: (more: Dictionary) => {
      for (const [english, translated] of Object.entries(more)) if (!exact.has(english)) exact.set(english, translated);
      fromPatterns.clear();
    },
    /** The text in the new language, or unchanged when there is no translation for it. */
    translate: (value: string): string => {
      const text = value.replace(/\s+/g, ' ').trim();
      if (!/[A-Za-z]/.test(text)) return value;
      const translated = exact.get(text) ?? viaPattern(text);
      if (translated === undefined) return value;
      const start = /^\s*/.exec(value)![0];
      const end = /\s*$/.exec(value)![0];
      return start + translated + end;
    },
  };
};

export interface PageTranslator {
  add: (more: Dictionary) => void;
  /** Puts the English text back and stops. */
  stop: () => void;
}

export const translatePage = (root: HTMLElement, dictionary: Dictionary): PageTranslator => {
  const { add, translate } = createTranslate(dictionary);
  const texts = new Map<Text, Shown>();
  const attributes = new Map<Element, Map<string, Shown>>();

  const next = (shown: Shown | undefined, current: string): Shown => {
    // Anything other than what we wrote last came from React, so it is the new English text.
    const english = shown && shown.translated === current ? shown.english : current;
    return { english, translated: translate(english) };
  };

  const doText = (node: Text) => {
    const shown = next(texts.get(node), node.data);
    if (shown.translated === shown.english) texts.delete(node);
    else texts.set(node, shown);
    if (node.data !== shown.translated) node.data = shown.translated;
  };

  const doAttributes = (element: Element) => {
    for (const name of ATTRIBUTES) {
      const current = element.getAttribute(name);
      const saved = attributes.get(element);
      if (!current) {
        saved?.delete(name);
        continue;
      }
      const shown = next(saved?.get(name), current);
      if (shown.translated === shown.english) saved?.delete(name);
      else if (saved) saved.set(name, shown);
      else attributes.set(element, new Map([[name, shown]]));
      if (current !== shown.translated) element.setAttribute(name, shown.translated);
    }
  };

  /** A textarea's own words are the customer's, but its hint is ours. */
  const doTree = (node: Node) => {
    if (node instanceof Text) {
      if (!node.parentElement?.closest(SKIP)) doText(node);
      return;
    }
    if (!(node instanceof Element)) return;
    if (node.closest('[translate="no"]')) return;
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, (item) => {
      if (item instanceof Element && item.matches('[translate="no"]')) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    });
    for (let item: Node | null = node; item; item = walker.nextNode()) {
      if (item instanceof Element) doAttributes(item);
      else if (item instanceof Text && !item.parentElement?.closest(SKIP)) doText(item);
    }
  };

  const forgetRemoved = () => {
    for (const node of texts.keys()) if (!node.isConnected) texts.delete(node);
    for (const element of attributes.keys()) if (!element.isConnected) attributes.delete(element);
  };

  let changes = 0;
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === 'childList') {
        record.addedNodes.forEach((node) => node.isConnected && doTree(node));
      } else if (record.type === 'characterData') {
        doTree(record.target);
      } else if (record.target instanceof Element && !record.target.closest('[translate="no"]')) {
        doAttributes(record.target);
      }
    }
    changes += records.length;
    if (changes > 5000) {
      changes = 0;
      forgetRemoved();
    }
  });

  doTree(root);
  observer.observe(root, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ATTRIBUTES,
  });

  return {
    add: (more) => {
      add(more);
      doTree(root);
    },
    stop: () => {
      observer.disconnect();
      // Text React changed a moment ago is already English and is left alone.
      for (const [node, shown] of texts) if (node.data === shown.translated) node.data = shown.english;
      for (const [element, saved] of attributes) {
        for (const [name, shown] of saved) {
          if (element.getAttribute(name) === shown.translated) element.setAttribute(name, shown.english);
        }
      }
    },
  };
};
