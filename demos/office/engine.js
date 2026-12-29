'use strict';
/* Office automation demo: sample data and the rules. Plain "when this happens, do that" logic. No AI and no internet service is used. */
const KEY = 'domdesign-office-v1';
const PEOPLE = {
  staff: { name: 'Ana Cruz', role: 'Staff', views: ['home', 'requests', 'tasks', 'inquiries'] },
  manager: { name: 'Marco Reyes', role: 'Manager', views: ['home', 'requests', 'tasks', 'inquiries', 'billing', 'renewals', 'messages', 'report'] },
  owner: { name: 'Liza Santos', role: 'Owner', views: ['home', 'requests', 'tasks', 'inquiries', 'billing', 'renewals', 'messages', 'report', 'rules'] },
};
const COMPANY = 'Sample Company Inc.';
const RULES = [
  { id: 'route', when: 'Someone sends a request', then: 'Tell the right person to approve it', set: ['ownerLimit', 'Send to the owner above PHP'] },
  { id: 'auto', when: 'A purchase or expense is small', then: 'Approve it right away and record it', set: ['autoLimit', 'Small means up to PHP'] },
  { id: 'paper', when: 'A request is approved', then: 'Make the form as a PDF, already filled in' },
  { id: 'nudge', when: 'A request is still waiting the next morning', then: 'Remind the approver' },
  { id: 'bill', when: 'A bill is added', then: 'Make the PDF statement and email it to the client' },
  { id: 'due', when: 'A bill is almost due, due today, or late', then: 'Send the client a reminder, then every 7 days while late', set: ['before', 'Days before the due date'] },
  { id: 'paid', when: 'A payment is recorded', then: 'Thank the client and stop the reminders' },
  { id: 'reply', when: 'A customer sends an inquiry', then: 'Reply right away and give the follow-up to a staff member' },
  { id: 'follow', when: 'Nobody followed up by the next day', then: 'Remind the staff member and tell the manager' },
  { id: 'tasks', when: 'A new day starts', then: 'Prepare a fresh checklist and report what was missed' },
  { id: 'renew', when: 'A permit or contract is about to expire', then: 'Warn the manager 30, 14, 7 and 1 day before, and on the day' },
  { id: 'report', when: 'The day ends at 5:00 PM', then: 'Make the daily report and email it to the owner' },
];

/* dates are YYYY-MM-DD text, so time zones never shift them */
const pad = (n) => String(n).padStart(2, '0');
const addDays = (d, n) => { const [y, m, x] = d.split('-').map(Number); return new Date(Date.UTC(y, m - 1, x + n)).toISOString().slice(0, 10); };
const daysTo = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const showDate = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' });
const longDate = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' });
const peso = (n) => 'PHP ' + Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');

let S;
const TASKS = [['Open the office and check the lights and aircon', 'Ana Cruz'], ['Check the shared email', 'Ana Cruz'], ['Record yesterday\'s deliveries', 'Ben Lopez'], ['Back up the scanned documents', 'Ben Lopez'], ['Count petty cash', 'Ana Cruz'], ['Update the job schedule', 'Ben Lopez']];
const newList = () => TASKS.map(([t, who]) => ({ t, who, done: '' }));

