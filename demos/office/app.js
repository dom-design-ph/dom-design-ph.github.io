'use strict';
/* Office automation demo: screens */
const $ = (s, r) => (r || document).querySelector(s);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const VIEWS = { home: 'Today', requests: 'Requests', tasks: 'Checklist', inquiries: 'Inquiries', billing: 'Billing', renewals: 'Renewals', messages: 'Messages', report: 'Daily report', rules: 'Automations' };
let me = 'manager', view = 'home', filter = 'waiting';
const user = () => PEOPLE[me];
const pill = (t, c) => `<span class="pill ${c}">${esc(t)}</span>`;
const btn = (t, act, id, c) => `<button type="button" class="btn ${c || ''}" data-act="${act}"${id ? ` data-id="${esc(id)}"` : ''}>${esc(t)}</button>`;
const item = (title, meta, side, acts) => `<li class="item"><div class="what"><b>${title}</b><span>${meta}</span></div>${side ? `<div class="side">${side}</div>` : ''}${acts ? `<div class="acts">${acts}</div>` : ''}</li>`;
const list = (rows, none) => rows.length ? `<ul class="list">${rows.join('')}</ul>` : `<p class="none">${esc(none)}</p>`;
const box = (title, body, side) => `<section class="box"><header><h2>${esc(title)}</h2>${side || ''}</header>${body}</section>`;
const mine = (r) => me !== 'staff' || r.by === user().name;
const canAnswer = (r) => r.status === 'waiting' && (r.to === me || me === 'owner');

