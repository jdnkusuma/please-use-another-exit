// Share control: navigator.share, then clipboard, then a readonly textarea for manual copy.
export function mountShare(slot: HTMLElement, text: string): void {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'share-btn';
  btn.textContent = 'Share';
  const status = document.createElement('p');
  status.className = 'share-status';
  status.setAttribute('role', 'status');
  slot.replaceChildren(btn, status);
  const manual = (): void => {
    const ta = document.createElement('textarea');
    ta.className = 'share-text';
    ta.readOnly = true;
    ta.rows = 3;
    ta.value = text;
    ta.setAttribute('aria-label', 'Result text to copy');
    slot.appendChild(ta);
    ta.focus();
    ta.select();
    status.textContent = 'Copy this text to share.';
  };
  btn.addEventListener('click', async () => {
    if (slot.querySelector('textarea')) return;
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ text });
        status.textContent = 'Shared.';
        return;
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return; // user closed the sheet
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = 'Copied to clipboard.';
    } catch {
      manual();
    }
  });
}
