// Spoiler-free share card. The scene art contains no player placements.
async function resultImage(text: string, spent: number): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is unavailable');
  const art = new Image();
  art.src = '/porchlight/street-desktop.jpg';
  const house = new Image();
  house.src = '/porchlight/facade.webp';
  await Promise.allSettled([
    art.decode(),
    house.decode(),
    document.fonts.load('92px "Instrument Serif"'),
    document.fonts.load('600 23px "DM Sans"'),
  ]);

  ctx.fillStyle = '#111924';
  ctx.fillRect(0, 0, 1200, 630);
  if (art.naturalWidth) {
    const scale = Math.max(1200 / art.naturalWidth, 630 / art.naturalHeight);
    const width = art.naturalWidth * scale;
    const height = art.naturalHeight * scale;
    ctx.drawImage(art, (1200 - width) / 2, (630 - height) / 2, width, height);
  }
  if (house.naturalWidth) {
    const height = 610;
    const width = height * house.naturalWidth / house.naturalHeight;
    const left = 747;
    const top = 6;
    ctx.drawImage(house, left, top, width, height);
    // Decorative windows are fixed artwork and independent of the daily board.
    for (let row = 0; row < 4; row += 1) {
      for (let col = 0; col < 3; col += 1) {
        const x = left + width * (0.155 + col * 0.255);
        const y = top + height * (0.347 + row * 0.102);
        ctx.fillStyle = '#354052';
        ctx.fillRect(x - 4, y - 4, 55, 47);
        ctx.fillStyle = row === 1 && col === 1 ? '#e2a658' : '#111a2b';
        ctx.fillRect(x, y, 47, 39);
        ctx.fillStyle = '#3e4858';
        ctx.fillRect(x + 22, y, 3, 39);
        ctx.fillRect(x - 5, y + 39, 57, 5);
      }
    }
  }
  const shade = ctx.createLinearGradient(0, 0, 1040, 0);
  shade.addColorStop(0, '#0b111bf5');
  shade.addColorStop(0.48, '#0b111be8');
  shade.addColorStop(1, '#0b111b36');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 1200, 630);

  ctx.strokeStyle = '#ad9061';
  ctx.lineWidth = 2;
  ctx.strokeRect(25, 25, 1150, 580);
  ctx.fillStyle = '#f3d9a6';
  ctx.font = '600 23px "DM Sans", sans-serif';
  ctx.fillText('DAILY HORROR PUZZLE', 64, 117);
  ctx.font = '92px "Instrument Serif", Georgia, serif';
  ctx.fillText('Porchlight', 62, 229);
  ctx.font = '600 30px "DM Sans", sans-serif';
  ctx.fillText(text.replace(/^Porchlight /, ''), 64, 312, 680);
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.arc(77 + i * 44, 376, 13, 0, Math.PI * 2);
    if (i < spent) ctx.fill();
    else ctx.stroke();
  }
  ctx.font = '600 19px "DM Sans", sans-serif';
  ctx.fillText('PLAY THE DAILY HOUSE', 64, 516);
  ctx.font = '18px "DM Sans", sans-serif';
  ctx.fillText(location.host, 64, 549);

  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Image export failed')), 'image/png');
  });
}

export function mountShare(slot: HTMLElement, text: string, spent: number): void {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'share-btn';
  btn.textContent = 'Copy result image';
  const status = document.createElement('p');
  status.className = 'share-status';
  status.setAttribute('role', 'status');
  slot.replaceChildren(btn, status);

  btn.addEventListener('click', async () => {
    btn.disabled = true;
    status.textContent = '';
    const image = resultImage(text, spent);
    try {
      if (navigator.clipboard?.write && typeof ClipboardItem !== 'undefined') {
        try {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': image })]);
          status.textContent = 'Result image copied.';
          return;
        } catch {
          // Downloads also work in browsers without permission to copy images.
        }
      }
      const url = URL.createObjectURL(await image);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'porchlight-result.png';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      status.textContent = 'Result image downloaded.';
    } catch {
      status.textContent = 'Could not export the image. Try again.';
    } finally {
      btn.disabled = false;
    }
  });
}
