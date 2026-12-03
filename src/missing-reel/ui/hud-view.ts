export interface ReviewEntry {
  caseId: string;
  title: string;
}

export interface HudOptions {
  title: string;
  onToggleMute(): boolean; // returns the new muted state
  /** Review_Selector entries. Omit to hide the Cases button. */
  cases?: readonly ReviewEntry[];
  onReview?(caseId: string): void;
  onPractice?(): void;
  /** Retries audio start. Resolves true when audio now runs. */
  onRetrySound?(): boolean | Promise<boolean>;
}

/** The keys the game responds to (Requirement 5.12). Shown in the help control. */
export const HELP_KEYS: readonly { keys: string; does: string }[] = [
  { keys: 'Tab', does: 'Move between controls' },
  { keys: 'Arrow keys', does: 'Move focus between slots, or move a picked-up frame one slot' },
  { keys: 'Space', does: 'Pick up the focused frame; Space or Enter drops it' },
  { keys: 'Enter or P', does: 'Preview the focused frame without moving it' },
  { keys: 'Escape', does: 'Put a picked-up frame back where it was' },
  { keys: 'Ctrl+Z or Cmd+Z', does: 'Undo a move' },
];

export interface HudView {
  setHidden(h: boolean): void;
  /** Shows or hides the sound retry control. */
  setSoundFailed(failed: boolean): void;
}

/** HUD: title, Review_Selector ("Cases"), help ("?"), sound retry (only after a failure) and mute. */
export function createHudView(host: HTMLElement, o: HudOptions): HudView {
  host.textContent = '';
  const title = document.createElement('span');
  title.className = 'hud-title';
  title.textContent = o.title;
  const mute = document.createElement('button');
  mute.type = 'button';
  mute.className = 'hud-button';
  mute.textContent = 'Sound';
  mute.setAttribute('aria-pressed', 'false');
  mute.setAttribute('aria-label', 'Sound on');
  mute.addEventListener('click', () => {
    const muted = o.onToggleMute();
    mute.setAttribute('aria-pressed', String(muted));
    mute.setAttribute('aria-label', muted ? 'Sound off' : 'Sound on');
    mute.classList.toggle('is-muted', muted);
  });
  host.append(title);
  if (o.cases && o.cases.length > 0) {
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'hud-button';
    toggle.textContent = 'Cases';
    toggle.setAttribute('aria-expanded', 'false');
    const list = document.createElement('ul');
    list.className = 'review-selector';
    list.hidden = true;
    for (const c of o.cases) {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'hud-button review-entry';
      b.dataset.caseId = c.caseId;
      b.textContent = `${c.title} (${c.caseId})`;
      b.addEventListener('click', () => o.onReview?.(c.caseId));
      li.append(b);
      list.append(li);
    }
    const pli = document.createElement('li');
    const pb = document.createElement('button');
    pb.type = 'button';
    pb.className = 'hud-button review-practice';
    pb.textContent = 'Practice';
    pb.addEventListener('click', () => o.onPractice?.());
    pli.append(pb);
    list.append(pli);
    toggle.addEventListener('click', () => {
      list.hidden = !list.hidden;
      toggle.setAttribute('aria-expanded', String(!list.hidden));
    });
    host.append(toggle, list);
  }

  // Help control: a "?" button that toggles a panel listing the keys.
  const help = document.createElement('button');
  help.type = 'button';
  help.className = 'hud-button hud-help';
  help.textContent = '?';
  help.setAttribute('aria-label', 'Help with the puzzle and controls');
  help.setAttribute('aria-expanded', 'false');
  const panel = document.createElement('div');
  panel.id = 'hud-help-panel';
  panel.className = 'help-panel';
  panel.setAttribute('role', 'region');
  panel.setAttribute('aria-label', 'How to play');
  panel.hidden = true;
  const dl = document.createElement('dl');
  for (const k of HELP_KEYS) {
    const dt = document.createElement('dt');
    dt.textContent = k.keys;
    const dd = document.createElement('dd');
    dd.textContent = k.does;
    dl.append(dt, dd);
  }
  const goal = document.createElement('p');
  goal.textContent = 'Order four photos of the same room from oldest to newest. Tap two photos to compare the room. Use Left or Right to move the selected photo. Check order plays your sequence.';
  panel.append(goal,dl);
  help.setAttribute('aria-controls', panel.id);
  let helpOpen = false;
  const setHelp = (open: boolean): void => {
    helpOpen = open;
    panel.hidden = !open;
    help.setAttribute('aria-expanded', String(open));
  };
  help.addEventListener('click', () => setHelp(!helpOpen));
  panel.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { setHelp(false); help.focus(); }
  });
  help.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && helpOpen) setHelp(false);
  });
  host.append(help, panel);

  // Sound retry: present only after audio failed to start (Requirement 1.6).
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.className = 'hud-button hud-sound-retry';
  retry.textContent = 'Retry sound';
  retry.setAttribute('aria-label', 'Sound could not start. Retry sound');
  retry.hidden = true;
  retry.addEventListener('click', () => {
    void Promise.resolve(o.onRetrySound?.()).then((ok) => {
      if (ok) {
        retry.hidden = true;
        mute.focus();
      }
    });
  });
  host.append(retry, mute);
  host.hidden = true;
  return {
    setHidden: (h) => { host.hidden = h; },
    setSoundFailed: (failed) => { retry.hidden = !failed; },
  };
}
