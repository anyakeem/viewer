const endpoint = document.querySelector('form').action;
const form = document.querySelector('form');
const statusText = form.querySelector('[role=status]');
const submit = form.querySelector('button');
const success = document.querySelector('.success');

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (submit.disabled) return;
  submit.disabled = true;
  const email = form.elements.email.value.trim();
  form.elements.email.readOnly = true;
  statusText.textContent = 'Отправляем заявку…';
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {Accept: 'application/json', 'Content-Type': 'application/json'},
      body: JSON.stringify({email}),
      signal: AbortSignal.timeout(20000)
    });
    if (response.status === 400) {
      statusText.textContent = 'Проверь адрес электронной почты.';
      form.elements.email.focus();
    } else if (response.status === 429) {
      statusText.textContent = 'Слишком много попыток. Попробуй через минуту.';
    } else if (response.ok && (await response.json()).ok === true) {
      if (typeof window.ym === 'function') window.ym(115149117, 'reachGoal', 'viewer_signup_success');
      statusText.textContent = '';
      success.querySelector('strong').textContent = email;
      form.previousElementSibling.hidden = true;
      form.hidden = true;
      success.hidden = false;
      success.querySelector('h2').focus({preventScroll:true});
      success.scrollIntoView({block:'nearest'});
      form.reset();
    } else {
      throw new Error('registration failed');
    }
  } catch {
    statusText.textContent = 'Не удалось подтвердить заявку. Попробуй ещё раз позже.';
  } finally {
    form.querySelector(".fallback").hidden = !statusText.textContent || form.hidden;
    form.elements.email.readOnly = false;
    submit.disabled = false;
  }
});

/* Align the gap to the content inside each section, including project captions. */
{
  const main = document.querySelector('main');
  const sections = [...main.querySelectorAll(':scope > section'), main.nextElementSibling];
  const contentSelectors = [
    ['h1', '.invite'],
    ['h2', '.mission, .arc img, .arc .pixels i'],
    ['.project-feed-badge', '.project-feed-copy > p, .project-feed-card img, .project-feed-card figcaption'],
    ['h2', '.cards article p'],
    ['h2', 'ol, .art .eye i'],
    ['h2', '.answers'],
    [null, null],
    [null, null],
  ];
  const content = sections.map((section, index) => {
    const [start, end] = contentSelectors[index];
    return {
      section,
      start: start ? section.querySelector(start) : section,
      end: end ? [...section.querySelectorAll(end)] : [section],
    };
  });

  const compactLayout = window.matchMedia("(max-width: 1023px), (max-width: 1180px) and (pointer: coarse)");

  function alignSectionGaps() {
    const bounds = content.map(({section, start, end}) => {
      const box = section.getBoundingClientRect();
      const lastBottom = Math.max(...end.filter(element => element.getClientRects().length)
        .map(element => element.getBoundingClientRect().bottom));
      return {
        topInset: start.getBoundingClientRect().top - box.top,
        bottomInset: box.bottom - (Number.isFinite(lastBottom) ? lastBottom : box.bottom),
      };
    });

    const defaultGap = parseFloat(getComputedStyle(main).rowGap);
    for (let index = 1; index < content.length; index += 1) {
      const section = content[index].section;
      const gap = compactLayout.matches ? defaultGap : Number(section.dataset.contentGap ?? defaultGap);
      const inset = bounds[index - 1].bottomInset + bounds[index].topInset;
      section.style.setProperty('--content-gap-adjustment', `${gap - defaultGap - inset}px`);
    }
  }

  let pendingFrame = 0;
  function scheduleGapAlignment() {
    if (pendingFrame) return;
    pendingFrame = requestAnimationFrame(() => {
      pendingFrame = 0;
      alignSectionGaps();
    });
  }

  alignSectionGaps();
  const observer = new ResizeObserver(scheduleGapAlignment);
  for (const {section, start, end} of content) {
    for (const element of new Set([section, start, ...end])) observer.observe(element);
  }
  window.addEventListener('resize', scheduleGapAlignment);
  document.fonts.ready.then(scheduleGapAlignment);
}
