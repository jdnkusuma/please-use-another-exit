// Result view: submitted-cut count, the Discovery_Inspector entry, and "Copy result" with a textarea fallback.
export function createResultView(host: HTMLElement): {
  show(o: { title: string; submittedCuts: number; onContinue?: () => void; shareText?: () => string }): void;
  hide(): void;
} {
  return {
    show({ title, submittedCuts, onContinue, shareText }) {
      host.textContent = '';
      const h = document.createElement('h2');
      h.textContent = title;
      const p = document.createElement('p');
      p.className = 'result-count';
      p.textContent = `Solved in ${submittedCuts} submitted ${submittedCuts === 1 ? 'cut' : 'cuts'}.`;
      host.append(h, p);
      if (onContinue) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'primary other-reel';
        b.textContent = 'Play the other reel';
        b.addEventListener('click', onContinue);
        host.appendChild(b);
      }
      if (shareText) {
        const copy = document.createElement('button');
        copy.type = 'button';
        copy.className = 'copy-result-control';
        copy.textContent = 'Copy result';
        const status = document.createElement('p');
        status.className = 'copy-status';
        status.setAttribute('role', 'status');
        const fallback = (text: string): void => {
          host.querySelector('.share-fallback')?.remove();
          const ta = document.createElement('textarea');
          ta.className = 'share-fallback';
          ta.readOnly = true;
          ta.value = text;
          ta.rows = 2;
          ta.setAttribute('aria-label', 'Result text');
          host.appendChild(ta);
          ta.focus();
          ta.select();
        };
        copy.addEventListener('click', () => {
          const text = shareText();
          const clip = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
          if (!clip || typeof clip.writeText !== 'function') {
            fallback(text);
            return;
          }
          let attempt: Promise<void>;
          try {
            attempt = Promise.resolve(clip.writeText(text));
          } catch {
            fallback(text);
            return;
          }
          attempt.then(
            () => {
              host.querySelector('.share-fallback')?.remove();
              status.textContent = 'Copied.';
            },
            () => fallback(text),
          );
        });
        host.append(copy, status);
      }
      host.hidden = false;
      // Focus moves to the result heading so the screen reader reads it; the buttons follow in tab order.
      h.tabIndex = -1;
      h.focus();
    },
    hide() {
      host.textContent = '';
      host.hidden = true;
    },
  };
}
