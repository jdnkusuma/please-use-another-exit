// @vitest-environment jsdom
import fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LAUNCH_SET } from '../cases/index';
import { createResultView } from '../ui/result-view';
import { buildShareText } from './share-builder';

describe('buildShareText', () => {
  it('matches the specified format', () => {
    expect(buildShareText({ caseId: 'lobby-leak', cuts: 3, discoveryFound: true })).toBe(
      'The Missing Reel · lobby-leak · 3 cuts · discovery found',
    );
    expect(buildShareText({ caseId: 'projection-booth', cuts: 1, discoveryFound: false })).toBe(
      'The Missing Reel · projection-booth · 1 cut',
    );
  });

  it('omits the discovery phrase when not found', () => {
    expect(buildShareText({ caseId: 'lobby-leak', cuts: 5, discoveryFound: false })).not.toContain('discovery');
  });

  // Property 9: Share text carries no puzzle content. Validates: Requirements 10.6, 14.1, 14.2, 14.3, 14.4, 14.5, 14.6
  it('Property 9: contains no stamp, frame id or observation text', () => {
    fc.assert(
      fc.property(fc.constantFrom(...LAUNCH_SET), fc.integer({ min: 1, max: 200 }), fc.boolean(), (c, cuts, d) => {
        const text = buildShareText({ caseId: c.caseId, cuts, discoveryFound: d });
        expect(text).toBe(
          `The Missing Reel · ${c.caseId} · ${cuts} ${cuts === 1 ? 'cut' : 'cuts'}${d ? ' · discovery found' : ''}`,
        );
        const lower = text.toLowerCase();
        for (const f of c.frameOrder) {
          expect(lower).not.toContain(f.toLowerCase());
          const stamp = c.stamps[f]!;
          for (const v of [stamp.glyph, stamp.spokenName]) expect(lower).not.toContain(v.toLowerCase());
          const desc = c.accessibleDescription[f];
          if (desc) expect(text).not.toContain(desc);
          const ev = c.evidence[f]!;
          for (const fact of [...ev.directFacts, ...ev.glassFacts]) {
            expect(text).not.toContain(fact.observation);
            expect(text).not.toContain(fact.clause);
          }
        }
      }),
    );
  });
});

describe('result view copy', () => {
  afterEach(() => vi.unstubAllGlobals());
  const mount = () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    createResultView(host).show({ title: 'T', submittedCuts: 3, shareText: () => 'SHARE', onContinue: () => {} });
    return host;
  };
  const copyBtn = (h: HTMLElement) => h.querySelector<HTMLButtonElement>('.copy-result-control')!;
  const tick = () => new Promise((r) => setTimeout(r, 0));

  it('shows count, other case link and copy button', () => {
    const host = mount();
    expect(host.textContent).toContain('3 submitted cuts');
    expect(host.querySelector('.other-reel')).toBeTruthy();
    expect(copyBtn(host).textContent).toBe('Copy result');
  });

  it('writes through navigator.clipboard.writeText', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const host = mount();
    copyBtn(host).click();
    await tick();
    expect(writeText).toHaveBeenCalledWith('SHARE');
    expect(host.querySelector('textarea')).toBeNull();
  });

  it('shows a read-only textarea when the write is rejected', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('no')) } });
    const host = mount();
    copyBtn(host).click();
    await tick();
    const ta = host.querySelector('textarea')!;
    expect(ta.readOnly).toBe(true);
    expect(ta.value).toBe('SHARE');
  });

  it('shows the textarea when the clipboard is unavailable', () => {
    vi.stubGlobal('navigator', {});
    const host = mount();
    copyBtn(host).click();
    expect(host.querySelector('textarea')!.value).toBe('SHARE');
  });
});
