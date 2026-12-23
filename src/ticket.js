import './.ticket.css';

const $ = (s, root = document) => root.querySelector(s);
const form = $('.settingBox');
const resultBox = $('.resultBox');
const PICK = 5;
const PRIZES = [
  { key: 'prize3', name: '三獎', hits: 5 },
  { key: 'prize4', name: '四獎', hits: 4 },
  { key: 'prize5', name: '五獎', hits: 3 },
];

const store = {
  get: (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } },
  set: (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* 存不了就只是重開頁面不會保留 */ } },
};

const randomInt = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
const shuffle = (list) => {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const range = (n) => Array.from({ length: n }, (_, i) => i + 1);
const combos = (list, k) => {
  if (k === 0) return [[]];
  const out = [];
  list.forEach((item, i) => combos(list.slice(i + 1), k - 1).forEach((rest) => out.push([item, ...rest])));
  return out;
};
const hitsOf = (ticket, draw) => ticket.filter((n) => draw.includes(n)).length;
const prizeOf = (hits) => PRIZES.find((p) => p.hits === hits)?.name || '';
const keyOf = (ticket) => ticket.join(',');
const pad = (n) => String(n).padStart(3, '0');

const choose = (n, k) => {
  let r = 1;
  for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1);
  return Math.round(r);
};
// 中 k 個的票最多有幾種不同號碼
const limitOf = (n, hits) => choose(PICK, hits) * choose(n - PICK, PICK - hits);

const readForm = () => {
  const data = new FormData(form);
  const int = (name) => Number(data.get(name));
  return {
    maxNumber: int('maxNumber'),
    total: int('total'),
    counts: Object.fromEntries(PRIZES.map((p) => [p.key, int(p.key)])),
    fixed: String(data.get('fixed')).split(/[^0-9]+/).filter(Boolean).map(Number),
  };
};

const validate = ({ maxNumber, total, counts, fixed }) => {
  const isCount = (v) => Number.isInteger(v) && v >= 0;
  if (!Number.isInteger(maxNumber) || maxNumber < 10 || maxNumber > 49) return '號碼範圍要在 10 到 49 之間';
  if (!Number.isInteger(total) || total < 1 || total > 999) return '總張數要在 1 到 999 之間';
  for (const p of PRIZES) {
    if (!isCount(counts[p.key])) return `${p.name}人數要填 0 以上的整數`;
    if (p.hits < PICK && counts[p.key] > limitOf(maxNumber, p.hits)) return `${p.name}最多 ${limitOf(maxNumber, p.hits)} 位，號碼才不會重複`;
  }
  const winners = PRIZES.reduce((sum, p) => sum + counts[p.key], 0);
  if (winners > total) return `中獎人數加起來 ${winners} 位，比總張數 ${total} 張還多`;
  if (fixed.length) {
    if (fixed.length !== PICK) return `開獎號碼要剛好 ${PICK} 個`;
    if (new Set(fixed).size !== PICK) return '開獎號碼不能重複';
    if (fixed.some((n) => n < 1 || n > maxNumber)) return `開獎號碼要在 1 到 ${maxNumber} 之間`;
  }
  return '';
};

const generate = ({ maxNumber, total, counts, fixed }) => {
  const order = fixed.length ? fixed : shuffle(range(maxNumber)).slice(0, PICK);
  const draw = order.slice().sort((a, b) => a - b);
  const others = range(maxNumber).filter((n) => !draw.includes(n));
  const used = new Set();
  const tickets = [];

  PRIZES.forEach((p) => {
    if (p.hits === PICK) {
      for (let i = 0; i < counts[p.key]; i++) tickets.push(draw.slice());
      used.add(keyOf(draw));
      return;
    }
    const pool = [];
    combos(draw, p.hits).forEach((hit) => combos(others, PICK - p.hits).forEach((miss) => pool.push([...hit, ...miss])));
    shuffle(pool).slice(0, counts[p.key]).forEach((t) => {
      const ticket = t.sort((a, b) => a - b);
      used.add(keyOf(ticket));
      tickets.push(ticket);
    });
  });

  const losers = total - tickets.length;
  for (let i = 0; i < losers; i++) {
    let ticket;
    do {
      ticket = shuffle(range(maxNumber)).slice(0, PICK).sort((a, b) => a - b);
    } while (hitsOf(ticket, draw) >= 3 || used.has(keyOf(ticket)));
    used.add(keyOf(ticket));
    tickets.push(ticket);
  }

  return {
    maxNumber,
    order,
    counts,
    tickets: shuffle(tickets).map((numbers, i) => ({ serial: pad(i + 1), numbers })),
  };
};

// 不沿用產生時的資料，從票面號碼重新對一次
const verify = ({ maxNumber, order, counts, tickets }) => {
  const tally = { 三獎: 0, 四獎: 0, 五獎: 0 };
  const seen = new Map();
  let isValid = true;
  tickets.forEach(({ numbers }) => {
    if (new Set(numbers).size !== PICK || numbers.some((n) => n < 1 || n > maxNumber)) isValid = false;
    const prize = prizeOf(hitsOf(numbers, order));
    if (prize) tally[prize]++;
    const key = keyOf(numbers);
    seen.set(key, (seen.get(key) || 0) + 1);
  });
  const repeats = [...seen.entries()].filter(([key, n]) => n > 1 && key !== keyOf(order.slice().sort((a, b) => a - b)));
  return {
    rows: PRIZES.map((p) => ({ name: p.name, want: counts[p.key], got: tally[p.name] })),
    repeats: repeats.length,
    isValid,
  };
};

