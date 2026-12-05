(() => {
  const story = document.querySelector('.pocket-story');
  const trigger = window.ScrollTrigger;
  if (!story || !window.gsap || !trigger || !window.IntersectionObserver || !window.ResizeObserver) return;

  const stage = story.querySelector('.pocket-feature');
  const world = story.querySelector('.pocket-world');
  const canvas = story.querySelector('.pocket-peel');
  const label = story.querySelector('.pocket-label');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const motion = matchMedia('(prefers-reduced-motion: no-preference) and (min-height: 340px)');
  const data = navigator.connection;
  const frames = 72, perSheet = 6, columns = 3;
  let close;
  let failed = false;

  function enable() {
    const sheets = new Map();
    const pending = new Set();
    let active = true, near = false;
    let progress = 0, frame = 0, drawn = -1, direction = 1;
    let width, height;

    function draw() {
      if (drawn === frame) return;
      const image = sheets.get(Math.floor(frame / perSheet));
      if (!image) return;
      const { width: w, height: h } = canvas;
      const tile = frame % perSheet;
      ctx.drawImage(image, tile % columns * w, Math.floor(tile / columns) * h, w, h, 0, 0, w, h);
      drawn = frame;
      canvas.style.visibility = frame ? 'visible' : 'hidden';
    }

    async function load(sheet) {
      if (sheet < 0 || sheet >= frames / perSheet || pending.has(sheet) || sheets.has(sheet)) return;
      pending.add(sheet);
      try {
        const image = new Image();
        image.src = '/pocket-reveal/peel-' + String(sheet).padStart(2, '0') + '.webp';
        await image.decode();
        if (!active) return;
        const current = Math.floor(frame / perSheet);
        if (Math.abs(sheet - current) <= 1) sheets.set(sheet, image);
        draw();
      } catch {
        if (active) {
          failed = true;
          configure();
        }
      } finally {
        pending.delete(sheet);
      }
    }

    function requestFrames() {
      if (!near) return;
      const sheet = Math.floor(frame / perSheet);
      for (const key of sheets.keys()) {
        if (Math.abs(key - sheet) > 1) sheets.delete(key);
      }
      load(sheet);
      load(sheet + direction);
      draw();
    }

    function render(p) {
      if (p !== progress) direction = p > progress ? 1 : -1;
      progress = p;
      const clamp = (v, min, max) => Math.max(min, Math.min(v, max));
      const narrow = width <= 680;
      const initial = Math.max(width / 1672, height / 941);
      const end = Math.max(initial * (narrow ? 1.2 : 1.45), width / (narrow ? 400 : 980));
      const t = clamp((p - .10) / .76, 0, 1);
      const zoom = t * t * (3 - 2 * t);
      const scale = initial + (end - initial) * zoom;
      const fromX = (width - initial * 1672) * (narrow ? .65 : .5);
      const fromY = (height - initial * 941) / 2;
      const toX = clamp(width * (narrow ? .5 : .64) - 1010 * end, width - 1672 * end, 0);
      const toY = clamp(height * (narrow ? .59 : .58) - 624 * end, height - 941 * end, 0);
      world.style.transform = `translate3d(${fromX+(toX-fromX)*zoom}px,${fromY+(toY-fromY)*zoom}px,0) scale(${scale})`;

      frame = Math.round(clamp((p - .20) / .64, 0, 1) * (frames - 1));
      if (!frame) {
        canvas.style.visibility = 'hidden';
        drawn = -1;
      }
      const inside = p >= .22;
      stage.toggleAttribute('data-inside', inside);
      stage.style.setProperty('--intro-opacity', clamp((.22 - p) / .07, 0, 1));
      const material = p >= .76 ? 'Individually wrapped springs' : p >= .61 ? 'Cotton felt' :
        p >= .46 ? 'Super-soft foam' : 'Quilted knit cover';
      if (label.textContent !== material) label.textContent = material;
      requestFrames();
    }

    function measure() {
      width = stage.clientWidth;
      height = stage.clientHeight;
      render(progress);
    }
    story.classList.add('has-peel');
    measure();
    const scroll = trigger.create({
      trigger: story, start: 'top top', end: 'bottom bottom',
      onUpdate: self => render(self.progress), onRefresh: self => render(self.progress),
    });
    const resize = new ResizeObserver(measure);
    resize.observe(stage);
    const proximity = new IntersectionObserver(([entry]) => {
      near = entry.isIntersecting;
      if (near) requestFrames();
      else sheets.clear();
    }, { rootMargin: '100% 0px' });
    proximity.observe(story);
    return () => {
      const inScene = story.getBoundingClientRect().top <= 0 && story.getBoundingClientRect().bottom >= stage.clientHeight;
      active = false;
      proximity.disconnect();
      resize.disconnect();
      scroll.kill();
      sheets.clear();
      world.style.removeProperty('transform');
      stage.removeAttribute('data-inside');
      stage.style.removeProperty('--intro-opacity');
      story.classList.remove('has-peel');
      trigger.refresh();
      if (inScene) (progress > .25 ? story.querySelector('.pocket-still') : stage).scrollIntoView({block:'start'});
    };
  }

  function configure() {
    const allowed = motion.matches && !failed && !data?.saveData &&
      !(navigator.deviceMemory <= 2 || navigator.hardwareConcurrency <= 2);
    if (allowed && !close) close = enable();
    if (!allowed && close) {
      close();
      close = null;
    }
  }
  configure();
  motion.addEventListener('change', configure);
  data?.addEventListener('change', configure);
})();