const draw = {
  home() {
    const f = figures(S.day), done = S.log.filter((e) => e.day === S.day && e.rule), boss = me !== 'staff';
    const waiting = S.reqs.filter(canAnswer), late = S.bills.filter((b) => !b.paid && b.due < S.day), soon = S.docs.filter((d) => daysTo(S.day, d.exp) <= 30);
    const notes = S.msgs.filter((m) => m.to === user().name).slice(0, 6), tasks = (S.lists[S.day] || []).filter((t) => t.who === user().name && !t.done), leads = S.leads.filter((l) => !l.done && l.who === user().name);
    const need = boss ? [
      ...waiting.map((r) => item(`${esc(r.type)} request from ${esc(r.by)}`, esc(reqLine(r)), '', btn('Approve', 'approve', r.id, 'main') + btn('Decline', 'decline', r.id))),
      ...late.map((b) => item(`${esc(b.client)} is ${plural(daysTo(b.due, S.day), 'day')} late`, `${esc(b.id)}, ${peso(b.amount)}. ${plural(b.reminders, 'reminder')} so far.`, '', btn('Mark as paid', 'pay', b.id))),
      ...soon.map((d) => item(esc(d.name), daysTo(S.day, d.exp) < 0 ? 'Expired ' + showDate(d.exp) : `Expires in ${plural(daysTo(S.day, d.exp), 'day')}, ${showDate(d.exp)}`, '', btn('Renewed', 'renew', d.id))),
    ] : [
      ...leads.map((l) => item(`Follow up with ${esc(l.name)}`, `"${esc(l.text)}" Due ${showDate(l.due)}`, '', btn('Done', 'followed', l.id, 'main'))),
      ...tasks.map((t) => item(esc(t.t), 'On today\'s checklist', '', btn('Done', 'tick', S.lists[S.day].indexOf(t) + '', 'main'))),
    ];
    return `<div class="count"><p class="big">${done.length}</p><div><h2>${done.length === 1 ? 'thing was' : 'things were'} done automatically today</h2><p>Nobody typed, copied or remembered ${done.length === 1 ? 'it' : 'these'}. ${boss ? 'Skip to the next morning to see what happens while the office is closed.' : 'Send a request and watch where it goes.'}</p></div>${btn('Skip to next morning', 'night', '', 'main')}</div>
    <div class="cols">${box('Needs a person', list(need, 'Nothing is waiting for you.'))}
    ${boss ? box('Done by the system today', list(done.slice(0, 9).map((e) => `<li class="line"><time>${esc(e.time)}</time><span>${esc(e.text)}</span></li>`), 'Nothing yet today.')) : box('Messages for you', list(notes.map((m) => item(esc(m.subj), esc(m.body), `<small>${showDate(m.day)}, ${esc(m.time)}</small>`)), 'No messages yet.'))}</div>
    ${boss ? `<div class="stats">${[['Waiting requests', f.waiting], ['Unpaid bills', peso(f.unpaid)], ['Inquiries to follow up', f.follow], ['Checklist today', `${f.done} of ${f.tasks}`]].map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}</div>` : ''}`;
  },
  requests() {
    const all = S.reqs.filter(mine), rows = all.filter((r) => filter === 'all' || r.status === filter);
    const color = { waiting: 'wait', approved: 'ok', declined: 'bad' };
    return box(me === 'staff' ? 'My requests' : 'Requests', `<div class="tabs" role="group" aria-label="Filter requests">${['waiting', 'approved', 'declined', 'all'].map((x) => `<button type="button" data-act="filter" data-id="${x}" aria-pressed="${x === filter}">${x[0].toUpperCase() + x.slice(1)} ${x === 'all' ? all.length : all.filter((r) => r.status === x).length}</button>`).join('')}</div>` +
      list(rows.map((r) => item(`${esc(r.type)}: ${esc(r.what)}`, `${esc(r.id)}, ${esc(r.by)}, ${showDate(r.day)}. ${r.type === 'Leave' ? `${showDate(r.from)} to ${showDate(r.until)}` : peso(r.amount)}${r.status === 'waiting' ? `. With ${esc(nameOf(r.to))}` : `. By ${esc(r.by2)}`}${r.note ? `. Note: ${esc(r.note)}` : ''}`, pill(r.status, color[r.status]),
        (canAnswer(r) ? btn('Approve', 'approve', r.id, 'main') + btn('Decline', 'decline', r.id) : '') + (r.status === 'approved' ? btn(r.pdf ? 'Open PDF' : 'Make the PDF', 'reqpdf', r.id) : ''))), 'No requests here.'), btn('New request', 'newreq', '', 'main'));
  },
  tasks() {
    const l = S.lists[S.day];
    if (!l) return box('Today\'s checklist', `<p class="none">The checklist automation is off, so nobody prepared a list for today.</p>${btn('Prepare it by hand', 'makelist', '', 'main')}`);
    return box('Today\'s checklist', list(l.map((t, i) => `<li><label class="tick"><input type="checkbox" data-act="tick" data-id="${i}"${t.done ? ' checked' : ''}><span><b>${esc(t.t)}</b><small>${t.done ? 'Done by ' + esc(t.done) : esc(t.who)}</small></span></label></li>`), ''), pill(`${l.filter((t) => t.done).length} of ${l.length} done`, 'wait')) + '<p class="hint">Leave some unticked, then skip to the next morning. The manager is told which ones were missed.</p>';
  },
  inquiries() {
    return box('Customer inquiries', list(S.leads.map((l) => item(esc(l.name), `"${esc(l.text)}"<br>${showDate(l.day)}. ${l.who ? `Follow-up: ${esc(l.who)}, due ${showDate(l.due)}` : 'Nobody is assigned'}`, l.done ? pill('followed up', 'ok') : !l.replied ? pill('no reply yet', 'bad') : l.due < S.day ? pill('late', 'bad') : pill('replied', 'wait'), l.done ? '' : btn('Followed up', 'followed', l.id))), 'No inquiries yet.'), btn('Send one as a customer', 'newlead', '', 'main'));
  },
  billing() {
    const rows = [...S.bills].sort((a, b) => !!a.paid - !!b.paid || a.due.localeCompare(b.due));
    return box('Billing statements', list(rows.map((b) => { const d = daysTo(S.day, b.due); return item(`${esc(b.client)}, ${peso(b.amount)}`, `${esc(b.id)}, ${esc(b.what)}. ${b.paid ? 'Paid ' + showDate(b.paid) : `Due ${showDate(b.due)}`}. ${plural(b.reminders, 'reminder')} sent`, b.paid ? pill('paid', 'ok') : d < 0 ? pill(plural(-d, 'day') + ' late', 'bad') : pill(d ? 'due in ' + plural(d, 'day') : 'due today', 'wait'), btn(b.pdf ? 'Open PDF' : 'Make the PDF', 'billpdf', b.id) + (b.paid ? '' : btn('Mark as paid', 'pay', b.id))); }), 'No bills yet.'), btn('New bill', 'newbill', '', 'main'));
  },
  renewals() {
    return box('Permits, contracts and renewals', list([...S.docs].sort((a, b) => a.exp.localeCompare(b.exp)).map((d) => { const n = daysTo(S.day, d.exp); return item(esc(d.name), `Expires ${showDate(d.exp)}. In charge: ${esc(d.who)}`, n < 0 ? pill('expired', 'bad') : pill(n ? plural(n, 'day') + ' left' : 'today', n <= 7 ? 'bad' : n <= 30 ? 'wait' : 'ok'), btn('Renewed for a year', 'renew', d.id)); }), 'Nothing to track yet.'), btn('Add an item', 'newdoc', '', 'main'));
  },
  messages() {
    return `<p class="hint">These are the messages the system prepared. The demo does not really send anything.</p>` + box('Messages', list(S.msgs.map((m) => item(`To ${esc(m.to)}: ${esc(m.subj)}`, esc(m.body), `<small>${esc(m.how)}<br>${showDate(m.day)}, ${esc(m.time)}</small>`)), 'No messages yet.'));
  },
  report() {
    const f = figures(S.day);
    return box(`So far today, ${showDate(S.day)}`, `<div class="stats flat">${reportRows(f).map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}</div>`, `<div class="acts">${btn('PDF', 'reppdf', S.day)}${btn('Excel', 'repxls')}</div>`) +
      box('Saved reports', list(S.reports.map((r) => item(showDate(r.day), `Collected ${peso(r.f.collected)}. Checklist ${r.f.done} of ${r.f.tasks}. Made at 5:00 PM`, '', btn('Open PDF', 'reppdf', r.day))), 'The first one is made at 5:00 PM. Skip to the next morning to see it.'));
  },
  rules() {
    return `<p class="hint">Each one is a plain rule: when this happens, do that. Turn one off, skip to the next morning, and see what is left for people to remember.</p><ul class="rules">` + RULES.map((r) => { const s = S.rules[r.id]; return `<li class="${s.on ? '' : 'off'}"><div><b>When ${esc(r.when[0].toLowerCase() + r.when.slice(1))}</b><span>${esc(r.then)}</span>${r.set ? `<label class="set">${esc(r.set[1])} <input type="number" min="0" max="999999" value="${S.set[r.set[0]]}" data-set="${r.set[0]}"></label>` : ''}</div><small>${s.count ? `Ran ${plural(s.count, 'time')}, last on ${showDate(s.last)}` : 'Has not run yet'}</small><button type="button" role="switch" class="switch" aria-checked="${s.on}" aria-label="${esc(r.when)}" data-act="toggle" data-id="${r.id}"><i></i>${s.on ? 'On' : 'Off'}</button></li>`; }).join('') + '</ul>';
  },
};
const reportRows = (f) => [['New requests', f.newReqs], ['Requests approved', f.approved], ['Approved spending', peso(f.spend)], ['Requests waiting', f.waiting], ['Payments collected', peso(f.collected)], ['Unpaid bills', peso(f.unpaid)], ['Late bills', peso(f.late)], ['New inquiries', f.leads], ['Inquiries to follow up', f.follow], ['Checklist finished', `${f.done} of ${f.tasks}`], ['Done automatically', f.auto]];

