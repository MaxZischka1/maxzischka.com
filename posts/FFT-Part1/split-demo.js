// Recursion demo (#cut-demo): split the DFT in half, level by level.
// Each split level costs about N to combine, and there are log2(N) levels.
(() => {
  const root = document.getElementById('cut-demo');
  if (!root) return;
  const fmt = v => v.toLocaleString('en-US');
  const SIZES = [8, 16, 32, 64, 128];
  let N = 32, k = 0;

  root.innerHTML = `
    <div class="cut-sizes" role="group" aria-label="Number of samples">N =
      ${SIZES.map(n => `<button type="button" data-n="${n}">${n}</button>`).join('')}
    </div>
    <div class="cut-rows" role="img" aria-label="Blocks showing the problem split in half, level by level"></div>
    <div class="cut-controls"><button type="button" class="cut-more"></button><button type="button" class="cut-reset">Reset</button></div>
    <p class="cut-note" aria-live="polite"></p>
    <figcaption>Each block is a DFT of the size shown. Each split halves the pieces and adds one level of combining, about N operations.</figcaption>`;
  const rows = root.querySelector('.cut-rows'), note = root.querySelector('.cut-note');
  const more = root.querySelector('.cut-more'), reset = root.querySelector('.cut-reset');
  const sizeButtons = [...root.querySelectorAll('[data-n]')];

  function render() {
    const m = Math.log2(N);
    rows.replaceChildren();
    for (let l = 0; l <= k; l++) {
      const size = N / 2 ** l, row = document.createElement('div');
      row.className = 'cut-row';
      const boxes = document.createElement('div');
      boxes.className = 'cut-boxes';
      for (let i = 0; i < 2 ** l; i++) {
        const b = document.createElement('span');
        b.className = 'cut-box' + (l === k ? ' leaf' : '');
        if (2 ** l <= 16) b.textContent = size === 1 ? '1' : size;
        boxes.appendChild(b);
      }
      const cost = document.createElement('span');
      cost.className = 'cut-cost';
      cost.textContent = l ? `+ ${fmt(N)}` : '';
      row.append(boxes, cost);
      rows.appendChild(row);
    }
    // A size-s DFT done directly costs s*s (a size-1 DFT is just the sample, so free).
    const size = N / 2 ** k, leaf = (size === 1 ? 0 : size * size) * 2 ** k, combine = k * N;
    note.textContent = `${2 ** k} DFT${k ? 's' : ''} of size ${size} done directly: ${fmt(leaf)}. ` +
      `Combining ${k} level${k === 1 ? '' : 's'}: ${fmt(combine)}. Total ${fmt(leaf + combine)}, ` +
      `against ${fmt(N * N)} for one big DFT.` + (k === m ? ` Fully split: N·log₂N = ${fmt(N)}·${m}.` : '');
    more.textContent = k === m ? 'Fully split' : 'Split again';
    more.disabled = k === m;
    sizeButtons.forEach(b => b.setAttribute('aria-pressed', +b.dataset.n === N));
  }

  more.addEventListener('click', () => { k = Math.min(k + 1, Math.log2(N)); render(); });
  reset.addEventListener('click', () => { k = 0; render(); });
  sizeButtons.forEach(b => b.addEventListener('click', () => { N = +b.dataset.n; k = 0; render(); }));
  render();
})();
