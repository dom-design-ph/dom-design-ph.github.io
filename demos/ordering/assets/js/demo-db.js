/* Demo database for the ordering demo. It stands in for the online database and keeps everything in this browser.
   Nothing is sent anywhere. The shop, staff and rider screens talk to each other through a BroadcastChannel. */
(function () {
  const KEY = "ddo-db-v1", SESSION = "ddo-session", D = window.PP_DEFAULTS;
  const chan = "BroadcastChannel" in window ? new BroadcastChannel("ddo-live") : null;
  const isStaffPage = /(admin|rider)\.html$/.test(location.pathname);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const uid = () => "x" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const pkOf = (t) => (t === "rider_locations" ? "rider_id" : "id");
  const nowIso = () => new Date().toISOString();
  const handlers = [];
  const photos = {};

  /* ---------- sample history ---------- */
  function seed() {
    let a = 77; const rnd = () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; };
    const people = ["Ana Reyes", "Mark Lim", "Joy Santos", "Paolo Cruz", "Trisha Tan", "Ben Garcia", "Carla Ramos", "Nico Flores", "Mia Aquino", "Leo Castillo"];
    const db = { at: Date.now(), seq: 0, moveSeq: 0, orders: [], movements: [], payouts: [], activity: [] };
    db.catalog = [{ id: 1, updated_at: nowIso(), data: { business: D.business, categories: D.categories, menu: D.menu, addons: D.addons, settings: { currency: D.settings.currency, store: D.settings.store, delivery: D.settings.delivery, gcashNumber: D.settings.gcashNumber, acceptOrdersWhenClosed: true, orderingOn: true, advanceOrders: true, advanceDays: 3 } } }];
    db.private_settings = [{ id: 1, updated_at: nowIso(), data: { gcashFeePct: 0, payoutSplit: D.settings.payoutSplit, staff: D.settings.staff, riders: [] } }];
    db.ingredients = D.ingredients.map((i, n) => ({ ...i, sort: n }));
    db.staff = [["owner", "Olivia (Owner)", "owner"], ["manager", "Marco (Manager)", "manager"], ["cashier", "Carla (Cashier)", "cashier"], ["rider", "Rico (Rider)", "rider"]]
      .map(([username, name, role]) => ({ id: username, user_id: "u-" + username, username, name, role, phone: role === "rider" ? "0900 000 0001" : "", active: true, created_at: nowIso(), pw: "1234" }));
    db.rider_locations = [];
    const add = (t, status, opt = {}) => {
      const pool = D.menu, n = 1 + Math.floor(rnd() * 3), lines = [];
      for (let i = 0; i < n; i++) { const m = pool[Math.floor(rnd() * rnd() * pool.length)]; if (!lines.some((l) => l.itemId === m.id)) lines.push({ itemId: m.id, qty: rnd() < 0.7 ? 1 : 2, addons: [], note: "" }); }
      const type = opt.type || (rnd() < 0.45 ? "Dine in" : rnd() < 0.6 ? "Take out" : "Delivery"), del = type === "Delivery";
      const p = price(db, lines), fee = del ? 64 : 0;
      db.orders.push({ id: uid(), no: "YR-" + String(++db.seq).padStart(4, "0"), created_at: t.toISOString(), status,
        customer: { name: people[Math.floor(rnd() * people.length)], phone: "0900 000 " + String(1000 + Math.floor(rnd() * 8999)), type, address: del ? "Sample address, Your City" : "", payment: rnd() < 0.6 ? "Cash" : "GCash", notes: "", ...(del ? { lat: 14.5926, lng: 120.9887, km: 2.7 } : {}) },
        lines: p.lines, subtotal: p.subtotal, delivery_fee: fee, total: p.subtotal + fee, cost: p.cost, usage: p.use,
        history: [{ status: "new", at: t.toISOString() }], rider: del ? "rider" : null, rider_state: del ? (status === "completed" ? "delivered" : opt.rider || "assigned") : null });
      const o = db.orders[db.orders.length - 1];
      if (opt.noRider) { o.rider = null; o.rider_state = null; }
      return o;
    };
    const today = new Date(); today.setHours(0, 0, 0, 0);
    for (let d = 20; d >= 1; d--) {
      const day = new Date(today); day.setDate(day.getDate() - d);
      const n = ([0, 5, 6].includes(day.getDay()) ? 20 : 12) + Math.floor(rnd() * 7);
      for (let i = 0; i < n; i++) { const t = new Date(day); t.setHours(14 + Math.floor(rnd() * 9), Math.floor(rnd() * 60)); add(t, rnd() < 0.03 ? "cancelled" : "completed"); }
    }
    const span = Math.max(20 * 60000, Math.min(7 * 3600000, Date.now() - today.getTime() - 60000));
    for (let i = 0; i < 12; i++) add(new Date(Date.now() - span + (i * (span * 0.8)) / 12), "completed");
    add(new Date(Date.now() - 22 * 60000), "ready", { type: "Delivery", rider: "on_the_way" });
    add(new Date(Date.now() - 13 * 60000), "preparing", { type: "Dine in" });
    add(new Date(Date.now() - 9 * 60000), "preparing", { type: "Take out" });
    add(new Date(Date.now() - 4 * 60000), "new", { type: "Delivery", noRider: true });
    db.rider_locations.push({ rider_id: "rider", lat: 14.5879, lng: 120.9841, at: nowIso() });
    db.orders.slice(-14).forEach((o) => Object.entries(o.usage).forEach(([k, v]) => db.movements.push({ id: ++db.moveSeq, at: o.created_at, ing: k, qty: -v, reason: "order", ref: o.no })));
    db.movements.push({ id: ++db.moveSeq, at: nowIso(), ing: "bun", qty: 40, reason: "restock", ref: null });
    [["Restock", "Burger buns +40", "manager"], ["Menu", "Edited menu item Double Burger", "owner"], ["Stock count", "Cheese slices counted", "cashier"]]
      .forEach(([action, details, who], i) => { const s = db.staff.find((x) => x.id === who); db.activity.push({ id: uid(), at: new Date(Date.now() - (i + 1) * 47 * 60000).toISOString(), action, details, staff_id: s.id, name: s.name, role: s.role }); });
    return db;
  }

  /* ---------- storage ---------- */
  function read() {
    let db = null; try { db = JSON.parse(localStorage.getItem(KEY)); } catch {}
    if (!db || !db.orders || Date.now() - db.at > 2 * 86400000) { db = seed(); write(db); }   // fresh sample data every 2 days
    return db;
  }
  function write(db) { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { throw new Error("This browser's demo storage is full. Use Reset demo data."); } }
  function tell(events) {
    events.forEach((e) => handlers.forEach((h) => { if (h.table === e.table) h.fn(clone(e)); }));
    if (chan) chan.postMessage(events);
  }
  if (chan) chan.onmessage = (m) => (m.data || []).forEach((e) => handlers.forEach((h) => { if (h.table === e.table) h.fn(e); }));
  const ev = (table, eventType, row, old) => ({ table, eventType, new: row || {}, old: old || {} });

  /* ---------- the same maths as the real order system ---------- */
  function price(db, lines) {
    const cat = db.catalog[0].data, use = {}, out = []; let subtotal = 0;
    const eat = (r, n) => Object.entries(r || {}).forEach(([k, v]) => (use[k] = (use[k] || 0) + v * n));
    lines.forEach((l) => {
      const m = cat.menu.find((x) => x.id === l.itemId);
      if (!m || m.hidden || m.soldOut) throw new Error("An item in your cart is no longer available. Please refresh the menu.");
      const adds = (l.addons || []).map((id) => cat.addons.find((x) => x.id === id && !x.hidden)).filter(Boolean);
      const unit = m.price + adds.reduce((t, x) => t + x.price, 0);
      eat(m.recipe, l.qty); adds.forEach((x) => eat(x.recipe, l.qty)); subtotal += unit * l.qty;
      out.push({ itemId: m.id, name: m.name, qty: l.qty, addons: adds.map((x) => x.id), addonNames: adds.map((x) => x.name), note: l.note || "", unit, total: unit * l.qty });
    });
    const cost = Object.entries(use).reduce((t, [k, v]) => t + ((db.ingredients.find((i) => i.id === k) || {}).cost || 0) * v, 0);
    return { lines: out, use, subtotal, cost: Math.round(cost * 100) / 100 };
  }
  function moveStock(db, events, use, sign, reason, ref) {
    Object.entries(use).forEach(([k, v]) => {
      const i = db.ingredients.find((x) => x.id === k); if (!i) return;
      i.stock = Math.round((i.stock + sign * v) * 1000) / 1000;
      const mv = { id: ++db.moveSeq, at: nowIso(), ing: k, qty: sign * v, reason, ref: ref || null };
      db.movements.push(mv); events.push(ev("ingredients", "UPDATE", i), ev("movements", "INSERT", mv));
    });
    db.movements = db.movements.slice(-400);
  }
  const shortOf = (db, use) => Object.entries(use).filter(([k, v]) => ((db.ingredients.find((i) => i.id === k) || {}).stock || 0) < v).map(([k]) => (db.ingredients.find((i) => i.id === k) || { name: k }).name);
  const meRow = (db) => { const s = sessionStorage.getItem(SESSION); return db.staff.find((x) => x.user_id === s) || null; };
  const publicOrder = (o) => o && ({ id: o.id, no: o.no, createdAt: o.created_at, status: o.status, customer: o.customer, lines: o.lines, subtotal: o.subtotal, deliveryFee: o.delivery_fee, total: o.total, riderState: o.rider_state });

  const RPC = {
    place_order(db, events, { p_customer: c, p_lines: lines }) {
      if (!lines || !lines.length) throw new Error("Your cart is empty.");
      const set = db.catalog[0].data.settings;
      if (!isStaffPage && set.orderingOn === false && !c.scheduledFor) throw new Error("Sorry, we are not taking orders right now. Please order for later.");
      const p = price(db, lines), low = shortOf(db, p.use);
      if (low.length) throw new Error("Sorry, we just ran low on: " + low.join(", ") + ". Please adjust your order.");
      let fee = 0; const cust = { ...c };
      if (c.type === "Delivery" && c.lat != null) { const q = window.PP.deliveryQuote(c.lat, c.lng); if (q) { fee = q.fee; cust.km = q.km; } }
      const o = { id: uid(), no: "YR-" + String(++db.seq).padStart(4, "0"), created_at: nowIso(), status: "new", customer: cust, lines: p.lines, subtotal: p.subtotal, delivery_fee: fee, total: p.subtotal + fee, cost: p.cost, usage: p.use, history: [{ status: "new", at: nowIso() }], rider: null, rider_state: null };
      db.orders.push(o); events.push(ev("orders", "INSERT", o));
      moveStock(db, events, p.use, -1, "order", o.no);
      return publicOrder(o);
    },
    get_order: (db, e, { p_id }) => publicOrder(db.orders.find((o) => o.id === p_id)) || null,
    get_order_rider(db, e, { p_id }) {
      const o = db.orders.find((x) => x.id === p_id), l = o && db.rider_locations.find((x) => x.rider_id === o.rider);
      if (!o || o.rider_state !== "on_the_way") return { live: false };
      return { live: !!l, rider: ((db.staff.find((s) => s.id === o.rider) || {}).name || "Your rider").split(" ")[0], lat: l && l.lat, lng: l && l.lng, at: l && l.at, dest: o.customer.lat != null ? { lat: o.customer.lat, lng: o.customer.lng } : null };
    },
    set_order_status(db, events, { p_id, p_status }) {
      const o = db.orders.find((x) => x.id === p_id); if (!o || o.status === p_status) return null;
      if (p_status === "cancelled") moveStock(db, events, o.usage, 1, "cancelled", o.no);
      else if (o.status === "cancelled") { const low = shortOf(db, o.usage); if (low.length) throw new Error("Not enough stock to re-open: " + low.join(", ")); moveStock(db, events, o.usage, -1, "re-opened", o.no); }
      const who = meRow(db); o.status = p_status; o.history.push({ status: p_status, at: nowIso(), by: who ? who.name : "" });
      events.push(ev("orders", "UPDATE", o)); note(db, "Order " + o.no, "Moved to " + p_status); return null;
    },
    adjust_stock(db, events, { p_ing, p_delta, p_reason, p_cost }) { const i = db.ingredients.find((x) => x.id === p_ing); if (p_cost) i.cost = p_cost; moveStock(db, events, { [p_ing]: p_delta }, 1, p_reason); note(db, "Restock", `${i.name} +${p_delta} ${i.unit}`); return null; },
    set_stock(db, events, { p_ing, p_value, p_reason }) { const i = db.ingredients.find((x) => x.id === p_ing); moveStock(db, events, { [p_ing]: p_value - i.stock }, 1, p_reason); note(db, "Stock count", `${i.name}: ${p_value} ${i.unit} (${p_reason})`); return null; },
    set_item_available(db, events, { p_item, p_available }) { const c = db.catalog[0], m = c.data.menu.find((x) => x.id === p_item); m.soldOut = !p_available; c.updated_at = nowIso(); events.push(ev("catalog", "UPDATE", c)); note(db, "Menu", `${m.name} ${p_available ? "available" : "sold out"}`); return null; },
    set_ordering(db, events, { p_on }) { const c = db.catalog[0]; c.data.settings.orderingOn = p_on; c.updated_at = nowIso(); events.push(ev("catalog", "UPDATE", c)); note(db, "Settings", p_on ? "Opened online orders" : "Paused online orders"); return null; },
    save_menu(db, events, a) { const c = db.catalog[0]; Object.assign(c.data, { menu: a.p_menu, addons: a.p_addons, categories: a.p_categories }); c.updated_at = nowIso(); events.push(ev("catalog", "UPDATE", c)); note(db, "Menu", a.p_note); return null; },
    log_activity(db, events, { p_action, p_details }) { note(db, p_action, p_details); return null; },
    reset_activity(db) { db.orders = []; db.movements = []; db.payouts = []; return null; }
  };
  function note(db, action, details) { const w = meRow(db); db.activity.push({ id: uid(), at: nowIso(), action, details: details || "", staff_id: w ? w.id : null, name: w ? w.name : "Customer", role: w ? w.role : "" }); db.activity = db.activity.slice(-300); }

  async function rpc(name, args) {
    try { const db = read(), events = []; const data = RPC[name](db, events, args || {}); if (!/^get_/.test(name)) write(db); if (events.length) tell(events); return { data: data == null ? null : clone(data), error: null }; }
    catch (e) { return { data: null, error: { message: e.message } }; }
  }

  /* ---------- a small query builder with the same calls the app already uses ---------- */
  class Query {
    constructor(t) { this.t = t; this.f = []; this.op = "select"; this.max = Infinity; }
    select() { return this; }
    insert(rows) { this.op = "insert"; this.rows = [].concat(rows); return this; }
    upsert(rows) { this.op = "upsert"; this.rows = [].concat(rows); return this; }
    update(p) { this.op = "update"; this.patch = p; return this; }
    delete() { this.op = "delete"; return this; }
    eq(c, v) { this.f.push((r) => r[c] === v); return this; }
    gt(c, v) { this.f.push((r) => r[c] > v); return this; }
    gte(c, v) { this.f.push((r) => r[c] >= v); return this; }
    lt(c, v) { this.f.push((r) => r[c] < v); return this; }
    lte(c, v) { this.f.push((r) => r[c] <= v); return this; }
    in(c, vs) { this.f.push((r) => vs.includes(r[c])); return this; }
    order(c, o) { this.by = [c, !o || o.ascending !== false]; return this; }
    limit(n) { this.max = n; return this; }
    maybeSingle() { this.one = true; return this; }
    single() { this.one = true; return this; }
    then(ok, no) { return Promise.resolve().then(() => this.run()).then(ok, no); }
    run() {
      try {
        const db = read(), pk = pkOf(this.t), list = (db[this.t] = db[this.t] || []), hit = (r) => this.f.every((fn) => fn(r)), events = [];
        let out = [];
        if (this.op === "select") {
          out = list.filter(hit);
          if (this.by) { const [c, up] = this.by; out = out.slice().sort((x, y) => (x[c] < y[c] ? -1 : x[c] > y[c] ? 1 : 0) * (up ? 1 : -1)); }
          out = out.slice(0, this.max);
        } else {
          if (this.op === "update") list.filter(hit).forEach((r) => { Object.assign(r, this.patch); out.push(r); events.push(ev(this.t, "UPDATE", r)); });
          if (this.op === "delete") { list.filter(hit).forEach((r) => events.push(ev(this.t, "DELETE", null, { [pk]: r[pk] }))); db[this.t] = list.filter((r) => !hit(r)); }
          if (this.op === "insert" || this.op === "upsert") this.rows.forEach((n) => {
            const row = clone(n); if (row[pk] == null) row[pk] = uid(); if (this.t === "payouts" && !row.at) row.at = nowIso();
            const old = list.find((r) => r[pk] === row[pk]);
            if (old) { Object.assign(old, row); out.push(old); events.push(ev(this.t, "UPDATE", old)); } else { list.push(row); out.push(row); events.push(ev(this.t, "INSERT", row)); }
          });
          write(db); if (events.length) tell(events);
        }
        out = clone(out);
        return { data: this.one ? out[0] || null : out, error: null };
      } catch (e) { return { data: null, error: { message: e.message } }; }
    }
  }

  async function staffAdmin(b) {
    const db = read(), s = db.staff.find((x) => x.id === b.id), events = [];
    if (b.action === "create") {
      if (!b.name) return { error: "Enter a name." };
      if (!/^[a-z0-9._-]{3,20}$/.test(b.username || "")) return { error: "Username: 3 to 20 letters or numbers." };
      if ((b.password || "").length < 8) return { error: "Password needs at least 8 characters." };
      if (db.staff.some((x) => x.username === b.username)) return { error: "That username is taken." };
      db.staff.push({ id: uid(), user_id: "u-" + b.username, username: b.username, name: b.name, role: b.role, phone: b.phone || "", active: true, created_at: nowIso(), pw: b.password });
    }
    if (b.action === "update") Object.assign(s, { name: b.name, role: b.role, phone: b.phone });
    if (b.action === "password") { if ((b.password || "").length < 8) return { error: "Password needs at least 8 characters." }; s.pw = b.password; }
    if (b.action === "active") s.active = b.active;
    note(db, "Staff", `${b.action} · ${b.name || (s && s.name)}`); write(db); events.push(ev("staff", "UPDATE", {})); tell(events); return { ok: true };
  }

  const client = {
    from: (t) => new Query(t), rpc,
    auth: {
      async getSession() { const id = sessionStorage.getItem(SESSION); return { data: { session: id ? { user: { id, email: id.slice(2) + "@demo.local" } } : null } }; },
      async signInWithPassword({ email, password }) {
        const u = email.split("@")[0], s = read().staff.find((x) => x.username === u);
        if (!s || !s.active || s.pw !== password) return { error: { message: "Wrong username or password" } };
        sessionStorage.setItem(SESSION, s.user_id); return { error: null };
      },
      async signOut() { sessionStorage.removeItem(SESSION); return { error: null }; }
    },
    channel() { const c = { on(_, o, fn) { handlers.push({ table: o.table, fn }); return c; }, subscribe(cb) { setTimeout(() => cb("SUBSCRIBED"), 50); return c; } }; return c; },
    removeChannel() { handlers.length = 0; },
    functions: { invoke: async (_, { body }) => ({ data: await staffAdmin(body), error: null }) },
    storage: { from: () => ({
      upload: (path, blob) => new Promise((ok) => { const r = new FileReader(); r.onload = () => { photos[path] = r.result; ok({ error: null }); }; r.readAsDataURL(blob); }),
      getPublicUrl: (path) => ({ data: { publicUrl: photos[path] } })
    }) }
  };

  window.PP_SUPABASE = { url: "demo", anonKey: "demo" };
  window.supabase = { createClient: () => client };
  // ?as=manager signs in to the demo automatically; no parameter = the normal sign-in page
  const q = new URLSearchParams(location.search), as = q.get("as");
  if (isStaffPage && as && read().staff.some((x) => x.username === as)) sessionStorage.setItem(SESSION, "u-" + as);
  window.resetOrderingDemo = () => { localStorage.removeItem(KEY); ["ddo:cart", "ddo:myorders", "ddo:me", "ddo:pin"].forEach((k) => localStorage.removeItem(k)); location.reload(); };
  read();
  document.addEventListener("DOMContentLoaded", () => {
    const view = q.get("view"); if (!view) return;
    const t = setInterval(() => { const b = document.querySelector(`#sideNav button[data-tab="${view}"]`), app = document.getElementById("app"); if (b && app && !app.classList.contains("hidden") && document.querySelector("#kpis .kpi, #board .col")) { clearInterval(t); b.click(); } }, 80);
    setTimeout(() => clearInterval(t), 8000);
  });
})();
