const scenarios = {
  normal: {
    status: 'В норме', latency: '184', errors: '0,2', traffic: '326',
    points: '0,100 32,97 64,101 96,96 128,99 160,95 192,98 224,99 256,94 288,98 320,96 352,99 384,95 416,99 448,97 480,98',
    chart: 'Задержка остаётся около 180 миллисекунд',
    diagnosis: 'Задержка и доля ошибок в пределах порога.',
  },
  incident: {
    status: 'Сбой', latency: '1 420', errors: '8,6', traffic: '311',
    points: '0,100 32,97 64,101 96,96 128,99 160,95 192,98 224,99 256,89 288,63 320,46 352,31 384,23 416,14 448,29 480,21',
    chart: 'После 12:30 задержка растёт примерно до 1 400 миллисекунд',
    diagnosis: 'Задержка выросла после 12:30. Сначала проверьте запросы к базе данных.',
  },
};

const demo = document.querySelector('#demo');
const stateSwitch = demo.querySelector('.switch');
const status = document.querySelector('#status');
const chart = document.querySelector('#chart');
const line = document.querySelector('#line');
const area = document.querySelector('#area');
const diagnosis = document.querySelector('#diagnosis');
const metrics = ['latency', 'errors', 'traffic'].map((name) => [name, document.getElementById(name)]);

function showScenario(value) {
  const scenario = scenarios[value];
  demo.classList.toggle('incident', value === 'incident');
  status.lastChild.textContent = ' ' + scenario.status;
  for (const [name, element] of metrics) {
    element.firstChild.textContent = scenario[name] + (name === 'errors' ? '' : ' ');
  }
  line.setAttribute('points', scenario.points);
  area.setAttribute('d', 'M' + scenario.points + ' V116 H0 Z');
  chart.setAttribute('aria-label', scenario.chart);
  diagnosis.textContent = scenario.diagnosis;
}

stateSwitch.addEventListener('change', () => {
  showScenario(stateSwitch.querySelector(':checked').value);
});
showScenario(stateSwitch.querySelector(':checked').value);
stateSwitch.hidden = false;