const ball = (n) => Object.assign(document.createElement('li'), { className: 'ballItem', textContent: n });

const render = (result) => {
  const check = verify(result);
  resultBox.hidden = false;
  $('.drawList').replaceChildren(...result.order.map(ball));

  const cell = (text, className = '') => Object.assign(document.createElement('td'), { textContent: text, className });
  const rows = check.rows.map((r) => {
    const tr = document.createElement('tr');
    tr.append(cell(r.name), cell(`${r.want} 位`), cell(`${r.got} 張`), cell(r.want === r.got ? '✓ 正確' : '✗ 不符', r.want === r.got ? 'isOk' : 'isBad'));
    return tr;
  });
  const extra = (name, isOk, text) => {
    const tr = document.createElement('tr');
    tr.append(cell(name), cell('—'), cell(text), cell(isOk ? '✓ 正確' : '✗ 有問題', isOk ? 'isOk' : 'isBad'));
    return tr;
  };
  rows.push(
    extra('總張數', result.tickets.length === Number(result.total ?? result.tickets.length), `${result.tickets.length} 張`),
    extra('號碼重複', check.repeats === 0, check.repeats ? `${check.repeats} 組重複` : '沒有重複（三獎本來就同號）'),
    extra('票面號碼', check.isValid, check.isValid ? '每張 5 個不同號碼' : '有票號碼不正確'),
  );
  $('.checkTable tbody').replaceChildren(...rows);

  const isWinOnly = $('.winOnly input').checked;
  $('.ticketTable tbody').replaceChildren(...result.tickets
    .map((t) => ({ ...t, hits: hitsOf(t.numbers, result.order) }))
    .filter((t) => !isWinOnly || prizeOf(t.hits))
    .map((t) => {
      const tr = document.createElement('tr');
      const prize = prizeOf(t.hits);
      if (prize) tr.className = 'isWin';
      tr.append(cell(t.serial), cell(t.numbers.join('、')), cell(`${t.hits} 個`), cell(prize || '—'));
      return tr;
    }));

  $('.printList').replaceChildren(...result.tickets.map((t) => {
    const li = document.createElement('li');
    li.className = 'printItem';
    const head = Object.assign(document.createElement('p'), { className: 'printTitle', textContent: '尾牙大樂透' });
    const serial = Object.assign(document.createElement('p'), { className: 'serial', textContent: `No.${t.serial}` });
    const list = document.createElement('ol');
    list.className = 'numberList';
    list.append(...t.numbers.map(ball));
    li.append(head, list, serial);
    return li;
  }));
};

const updateSummary = () => {
  const data = readForm();
  const winners = PRIZES.reduce((sum, p) => sum + (Number.isInteger(data.counts[p.key]) ? data.counts[p.key] : 0), 0);
  const n = data.maxNumber;
  const limits = n >= 10 && n <= 49 ? `四獎最多 ${limitOf(n, 4)} 位、五獎最多 ${limitOf(n, 3)} 位` : '';
  $('.summary').textContent = `中獎 ${winners} 張、沒中獎 ${Math.max(0, data.total - winners)} 張。${limits}`;
  $('.error').textContent = validate(data);
};

let current = store.get('lotteryTickets');
if (current) {
  ['maxNumber', 'total'].forEach((name) => { form.elements[name].value = current[name] ?? current.tickets.length; });
  PRIZES.forEach((p) => { form.elements[p.key].value = current.counts[p.key]; });
  render(current);
}
updateSummary();
form.addEventListener('input', updateSummary);

const confirmBox = $('.confirmBox');
const create = () => {
  const data = readForm();
  current = { ...generate(data), total: data.total };
  store.set('lotteryTickets', current);
  $('.actionNote').textContent = store.get('lotteryDraw') ? '號碼換了，記得再按一次「套用到開獎動畫」。' : '';
  render(current);
  resultBox.scrollIntoView({ behavior: 'smooth' });
};
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const error = validate(readForm());
  $('.error').textContent = error;
  if (error) return;
  if (!current) {
    create();
    return;
  }
  confirmBox.returnValue = '';
  confirmBox.showModal();
});
confirmBox.addEventListener('close', () => {
  if (confirmBox.returnValue === 'ok') create();
});

$('.winOnly input').addEventListener('change', () => current && render(current));

$('.applyBtn').addEventListener('click', () => {
  store.set('lotteryDraw', { maxNumber: current.maxNumber, numbers: current.order });
  $('.actionNote').textContent = '已套用。在這台電腦打開開獎動畫（index.html），就會照這組號碼開，進度從第 1 顆開始。';
});

$('.csvBtn').addEventListener('click', () => {
  const lines = [
    ['開獎號碼（開出順序）', ...current.order],
    [],
    ['流水號', '號碼1', '號碼2', '號碼3', '號碼4', '號碼5', '中幾個', '獎項'],
    ...current.tickets.map((t) => {
      const hits = hitsOf(t.numbers, current.order);
      return [`="${t.serial}"`, ...t.numbers, hits, prizeOf(hits) || '沒中'];
    }),
  ];
  const csv = '\ufeff' + lines.map((row) => row.join(',')).join('\r\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  link.download = `大樂透票券_${current.tickets.length}張.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
});

$('.printBtn').addEventListener('click', () => window.print());
