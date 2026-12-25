'use strict';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const select = selector => document.querySelector(selector);

function webURL(value) {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) ? url.href : '';
  } catch { return ''; }
}

function addText(parent, tag, value, className = '') {
  const element = document.createElement(tag);
  element.textContent = value;
  element.className = className;
  parent.append(element);
  return element;
}

function render(data) {
  const name = data.first + ' ' + data.last;
  document.title = name + ' — ' + data.role;
  select('meta[name="description"]').content = name + ' · ' + data.role + ' · ' + data.bio;
  select('.portrait').alt = name;
  select('.bio').textContent = data.bio;
  document.querySelectorAll('[data-name]').forEach(el => { el.textContent = name; });
  document.querySelectorAll('[data-initials]').forEach(el => {
    el.textContent = name.split(/\s+/).map(word => word[0]).join('').toUpperCase();
  });
  for (const key of ['first','last']) select('#' + key).textContent = data[key].toUpperCase();
  select('#email').textContent = data.email;
  const role = select('.role');
  role.replaceChildren();
  const lines = data.role.includes('&') ? data.role.split(/\s+(?=&)/) : data.role.split(/\s+(?=Developer$)/i);
  lines.forEach((part, index) => {
    if (index) role.append(' ');
    addText(role, 'span', part, 'reveal name');
  });
  document.querySelectorAll('[data-url]').forEach(link => {
    const field = link.dataset.url;
    const href = field === 'email' ? 'mailto:' + data.email : webURL(data[field]);
    if (href) link.href = href;
    else link.hidden = true;
  });
  for (const group of ['core', 'ai', 'supporting']) {
    for (const item of data[group]) addText(select('#' + group), 'li', item);
  }
  for (const project of data.projects) {
    const card = addText(select('#project-list'), 'article', '', 'card project');
    addText(card, 'h3', project.title);
    if (project.description) addText(card, 'p', project.description);
    if (project.tags.length) {
      const tags = addText(card, 'ul', '', 'tags');
      for (const tag of project.tags) addText(tags, 'li', tag);
    }
    const links = addText(card, 'div', '', 'project-links');
    for (const [key, label] of [['demo', 'Live demo'], ['repo', 'Source code']]) {
      const url = webURL(project[key]);
      if (url) addText(links, 'a', label).href = url;
    }
    if (!links.children.length) links.remove();
  }
}

let revealTimer;
function setupReplay() {
  const button = select('#replay');
  const sync = () => { button.hidden = reduced.matches; };
  sync();
  reduced.addEventListener('change', sync);
  button.addEventListener('click', () => {
    if (reduced.matches) return;
    for (const animation of select('.hero').getAnimations({subtree:true})) {
      if (animation.animationName !== 'turn') animation.currentTime = 0;
    }
    revealBio();
  });
}

// Measure the browser's actual line breaks after the local fonts load.
// Restore the plain paragraph after the reveal so it reflows on resize.
function revealBio() {
  const bio = document.querySelector('.bio');
  clearTimeout(revealTimer);
  const original = window.portfolio.bio;
  bio.textContent = original;
  const range = document.createRange();
  const lines = [];
  let top = -1;
  for (const word of original.matchAll(/\S+/g)) {
    range.setStart(bio.firstChild, word.index);
    range.setEnd(bio.firstChild, word.index + word[0].length);
    const y = range.getBoundingClientRect().top;
    if (y !== top) lines.push([]);
    lines.at(-1).push(word[0]);
    top = y;
  }
  bio.replaceChildren();
  lines.forEach((words, i) => {
    const line = document.createElement('span');
    line.textContent = words.join(' ');
    line.className = 'reveal';
    line.style.setProperty('--delay', (420 + 55 * i) + 'ms');
    if (i) bio.append(' ');
    bio.append(line);
  });
  revealTimer = setTimeout(() => { bio.textContent = original; }, 950 + 55 * lines.length);
}

function revealSkills() {
  if (!('IntersectionObserver' in window) || reduced.matches) return;
  const observer = new IntersectionObserver(entries => {
    let stagger = 0;
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const card = entry.target;
      card.style.setProperty('--delay', (stagger++ * 85) + 'ms');
      card.classList.replace('waiting', 'enter');
      observer.unobserve(card);
    }
  }, { threshold: 0.06 });
  document.querySelectorAll('.card').forEach(card => {
    card.classList.add('waiting');
    observer.observe(card);
  });
  reduced.addEventListener('change', () => {
    observer.disconnect();
    document.querySelectorAll('.card').forEach(card => card.classList.remove('waiting', 'enter'));
  }, { once: true });
}