function seed() {
  const n = new Date(), day = `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`, D = (x) => addDays(day, x);
  S = {
    day, min: 540, next: 1046, log: [], msgs: [], reports: [],
    set: { autoLimit: 1000, ownerLimit: 20000, before: 3 },
    rules: Object.fromEntries(RULES.map((r) => [r.id, { on: true, count: 0, last: '' }])),
    reqs: [
      { id: 'R-1045', type: 'Purchase', by: 'Ana Cruz', what: 'Printer ink, 4 colors', amount: 4800, day, status: 'waiting', to: 'manager' },
      { id: 'R-1044', type: 'Leave', by: 'Ben Lopez', what: 'Family event', from: D(6), until: D(7), day, status: 'waiting', to: 'manager' },
      { id: 'R-1043', type: 'Purchase', by: 'Marco Reyes', what: 'Two office laptops', amount: 58000, day: D(-1), status: 'waiting', to: 'owner' },
      { id: 'R-1042', type: 'Expense', by: 'Ana Cruz', what: 'Courier to client', amount: 320, day: D(-1), status: 'approved', by2: 'Automatic', on: D(-1), pdf: true },
      { id: 'R-1041', type: 'Purchase', by: 'Ben Lopez', what: 'Bond paper, 10 reams', amount: 2600, day: D(-2), status: 'approved', by2: 'Marco Reyes', on: D(-2), pdf: true },
    ],
    bills: [
      { id: 'B-208', client: 'Northfield Trading', email: 'accounts@northfield.example', what: 'Monthly service', amount: 18500, sent: D(-21), due: D(-6), paid: '', reminders: 2, pdf: true },
      { id: 'B-209', client: 'Hillside Clinic', email: 'office@hillside.example', what: 'Equipment check', amount: 9200, sent: D(-14), due: D(1), paid: '', reminders: 1, pdf: true },
      { id: 'B-210', client: 'Riverstone School', email: 'finance@riverstone.example', what: 'Quarterly support', amount: 32000, sent: D(-10), due: D(4), paid: '', reminders: 0, pdf: true },
      { id: 'B-207', client: 'Maple Dental', email: 'hello@mapledental.example', what: 'Installation', amount: 14750, sent: D(-25), due: D(-10), paid: D(-1), reminders: 1, pdf: true },
    ],
    leads: [
      { id: 'Q-88', name: 'Carlo Dizon', email: 'carlo@mail.example', text: 'Do you do yearly service plans for a small warehouse?', day: D(-1), due: day, who: 'Ana Cruz', replied: true, done: '' },
      { id: 'Q-87', name: 'Mia Torres', email: 'mia@mail.example', text: 'Can I get a quotation for two branches?', day: D(-2), due: D(-1), who: 'Ben Lopez', replied: true, done: D(-1) },
    ],
    docs: [
      { id: 'D-1', name: 'Fire extinguisher service', who: 'Marco Reyes', exp: D(8) },
      { id: 'D-2', name: 'Business permit', who: 'Liza Santos', exp: D(31) },
      { id: 'D-3', name: 'Vehicle registration', who: 'Ben Lopez', exp: D(2) },
      { id: 'D-4', name: 'Office lease', who: 'Liza Santos', exp: D(118) },
      { id: 'D-5', name: 'Internet contract', who: 'Marco Reyes', exp: D(204) },
    ],
    lists: { [day]: newList() },
  };
  S.lists[day][0].done = 'Ana Cruz';
  did('tasks', 'Prepared today\'s checklist with 6 tasks', '8:00 AM');
  send('nudge', 'Liza Santos', 'In-app', 'Request R-1043 is waiting for you', 'Marco Reyes asked for two office laptops (PHP 58,000). It has been waiting since yesterday.', '8:00 AM');
  did('nudge', 'Reminded Liza Santos about request R-1043', '8:00 AM');
  save();
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* private window: the demo still works until it is closed */ } }
function load() { try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) { S = null; } if (!S || !S.rules || !S.lists) seed(); }

/* the demo clock moves a few minutes with each action and stays inside office hours */
function clock() { S.min = Math.min(S.min + 6, 1015); const h = Math.floor(S.min / 60); return `${h % 12 || 12}:${pad(S.min % 60)} ${h < 12 ? 'AM' : 'PM'}`; }
const on = (id) => S.rules[id].on;
let batch = null;
function did(rule, text, time) {
  const e = { day: S.day, time: time || clock(), rule, text };
  S.log.unshift(e); S.log.length = Math.min(S.log.length, 200);
  if (rule) { S.rules[rule].count++; S.rules[rule].last = S.day; }
  if (batch) batch.push(e);
}
function send(rule, to, how, subj, body, time) {
  S.msgs.unshift({ day: S.day, time: time || clock(), rule, to, how, subj, body }); S.msgs.length = Math.min(S.msgs.length, 200);
}
const nameOf = (role) => PEOPLE[role].name;
const reqLine = (r) => r.type === 'Leave' ? `${r.what}, ${showDate(r.from)} to ${showDate(r.until)}` : `${r.what} (${peso(r.amount)})`;

