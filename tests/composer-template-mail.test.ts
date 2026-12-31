import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { boot, msgs, type T } from './mailbox-helpers.js';

/** An HTML template put into the message composer is posted as its code: it has to go out as formatted HTML with its fields filled. */

let t: T;

beforeAll(async () => {
  ({ t } = await boot());
});
afterAll(async () => {
  await t.close();
});

const template = '<!doctype html>\n<html><body><table><tr><td>Hi {{contact.first_name|there}},</td></tr></table></body></html>';

describe('a designed template put into the composer', () => {
  it('is kept as HTML with its merge fields filled', async () => {
    const c = (await t.api.post('/api/contacts', { first_name: 'Kim', email: 'kim@kunde.example' })).data.id as string;
    const r = await t.api.post('/api/messages', { contact_id: c, channel: 'email', subject: 'Happy New Year, {{contact.first_name}}', body: template });
    expect(r.data.status, JSON.stringify(r.data)).toBe('logged');
    expect(r.data.subject).toBe('Happy New Year, Kim');
    expect(msgs(t, 'contact_id = ?', c)[0].body).toContain('<td>Hi Kim,</td>');
  });
});
