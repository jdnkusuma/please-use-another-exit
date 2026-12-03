import type { BenchController, BenchControllerState } from '../controller/bench-controller';
import type { CaseDefinition, FrameId } from '../types';

/** Feedback text (role="alert") plus the Compare_Control: one 44px button per cited frame. */
export function createFeedbackView(
  host: HTMLElement,
  controller: BenchController,
  caseDef: () => CaseDefinition,
): { render(s: BenchControllerState): void } {
  host.textContent = '';
  host.hidden = true;
  const text = document.createElement('p');
  text.className = 'feedback-text';
  text.setAttribute('role', 'alert');
  const evidence = document.createElement('span');
  evidence.className = 'sr-only';
  evidence.id = 'submitted-evidence';
  text.setAttribute('aria-describedby',evidence.id);
  const compare = document.createElement('div');
  compare.className = 'compare';
  host.append(text,evidence,compare);
  let shown: BenchControllerState['feedback'] = null;

  return {
    render(s) {
      if (s.feedback === shown) return; // same submission: leave the alert untouched
      shown = s.feedback;
      compare.textContent = '';
      if (!s.feedback) { text.textContent = ''; host.hidden = true; return; }
      host.hidden = false;
      const rule = caseDef().constraints.find(c => c.id === s.feedback!.constraintId)?.rule;
      text.textContent = rule ? `These two photos are reversed. ${rule}.` : s.feedback.text;
      evidence.textContent = s.feedback.text;
      for (const frame of s.feedback.cited as FrameId[]) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'compare-button';
        b.textContent = `Show ${caseDef().stamps[frame]?.spokenName ?? frame}`;
        b.addEventListener('click', () => controller.previewFrame(frame));
        compare.appendChild(b);
      }
    },
  };
}
