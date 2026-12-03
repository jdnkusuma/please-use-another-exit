// Discovery_Inspector (Requirement 11): an optional step after a solve. The player picks a detail by tapping a
// hotspot on the scene or by choosing an entry from an accessible list. Every hotspot and entry has the same form.
// Only a deliberate selection of the Optional_Discovery records it. No viewing time or dwell time is read anywhere,
// and nothing here is passed to the Case_Evaluator.
import type { CaseDefinition, FrameId, SceneState } from '../types';

export const REPLAY_PROMPT = 'Look more carefully and play again.';

export interface InspectorController {
  getState(): { discoveryFound: boolean };
  markDiscoveryFound(): void;
}

export interface InspectorOptions {
  /** Shows the inspected frame through the existing scene (or the fallback presenter). */
  showFrame(frame: FrameId, state: SceneState): void;
  /** Called after the inspector closes. */
  onClose(): void;
}

export interface InspectorView {
  open(): void;
  close(): void;
  isOpen(): boolean;
}

export function createInspectorView(
  host: HTMLElement,
  controller: InspectorController,
  getCase: () => CaseDefinition,
  options: InspectorOptions,
): InspectorView {
  let open = false;

  const select = (entryId: string, out: HTMLElement): void => {
    const d = getCase().discovery;
    const entry = d.entries.find((e) => e.id === entryId);
    if (!entry) return;
    // The same text region is used for every entry; only the Optional_Discovery changes state.
    out.textContent = `${entry.label}. ${entry.observation}`;
    if (entryId === d.id) controller.markDiscoveryFound();
  };

  const showPrompt = (): void => {
    host.textContent = '';
    const panel = document.createElement('div');
    panel.className = 'inspector-panel';
    const p = document.createElement('p');
    p.className = 'inspector-prompt';
    p.setAttribute('role', 'status');
    p.textContent = REPLAY_PROMPT;
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'primary inspector-done';
    back.textContent = 'Close';
    back.addEventListener('click', () => view.close());
    panel.append(p, back);
    host.appendChild(panel);
    host.hidden = false;
    back.focus();
  };

  const exit = (): void => {
    if (controller.getState().discoveryFound) view.close();
    else showPrompt();
  };

  const build = (): void => {
    const c = getCase();
    const d = c.discovery;
    host.textContent = '';
    host.hidden = false;

    const out = document.createElement('p');
    out.className = 'inspector-observation';
    out.setAttribute('role', 'status');
    out.setAttribute('aria-live', 'polite');

    // Hotspots, positioned in percent of the scene stage. Same size and form for every entry.
    const spots = document.createElement('div');
    spots.className = 'inspector-hotspots';
    for (const entry of d.entries) {
      const r = d.hotspots[entry.id];
      if (!r) continue;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'inspector-hotspot';
      b.setAttribute('aria-label', entry.label);
      b.style.left = `${r.x}%`;
      b.style.top = `${r.y}%`;
      b.style.width = `${r.w}%`;
      b.style.height = `${r.h}%`;
      b.addEventListener('click', () => select(entry.id, out)); // Enter and Space fire click on a button
      spots.appendChild(b);
    }

    const panel = document.createElement('div');
    panel.className = 'inspector-panel';
    const heading = document.createElement('h2');
    heading.className = 'inspector-heading';
    heading.textContent = 'Inspect details';
    const list = document.createElement('ul');
    list.className = 'inspector-list';
    list.setAttribute('aria-label', 'Details you can inspect');
    for (const entry of d.entries) {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'inspector-entry';
      b.textContent = entry.label;
      b.addEventListener('click', () => select(entry.id, out));
      li.appendChild(b);
      list.appendChild(li);
    }
    const done = document.createElement('button');
    done.type = 'button';
    done.className = 'primary inspector-done';
    done.textContent = 'Done inspecting';
    done.addEventListener('click', exit);
    panel.append(heading, list, out, done);

    host.append(spots, panel);
  };

  const view: InspectorView = {
    open() {
      if (open) return;
      open = true;
      const c = getCase();
      const state = c.scenes[c.discovery.inspectFrame];
      if (state) options.showFrame(c.discovery.inspectFrame, state);
      build();
      host.querySelector<HTMLButtonElement>('.inspector-hotspot, .inspector-entry')?.focus();
    },
    close() {
      if (!open) return;
      open = false;
      host.textContent = '';
      host.hidden = true;
      options.onClose();
    },
    isOpen: () => open,
  };
  return view;
}
