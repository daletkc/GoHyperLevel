import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** An open conversation gives its height to the history: the reply box stays closed until it is used. */

const read = (p: string) => readFileSync(new URL(`../web/src/${p}`, import.meta.url), 'utf8');

describe('conversation history room', () => {
  const page = read('pages/Conversations.tsx');
  const css = read('pages/conversations.css');

  it('keeps the composer mounted but closed until Reply, the r key or a waiting draft opens it', () => {
    expect(page).toContain("className={`composer-slot${writing ? '' : ' closed'}`}");
    expect(page).toContain('aria-expanded={writing}');
    expect(page).toContain('useEffect(() => setWriting(false), [sel]);');
    expect(page).toContain('if (draft) setWriting(true);');
    expect(page).toContain('reply: () => (setWriting(true)');
    expect(css).toContain('.composer-slot.closed { display: none; }');
  });

  it('lets the message list take the free height on wide screens', () => {
    expect(css).toMatch(/\.inbox \.thread > \.msgs \{ flex: 1 1 0; min-height: 80px; \}/);
    expect(css).toMatch(/\.inbox \.thread > \* \{ flex-shrink: 0; \}/);
  });

  it('keeps both rows single beside the AI panel on 1366-class laptops', () => {
    expect(css).toContain('@media (min-width: 1200px) and (max-width: 1439.98px)');
    expect(css).toContain("[data-tour='mail-archive']) { font-size: 0;");
  });
});
