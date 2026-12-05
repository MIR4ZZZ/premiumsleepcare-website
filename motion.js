(() => {
  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const constrained = navigator.connection?.saveData ||
    navigator.deviceMemory <= 2 || navigator.hardwareConcurrency <= 2;
  function inView(element) {
    const { top, bottom } = element.getBoundingClientRect();
    return top < innerHeight && bottom > 0;
  }

  const form = document.querySelector('#quote-form');
  const footer = document.querySelector('.footer');
  const study = document.querySelector('.construction');
  const smallScreen = matchMedia('(max-width: 540px)');
  let dockFrame = 0;

  function updateQuoteDock() {
    dockFrame = 0;
    const showingStudy = document.documentElement.classList.contains('showroom-motion') && inView(study);
    document.body.classList.toggle('has-mobile-quote',
      smallScreen.matches && scrollY > innerHeight * .55 && !showingStudy && !inView(form) && !inView(footer));
  }
  function scheduleDock() {
    if (smallScreen.matches && !dockFrame) dockFrame = requestAnimationFrame(updateQuoteDock);
  }
  addEventListener('scroll', scheduleDock, { passive: true });
  addEventListener('resize', updateQuoteDock);
  smallScreen.addEventListener('change', updateQuoteDock);
  document.querySelector('.mobile-quote').addEventListener('click', () => {
    document.querySelector('#style-select').focus({ preventScroll: true });
  });
  updateQuoteDock();

  // Keep the content readable in plain HTML and compact on touch layouts.
  const compact = matchMedia('(max-width: 900px)');
  function arrangeMaterials() {
    const useDisclosures = compact.matches && !document.documentElement.classList.contains('showroom-motion');
    document.querySelectorAll('.study-note:not(:first-child)').forEach(note => {
      const disclosure = note.querySelector('details');
      if (useDisclosures && !disclosure) {
        const details = document.createElement('details');
        const summary = document.createElement('summary');
        const title = note.querySelector('h3');
        summary.append(title);
        details.append(summary, note.querySelector('p:last-of-type'), note.querySelector('img'));
        note.append(details);
      } else if (!useDisclosures && disclosure) {
        disclosure.replaceWith(disclosure.querySelector('h3'), disclosure.querySelector('p'), disclosure.querySelector('img'));
      }
    });
  }
  compact.addEventListener('change', arrangeMaterials);

  if (gsap && ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    media.add('(min-width: 901px) and (min-height: 540px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)', () => {
      if (constrained) return;
      gsap.to('.room-image picture', {
        scale: 1.16, transformOrigin: '76% 76%', ease: 'none',
        scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
      });
    });
    media.add('(prefers-reduced-motion: no-preference)', () => {
      document.documentElement.classList.add('showroom-motion');
      arrangeMaterials();
      updateQuoteDock();
      const plates = gsap.utils.toArray('.study-plates img');
      const notes = gsap.utils.toArray('.study-note');
      const links = gsap.utils.toArray('.study-stage a[href^="#study-"]');
      function mark(index) {
        links.forEach((link, i) => {
          if (i === index) link.setAttribute('aria-current', 'location');
          else link.removeAttribute('aria-current');
        });
      }
      mark(0);
      notes.slice(1).forEach((note, i) => {
        gsap.fromTo(plates[i + 1], { clipPath: 'inset(100% 0 0 0)' }, {
          clipPath: 'inset(0% 0 0 0)', ease: 'none',
          scrollTrigger: { trigger: note, start: 'top 68%', end: 'top 43%', scrub: true,
            onUpdate: self => { if (self.isActive) mark(self.progress >= .5 ? i + 1 : i); },
            onLeave: () => mark(i + 1), onLeaveBack: () => mark(i) },
        });
      });
      return () => {
        document.documentElement.classList.remove('showroom-motion');
        links.forEach(link => link.removeAttribute('aria-current'));
        arrangeMaterials();
        updateQuoteDock();
      };
    });
    document.fonts.ready.then(() => ScrollTrigger.refresh());
  }
  arrangeMaterials();
  const scene = footer.querySelector('.footer-scene');
  const canvas = scene.querySelector('canvas');
  const fabric = scene.querySelector('img');
  if (!window.IntersectionObserver || !window.ResizeObserver) return;

  let gl, program, vertices, texture, textureSource;
  let width, height, cols, rows, indices, mesh, offset, velocity;
  let frame = 0, then = 0, visible = false, previous = null;
  let bounds;

  function reset() {
    cancelAnimationFrame(frame);
    frame = then = 0;
    previous = null;
    offset?.fill(0);
    velocity?.fill(0);
    scene.classList.remove('is-live');
  }

  function shader(type, source) {
    const part = gl.createShader(type);
    gl.shaderSource(part, source);
    gl.compileShader(part);
    gl.attachShader(program, part);
    gl.deleteShader(part);
  }

  function init() {
    gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false });
    if (!gl) return false;
    program = gl.createProgram();
    shader(gl.VERTEX_SHADER, `
      attribute vec2 rest, shift;
      attribute float light;
      uniform vec2 viewport, crop;
      varying vec2 uv;
      varying float shade;
      void main() {
        uv = (rest - .5) * crop + .5;
        shade = light;
        vec2 p = rest + shift / viewport;
        gl_Position = vec4(2. * p.x - 1., 1. - 2. * p.y, 0., 1.);
      }`);
    shader(gl.FRAGMENT_SHADER, `
      precision mediump float;
      uniform sampler2D fabric;
      varying vec2 uv;
      varying float shade;
      void main() {
        vec3 yarn = texture2D(fabric, uv).rgb;
        gl_FragColor = vec4(yarn * (1. + shade), 1.);
      }`);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      program = null;
      return false;
    }
    gl.useProgram(program);
    vertices = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
    for (const [name, count, start] of [['rest', 2, 0], ['shift', 2, 8], ['light', 1, 16]]) {
      const location = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, count, gl.FLOAT, false, 20, start);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return true;
  }

  function resize() {
    reset();
    bounds = null;
    width = scene.clientWidth;
    height = scene.clientHeight;
    const dpr = Math.min(1.5, devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    cols = Math.min(96, Math.ceil(width / 26)) + 1;
    rows = Math.min(80, Math.ceil(height / 26)) + 1;
    mesh = new Float32Array(cols * rows * 5);
    offset = new Float32Array(cols * rows * 3);
    velocity = new Float32Array(offset.length);
    const triangles = [];
    for (let i = 0; i < cols * rows; i++) {
      const col = i % cols, row = Math.floor(i / cols);
      mesh[i*5] = col / (cols-1);
      mesh[i*5+1] = row / (rows-1);
      if (col && row) triangles.push(i-cols-1, i-cols, i, i-cols-1, i, i-1);
    }
    indices = new Uint16Array(triangles);
    textureSource = null;
  }

  function prepare() {
    if (!gl && !init()) return false;
    if (!program || gl.isContextLost()) return false;
    if (textureSource !== fabric.currentSrc) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, fabric);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.byteLength, gl.DYNAMIC_DRAW);
      const scale = Math.max(width / fabric.naturalWidth, height / fabric.naturalHeight);
      gl.uniform2f(gl.getUniformLocation(program, 'crop'), width/(scale*fabric.naturalWidth), height/(scale*fabric.naturalHeight));
      gl.uniform2f(gl.getUniformLocation(program, 'viewport'), width, height);
      textureSource = fabric.currentSrc;
    }
    return true;
  }

  // Tension passes between adjacent patches of cloth. Keep the perimeter stitched down.
  function advance(dt) {
    let energy = 0;
    for (let row = 1; row < rows-1; row++) {
      for (let col = 1; col < cols-1; col++) {
        const base = (row*cols+col)*3;
        for (let axis = 0; axis < 3; axis++) {
          const i = base+axis, displacement = offset[i];
          const tension = offset[i-3]+offset[i+3]+offset[i-cols*3]+offset[i+cols*3]-4*displacement;
          velocity[i] += dt * (300*tension - 59*displacement - 8.8*velocity[i]);
          energy = Math.max(energy, Math.abs(velocity[i]), 8*Math.abs(displacement));
        }
      }
    }
    for (let i = 0; i < offset.length; i++) offset[i] += velocity[i]*dt;
    return energy;
  }

  function paint(now) {
    frame = 0;
    const dt = then ? Math.min(.041, Math.max(.001,(now-then)/1000)) : 1/60;
    then = now;
    const steps = Math.ceil(dt*120);
    let energy = 0;
    for (let n = 0; n < steps; n++) energy = advance(dt/steps);
    if (energy < .42) return reset();
    for (let row = 1; row < rows-1; row++) {
      for (let col = 1; col < cols-1; col++) {
        const i = row*cols+col, k = 3*i, v = 5*i, lift = offset[k+2];
        mesh[v+2] = offset[k] + lift*.18;
        mesh[v+3] = offset[k+1] - lift*.65;
        const slopeX = (offset[k+5]-offset[k-1])*(cols-1)/(2*width);
        const slopeY = (offset[k+3*cols+2]-offset[k-3*cols+2])*(rows-1)/(2*height);
        mesh[v+4] = Math.max(-.34, Math.min(.38, .85*slopeX + .65*slopeY));
      }
    }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh);
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
    scene.classList.add('is-live');
    frame = requestAnimationFrame(paint);
  }

  function stroke(event) {
    if (!visible || document.hidden || motion.matches || !event.isPrimary || !mesh ||
        !fabric.complete || !fabric.naturalWidth || !prepare()) return;
    bounds ??= scene.getBoundingClientRect();
    const x = event.clientX-bounds.left, y = event.clientY-bounds.top;
    const dx = previous ? x-previous.x : 0, dy = previous ? y-previous.y : 0;
    const distance = Math.hypot(dx,dy);
    const press = event.type === 'pointerdown';
    if (previous && distance < .5 && !press) return;
    const directionX = distance ? dx/distance : .87, directionY = distance ? dy/distance : -.49;
    const reach = Math.min(345, Math.max(160, width*.27));
    const pull = Math.min(distance, 70) * (event.buttons ? 5.4 : 2.9);
    const fold = pull*.9 + (press ? 205 : previous ? 0 : 64);
    // Elongate the lifted crease across the stroke and gather the cloth ahead of the hand.
    for (let row=1; row<rows-1; row++) {
      for (let col=1; col<cols-1; col++) {
        const i = row*cols+col;
        const rx = mesh[5*i]*width-x, ry = mesh[5*i+1]*height-y;
        const along = (rx*directionX+ry*directionY)/reach;
        const across = (-rx*directionY+ry*directionX)/reach;
        const alongGrain = along + .23*across + .16*across*across;
        const weight = Math.exp(-3.5*alongGrain*alongGrain - 1.4*across*across);
        const k = 3*i;
        velocity[k] += directionX*pull*weight;
        velocity[k+1] += directionY*pull*weight;
        velocity[k+2] += fold*weight*Math.sin(5.8*alongGrain-.65);
      }
    }
    previous = {x,y};
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function release() { previous = null; }
  footer.addEventListener('pointermove', stroke, { passive: true });
  footer.addEventListener('pointerdown', stroke, { passive: true });
  for (const type of ['pointerleave','pointerup','pointercancel']) footer.addEventListener(type, release);
  addEventListener('scroll', () => { bounds = null; release(); }, { passive: true });
  fabric.addEventListener('load', () => { textureSource = null; reset(); });
  canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); reset(); });
  canvas.addEventListener('webglcontextrestored', () => { gl = program = textureSource = null; });
  new ResizeObserver(resize).observe(scene);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; reset(); }).observe(footer);
  document.addEventListener('visibilitychange', reset);
  motion.addEventListener('change', reset);
})();
