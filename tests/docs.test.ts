import { describe, it, expect } from 'vitest';
import { sanitizeDoc, splitSections, maskContactInfo } from '@/lib/docs';

// Shaped like Google Docs' HTML export: formatting via generated classes in a
// <style> block, links wrapped in the google.com/url redirector.
const GOOGLE_EXPORT = `<html><head><style type="text/css">.c1{font-weight:700}.c2{font-style:italic}.c3{color:#000000;font-weight:400}.c4{text-decoration:underline}</style></head><body class="doc">
<h1 class="c9"><span class="c3">The Rules</span></h1>
<p class="c5"><span class="c1">Bold text</span> and <span class="c2">italic text</span> and <span class="c4">underlined</span>.</p>
<ul class="c6"><li class="c7"><span class="c3">First bullet</span></li></ul>
<p><span class="c3"><a class="c8" href="https://www.google.com/url?q=https%3A%2F%2Fsleeper.com%2Fleagues&amp;sa=D">league link</a></span></p>
<script>alert('xss')</script>
<p style="color:red" onclick="alert(1)"><span class="c3">styled</span></p>
</body></html>`;

describe('sanitizeDoc', () => {
  const out = sanitizeDoc(GOOGLE_EXPORT);

  it('strips scripts, styles, and event handlers', () => {
    expect(out).not.toContain('<script');
    expect(out).not.toContain('alert(');
    expect(out).not.toContain('onclick');
    expect(out).not.toContain('style=');
    expect(out).not.toContain('class=');
  });

  it('recovers bold/italic/underline from Google class styles', () => {
    expect(out).toContain('<strong>Bold text</strong>');
    expect(out).toContain('<em>italic text</em>');
    expect(out).toContain('<u>underlined</u>');
  });

  it('keeps structure and unwraps redirected links', () => {
    expect(out).toContain('<h1>');
    expect(out).toContain('<li>');
    expect(out).toContain('href="https://sleeper.com/leagues"');
    expect(out).not.toContain('google.com/url');
  });

  it('strips tables when asked (the dues table)', () => {
    const withTable = GOOGLE_EXPORT.replace(
      '<ul class="c6">',
      '<table><tr><td>Jacob</td><td>No</td></tr></table><ul class="c6">',
    );
    expect(sanitizeDoc(withTable)).toContain('<table>');
    expect(sanitizeDoc(withTable, { stripTables: true })).not.toContain('<table');
  });

  it('strips a short lead-in paragraph stranded by a stripped table', () => {
    // Mirrors the real export: an empty paragraph sits between lead-in and table.
    const html =
      '<body><p><span class="c3">Real content that stays.</span></p>' +
      '<p><span class="c3">Dues Received</span></p>' +
      '<p class="c0"><span class="c5"></span></p>' +
      '<table><tr><td>Jacob</td><td>No</td></tr></table></body>';
    const out = sanitizeDoc(html, { stripTables: true });
    expect(out).not.toContain('Dues Received');
    expect(out).toContain('Real content that stays.');
    // Without stripTables the lead-in and its table both survive.
    expect(sanitizeDoc(html)).toContain('Dues Received');
  });

  it('drops paragraphs that sanitize down to nothing', () => {
    expect(sanitizeDoc('<body><p><span class="c3"></span></p><p><span class="c3">real</span></p></body>')).toBe(
      '<p><span>real</span></p>',
    );
  });
});

describe('maskContactInfo', () => {
  it('masks a parenthesized phone number', () => {
    expect(maskContactInfo('Zelle (518) 256-8228')).toBe('Zelle •••-•••-••••');
  });

  it('masks a dashed phone number', () => {
    expect(maskContactInfo('Zelle 518-256-8228')).toBe('Zelle •••-•••-••••');
  });

  it('masks a Venmo handle', () => {
    expect(maskContactInfo('Venmo @rguo98')).toBe('Venmo @••••••');
  });

  it('leaves an email address alone', () => {
    expect(maskContactInfo('Contact jvenditti@agmednet.com for questions')).toBe(
      'Contact jvenditti@agmednet.com for questions',
    );
  });

  it('leaves a score alone', () => {
    expect(maskContactInfo('Final score: 244.55')).toBe('Final score: 244.55');
  });

  it('leaves an @mention not preceded by Venmo alone', () => {
    expect(maskContactInfo('shoutout @jvenditti for the win')).toBe('shoutout @jvenditti for the win');
  });
});

describe('sanitizeDoc masks contact info', () => {
  it('masks a Zelle phone number and Venmo handle in doc output', () => {
    const html =
      '<body><p><span class="c3">Pay via Zelle (518) 256-8228 or Venmo @rguo98.</span></p></body>';
    const out = sanitizeDoc(html);
    expect(out).not.toContain('256-8228');
    expect(out).not.toContain('@rguo98');
    expect(out).toContain('•••-•••-••••');
    expect(out).toContain('Venmo @••••••');
  });
});

describe('splitSections', () => {
  const html =
    '<p><strong>Rules for the Upcoming Season</strong></p>' +
    '<p><span>Scoring:</span></p><ul><li>quarter PPR</li></ul>' +
    '<p><span>Trades:</span></p><p>push through immediately</p>';

  it('splits on short colon-label paragraphs and drops the doc title', () => {
    const sections = splitSections(html);
    expect(sections.map((s) => s.heading)).toEqual(['Scoring', 'Trades']);
    expect(sections[0].html).toContain('quarter PPR');
    expect(sections[1].html).toContain('push through');
  });

  it('keeps a long headingless preamble', () => {
    const preamble = `<p>${'long intro text '.repeat(10)}</p>`;
    const sections = splitSections(preamble + html);
    expect(sections[0].heading).toBeNull();
    expect(sections).toHaveLength(3);
  });
});
