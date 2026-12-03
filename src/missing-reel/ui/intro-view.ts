export interface IntroViewOptions {
  title: string;
  onStart(): void;
  /** Launch_Set size for the Case_Intro line. */
  caseCount?: number;
  /** Shows "You have played this case before." */
  played?: boolean;
  showExample?: boolean;
}

export function createIntroView(host: HTMLElement): {
  show(o: IntroViewOptions): void;
  hide(): void;
} {
  host.hidden = true;
  return {
    show(o) {
      host.textContent = '';
      const h = document.createElement('h2');
      h.textContent = o.title;
      host.append(h);
      const note = document.createElement('blockquote');
      note.className = 'shift-note';
      note.textContent = o.title.toLowerCase().includes('lobby')
        ? '“I locked the lobby at midnight. The night watch found a wet footprint inside. I pulled the film.”'
        : '“I locked the spare bulb in its case. At two in the morning the projector lit up. The booth was empty.”';
      host.appendChild(note);
      if (o.played) {
        const r = document.createElement('p');
        r.className = 'repeat-notice';
        r.textContent = 'You have played this case before.';
        host.append(r);
      }
      const start = document.createElement('button');
      start.type = 'button';
      start.className = 'primary';
      start.textContent = 'Start';
      start.addEventListener('click', () => { start.disabled = true; o.onStart(); });
      if (o.showExample) {
        const example = document.createElement('div');
        example.className = 'ticket-example';
        const question = document.createElement('p');
        question.textContent = 'Try a pair. Which photo shows the ticket before it was torn?';
        const pair = document.createElement('div');
        pair.className = 'example-pair';
        const response = document.createElement('p');
        response.setAttribute('role','status');
        response.textContent = 'Tap the photo that belongs on the left.';
        for (const torn of [true, false]) {
          const photo = document.createElement('button');
          photo.className = torn ? 'ticket-photo torn' : 'ticket-photo whole';
          photo.setAttribute('aria-label', torn ? 'Photo of a torn ticket' : 'Photo of a whole ticket');
          const paper = document.createElement('span');
          paper.className = 'admission';
          paper.setAttribute('aria-hidden','true');
          paper.textContent = 'ADMIT ONE';
          const stub = document.createElement('i');
          stub.className = 'admission-stub';
          photo.append(paper,stub);
          photo.onclick = () => {
            if (torn) {
              response.textContent = 'That stub has been torn off. Try the unbroken ticket.';
              return;
            }
            pair.classList.add('in-order');
            for (const button of pair.querySelectorAll('button')) button.disabled = true;
            response.textContent = 'Exactly. Whole → torn. Use a change you can see to order the four room photos.';
            start.focus();
          };
          pair.append(photo);
        }
        example.append(question,pair,response);
        host.append(example);
      } else {
        const aim = document.createElement('p');
        aim.textContent = 'Arrange the four photos from oldest to newest. Check your order to play the missing scene.';
        host.append(aim);
      }
      host.append(start);
      host.hidden = false;
      (host.querySelector<HTMLButtonElement>('.ticket-photo') ?? start).focus();
    },
    hide() { host.hidden = true; },
  };
}
