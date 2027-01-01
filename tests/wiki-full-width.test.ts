import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** With the main menu collapsed a wiki page takes the whole width, and table words stay whole. */

const css = readFileSync(new URL('../web/src/pages/collab.css', import.meta.url), 'utf8');

describe('wiki page width', () => {
  it('drops the page width limit when the main menu is collapsed', () => {
    expect(css).toContain(":root:is([data-sidebar='rail'], [data-size='medium']) .wkp .wkp-doc { max-width: none; }");
    // after the normal limits, so it wins over them
    expect(css.indexOf(".wkp .wkp-doc { max-width: none; }")).toBeGreaterThan(css.indexOf('.wkp-doc.wide {'));
  });

  it('does not break words inside table cells', () => {
    expect(css).toContain('.wkp-doc .wk-table th, .wkp-doc .wk-table td { overflow-wrap: break-word; }');
  });
});
