export const ONBOARDING =
  'Four photos from one night are out of order. Put them in time order, oldest on the left, to see what the camera missed.';

export interface EntryViewOptions {
  title: string;
  /** Called when the enter button is used; resolves after audio resume is attempted. */
  onEnter(): void | Promise<void>;
}

export function createEntryView(host: HTMLElement, o: EntryViewOptions): { hide(): void } {
  host.textContent = '';
  const h1 = document.createElement('h1');
  h1.textContent = 'The Missing Reel';
  const p = document.createElement('p');
  p.className = 'onboarding';
  p.textContent = ONBOARDING;
  const cinema = document.createElement('div');
  cinema.className = 'cinema-imprint';
  cinema.textContent = 'Orpheum Picture House';
  const enter = document.createElement('button');
  enter.type = 'button';
  enter.className = 'primary';
  enter.textContent = 'Enter';
  enter.addEventListener('click', () => {
    enter.disabled = true;
    // The click is the user gesture: start the audio resume inside it.
    void Promise.resolve(o.onEnter());
  });
  host.append(cinema, h1, p, enter);
  host.hidden = false;
  enter.focus();
  return { hide: () => { host.hidden = true; } };
}
