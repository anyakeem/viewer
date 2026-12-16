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
