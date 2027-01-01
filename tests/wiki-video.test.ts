import { describe, expect, it } from 'vitest';
import { renderChat, renderMarkdown, sanitizeHtml, youtubeVideo } from '../server/services/wiki-markdown.js';

const ID = 'dQw4w9WgXcQ';
const html = (md: string) => renderMarkdown(md, { embeds: true }).html;
const frames = (h: string) => h.match(/<iframe /g)?.length ?? 0;

describe('wiki video players', () => {
  it('turns a line that is only a video link into a player', () => {
    for (const md of [
      `https://www.youtube.com/watch?v=${ID}`,
      `<https://youtu.be/${ID}>`,
      `[▶ YouTube](https://www.youtube.com/watch?v=${ID})`,
      `▶ https://www.youtube.com/embed/${ID}`,
      `[▶ YouTube](https://m.youtube.com/shorts/${ID})`,
    ]) {
      const h = html(md);
      expect(h).toContain(`src="https://www.youtube-nocookie.com/embed/${ID}?rel=0"`);
      expect(h).toContain('referrerpolicy="strict-origin-when-cross-origin"');
      expect(h).not.toContain('<a ');
    }
  });
  it('splits a paragraph around the link line, keeps a real title and the start time', () => {
    const h = html(`Before\n[Setup walkthrough](https://youtu.be/${ID}?t=1m30s)\nAfter`);
    expect(h).toContain('<p>Before</p>');
    expect(h).toContain('<p>After</p>');
    expect(h).toContain('?rel=0&amp;start=90"');
    expect(h).toContain('>Setup walkthrough</a>');
  });
  it('adds players after the block for links inside text, lists, tables and quotes, once per video', () => {
    const url = `https://www.youtube.com/watch?v=${ID}`;
    for (const md of [`Watch [this](${url}) today and ${url} again`, `- one ([YouTube](${url}))\n- two`, `| a | b |\n|---|---|\n| x | [YouTube](${url}) |`, `> see ${url} now`]) {
      const h = html(md);
      expect(frames(h)).toBe(1);
      expect(h.indexOf('<iframe')).toBeGreaterThan(h.lastIndexOf('<a href='));
    }
    expect(frames(html(`${url}\n\nSee [again](${url}).`))).toBe(1);
  });
  it('accepts only real YouTube videos and never foreign or raw frames', () => {
    for (const u of [
      `https://youtube.com.evil.example/watch?v=${ID}`,
      `https://evil.example/watch?v=${ID}`,
      `https://user@youtube.com/watch?v=${ID}`,
      'https://www.youtube.com/@zapier',
      'https://www.youtube.com/playlist?list=PLI7UENNFJW54',
      'https://www.youtube.com/embed/videoseries?list=x',
      'https://www.youtube.com/watch?v=short',
      `javascript:alert(1)//youtu.be/${ID}`,
    ]) {
      expect(youtubeVideo(u)).toBeNull();
      expect(frames(html(u))).toBe(0);
    }
    expect(frames(html(`<iframe src="https://www.youtube.com/embed/x"></iframe>`))).toBe(0);
    expect(frames(html(`<div class="wk-video" data-yt="${ID}"></div>`))).toBe(0);
    expect(frames(html(`\`https://youtu.be/${ID}\`\n\n\`\`\`\nhttps://youtu.be/${ID}\n\`\`\``))).toBe(0);
    expect(sanitizeHtml('<iframe src="https://evil.example"></iframe>')).toBe('');
  });
  it('keeps plain links without the option and in chat, and stops at 40 players', () => {
    const md = `[▶ YouTube](https://youtu.be/${ID})`;
    expect(renderMarkdown(md).html).toContain('<a href=');
    expect(frames(renderMarkdown(md).html)).toBe(0);
    expect(frames(renderChat(md))).toBe(0);
    const many = Array.from({ length: 60 }, (_x, i) => `https://youtu.be/aaaaaaaaa${String(i).padStart(2, '0')}`).join('\n\n');
    const h = html(many);
    expect(frames(h)).toBe(40);
    expect(h).toContain('<a href="https://youtu.be/aaaaaaaaa59"');
  });
});
