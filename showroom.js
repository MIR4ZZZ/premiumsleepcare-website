
const modelFeatures = {
  'premium-bond': 'High-density bonded foam with a knitted cover.',
  'luxury-bond': 'High-density bonded foam with super-soft foam cushioning.',
  'deluxe-memory': 'Memory foam and super-soft foam over a bonded-foam core.',
  'natural-latex': 'Latex cushioning with bonded foam.',
  'bonnel-comfort': 'Bonnell coil springs with cotton felt and foam.',
  'pocket-comfort': 'Pocketed springs with cotton felt and foam.',
};
const form = document.querySelector('#quote-form');
const modelField = document.querySelector('#model-select');
const sizeField = document.querySelector('#size-select');
const depthField = document.querySelector('#depth-select');
const styleField = document.querySelector('#style-select');
let modelImage = document.querySelector('#model-image');
const modelCaption = document.querySelector('#model-caption');
const quoteButton = form.querySelector('.quote-submit');
const quoteStatus = form.querySelector('.form-note');
const products = window.QUOTATION_CATALOG || [];
let shownAsset = modelImage.getAttribute('src');
let pendingRender = 0;
let quoteSelection;
function setOptions(field, values, placeholder) {
  const previous = field.value;
  field.replaceChildren(new Option(placeholder, ''), ...values.map(value => new Option(value, value)));
  field.value = values.includes(previous) ? previous : values.length === 1 ? values[0] : '';
  field.disabled = values.length === 0;
}

async function updateQuote() {
  const request = ++pendingRender;
  for (const button of document.querySelectorAll('.range-switcher button')) {
    const active = button.value === modelField.value;
    button.setAttribute('aria-pressed', String(active));
  }
  const product = products.find(item => item.id === modelField.value);
  const options = product?.options || [];
  setOptions(styleField, [...new Set(options.map(option => option.style))], 'Choose a finish');
  const matchingFinish = options.filter(option => !styleField.value || option.style === styleField.value);
  setOptions(sizeField, [...new Set(matchingFinish.map(option => option.size))], 'Choose a size');
  const matchingSize = matchingFinish.filter(option => option.size === sizeField.value);
  setOptions(depthField, [...new Set(matchingSize.map(option => Number(option.thickness)))]
    .sort((a, b) => a - b).map(String), 'Choose a depth');
  document.querySelector('#model-name').textContent = product.name;
  document.querySelector('#model-feature').textContent = modelFeatures[product.id];
  const variant = matchingSize.find(option =>
    option.style === styleField.value && String(option.thickness) === depthField.value);
  quoteSelection = undefined;
  quoteButton.disabled = true;
  const finish = styleField.value.toLowerCase().replaceAll(' ', '-');
  if (!finish) {
    modelImage.hidden = true;
    modelCaption.textContent = 'Choose a finish to see its detail.';
    quoteStatus.textContent = 'Choose a finish, size and depth.';
    return;
  }
  const asset = `/details/${product.id}-${finish}.webp`;
  const label = `${product.name} ${styleField.value}`;
  if (asset !== shownAsset) {
    modelImage.hidden = true;
    modelCaption.textContent = label;
    quoteStatus.textContent = 'Loading the selected mattress…';
    const next = new Image(1536, 1024);
    next.id = 'model-image';
    next.alt = label;
    next.src = asset;
    try {
      await next.decode();
    } catch {
      if (request === pendingRender) quoteStatus.textContent = 'The selected image could not load. Choose another option or reload.';
      return;
    }
    if (request !== pendingRender) return;
    modelImage.replaceWith(next);
    modelImage = next;
    shownAsset = asset;

  }
  modelImage.hidden = false;
  modelImage.alt = label + ' illustrated finish detail';
  modelCaption.textContent = label + ' · Illustrated finish detail';
  if (!variant) {
    quoteStatus.textContent = 'Choose your size and depth to request a quote.';
    return;
  }
  quoteSelection = { product, variant };
  quoteButton.disabled = false;
  quoteStatus.textContent = 'Opens an editable draft in WhatsApp.';
}

if (products.length) {
  const switcher = document.querySelector('.range-switcher');
  const mobileCatalogue = matchMedia('(max-width: 680px)');
  const pocketLink = document.querySelector('#choose-pocket');
  const backLink = document.querySelector('.catalogue-back');

  function selectProduct(product) {
    const available = product.options;
    const score = option => Number(option.size === sizeField.value) * 4
      + Number(option.style === styleField.value) * 2
      + Number(String(option.thickness) === depthField.value);
    const preferred = available.reduce((best, option) => score(option) > score(best) ? option : best);
    modelField.value = product.id;
    for (const [field, value] of [[styleField, preferred.style], [sizeField, preferred.size], [depthField, String(preferred.thickness)]]) {
      field.replaceChildren(new Option(value, value, true, true));
    }
    updateQuote();
  }

  for (const product of products) {
    modelField.add(new Option(product.name, product.id));
    const button = document.createElement('button');
    button.type = 'button';
    button.value = product.id;
    const thumbnail = new Image(480, 360);
    thumbnail.alt = '';
    thumbnail.loading = 'lazy';
    thumbnail.src = `/details/${product.id}-thumb.webp`;
    button.append(thumbnail, product.name);
    button.addEventListener('click', () => {
      selectProduct(product);
      if (mobileCatalogue.matches) location.hash = 'model-detail';
    });
    switcher.append(button);
  }
  switcher.hidden = false;
  function setPocketDestination() {
    pocketLink.hash = mobileCatalogue.matches ? 'model-detail' : 'models';
  }
  setPocketDestination();
  mobileCatalogue.addEventListener('change', setPocketDestination);
  pocketLink.addEventListener('click', () => selectProduct(products.find(product => product.id === 'pocket-comfort')));
  window.addEventListener('hashchange', event => {
    if (!mobileCatalogue.matches) return;
    if (location.hash === '#model-detail') backLink.focus({ preventScroll: true });
    const priorHash = new URL(event.oldURL).hash;
    if (location.hash === '#models' && (priorHash === '#model-detail' || priorHash === '#quote-form')) {
      const selected = switcher.querySelector('[aria-pressed="true"]');
      selected.focus({ preventScroll: true });
      selected.scrollIntoView({ block: 'nearest' });
    }
  });
  modelField.closest('label').hidden = true;
  modelField.value = 'pocket-comfort';
  styleField.add(new Option('Euro Top', 'Euro Top'));
  sizeField.add(new Option('78×60', '78×60'));
  depthField.add(new Option('8', '8'));
  styleField.value = 'Euro Top';
  sizeField.value = '78×60';
  depthField.value = '8';
  updateQuote();
  for (const element of form.querySelectorAll('.quote-fields, .quote-submit, .form-note')) element.hidden = false;
  form.querySelector('.quote-fallback').hidden = true;
  for (const field of [modelField, sizeField, depthField, styleField]) field.addEventListener('change', updateQuote);
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!quoteSelection) return;
    const { product, variant } = quoteSelection;
    const query = `Hello Sleepcare, I’d like a quote for ${product.name} (${variant.style}), ${variant.size} inches, ${variant.thickness} inches deep. Please confirm availability.`;
    window.open(`https://wa.me/919207064444?text=${encodeURIComponent(query)}`, '_blank', 'noopener');
  });
}