function addRequest(r) {
  r = Object.assign({ id: 'R-' + S.next++, day: S.day, status: 'waiting' }, r);
  const asManager = r.by === nameOf('manager');
  r.to = asManager || (r.type !== 'Leave' && r.amount > S.set.ownerLimit) ? 'owner' : 'manager';
  if (r.by === nameOf('owner')) r.to = 'owner';
  S.reqs.unshift(r);
  if (r.type !== 'Leave' && r.amount <= S.set.autoLimit && on('auto')) {
    did('auto', `Approved ${r.id} from ${r.by}: ${reqLine(r)}`);
    decide(r, 'approved', 'Automatic');
  } else if (on('route')) {
    send('route', nameOf(r.to), 'In-app', `${r.type} request ${r.id} needs your answer`, `${r.by} asked for: ${reqLine(r)}.`);
    did('route', `Sent ${r.id} from ${r.by} to ${nameOf(r.to)}`);
  }
  save(); return r;
}
function decide(r, status, who, note) {
  Object.assign(r, { status, by2: who, on: S.day, note: note || '' });
  if (status === 'approved' && on('paper')) { r.pdf = true; did('paper', `Made the ${formName(r).toLowerCase()} for ${r.id}`); }
  if (on('route')) send('route', r.by, 'In-app', `Your request ${r.id} was ${status}`, `${reqLine(r)}. ${who === 'Automatic' ? 'Approved by the small amount rule.' : `Answered by ${who}.`}${note ? ' Note: ' + note : ''}`);
  save();
}
const formName = (r) => ({ Purchase: 'Purchase order', Expense: 'Payment voucher', Leave: 'Leave form' })[r.type];

function addBill(b) {
  b = Object.assign({ id: 'B-' + (Math.max(...S.bills.map((x) => +x.id.slice(2))) + 1), sent: S.day, paid: '', reminders: 0 }, b);
  S.bills.unshift(b);
  if (on('bill')) { b.pdf = true; send('bill', b.client, 'Email', `Billing statement ${b.id}`, `Hello ${b.client}, attached is your statement for ${b.what}: ${peso(b.amount)}, due ${showDate(b.due)}.`); did('bill', `Made statement ${b.id} and prepared the email to ${b.client}`); }
  save(); return b;
}
function payBill(b) {
  b.paid = S.day;
  if (on('paid')) { send('paid', b.client, 'Email', `Thank you for your payment, ${b.id}`, `Hello ${b.client}, we received ${peso(b.amount)}. Thank you. No more reminders will be sent for this bill.`); did('paid', `Thanked ${b.client} and stopped the reminders for ${b.id}`); }
  save();
}
function addLead(l) {
  const turn = S.leads.length % 2 ? 'Ben Lopez' : 'Ana Cruz';
  l = Object.assign({ id: 'Q-' + (Math.max(...S.leads.map((x) => +x.id.slice(2))) + 1), day: S.day, due: addDays(S.day, 1), who: '', replied: false, done: '' }, l);
  S.leads.unshift(l);
  if (on('reply')) {
    l.replied = true; l.who = turn;
    send('reply', l.name, 'Email', 'We received your message', `Hello ${l.name}, thank you for contacting ${COMPANY}. ${turn} will get back to you by ${showDate(l.due)}.`);
    send('reply', turn, 'In-app', `Please follow up with ${l.name}`, `"${l.text}" Due ${showDate(l.due)}.`);
    did('reply', `Replied to ${l.name} and gave the follow-up to ${turn}`);
  }
  save(); return l;
}