function render() {
  if (!user().views.includes(view)) view = 'home';
  const waiting = S.reqs.filter(canAnswer).length;
  $('#nav').innerHTML = user().views.map((v) => `<button type="button" data-act="go" data-id="${v}"${v === view ? ' aria-current="page"' : ''}>${VIEWS[v]}${v === 'requests' && waiting ? `<em>${waiting}</em>` : ''}</button>`).join('');
  $('#title').textContent = VIEWS[view]; $('#date').textContent = longDate(S.day);
  $('#who').value = me; $('#view').innerHTML = draw[view]();
  const cur = $('#nav [aria-current]'), nav = $('#nav'); if (cur && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = cur.offsetLeft - (nav.clientWidth - cur.offsetWidth) / 2;
}
function go(v) { view = v; render(); scrollTo(0, 0); }
let toastT; function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('show'), 4200); }

/* pop-ups */
let onSave = null;
function pop(title, body, ok, fn) {
  onSave = fn; const d = $('#pop');
  d.innerHTML = `<form method="dialog" novalidate><h2>${esc(title)}</h2>${body}<p class="err" role="alert"></p><div class="acts">${ok ? `<button class="btn main" value="ok">${esc(ok)}</button>` : ''}<button type="button" class="btn" data-act="close">${ok ? 'Cancel' : 'Close'}</button></div></form>`;
  if (!d.open) d.showModal(); d.scrollTop = 0;
}
const field = (label, name, type, value, more) => `<label class="field"><span>${label}</span><input name="${name}" type="${type}" value="${esc(value == null ? '' : value)}" ${more || ''}></label>`;
function readForm(form, need) {
  const v = Object.fromEntries(new FormData(form)); Object.keys(v).forEach((k) => (v[k] = v[k].trim()));
  const miss = need.find(([k]) => !v[k]); if (miss) { $('.err', form).textContent = miss[1]; const i = form.elements[miss[0]]; if (i) i.focus(); return null; }
  return v;
}
const money = (v, form) => { const n = Number(v); if (!(n > 0) || n > 99999999) { $('.err', form).textContent = 'Enter an amount above zero.'; return 0; } return Math.round(n * 100) / 100; };

