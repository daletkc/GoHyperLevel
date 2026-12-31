import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { boot, connect, login, msgs, settle, withKey, type T } from './mailbox-helpers.js';
import type { MailFake } from './mailbox-fakes.js';

/**
 * A one-off e-mail from the contact page (POST /api/messages with fromMailbox) goes out from the writer's own connected
 * mailbox with its signature and without the company footer, and keeps the checks of every other send.
 */

let t: T;
let fake: MailFake;
let mb = '';
let n = 0;

beforeAll(async () => {
  ({ t, fake } = await boot());
  mb = (await connect(t, fake, { provider: 'google', access: 'full', name: 'Info' })).id;
  await settle(t, mb);
  await t.api.patch(`/api/mailboxes/${mb}`, { signature: 'Erika Muster\nexample.com' });
});
afterAll(async () => {
  await t.close();
});

const contact = async (extra: Record<string, unknown> = {}) => (await t.api.post('/api/contacts', { first_name: 'Kim', email: `kim${++n}@kunde.example`, ...extra })).data.id as string;
const send = (contactId: string, extra: Record<string, unknown> = {}) => t.api.post('/api/messages', { contact_id: contactId, channel: 'email', subject: 'Hallo', body: 'Kurze Frage.\nGruß', fromMailbox: true, ...extra });

describe('contact page mail through the own mailbox', () => {
  it('sends with the signature, without footer, and files one message in the conversation', async () => {
    const c = await contact();
    const before = fake.g.sentRaw.length;
    const r = await send(c);
    expect(r.data.status, JSON.stringify(r.data)).toBe('sent');
    expect(fake.g.sentRaw).toHaveLength(before + 1);
    const mail = fake.g.sentRaw.at(-1)!.parsed;
    expect(mail.html).toContain('Erika Muster<br>example.com');
    expect(mail.text).toContain('Erika Muster');
    expect(mail.html + mail.text).not.toMatch(/Unsubscribe|\/u\//);
    const rows = msgs(t, 'contact_id = ?', c);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: r.data.id, status: 'sent', source: 'Postfach Info' });
    expect(rows[0].external_id).toBeTruthy();
    expect(t.app.db.all('SELECT 1 AS x FROM conversations WHERE contact_id = ?', c)).toHaveLength(1);
    expect(t.app.db.all(`SELECT 1 AS x FROM activities WHERE contact_id = ? AND type = 'email.sent'`, c)).toHaveLength(1);
  });

  it('keeps do not disturb', async () => {
    const before = fake.g.sentRaw.length;
    const dnd = await contact();
    await t.api.patch(`/api/contacts/${dnd}`, { dnd: true });
    expect((await send(dnd)).data.status).toBe('failed');
    expect(fake.g.sentRaw).toHaveLength(before);
    // A person may override do not disturb, as before.
    expect((await send(dnd, { ignoreDnd: true })).data.status).toBe('sent');
  });

  it('is not used without the flag, by API keys or by someone without an own mailbox', async () => {
    const before = fake.g.sentRaw.length;
    const c = await contact();
    expect((await send(c, { fromMailbox: undefined })).data.status).toBe('logged');
    const key = (await t.api.post('/api/api-keys', { name: 'A' })).data.key as string;
    expect((await withKey(t, key).post('/api/messages', { contact_id: c, channel: 'email', subject: 'x', body: 'y', fromMailbox: true })).data.status).toBe('logged');
    await t.api.post('/api/users', { email: 'team@example.com', name: 'Team', password: 'passwort-1', role: 'member', locations: [t.api.location], permissions: ['conversations', 'contacts'] });
    const other = await login(t, 'team@example.com', 'passwort-1', t.api.location);
    expect((await other.post('/api/messages', { contact_id: c, channel: 'email', subject: 'x', body: 'y', fromMailbox: true })).data.status).toBe('logged');
    expect(fake.g.sentRaw).toHaveLength(before);
  });
});
