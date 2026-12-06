const rates = {
  refresh: { min: 5500, max: 8500 },
  full: { min: 10500, max: 16500 },
  new: { min: 8500, max: 13500 },
};

const form = document.querySelector('#estimate-form');
const workKind = document.querySelector('#work-kind');
const areaInput = document.querySelector('#area');
const error = document.querySelector('#area-error');
const price = document.querySelector('#estimate-price');
const detail = document.querySelector('#estimate-detail');
const numberFormat = new Intl.NumberFormat('ru-RU');

form.querySelector('button').disabled = false;

function clearError() {
  areaInput.removeAttribute('aria-invalid');
  error.textContent = '';
  error.hidden = true;
}

function clearPrice() {
  if (detail.hidden) return;
  price.textContent = 'Параметры изменились';
  detail.textContent = '';
  detail.hidden = true;
}

areaInput.addEventListener('input', () => {
  clearError();
  clearPrice();
});

workKind.addEventListener('change', clearPrice);

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const areaText = areaInput.value.trim();
  const area = Number(areaText.replace(',', '.'));

  if (!/^\d+(?:[.,]\d{1,2})?$/.test(areaText) || area < 1 || area > 500) {
    clearPrice();
    error.textContent = 'Введите число от 1 до 500, до двух знаков после запятой.';
    error.hidden = false;
    areaInput.setAttribute('aria-invalid', 'true');
    areaInput.focus();
    return;
  }

  clearError();
  const { min, max } = rates[workKind.value];
  const low = numberFormat.format(Math.round(area * min));
  const high = numberFormat.format(Math.round(area * max));
  price.textContent = `${low} – ${high} ₽`;
  detail.textContent = `${numberFormat.format(area)} м² · ${numberFormat.format(min)}–${numberFormat.format(max)} ₽ за м²`;
  detail.hidden = false;
});