function requestForm(type) {
  pop('New request', `<label class="field"><span>What kind?</span><select name="type" data-act="kind">${['Purchase', 'Expense', 'Leave'].map((t) => `<option${t === type ? ' selected' : ''}>${t}</option>`).join('')}</select></label>` +
    (type === 'Leave' ? field('Reason', 'what', 'text', '', 'maxlength="120"') + `<div class="pair">${field('First day', 'from', 'date', addDays(S.day, 7), `min="${S.day}"`)}${field('Last day', 'until', 'date', addDays(S.day, 7), `min="${S.day}"`)}</div>` : field(type === 'Purchase' ? 'What should we buy?' : 'What was it for?', 'what', 'text', '', 'maxlength="120"') + field('Amount in pesos', 'amount', 'number', '', 'min="1" step="any" inputmode="decimal"') + `<p class="hint">${on('auto') ? `Up to ${peso(S.set.autoLimit)} is approved right away.` : 'Every amount needs an answer.'} Above ${peso(S.set.ownerLimit)} goes to the owner.</p>`),
  'Send request', (form) => {
    const v = readForm(form, [['what', 'Tell us what it is for.']]); if (!v) return false;
    const r = { type, by: user().name, what: v.what };
    if (type === 'Leave') { if (!v.from || !v.until || v.until < v.from || v.from < S.day) { $('.err', form).textContent = 'Check the dates. The last day cannot be before the first.'; return false; } r.from = v.from; r.until = v.until; }
    else { r.amount = money(v.amount, form); if (!r.amount) return false; }
    const made = addRequest(r); filter = made.status; go('requests');
    toast(made.status === 'approved' ? `${made.id} was approved right away${made.pdf ? ' and the form is ready' : ''}.` : on('route') ? `${made.id} was sent to ${nameOf(made.to)}.` : `${made.id} is saved, but nobody was told because that automation is off.`);
  });
}
function save2(blob, name) { const a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
let paper = null;
function showDoc(doc, name) {
  paper = [doc, name];
  pop(doc.title, `<div class="paper"><b>${esc(COMPANY)}</b><h3>${esc(doc.title)}</h3><p>${esc(doc.sub)}</p><dl>${doc.fields.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>${(doc.foot || []).map((x) => `<p>${esc(x)}</p>`).join('')}</div>`, 'Download PDF', () => { save2(makePdf(paper[0]), paper[1]); toast('The PDF was downloaded.'); return false; });
}
const reqDoc = (r) => ({ title: formName(r), sub: `${r.id}, ${showDate(r.on)}`, fields: [['Requested by', r.by], [r.type === 'Leave' ? 'Reason' : 'Details', r.what], ...(r.type === 'Leave' ? [['Dates', `${showDate(r.from)} to ${showDate(r.until)}`], ['Days', String(daysTo(r.from, r.until) + 1)]] : [['Amount', peso(r.amount)]]), ['Approved by', r.by2 === 'Automatic' ? 'Small amount rule' : r.by2], ['Date approved', showDate(r.on)]] });
const billDoc = (b) => ({ title: 'Billing statement', sub: `${b.id}, ${showDate(b.sent)}`, fields: [['Client', b.client], ['Email', b.email], ['For', b.what], ['Amount due', peso(b.amount)], ['Due date', showDate(b.due)], ['Status', b.paid ? 'Paid ' + showDate(b.paid) : 'Unpaid']], foot: ['This is a billing statement, not an official receipt or invoice.'] });
const repDoc = (day, f) => ({ title: 'Daily report', sub: longDate(day), fields: reportRows(f).map(([k, v]) => [k, String(v)]), foot: f.missed.length ? ['Not finished: ' + f.missed.join('; ') + '.'] : ['Every checklist task was finished.'] });
function excel() {
  const X = XLSX_STYLE, H = (v) => ({ v, s: X.header }), D = (d) => ({ v: xlDate(Date.parse(d + 'T00:00:00')), s: X.date }), M = (v) => ({ v, s: X.money }), f = figures(S.day);
  const table = (name, cols, head, rows) => ({ name, cols, header: 1, filterCols: head.length, filterEnd: rows.length + 1, rows: [head.map(H), ...rows] });
  save2(buildXlsx([
    { name: 'Summary', cols: [30, 22], rows: [[{ v: 'Daily report', s: X.title }], [COMPANY, D(S.day)], [], ...reportRows(f).map(([k, v]) => [k, typeof v === 'string' && v.startsWith('PHP') ? M(Number(v.slice(4).replace(/,/g, ''))) : v])] },
    table('Requests', [10, 12, 18, 34, 14, 14, 12, 18], ['No.', 'Type', 'By', 'Details', 'Amount', 'Date', 'Status', 'Answered by'], S.reqs.map((r) => [r.id, r.type, r.by, r.what, r.amount ? M(r.amount) : '', D(r.day), r.status, r.by2 || ''])),
    table('Billing', [10, 24, 24, 14, 14, 14, 11], ['No.', 'Client', 'For', 'Amount', 'Due', 'Paid', 'Reminders'], S.bills.map((b) => [b.id, b.client, b.what, M(b.amount), D(b.due), b.paid ? D(b.paid) : '', b.reminders])),
    table('Done automatically', [14, 12, 70], ['Date', 'Time', 'What was done'], S.log.filter((e) => e.rule).map((e) => [D(e.day), e.time, e.text])),
  ]), `Daily report ${S.day}.xlsx`); toast('The Excel file was downloaded.');
}

const find = (k, id) => S[k].find((x) => x.id === id);
const act = {
  go, filter(id) { filter = id; render(); }, close() { $('#pop').close(); },
  night() {
    const all = nextMorning(); go('home');
    const part = (t, label) => { const x = all.filter((e) => e.time === t); return x.length ? `<h3>${label}</h3><ul class="list">${x.map((e) => `<li class="line"><span>${esc(e.text)}</span></li>`).join('')}</ul>` : ''; };
    pop('Good morning', `<p class="lead">It is now ${esc(longDate(S.day))}. ${all.length ? `While the office was closed, the system did <b>${plural(all.length, 'thing')}</b>.` : 'Every scheduled automation is off, so nothing was done overnight.'}</p>${part('5:00 PM', 'Yesterday, 5:00 PM')}${part('8:00 AM', 'Today, 8:00 AM')}`, '');
  },
  newreq() { requestForm('Purchase'); }, kind(id, el) { requestForm(el.value); },
  approve(id) { const r = find('reqs', id); if (!r || !canAnswer(r)) return; decide(r, 'approved', user().name); render(); toast(`${r.id} approved. ${r.pdf ? `The ${formName(r).toLowerCase()} is ready` : 'No form was made because that automation is off'}${on('route') ? ` and ${r.by} was told.` : '.'}`); },
  decline(id) { const r = find('reqs', id); if (!r || !canAnswer(r)) return; pop(`Decline ${r.id}?`, field('Reason (optional)', 'note', 'text', '', 'maxlength="120"'), 'Decline request', (f) => { decide(r, 'declined', user().name, new FormData(f).get('note').trim()); render(); toast(`${r.id} declined.`); }); },
  reqpdf(id) { const r = find('reqs', id); r.pdf = true; save(); render(); showDoc(reqDoc(r), `${formName(r)} ${r.id}.pdf`); },
  billpdf(id) { const b = find('bills', id); b.pdf = true; save(); render(); showDoc(billDoc(b), `Billing statement ${b.id}.pdf`); },
  reppdf(day) { const r = S.reports.find((x) => x.day === day); showDoc(repDoc(day, r ? r.f : figures(day)), `Daily report ${day}.pdf`); },
  repxls: excel,
  pay(id) { const b = find('bills', id); if (b.paid) return; payBill(b); render(); toast(`${b.id} is paid.${on('paid') ? ` A thank-you for ${b.client} was prepared.` : ''}`); },
  newbill() { pop('New bill', field('Client', 'client', 'text', '', 'maxlength="60"') + field('Client email', 'email', 'email', '', 'maxlength="80" placeholder="client@mail.example"') + field('What is it for?', 'what', 'text', '', 'maxlength="80"') + `<div class="pair">${field('Amount in pesos', 'amount', 'number', '', 'min="1" step="any" inputmode="decimal"')}${field('Due date', 'due', 'date', addDays(S.day, 15), `min="${S.day}"`)}</div>`, 'Add bill', (f) => { const v = readForm(f, [['client', 'Enter the client name.'], ['what', 'Enter what the bill is for.'], ['due', 'Choose the due date.']]); if (!v) return false; if (v.due < S.day) { $('.err', f).textContent = 'The due date cannot be in the past.'; return false; } const amount = money(v.amount, f); if (!amount) return false; const b = addBill({ client: v.client, email: v.email || 'none given', what: v.what, amount, due: v.due }); render(); toast(b.pdf ? `${b.id} is ready: the PDF and the email were prepared.` : `${b.id} was saved.`); }); },
  newlead() { pop('Ask as a customer', '<p class="hint">Pretend you are writing from the company website.</p>' + field('Your name', 'name', 'text', '', 'maxlength="60"') + '<label class="field"><span>Your message</span><textarea name="text" rows="3" maxlength="240"></textarea></label>', 'Send message', (f) => { const v = readForm(f, [['name', 'Enter a name.'], ['text', 'Write a short message.']]); if (!v) return false; const l = addLead({ name: v.name, email: '', text: v.text }); render(); toast(l.replied ? `${l.name} got a reply right away. ${l.who} will follow up.` : 'The message was saved, but nobody replied because that automation is off.'); }); },
  followed(id) { const l = find('leads', id); l.done = S.day; save(); render(); toast(`Follow-up with ${l.name} is done.`); },
  tick(id) { const t = S.lists[S.day][id]; t.done = t.done ? '' : user().name; save(); render(); const i = $(`[data-act="tick"][data-id="${id}"]`); if (i) i.focus(); },
  makelist() { S.lists[S.day] = newList(); save(); render(); },
  renew(id) { const d = find('docs', id); d.exp = addDays(d.exp < S.day ? S.day : d.exp, 365); save(); render(); toast(`${d.name} is now valid until ${showDate(d.exp)}.`); },
  newdoc() { pop('Add an item to track', field('Name', 'name', 'text', '', 'maxlength="80" placeholder="Example: Sanitary permit"') + field('Expiry date', 'exp', 'date', addDays(S.day, 31), `min="${S.day}"`), 'Add item', (f) => { const v = readForm(f, [['name', 'Enter a name.'], ['exp', 'Choose the expiry date.']]); if (!v) return false; S.docs.push({ id: 'D-' + (S.docs.length + 1), name: v.name, who: user().name, exp: v.exp }); save(); render(); toast(`${v.name} is now being watched.`); }); },
  toggle(id) { const r = S.rules[id]; r.on = !r.on; save(); render(); const b = $(`[data-act="toggle"][data-id="${id}"]`); if (b) b.focus(); },
  reset() { pop('Start the demo again?', '<p>Everything you added in this demo will be cleared.</p>', 'Reset demo', () => { seed(); filter = 'waiting'; go('home'); toast('The demo was reset.'); }); },
};
document.addEventListener('click', (e) => { const b = e.target.closest('button[data-act]'); if (b && act[b.dataset.act]) act[b.dataset.act](b.dataset.id, b); });
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.id === 'who') { me = t.value; go(view); toast(`You are now ${user().name}, ${user().role.toLowerCase()}.`); }
  else if (t.dataset.set) { const n = Math.max(0, Math.min(999999, Math.round(Number(t.value) || 0))); S.set[t.dataset.set] = n; t.value = n; save(); toast('Saved. The rule uses the new number from now on.'); }
  else if (t.dataset.act && t.tagName !== 'BUTTON') act[t.dataset.act](t.dataset.id, t);
});
$('#pop').addEventListener('submit', (e) => { e.preventDefault(); $('.err', e.target).textContent = ''; const before = e.target; if (onSave && onSave(e.target) !== false && $('#pop form') === before) $('#pop').close(); });

load();
{ const q = new URLSearchParams(location.search); if (PEOPLE[q.get('as')]) me = q.get('as'); if (VIEWS[q.get('view')]) view = q.get('view'); }
$('#who').innerHTML = Object.entries(PEOPLE).map(([k, p]) => `<option value="${k}">${p.role}: ${p.name}</option>`).join('');
render();
