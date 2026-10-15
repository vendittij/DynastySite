import { describe, it, expect } from 'vitest';
import { activeNavLabel, isActivePath, normalizePathname } from '@/lib/nav';

describe('normalizePathname', () => {
  it('maps the root prerender\'s "/index" back to "/"', () => {
    // Next names the root route's leaf segment "index" (the artifact is
    // index.html), so usePathname() returns "/index" during the server render
    // while the browser reports "/". Left unnormalized, the home page hydrates
    // with a text mismatch (React #418) and the whole tree is re-rendered.
    expect(normalizePathname('/index')).toBe('/');
  });

  it('leaves real paths alone', () => {
    expect(normalizePathname('/')).toBe('/');
    expect(normalizePathname('/teams')).toBe('/teams');
    expect(normalizePathname('/teams/index')).toBe('/teams/index');
  });

  it('falls back to "/" when the router has no pathname yet', () => {
    expect(normalizePathname(null)).toBe('/');
  });
});

describe('isActivePath', () => {
  it('treats the server and client spellings of the root as the same page', () => {
    expect(isActivePath('/', '/')).toBe(true);
    expect(isActivePath('/index', '/')).toBe(true);
  });

  it('does not let the root match every other entry', () => {
    expect(isActivePath('/', '/teams')).toBe(false);
    expect(isActivePath('/index', '/teams')).toBe(false);
  });

  it('matches nested routes under their section', () => {
    expect(isActivePath('/teams/123', '/teams')).toBe(true);
    expect(isActivePath('/teams/123/draft', '/teams')).toBe(true);
    expect(isActivePath('/history/seasons', '/history')).toBe(true);
  });

  it('does not match a sibling route that merely shares a prefix', () => {
    expect(isActivePath('/records', '/record')).toBe(false);
  });
});

describe('activeNavLabel', () => {
  it('labels the root page "Home" from either spelling', () => {
    expect(activeNavLabel('/')).toBe('Home');
    expect(activeNavLabel('/index')).toBe('Home');
  });

  it('labels section and nested pages', () => {
    expect(activeNavLabel('/teams')).toBe('Teams');
    expect(activeNavLabel('/teams/123')).toBe('Teams');
    expect(activeNavLabel('/records')).toBe('Record Book');
    expect(activeNavLabel('/history/seasons')).toBe('History');
  });

  it('falls back to "Menu" only for paths outside the nav', () => {
    expect(activeNavLabel('/nope')).toBe('Menu');
  });
});