function startBackground() {
  const canvas = document.querySelector('#particles');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dots = [];
  const ripples = [];
  const tau = 2 * Math.PI;
  const pointer = { x: 0, y: 0, active: false };
  let width = 0, height = 0, reach = 0;
  let frame, lastTime, boost = 0, lastScroll = scrollY, offset = 0;

  function createDot() {
    const angle = Math.random() * tau;
    const speed = 10 + 12 * Math.random();
    const depth = Math.random();
    return {
      x: Math.random() * width, y: Math.random() * height,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      pushX: 0, pushY: 0, depth,
      radius: .7 + 1.35 * depth,
      alpha: .22 + .55 * Math.random()
    };
  }

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const oldWidth = width, oldHeight = height;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    reach = width < 650 ? 120 : 162;
    const count = Math.min(160, Math.ceil(width * height / (width < 650 ? 8500 : 12100)));
    for (const dot of dots) {
      dot.x *= width / oldWidth;
      dot.y *= height / oldHeight;
    }
    if (dots.length > count) dots.length = count;
    while (dots.length < count) dots.push(createDot());
    draw();
  }

  function connect(a, b, distance, opacity) {
    const dx = a.x - b.x, dy = a.y - b.y;
    const squared = dx * dx + dy * dy;
    if (squared >= distance * distance) return;
    ctx.globalAlpha = opacity * (1 - Math.sqrt(squared) / distance);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    ctx.strokeStyle = ctx.fillStyle = '#fff';
    ctx.lineWidth = .8;
    for (let i = 0; i < dots.length; i++) {
      const dot = dots[i];
      for (let j = i + 1; j < dots.length; j++) connect(dot, dots[j], reach, .3);
      if (pointer.active) connect(dot, pointer, 175, .49);
      ctx.globalAlpha = dot.alpha;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, dot.radius, 0, tau);
      ctx.fill();
    }
    for (const wave of ripples) {
      ctx.globalAlpha = .47 * (1 - wave.age) ** 2;
      ctx.beginPath();
      ctx.arc(wave.x, wave.y, 230 * (1 - (1 - wave.age) ** 2), 0, tau);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function repel(dot, source, range, strength) {
    const dx = dot.x - source.x, dy = dot.y - source.y;
    const distance = Math.hypot(dx, dy);
    if (!distance || distance >= range) return;
    const impulse = strength * (1 - distance / range) / distance;
    dot.pushX += dx * impulse;
    dot.pushY += dy * impulse;
  }

  function tick(now) {
    const dt = Math.min(.05, (now - lastTime) / 1000);
    lastTime = now;
    const drag = Math.exp(-4.3 * dt);
    const shift = offset * (1 - Math.exp(-10 * dt));
    offset -= shift;
    for (const dot of dots) {
      if (pointer.active) repel(dot, pointer, 98, 310 * dt);
      dot.x += (dot.vx * (1 + boost) + dot.pushX) * dt;
      dot.y += (dot.vy * (1 + boost) + dot.pushY) * dt - shift * (.06 + .16 * dot.depth);
      dot.pushX *= drag;
      dot.pushY *= drag;
      if (dot.x < -5) dot.x += width + 10;
      if (dot.x > width + 5) dot.x -= width + 10;
      if (dot.y < -5) dot.y += height + 10;
      if (dot.y > height + 5) dot.y -= height + 10;
    }
    boost *= Math.exp(-3.6 * dt);
    for (const wave of ripples) wave.age += dt / .78;
    while (ripples.length && ripples[0].age >= 1) ripples.shift();
    draw();
    frame = requestAnimationFrame(tick);
  }

  function syncMotion() {
    cancelAnimationFrame(frame);
    pointer.active = false;
    ripples.length = 0;
    boost = offset = 0;
    lastScroll = scrollY;
    draw();
    if (!reduced.matches && !document.hidden) {
      lastTime = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  window.addEventListener('pointermove', e => {
    if (reduced.matches || e.pointerType === 'touch') return;
    pointer.active = true;
    pointer.x = e.clientX;
    pointer.y = e.clientY;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { pointer.active = false; });
  window.addEventListener('blur', () => { pointer.active = false; });
  window.addEventListener('click', e => {
    if (reduced.matches || !e.detail) return;
    const wave = { x: e.clientX, y: e.clientY, age: 0 };
    ripples.push(wave);
    if (ripples.length > 8) ripples.shift();
    for (const dot of dots) repel(dot, wave, 220, 340);
  });
  window.addEventListener('scroll', () => {
    const delta = scrollY - lastScroll;
    lastScroll = scrollY;
    if (reduced.matches) return;
    offset += delta;
    boost = Math.min(4, boost + Math.abs(delta) * .025);
  }, { passive: true });
  window.addEventListener('keydown', e => {
    if (reduced.matches || e.ctrlKey || e.altKey || e.metaKey || e.key.length !== 1) return;
    boost = Math.min(4, boost + 1.8);
    for (const dot of dots) {
      dot.pushX += (Math.random() - .5) * 32;
      dot.pushY += (Math.random() - .5) * 32;
    }
  });
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', syncMotion);
  reduced.addEventListener('change', syncMotion);
  resize();
  syncMotion();
}

render(window.portfolio);
setupReplay();
revealSkills();
if (!reduced.matches) {
  document.fonts.ready.then(() => { if (!reduced.matches) revealBio(); });
}
startBackground();