function figures(day) {
  const list = S.lists[day] || [], open = S.bills.filter((b) => !b.paid);
  return {
    newReqs: S.reqs.filter((r) => r.day === day).length, waiting: S.reqs.filter((r) => r.status === 'waiting').length,
    approved: S.reqs.filter((r) => r.on === day && r.status === 'approved').length,
    spend: S.reqs.filter((r) => r.on === day && r.status === 'approved').reduce((a, r) => a + (r.amount || 0), 0),
    collected: S.bills.filter((b) => b.paid === day).reduce((a, b) => a + b.amount, 0),
    unpaid: open.reduce((a, b) => a + b.amount, 0), late: open.filter((b) => b.due < day).reduce((a, b) => a + b.amount, 0),
    leads: S.leads.filter((l) => l.day === day).length, follow: S.leads.filter((l) => !l.done).length,
    tasks: list.length, done: list.filter((t) => t.done).length, missed: list.filter((t) => !t.done).map((t) => `${t.t} (${t.who})`),
    auto: S.log.filter((e) => e.day === day && e.rule).length,
  };
}

/* closes today at 5 PM, then runs the 8 AM jobs of the next day */
function nextMorning() {
  batch = []; const eve = '5:00 PM', am = '8:00 AM', closing = S.day;
  if (on('report')) {
    did('report', `Made the report for ${showDate(closing)} and prepared the email to ${nameOf('owner')}`, eve);
    const f = figures(closing); S.reports.unshift({ day: closing, f });
    send('report', nameOf('owner'), 'Email', `Daily report, ${showDate(closing)}`, `Collected ${peso(f.collected)}. Approved spending ${peso(f.spend)}. Checklist ${f.done} of ${f.tasks}. Unpaid bills ${peso(f.unpaid)}.`, eve);
  }
  const old = S.lists[closing];
  S.day = addDays(S.day, 1); S.min = 480;
  if (on('tasks')) {
    const missed = old ? old.filter((t) => !t.done).length : 0;
    S.lists[S.day] = newList();
    did('tasks', `Prepared a fresh checklist with ${TASKS.length} tasks`, am);
    if (missed) { send('tasks', nameOf('manager'), 'In-app', `${plural(missed, 'task')} not finished yesterday`, old.filter((t) => !t.done).map((t) => `${t.t} (${t.who})`).join('. ') + '.', am); did('tasks', `Told ${nameOf('manager')} about ${plural(missed, 'unfinished task')} from yesterday`, am); }
  }
  if (on('nudge')) S.reqs.filter((r) => r.status === 'waiting').forEach((r) => {
    send('nudge', nameOf(r.to), 'In-app', `Request ${r.id} is still waiting`, `${r.by} asked for: ${reqLine(r)}. Waiting for ${plural(daysTo(r.day, S.day), 'day')}.`, am);
    did('nudge', `Reminded ${nameOf(r.to)} about request ${r.id}`, am);
  });
  if (on('due')) S.bills.filter((b) => !b.paid).forEach((b) => {
    const d = daysTo(S.day, b.due), text = d > 0 && d === S.set.before ? `is due in ${plural(d, 'day')}` : d === 0 ? 'is due today' : d < 0 && d % 7 === 0 ? `is ${plural(-d, 'day')} late` : '';
    if (!text) return;
    b.reminders++;
    send('due', b.client, 'Email', `Reminder: ${b.id} ${text}`, `Hello ${b.client}, your bill for ${b.what} (${peso(b.amount)}) ${text}. If you already paid, please ignore this message.`, am);
    did('due', `Prepared a reminder for ${b.client}: ${b.id} ${text}`, am);
  });
  if (on('follow')) S.leads.filter((l) => !l.done && l.who && l.due < S.day).forEach((l) => {
    send('follow', l.who, 'In-app', `${l.name} is still waiting`, `The follow-up was due ${showDate(l.due)}. ${nameOf('manager')} was told too.`, am);
    did('follow', `Reminded ${l.who} to follow up with ${l.name}`, am);
  });
  if (on('renew')) S.docs.forEach((x) => {
    const d = daysTo(S.day, x.exp); if (![30, 14, 7, 1, 0].includes(d)) return;
    const text = d ? `expires in ${plural(d, 'day')}` : 'expires today';
    send('renew', nameOf('manager'), 'Email', `${x.name} ${text}`, `Person in charge: ${x.who}. Expiry date: ${showDate(x.exp)}.`, am);
    did('renew', `Warned ${nameOf('manager')}: ${x.name} ${text}`, am);
  });
  const out = batch; batch = null; save(); return out;
}
