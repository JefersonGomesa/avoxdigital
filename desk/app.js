/* Vox Desk — requests board. No build step. Data: Supabase (config.js) or demo mode (localStorage). */
(function () {
  const CFG = window.DESK_CONFIG || {};
  const LIVE = !!(CFG.supabaseUrl && CFG.supabaseKey);
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uid = () => crypto.randomUUID();
  const now = () => new Date().toISOString();

  const STATUS = [
    { id: "new", label: "New", color: "#8AB8FF" },
    { id: "info", label: "Needs info", color: "#FFC861" },
    { id: "doing", label: "In progress", color: "#FF9A5C" },
    { id: "tested", label: "Updated & tested", color: "#5FD39A" },
    { id: "done", label: "Done", color: "#BABABA" },
  ];
  const TYPES = [
    { id: "launch", label: "New launch date", icon: "ti-calendar-event", hint: "Webinar date or time changed", list: ["Opt-in page A updated", "Opt-in page B updated (split test)", "Organic link updated", "Automation dates updated", "Zoom link updated", "Test opt-in sent and received"] },
    { id: "update", label: "Page or automation update", icon: "ti-edit", hint: "Copy, bio, form, QR code, voicemail", list: ["Change applied", "Checked on desktop and mobile"] },
    { id: "client", label: "New client", icon: "ti-user-plus", hint: "Build pages and automations", list: ["Onboarding answers received", "Webinar opt-in page", "Book a Call funnel (6 steps)", "Homework page", "Masterclass automation", "Page review on desktop and mobile"] },
    { id: "global", label: "Global change", icon: "ti-world", hint: "A new rule for every client", list: [] },
  ];
  const DELIVERABLES = ["Webinar opt-in page", "Book a Call funnel (6 steps)", "Application form on Book a Call page", "Homework page", "Masterclass automation", "Organic link", "Ringless voicemail"];
  const ZONES = [["America/Los_Angeles", "PT", "Pacific"], ["America/Denver", "MT", "Mountain"], ["America/Chicago", "CT", "Central"], ["America/New_York", "ET", "Eastern"]];
  const MYZ = Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Sao_Paulo";
  const BR = /Sao_Paulo|Fortaleza|Recife|Bahia|Belem|Maceio|Araguaina/.test(MYZ);
  const MYLABEL = BR ? "Brasília" : "Your time";
  const GZONES = [...ZONES, ["America/Phoenix", "AZ", "Arizona"], ["America/Anchorage", "AKT", "Alaska"], ["Pacific/Honolulu", "HT", "Hawaii"], ["America/Sao_Paulo", "BRT", "Brasília"]];
  const zAbbr = z => (GZONES.find(x => x[0] === z) || [0, "?"])[1];
  const zName = z => (GZONES.find(x => x[0] === z) || [0, "", "?"])[2];

  /* ---------- time ---------- */
  function tzOff(tz, t) {
    const p = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(new Date(t));
    const g = k => +p.find(x => x.type === k).value;
    return Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute")) - t;
  }
  function evUTC(r) {
    if (!r.event_date) return null;
    const a = r.event_date.split("-"), h = (r.event_time || "12:00").split(":");
    const n = Date.UTC(+a[0], +a[1] - 1, +a[2], +h[0], +h[1]);
    return n - tzOff(r.event_tz || "America/Chicago", n);
  }
  const fDay = (u, tz) => new Date(u).toLocaleDateString("en-US", { timeZone: tz, weekday: "short", month: "short", day: "numeric" });
  const fTime = (u, tz, h24) => new Date(u).toLocaleTimeString("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit", hour12: !h24 });
  const ymdIn = (u, tz) => new Date(u).toLocaleDateString("en-CA", { timeZone: tz });
  const today = () => ymdIn(Date.now(), MYZ);
  const fStamp = iso => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", hour12: !BR });
  const fDue = d => { if (!d) return ""; const [y, m, dd] = d.split("-"); return new Date(Date.UTC(+y, +m - 1, +dd, 12)).toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" }); };
  function whenHTML(r) {
    const u = evUTC(r); if (u == null) return "";
    const z = r.event_tz || "America/Chicago";
    const t = r.event_time ? " · " + fTime(u, z) + " " + zAbbr(z) : "";
    const mine = r.event_time ? `<small>${esc(fDay(u, MYZ))} · ${esc(fTime(u, MYZ, BR))} ${MYLABEL}</small>` : "";
    const c = get("clients", r.client_id), gz = c && c.ghl_tz;
    const ghl = gz && r.event_time && gz !== z ? `<small class="gz" title="The same moment in the time zone of the client's GHL account">GHL: ${esc(fDay(u, gz))} · ${esc(fTime(u, gz))} ${esc(zAbbr(gz))}</small>` : "";
    return `<div class="when"><i class="ti ti-broadcast"></i><div>${esc(fDay(u, z))}${esc(t)}${mine}${ghl}</div></div>`;
  }
  function tzHTML(r) {
    const u = evUTC(r), gc = get("clients", r.client_id), gz = gc && gc.ghl_tz;
    /* The client's time zone (the one set in the client's GHL account), editable here. It saves on the client record. */
    const gn = gc ? `<div class="ctz${gz ? "" : " no"}"><label class="tzb${gz ? "" : " no"}" title="The time zone set inside this client's GHL account. Changing it here changes it on the client."><i class="ti ti-world"></i><span>Client time zone (GHL)</span><select data-f="ghl_tz" data-k="clients" data-id="${gc.id}">${gzOpts(gz)}</select></label>${gz ? (u != null && r.event_time ? `<span class="ctzt"><span>In the client's zone</span>: <b data-i18n>${esc(fDay(u, gz))} · ${esc(fTime(u, gz))} ${esc(gAbbr(gz))}</b></span>` : "") : `<span class="ctzt"><i class="ti ti-alert-triangle"></i> <span>Not set. Check Settings › Business Profile in the client's GHL account.</span></span>`}</div>` : "";
    if (u == null) return `<div class="note">Pick a date to see the time in every zone.</div>` + gn;
    const cells = ZONES.filter(z => z[1] !== "MT" || r.event_tz === z[0]).slice(0, 3).map(z => [z[2], z[0], false]);
    if (!cells.some(c => c[1] === MYZ)) cells.push([MYLABEL, MYZ, BR]);
    return `<div class="tz">${cells.map(c => `<div class="${c[1] === MYZ ? "mine" : ""}"><span>${esc(c[0])}</span><b>${r.event_time ? esc(fTime(u, c[1], c[2])) : "—"}</b><small>${esc(fDay(u, c[1]))}</small></div>`).join("")}</div>` + gn;
  }

  /* ---------- state + storage ---------- */
  const S = { items: { clients: [], requests: [], comments: [], activity: [], columns: [] }, members: [], me: null, view: "board", open: null, client: null, modal: null, filter: "", cal: null, hfilter: "", live: false, dirty: false };
  const KINDS = ["clients", "requests", "comments", "activity", "columns"];
  try { S.filter = localStorage.getItem("voxdesk-filter") || ""; } catch (e) {}
  let sb = null;

  const local = {
    async load() {
      let d = null; try { d = JSON.parse(localStorage.getItem("voxdesk-v2")); } catch (e) {}
      if (!d) { d = seed(); localStorage.setItem("voxdesk-v2", JSON.stringify(d)); }
      d.items.columns = d.items.columns || [];
      return d;
    },
    flush() { try { localStorage.setItem("voxdesk-v2", JSON.stringify({ items: S.items, members: S.members })); } catch (e) {} },
    async save() { this.flush(); }, async remove() { this.flush(); },
  };
  const remote = {
    async load() {
      const m = await sb.from("desk_members").select("*");
      if (m.error) throw m.error;
      const it = await sb.from("desk_items").select("id,kind,data");
      if (it.error) throw it.error;
      const items = { clients: [], requests: [], comments: [], activity: [], columns: [] };
      it.data.forEach(r => items[r.kind] && items[r.kind].push(Object.assign({}, r.data, { id: r.id })));
      return { items, members: m.data };
    },
    async save(kind, o) {
      const { error } = await sb.from("desk_items").upsert({ id: o.id, kind, data: o, updated_at: now(), updated_by: S.me.email });
      if (error) toast("Could not save. Check your connection.");
    },
    async remove(kind, id) { const { error } = await sb.from("desk_items").delete().eq("id", id); if (error) toast("Could not delete."); },
  };
  const store = LIVE ? remote : local;
  /* ---------- undo: every change made in this browser session can be reverted, newest first ---------- */
  const U = { stack: [], cur: null, shadow: new Map(), busy: false };
  const snapAll = () => { U.shadow.clear(); KINDS.forEach(k => S.items[k].forEach(o => U.shadow.set(k + ":" + o.id, JSON.stringify(o)))); };
  function track(key, fn) {
    if (U.busy) return;
    if (!U.cur) { const g = U.cur = { items: [], label: "", ref: null, client: null }; setTimeout(() => { if (g.items.length) { U.stack.push(g); if (U.stack.length > 60) U.stack.shift(); } if (U.cur === g) U.cur = null; paintUndo(); }, 0); }
    if (!U.cur.items.some(x => x.key === key)) U.cur.items.push({ key, fn });
  }
  function trackItem(kind, id) {
    if (kind === "activity") return;
    const key = kind + ":" + id, prev = U.shadow.has(key) ? U.shadow.get(key) : null;
    track(key, () => {
      if (prev == null) { S.items[kind] = S.items[kind].filter(x => x.id !== id); U.shadow.delete(key); store.remove(kind, id); }
      else { const o = JSON.parse(prev), l = S.items[kind], i = l.findIndex(x => x.id === id); if (i < 0) l.push(o); else l[i] = o; U.shadow.set(key, prev); store.save(kind, o); }
    });
  }
  const save = (kind, o) => { trackItem(kind, o.id); if (kind !== "activity") U.shadow.set(kind + ":" + o.id, JSON.stringify(o)); return store.save(kind, o); };
  const removeItem = (kind, id) => { trackItem(kind, id); U.shadow.delete(kind + ":" + id); return store.remove(kind, id); };
  function paintUndo() {
    let b = $("#undo"); if (!S.me) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement("button"); b.id = "undo"; b.className = "undo"; b.dataset.act = "undo"; document.body.appendChild(b); }
    const g = U.stack[U.stack.length - 1], pt = window.DESK_I18N && window.DESK_I18N.get() === "pt";
    clearTimeout(U.hide);
    if (!g) { b.style.display = "none"; return; }
    b.style.display = "flex"; b.title = (pt ? "Desfazer: " : "Undo: ") + (g.label || (pt ? "última alteração" : "last change")) + " (Cmd/Ctrl + Z)";
    b.setAttribute("aria-label", pt ? "Desfazer" : "Undo");
    b.innerHTML = '<i class="ti ti-arrow-back-up"></i>';
    U.hide = setTimeout(() => { b.style.display = "none"; }, 6000);
  }
  function undoLast() {
    const g = U.stack.pop(); if (!g) return;
    U.busy = true; try { g.items.slice().reverse().forEach(e => e.fn()); } finally { U.busy = false; }
    if (!g.priv) log("undid: " + (g.label || "last change"), g.ref && get("requests", g.ref) ? g.ref : null, g.client);
    if (S.open && !get("requests", S.open)) S.open = null;
    if (S.client && !get("clients", S.client)) S.client = null;
    render(); paintUndo(); toast((window.DESK_I18N && window.DESK_I18N.get() === "pt" ? "Desfeito: " : "Undone: ") + (g.label || ""));
  }
  const get = (kind, id) => S.items[kind].find(x => x.id === id);
  const clientName = id => { const c = get("clients", id); return c ? c.name : id === "all" ? "All clients" : "No client"; };
  const first = n => String(n || "").split(" ")[0];
  const initials = n => String(n || "?").split(/\s+/).map(w => w[0]).slice(0, 2).join("").toUpperCase();

  function log(text, ref, client_id, from, to) {
    const a = { id: uid(), ref, client_id: client_id || null, actor: S.me.name, text, at: now() };
    if (from !== undefined || to !== undefined) { a.from = String(from == null ? "" : from); a.to = String(to == null ? "" : to); }
    S.items.activity.push(a); save("activity", a);
    if (U.cur && !U.busy && !U.cur.label) { U.cur.label = text; U.cur.ref = ref || null; U.cur.client = client_id || null; }
    const hb = $("#hbox"); if (hb && S.open && ref === S.open) hb.innerHTML = histList(S.items.activity.filter(x => x.ref === ref));
    const cb = $("#chbox"); if (cb && S.client && client_id === S.client) cb.innerHTML = histList(S.items.activity.filter(x => x.client_id === S.client));
  }
  /* One history row. Rows with a before/after value open on click. */
  function histRow(a, ctx) {
    const r = ctx && get("requests", a.ref);
    const line = `<time>${esc(fStamp(a.at))}</time><span><b>${esc(a.actor)}</b> ${esc(a.text)}${ctx && a.client_id ? " · " + esc(clientName(a.client_id)) : ""}${r ? " · " + esc(r.title || typeOf(r).label) : ""}</span>`;
    const go = r ? `<button class="btn sm ghost" data-act="open" data-id="${r.id}" style="margin-left:auto;flex:none"><i class="ti ti-arrow-up-right"></i></button>` : "";
    if (a.from === undefined) return `<div class="hist">${line}${go}</div>`;
    return `<details class="hist hd"><summary>${line}<i class="ti ti-chevron-down" style="margin-left:auto"></i>${go}</summary><div class="diff"><div><span>Before</span><p>${a.from ? mentions(a.from) : "<em>(empty)</em>"}</p></div><div><span>After</span><p>${a.to ? mentions(a.to) : "<em>(empty)</em>"}</p></div></div></details>`;
  }
  const histList = (l, ctx) => l.slice().sort((a, b) => b.at.localeCompare(a.at)).slice(0, 300).map(a => histRow(a, ctx)).join("") || `<div class="empty">Nothing yet</div>`;


  function hid(str) { let h1 = 0x811c9dc5, h2 = 0x1b873593; for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619) >>> 0; h2 = Math.imul(h2 + c, 2246822519) >>> 0; h2 ^= h2 >>> 13; } const x = (h1.toString(16).padStart(8, "0") + (h2 >>> 0).toString(16).padStart(8, "0") + h1.toString(16).padStart(8, "0")); return "51ac0000-0000-4000-8" + x.slice(0, 3) + "-" + x.slice(3, 15); }
  function seed() {
    const M = [["jeferson@clicklabpro.com", "Jeferson", "clicklab"], ["alex@realcolordesign.com", "Alex", "clicklab"], ["katarina@pineda.co", "Kat", "pineda"], ["athalia@leadkitchen.com", "Athalia", "pineda"], ["jess.gonzalez@pineda.co", "Jess", "pineda"], ["neeco.hernandez@pineda.co", "Neeco", "pineda"], ["javier.chavez@ryanpineda.com", "Javi", "pineda"]].map(m => ({ email: m[0], name: m[1], team: m[2] }));
    return { members: M, items: { clients: [], requests: [], comments: [], activity: [], columns: [] } };
  }
  /* Adds Slack items that this workspace has not seen yet. Never overwrites an edited item. */
  function mergeImport() {
    const I = window.DESK_IMPORT; if (!I) return 0;
    let seen = []; try { seen = JSON.parse(localStorage.getItem("voxdesk-seen") || "[]"); } catch (e) {}
    const S2 = new Set(seen); let n = 0;
    const li = (x, pre, i) => typeof x === "string" ? { id: hid(pre + i), label: x, done: false, url: "", by: "", at: "" } : { id: hid(pre + i), label: x.label, done: !!x.done, url: x.url || "", by: x.by || "", at: x.done ? I.synced_at : "" };
    const lk = (x, pre, i) => ({ id: hid(pre + "l" + i), label: x.label, url: x.url });
    I.clients.forEach(c => {
      const id = hid("client:" + c.key); if (S2.has(id) || get("clients", id)) return;
      const o = { id, key: c.key, name: c.name, brand: c.brand, am: c.am, tz: c.tz, slack: c.slack, notes: c.notes, src: "slack", links: (c.links || []).map((x, i) => lk(x, id, i)), deliverables: c.deliverables.map((x, i) => li(x, id, i)), requirements: REQS.map((l, i) => ({ id: hid(id + 'rq' + i), label: l, done: i % 3 === 0, url: '', by: i % 3 === 0 ? 'Pineda' : '', at: '' })) };
      S.items.clients.push(o); save("clients", o); S2.add(id); n++;
    });
    I.requests.forEach(r => {
      const id = hid("req:" + r.ts); if (S2.has(id) || get("requests", id)) return;
      const cid = r.client === "all" ? "all" : r.client ? hid("client:" + r.client) : "";
      const t = TYPES.find(x => x.id === r.type);
      let list = r.global ? I.clients.map(c => ({ label: c.name + (c.brand ? " · " + c.brand : ""), done: (r.done || []).includes(c.key), by: "Alex" })) : (r.checklist || t.list);
      if (r.allDone) list = list.map(x => ({ label: x.label || x, done: true, url: x.url || "", by: r.assignee }));
      const o = { id, client_id: cid, type: r.type, title: r.title, status: r.status, assignee: (r.tagged || [r.assignee]).filter(Boolean)[0] || "", assignees: (r.tagged || [r.assignee]).filter(Boolean), requester: r.requester || "", waiting_on: r.waiting_on || "", due_date: "", event_date: r.event_date || "", event_time: r.event_time || "", event_tz: r.event_tz || "America/Chicago", details: r.note || "", source_text: r.text || "", slack_url: r.slack || "", src: "slack", links: (r.links || []).map((x, i) => lk(x, id, i)), checklist: list.map((x, i) => li(x, id, i)), created_at: r.at, done_at: r.done_at || null };
      S.items.requests.push(o); save("requests", o);
      const a = { id: hid("act:" + r.ts), ref: id, client_id: cid, actor: r.requester || "Slack", text: "sent the request in Slack", at: r.at }; S.items.activity.push(a); save("activity", a);
      if (r.done_at) { const d = { id: hid("actd:" + r.ts), ref: id, client_id: cid, actor: r.assignee || "ClickLab", text: "set status to Done", at: r.done_at }; S.items.activity.push(d); save("activity", d); }
      S2.add(id); n++;
    });
    localStorage.setItem("voxdesk-seen", JSON.stringify([...S2]));
    return n;
  }

  /* ---------- small renderers ---------- */
  const asg = r => Array.isArray(r.assignees) ? r.assignees : (r.assignee ? [r.assignee] : []);
  /* Who moved the request between columns: last move of each person, oldest first. */
  const movers = r => { const m = new Map(); S.items.activity.filter(a => a.ref === r.id && /^set status to/.test(a.text)).sort((a, b) => a.at.localeCompare(b.at)).forEach(a => { m.delete(a.actor); m.set(a.actor, a); }); return [...m.values()]; };
  /* What Pineda must send before a launch. Stored per client in `requirements` (done = received). */
  const REQS = ["GHL access (sub-account)", "Copy · Webinar landing page", "Copy · Book a Call (VSL) page", "Copy · Homework page", "Brand assets or client website (logo, colours, photos)", "Booking calendar for Book a Call", "Copy · Reminder automation (SMS and email)", "Zoom registration link", "Webinar or masterclass date and time (with time zone)", "Extra questions for the application form", "Domain or subdomain connected to the CRM", "Founder voice memo for the reminder voicemail"];
  const newReqs = () => REQS.map(l => ({ id: uid(), label: l, done: false, url: "", by: "", at: "" }));
  const missing = c => c && Array.isArray(c.requirements) ? c.requirements.filter(x => !x.done) : [];
  const building = () => { const ids = new Set(S.items.requests.filter(r => r.type === "client" && r.status !== "done").map(r => r.client_id)); return S.items.clients.filter(c => ids.has(c.id) && missing(c).length).sort((a, b) => a.name.localeCompare(b.name)); };
  const START = ["GHL access (sub-account)", "Copy · Webinar landing page", "Copy · Book a Call (VSL) page", "Brand assets or client website (logo, colours, photos)"];
  function startBox(c) {
    if (!c || !Array.isArray(c.requirements)) return "";
    const m = missing(c), block = m.filter(x => START.includes(x.label)), rest = m.filter(x => !START.includes(x.label));
    return `<div class="stb ${block.length ? "no" : "yes"}"><div class="sth"><i class="ti ti-${block.length ? "lock" : "player-play"}"></i><b>${block.length ? "Cannot start yet" : "Ready to start"}</b></div>
      ${block.length ? `<span class="lab">Needed to start</span><ul>${block.map(x => `<li class="cl">${esc(x.label)}</li>`).join("")}</ul>` : ""}
      ${rest.length ? `<span class="lab">Needed before launch</span><ul class="soft">${rest.map(x => `<li class="cl">${esc(x.label)}</li>`).join("")}</ul>` : ""}</div>`;
  }
  const missPill = c => { const m = missing(c); return m.length ? `<span class="pill r" title="${esc(m.map(x => x.label).join("\n"))}"><i class="ti ti-alert-triangle"></i><span>Missing from Pineda</span><b data-i18n>${m.length}</b></span>` : ""; };
  /* News for a client: the open cards that got something from Slack and nobody marked as seen yet. */
  const newsOf = c => S.items.requests.filter(r => r.client_id === c.id && r.status !== "done" && r.news).sort((a, b) => String(b.news.at).localeCompare(String(a.news.at)));
  function missBanner() {
    const hot = S.items.clients.filter(c => S.items.requests.some(r => r.client_id === c.id && r.type === "client" && r.status !== "done") && newsOf(c).length);
    const l = [...new Set([...building(), ...hot])].filter(c => !S.filter || c.id === S.filter).sort((a, b) => (newsOf(b).length ? 1 : 0) - (newsOf(a).length ? 1 : 0) || a.name.localeCompare(b.name)); if (!l.length) return "";
    const mine = S.me.team === "pineda", tot = l.reduce((a, c) => a + missing(c).length, 0);
    return `<div class="missb"><div class="mbh"><i class="ti ti-alert-triangle"></i><b>${mine ? "Waiting on you to launch" : "Waiting on Pineda to launch"}</b><span class="pill r" data-i18n>${tot}</span><button class="btn sm ghost" data-act="mbtog" style="margin-left:auto"><i class="ti ti-chevron-${S.mbOpen ? "up" : "down"}"></i><span>${S.mbOpen ? "Hide" : "Show items"}</span></button></div>
      <div class="mbc">${l.map(c => { const nw = newsOf(c), m = missing(c); return `<button class="mbi${nw.length ? " y" : ""}" data-act="${nw.length ? "open" : "client"}" data-id="${nw.length ? nw[0].id : c.id}" data-go="1" title="${esc(nw.length ? nw[0].news.text || "" : m.map(x => x.label).join("\n"))}">${nw.length ? `<span class="stc y" style="margin:0 6px 0 0"><i></i></span>` : ""}<b class="cl">${esc(c.name)}</b><small class="sub">${esc(c.brand || "")}</small>${m.length ? `<span class="pill ${nw.length ? "a" : "r"}" data-i18n>${m.length}</span>` : `<span class="pill g"><i class="ti ti-check"></i><span>All received</span></span>`}${nw.length ? `<div class="mbn cl"><i class="ti ti-bell-ringing"></i> ${esc((nw[0].news.text || "").slice(0, 90))} · <span data-i18n>${esc(fStamp(nw[0].news.at))}</span></div>` : ""}${S.mbOpen && m.length ? `<ul>${m.map(x => `<li class="cl">${esc(x.label)}</li>`).join("")}</ul>` : ""}</button>`; }).join("")}</div></div>`;
  }
  /* ---------- validator (level 1): the desk-validate function opens the pages and checks them ---------- */
  const VB = new Set();
  const valBtn = (k, id, text) => `<button class="vbtn${text ? " wide" : ""}${VB.has(id) ? " busy" : ""}" data-act="validate" data-k="${k}" data-id="${id}" title="Validate: open the pages and check date, form, links and leftovers" aria-label="Validate"><i class="ti ti-${VB.has(id) ? "loader-2" : "shield-check"}"></i>${text ? `<span>${VB.has(id) ? "Checking…" : "Validate"}</span>` : ""}</button>`;
  const valPill = o => { const v = o && o.validation; return !v ? "" : v.verdict === "approved" ? `<span class="pill g" title="Validated by ${esc(v.by)} · ${esc(fStamp(v.at))}"><i class="ti ti-shield-check"></i><span>Approved</span>${v.warns ? `<b data-i18n>${v.warns}!</b>` : ""}</span>` : `<span class="pill r" title="Validated by ${esc(v.by)} · ${esc(fStamp(v.at))}"><i class="ti ti-shield-x"></i><span>Not approved</span><b data-i18n>${v.fails}</b></span>`; };
  /* The report shows the problems. What passed is folded in one line for each page. */
  function valBody(o) {
    const v = o && o.validation; if (!v) return "";
    const by = {}; v.checks.forEach(c => (by[c.page] = by[c.page] || []).push(c));
    const ic = { warn: ["alert-triangle", "var(--ambar)"], fail: ["circle-x", "var(--vermelho)"], miss: ["circle-x", "var(--vermelho)"] };
    const z = v.event && (v.event.tz || "America/Chicago"), when = v.event && v.event.date ? fDue(v.event.date) + (v.event.time ? " · " + fTime(evUTC({ event_date: v.event.date, event_time: v.event.time, event_tz: z }), z) + " " + zAbbr(z) : "") : "";
    return `${when || (v.urls || []).length ? `<div class="vmeta">${when ? `<span class="pill o" data-i18n><i class="ti ti-broadcast"></i>${esc(when)}</span>` : ""}${(v.urls || []).map(u => `<a class="pill" href="${esc(u.url)}" target="_blank" rel="noopener" title="${esc(u.url)}"><i class="ti ti-external-link"></i><span>${esc(u.label)}</span></a>`).join("")}</div>` : ""}` +
      Object.keys(by).map(pg => { const bad = by[pg].filter(c => c.level !== "ok"), ok = by[pg].filter(c => c.level === "ok");
        return `<div class="vpg"><div class="vph"><span class="cl">${esc(pg)}</span>${bad.length ? "" : `<span class="pill g"><i class="ti ti-check"></i><span>All good</span></span>`}</div>${bad.map(c => `<div class="vck ${c.level}"><i class="ti ti-${(ic[c.level] || ic.warn)[0]}" style="color:${(ic[c.level] || ic.warn)[1]}"></i><span><b>${esc(c.name)}</b><small class="cl">${mentions(c.detail || "")}</small></span></div>`).join("")}${ok.length ? `<details class="vok"><summary><i class="ti ti-circle-check"></i><b data-i18n>${ok.length}</b><span>passed</span><i class="ti ti-chevron-down ch"></i></summary>${ok.map(c => `<div class="vokr"><b>${esc(c.name)}</b><small class="cl">${mentions(c.detail || "")}</small></div>`).join("")}</details>` : ""}</div>`; }).join("");
  }
  /* The Validate box: the two pages and the launch date. The person confirms the date before the run. */
  const VROLES = [["optin", "Webinar opt-in"], ["bac", "Book a Call"], ["homework", "Homework"], ["replay", "Replay"], ["confirm", "Confirmation page"], ["other", "Other page"]];
  function vqHTML() {
    const q = S.vq; if (!q) return "";
    const z = q.tz || "America/Chicago", u = q.date ? evUTC({ event_date: q.date, event_time: q.time, event_tz: z }) : null;
    const when = q.date ? fDue(q.date) + (q.time ? " · " + fTime(u, z) + " " + zAbbr(z) : "") : "";
    return `<div class="veil mid" data-act="vqclose" style="z-index:35"><div class="modal vqm" data-stop>
      <div class="dh"><i class="ti ti-shield-check" style="font-size:22px;color:var(--verde)"></i><span class="ttl">Validate</span><span class="sp"></span><button class="btn ghost sm" data-act="vqclose"><i class="ti ti-x"></i></button></div>
      <div class="sub cl" style="margin:-6px 0 14px">${esc(q.name)}</div>
      <span class="lab">What is each page?</span>
      ${q.pages.map((pg, i) => `<div class="vqp"><select class="sel" data-vqp="${i}" data-vk="role" aria-label="What is this page?">${VROLES.map(x => opt(x[0], x[1], pg.role)).join("")}</select><input class="inp" data-vqp="${i}" data-vk="url" value="${esc(pg.url)}" placeholder="https://" autocomplete="off" spellcheck="false">${q.pages.length > 1 ? `<button class="btn ghost sm" data-act="vqdel" data-i="${i}" aria-label="Remove"><i class="ti ti-x"></i></button>` : "<span></span>"}</div>`).join("")}
      ${q.pages.length < 6 ? `<button class="btn sm ghost" data-act="vqadd"><i class="ti ti-plus"></i><span>Add page</span></button>` : ""}
      ${q.pages.some(x => x.role === "optin") ? "" : `<div class="note" style="margin:10px 0 0"><i class="ti ti-info-circle"></i> <span>For this kind of page the validator checks the structure only: buttons, sizes, page standard, texts and links.</span></div>`}
      <div class="vqd"${q.pages.some(x => x.role === "optin") ? "" : ' style="display:none"'}><label class="vqc"><input type="checkbox" data-vq="useDate"${q.useDate ? " checked" : ""}><span>Check the launch date on the opt-in page</span></label>
        ${q.useDate ? `<div style="display:grid;grid-template-columns:1.2fr 1fr 1.2fr;gap:8px;margin-top:10px"><input type="date" class="inp" data-vq="date" value="${esc(q.date)}"><input type="time" class="inp" data-vq="time" value="${esc(q.time)}"><select class="sel" data-vq="tz">${zoneOpts(z)}</select></div>
        <div class="vqw${when ? "" : " no"}"><i class="ti ti-alert-circle"></i>${when ? `<span><span>Confirm the launch date</span>: <b data-i18n>${esc(when)}</b></span>` : `<span>Set the launch date</span>`}</div>` : ""}</div>
      <details class="vqi"><summary><i class="ti ti-list-check"></i><span>What the validator checks</span></summary><ul><li>Launch date and time on the opt-in page. Old dates left on the page.</li><li>Buttons: the name of each one and if each one has a valid action.</li><li>Button size on desktop and on mobile, against the standard.</li><li>Page standard on desktop and on mobile: font, text sizes, title, description, favicon.</li><li>Form: the fields and if every field is required.</li><li>Texts: placeholder text and the name or the link of another client.</li><li>Homework, replay and other pages: the structure only. No date and no form rule.</li></ul></details>
      <div class="err" id="vqerr"></div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px"><button class="btn" data-act="vqclose">Cancel</button><button class="btn pri" data-act="vqgo"><i class="ti ti-shield-check"></i><span>${q.useDate && q.pages.some(x => x.role === "optin") ? "The date is correct · Validate" : "Validate"}</span></button></div></div></div>`;
  }
  function valReport(o, open) {
    const v = o && o.validation; if (!v) return "";
    const by = {}; v.checks.forEach(c => (by[c.page] = by[c.page] || []).push(c));
    const ic = { ok: ["circle-check", "var(--verde)"], warn: ["alert-triangle", "var(--ambar)"], fail: ["circle-x", "var(--vermelho)"], miss: ["circle-x", "var(--vermelho)"] }, pm = v.checks.filter(c => c.level === "miss").length;
    return `<details class="panel vrep ${v.verdict}" ${open || v.verdict !== "approved" ? "open" : ""}><summary><i class="ti ti-shield-${v.verdict === "approved" ? "check" : "x"}"></i><b>${v.verdict === "approved" ? "Validation: approved" : "Validation: not approved"}</b><span class="pill ${v.fails ? "r" : "g"}" data-i18n>${v.fails} ✕</span><span class="pill ${v.warns - pm ? "a" : ""}" data-i18n>${v.warns - pm} !</span>${pm ? `<span class="pill r"><span>Missing from Pineda</span><b data-i18n>${pm}</b></span>` : ""}<small data-i18n>${esc(v.by)} · ${esc(fStamp(v.at))}</small><i class="ti ti-chevron-down" style="margin-left:auto"></i></summary>
      ${valBody(o)}</details>`;
  }
  /* What Pineda sent and what is missing, inside the request card. Missing items first, in red. */
  function pinedaBox(c) {
    if (!c || !Array.isArray(c.requirements) || !c.requirements.length) return "";
    const m = missing(c), n = c.requirements.length;
    return `<div class="sec panel reqp pbx${m.length ? " bad" : ""}"><h3><i class="ti ti-${m.length ? "alert-triangle" : "circle-check"}"></i><span>Needed from Pineda to launch</span><span class="pill ${m.length ? "r" : "g"}" data-i18n style="margin-left:auto;letter-spacing:0;text-transform:none">${n - m.length} / ${n}</span></h3>
      ${[...m, ...c.requirements.filter(x => x.done)].map(x => `<div class="vck ${x.done ? "ok" : "miss"}"><i class="ti ti-${x.done ? "circle-check" : "circle-x"}" style="color:var(--${x.done ? "verde" : "vermelho"})"></i><span><b class="cl">${esc(x.label)}</b>${x.done ? "" : `<small>Not received yet</small>`}</span>${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener" title="${esc(x.url)}"><i class="ti ti-external-link"></i></a>` : ""}</div>`).join("")}</div>`;
  }
  /* ---------- GHL link + help ---------- */
  const ghlBtn = (c, always) => c && c.ghl ? `<a class="btn sm ghl" href="${esc(c.ghl)}" target="_blank" rel="noopener" title="Open the client's GoHighLevel account"><i class="ti ti-external-link"></i><span data-i18n>GHL</span></a>` : c && always ? `<span class="pill" title="Paste the GHL account link in Details">No GHL link</span>` : "";
  /* The time zone set inside the client's GHL account. Shown wherever the client shows. */
  const gAbbr = z => ({ PT: "PST", MT: "MST", CT: "CST", ET: "EST" }[zAbbr(z)] || zAbbr(z));
  const gzPill = (c, warn) => c && c.ghl_tz ? `<span class="pill tzp" title="${esc(c.ghl_name ? "GHL account: " + c.ghl_name + " · " : "")}Time zone set in this client's GHL account: ${esc(zName(c.ghl_tz))}"><i class="ti ti-world"></i><span data-i18n>GHL ${esc(gAbbr(c.ghl_tz))}</span></span>` : c && warn ? `<span class="pill a" title="Open the client and set the time zone of the GHL account"><i class="ti ti-world-off"></i><span>GHL time zone not set</span></span>` : "";
  const gzOpts = cur => opt("", "Not set", cur || "") + GZONES.map(z => opt(z[0], gAbbr(z[0]) + " · " + z[2], cur)).join("");
  const HELPKEY = { board: ["board", "card"], clients: ["clients"], list: ["list"], dash: ["dash"], notes: ["notes"], calendar: ["calendar"], history: ["history"] };
  function helpHTML() {
    const H = window.DESK_HELP; if (!H || !S.help) return "";
    const L = H[window.DESK_I18N && window.DESK_I18N.get() === "pt" ? "pt" : "en"], keys = S.help === "all" ? H.order : (HELPKEY[S.help] || ["start"]);
    return `<div class="veil mid" data-act="helpclose"><div class="modal helpm" data-stop data-i18n><div class="dh"><i class="ti ti-info-circle" style="font-size:22px;color:var(--laranja)"></i><span class="ttl">${esc(S.help === "all" ? L.title : L.open)}</span><span class="sp"></span><button class="btn ghost sm" data-act="helpclose"><i class="ti ti-x"></i></button></div>
      ${keys.map(k => `<div class="hsec"><h4>${esc(L[k][0])}</h4><ul>${L[k][1].map(x => `<li>${x}</li>`).join("")}</ul></div>`).join("")}
      ${S.help === "all" ? "" : `<button class="btn sm" data-act="help" data-h="all" style="margin-top:6px"><i class="ti ti-book"></i>${esc(L.all)}</button>`}</div></div>`;
  }
  function confirmHTML() {
    const q = S.confirm; if (!q) return "";
    const o = get(q.k, q.id); if (!o) return "";
    const pt = window.DESK_I18N && window.DESK_I18N.get() === "pt", isC = q.k === "clients";
    const name = isC ? o.name + (o.brand ? " · " + o.brand : "") : clientName(o.client_id) + " · " + (o.title || typeOf(o).label);
    return `<div class="veil mid" data-act="delcancel" style="z-index:40"><div class="modal delm" data-stop data-i18n><div class="dh"><i class="ti ti-alert-triangle" style="font-size:22px;color:var(--vermelho)"></i><span class="ttl">${pt ? (isC ? "Apagar este cliente?" : "Apagar este pedido?") : (isC ? "Delete this client?" : "Delete this request?")}</span></div>
      <p class="delname">${esc(name)}</p>
      <p class="note" style="margin:0 0 12px">${pt ? (isC ? "O cliente sai do painel. Os pedidos dele continuam no histórico." : "O pedido sai do quadro, do checklist e do calendário. O histórico continua.") : (isC ? "The client leaves the board. Its requests stay in the history." : "The request leaves the board, the checklist and the calendar. The history stays.")}</p>
      <span class="lab">${pt ? "Para confirmar, escreva DELETE" : "To confirm, type DELETE"}</span>
      <input class="inp" id="delword" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="DELETE">
      <div class="err" id="delerr"></div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px"><button class="btn" data-act="delcancel">${pt ? "Cancelar" : "Cancel"}</button><button class="btn delb" id="delbtn" data-act="delgo"><i class="ti ti-trash"></i>${pt ? "Apagar" : "Delete"}</button></div></div></div>`;
  }
  const typeOf = r => TYPES.find(t => t.id === r.type) || TYPES[1];
  const prog = l => { const n = (l || []).length, d = (l || []).filter(x => x.done).length; return { n, d, pct: n ? Math.round(d / n * 100) : 0 }; };
  const opt = (v, l, cur) => `<option value="${esc(v)}"${v === cur ? " selected" : ""}>${esc(l)}</option>`;
  const memberOpts = (cur, blank) => opt("", blank || "Nobody", cur || "") + [...new Set(S.members.map(m => m.name))].map(n => opt(n, n, cur)).join("");
  const clientOpts = (cur, all) => (all ? opt("all", "All clients", cur) : "") + S.items.clients.slice().sort((a, b) => a.name.localeCompare(b.name)).map(c => opt(c.id, c.name + (c.brand ? " · " + c.brand : ""), cur)).join("");
  const zoneOpts = (cur, blank) => (blank ? opt("", "Not set", cur || "") : "") + ZONES.map(z => opt(z[0], z[2] + " (" + z[1] + ")", cur)).join("");
  const mentions = t => esc(t).replace(/@([A-Za-zÀ-ÿ]+)/g, (m, n) => S.members.some(x => first(x.name).toLowerCase() === n.toLowerCase()) ? `<span class="at">@${n}</span>` : m).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>').replace(/\n/g, "<br>");

  function listHTML(kind, id, field, ph) {
    const o = get(kind, id), l = o[field] || [];
    return l.map(it => `<div class="li${it.done ? " done" : ""}">
      <button class="chk${it.done ? " on" : ""}" data-act="tgl" data-k="${kind}" data-id="${id}" data-fld="${field}" data-it="${it.id}" aria-label="Mark done">${it.done ? '<i class="ti ti-check"></i>' : ""}</button>
      <input class="bare lt" value="${esc(it.label)}" data-li="label" data-k="${kind}" data-id="${id}" data-fld="${field}" data-it="${it.id}">
      <input class="bare lu" value="${esc(it.url || "")}" placeholder="Add link" data-li="url" data-k="${kind}" data-id="${id}" data-fld="${field}" data-it="${it.id}">
      ${it.url ? `<a class="x" href="${esc(it.url)}" target="_blank" rel="noopener" aria-label="Open link"><i class="ti ti-external-link"></i></a>` : ""}
      ${it.done && it.by ? `<span class="who">${esc(first(it.by))}</span>` : ""}
      <button class="x" data-act="lidel" data-k="${kind}" data-id="${id}" data-fld="${field}" data-it="${it.id}" aria-label="Remove"><i class="ti ti-x"></i></button></div>`).join("") +
      `<div class="add"><input class="inp" placeholder="${esc(ph)}" data-add="${kind}|${id}|${field}"><button class="btn sm" data-act="liadd" data-k="${kind}" data-id="${id}" data-fld="${field}"><i class="ti ti-plus"></i>Add</button>${l.length ? `<button class="btn sm${l.every(x => x.done) ? "" : " pri"}" data-act="allchk" data-k="${kind}" data-id="${id}" data-fld="${field}"><i class="ti ti-${l.every(x => x.done) ? "square" : "checks"}"></i><span>${l.every(x => x.done) ? "Uncheck all" : "Check all"}</span></button>` : ""}</div>`;
  }
  function linksHTML(kind, id) {
    const o = get(kind, id), l = o.links || [];
    return l.map(it => `<div class="li"><i class="ti ti-link" style="color:var(--laranja)"></i>
      <input class="bare" style="width:130px;flex:none" value="${esc(it.label)}" placeholder="Name" data-li="label" data-k="${kind}" data-id="${id}" data-fld="links" data-it="${it.id}">
      <input class="bare" style="color:var(--brasa)" value="${esc(it.url)}" placeholder="https://" data-li="url" data-k="${kind}" data-id="${id}" data-fld="links" data-it="${it.id}">
      ${it.url ? `<a class="x" href="${esc(it.url)}" target="_blank" rel="noopener" aria-label="Open link"><i class="ti ti-external-link"></i></a>` : ""}
      <button class="x" data-act="lidel" data-k="${kind}" data-id="${id}" data-fld="links" data-it="${it.id}" aria-label="Remove"><i class="ti ti-x"></i></button></div>`).join("") +
      `<div class="add"><input class="inp" placeholder="Paste a link (Drive, page, Zoom, doc)" data-add="${kind}|${id}|links"><button class="btn sm" data-act="liadd" data-k="${kind}" data-id="${id}" data-fld="links"><i class="ti ti-plus"></i>Add</button></div>`;
  }
  /* When the request was made: the latest Slack message for this card, or the creation time. */
  const reqAt = r => r.requested_at || r.created_at || "";
  /* Two sources, two looks: orange = request written in Slack; teal = date that came from the Forecast Sheet. */
  const isSheetU = u => !!u && (u.by === "Forecast Sheet" || /docs\.google\.com\/spreadsheets/.test(u.url || ""));
  const sheetUs = r => (r.updates || []).filter(isSheetU);
  const sheetOf = r => r.src === "sheet" || !!r.sheet || sheetUs(r).length > 0;
  /* The sheet link comes from the data (only signed-in people load it). It is not written in the public code. */
  const sheetLink = r => { const own = r && ((r.sheet && r.sheet.url) || (sheetUs(r).slice(-1)[0] || {}).url); if (own) return own; for (const x of S.items.requests) { if (x.sheet && x.sheet.url) return x.sheet.url; const u = sheetUs(x).find(u => u.url); if (u) return u.url; } return ""; };
  const sheetBtn = (r, label) => { const l = sheetLink(r); return l ? `<a class="shb" href="${esc(l)}" target="_blank" rel="noopener" title="Open the Forecast Sheet in a new tab"><i class="ti ti-table"></i><span>${label || "Check sheet"}</span><i class="ti ti-external-link"></i></a>` : ""; };
  const sheetText = t => String(t || "").replace(/^Forecast Sheet\s*·\s*/, "");
  const clip = (t, n) => t.length > n ? t.slice(0, n) + "…" : t;
  /* Column order: a new request (no manual priority yet) goes first, newest first. Cards moved by hand keep their order below. */
  const byRank = (a, b) => ((a.rank == null ? -1 : a.rank) - (b.rank == null ? -1 : b.rank)) || reqAt(b).localeCompare(reqAt(a));
  /* Extra board columns. A card with "col" shows in that column until it is done. */
  const cols = () => S.items.columns.slice().sort((a, b) => (a.pos || 0) - (b.pos || 0) || String(a.created_at).localeCompare(String(b.created_at)));
  const colOf = r => r.col && r.status !== "done" ? get("columns", r.col) || null : null;
  const inCol = (r, st, sub) => st.slice(0, 4) === "col:" ? (colOf(r) || {}).id === st.slice(4) : !colOf(r) && r.status === st && (!sub || (sub === "client") === (r.type === "client"));
  function setCol(r, id) {
    const was = colOf(r), c = id ? get("columns", id) : null; if ((was ? was.id : "") === (c ? c.id : "")) return;
    if (c) { r.col = c.id; if (r.status === "done") { r.status = "doing"; r.done_at = null; } if (c.owner && !asg(r).includes(c.owner)) { r.assignees = [...asg(r), c.owner]; r.assignee = r.assignees[0]; } } else delete r.col;
    save("requests", r); log(c ? 'moved to the column "' + c.label + '"' + (c.owner ? " · owner " + c.owner : "") : 'left the column "' + (was ? was.label : "") + '"', r.id, r.client_id, was ? was.label : "", c ? c.label : "");
  }
  function colsHTML() {
    if (!S.colm) return "";
    const l = cols();
    return `<div class="veil mid" data-act="colclose"><div class="modal" data-stop>
      <div class="dh"><i class="ti ti-layout-columns" style="font-size:22px;color:var(--laranja)"></i><span class="ttl">Board columns</span><span class="sp"></span><button class="btn ghost sm" data-act="colclose"><i class="ti ti-x"></i></button></div>
      <p class="note" style="margin:0 0 14px">Add your own columns to the Requests board. Each column can have an owner. A card that enters the column is assigned to the owner.</p>
      ${l.map(c => `<div class="colr"><input type="color" value="${esc(c.color || "#C9A8FF")}" data-cf="color" data-id="${c.id}" title="Colour" aria-label="Colour"><input class="inp" value="${esc(c.label)}" data-cf="label" data-id="${c.id}" placeholder="Column name"><select class="sel" data-cf="owner" data-id="${c.id}">${memberOpts(c.owner, "No owner")}</select><span class="pill" data-i18n title="Cards in this column">${S.items.requests.filter(r => (colOf(r) || {}).id === c.id).length}</span><button class="btn ghost sm" data-act="coldel" data-id="${c.id}" aria-label="Delete column"><i class="ti ti-trash"></i></button></div>`).join("") || `<div class="empty" style="margin-bottom:10px">No extra column yet</div>`}
      <span class="lab" style="margin-top:14px;display:block">New column</span>
      <div class="colr"><input class="inp" id="colname" placeholder="Column name"><select class="sel" id="colowner">${memberOpts("", "No owner")}</select><button class="btn pri" data-act="coladd"><i class="ti ti-plus"></i>Add column</button></div>
      <div class="err" id="colerr"></div></div></div>`;
  }
  /* One colour for each card. Yellow = something arrived from Slack and nobody marked it as seen yet. */
  function stateOf(r) {
    if (r.status === "done") return ["g", "Done"];
    if (r.news) return ["y", "New from Slack"];
    if (r.status === "tested") return ["g", "Updated & tested"];
    if (r.type === "client" && missing(get("clients", r.client_id)).length) return ["r", "Missing material"];
    if (r.status === "info" || r.waiting_on) return ["b", "On hold"];
    if (r.status === "doing") return ["o", "In progress"];
    return ["w", "Not started"];
  }
  const stChip = r => { const s = stateOf(r); return `<span class="stc ${s[0]}"><i></i><span>${s[1]}</span></span>`; };
  const newsHTML = (r, full) => r.news ? `<div class="nw${full ? " sec" : ""}"><i class="ti ti-bell-ringing"></i><span><b>${esc(r.news.by || "Slack")}</b><small data-i18n>${esc(fStamp(r.news.at))}</small><span class="cl">${esc(full || (r.news.text || "").length <= 120 ? r.news.text || "" : r.news.text.slice(0, 120) + "…")}</span></span>${full ? `<button class="btn sm" data-act="seen" data-id="${r.id}"><i class="ti ti-check"></i><span>Mark as seen</span></button>` : ""}</div>` : "";
  /* One card per client launch. The open "launch" and "client" requests of the same client (Slack + Forecast Sheet) show as ONE card.
     The lead is the build card, then the request furthest along, then the one with a webinar date, then the newest. The others stay linked inside the lead. */
  const GT = ["launch", "client"], ST_RANK = { tested: 3, doing: 2, info: 1, new: 0 };
  const grpKey = r => r.status !== "done" && !r.merged_into && GT.includes(r.type) && r.client_id && r.client_id !== "all" ? r.client_id : "";
  const groupOf = r => { const k = grpKey(r); if (!k) return [r]; return S.items.requests.filter(x => grpKey(x) === k).sort((a, b) => (b.type === "client") - (a.type === "client") || (ST_RANK[b.status] || 0) - (ST_RANK[a.status] || 0) || (!!b.event_date) - (!!a.event_date) || reqAt(b).localeCompare(reqAt(a))); };
  const isLead = r => groupOf(r)[0].id === r.id;
  const linked = r => groupOf(r).filter(x => x.id !== r.id);
  const fromSlack = r => r.src === "slack" || (!!r.source_text && r.src !== "sheet") || (r.updates || []).some(u => !isSheetU(u));
  /* Merge request o into request r: o's Slack text or sheet date becomes an update of r, its open steps and links move to r, and o closes. */
  function mergeInto(r, o) {
    const sh = o.src === "sheet", at = reqAt(o) || now();
    const lead = { at, by: sh ? "Forecast Sheet" : o.requester || "Slack", text: sh ? (o.source_text || "Forecast Sheet · " + (o.title || "")) : o.source_text || o.title || "", url: sh ? sheetLink(o) || "" : o.slack_url || "" };
    r.updates = [...(r.updates || []), ...(lead.text ? [lead] : []), ...(o.updates || [])].sort((a, b) => String(a.at).localeCompare(String(b.at)));
    if (o.sheet && !r.sheet) r.sheet = o.sheet;
    /* The Forecast Sheet is the truth for the webinar date. A Slack card only gives its date when this card has none. */
    if (o.event_date && (sh || !r.event_date) && (o.event_date !== r.event_date || (o.event_time || "") !== (r.event_time || ""))) {
      const was = r.event_date ? r.event_date + (r.event_time ? " " + r.event_time : "") : "";
      r.event_date = o.event_date; r.event_time = o.event_time || ""; r.event_tz = o.event_tz || r.event_tz;
      log("changed the webinar date", r.id, r.client_id, was, r.event_date + (r.event_time ? " " + r.event_time : ""));
    }
    const has = new Set((r.checklist || []).map(x => x.label));
    r.checklist = [...(r.checklist || []), ...(o.checklist || []).filter(x => !has.has(x.label))];
    const urls = new Set((r.links || []).map(x => x.url));
    r.links = [...(r.links || []), ...(o.links || []).filter(x => !urls.has(x.url))];
    r.assignees = [...new Set([...asg(r), ...asg(o)])]; r.assignee = r.assignees[0] || "";
    if (o.news && (!r.news || String(o.news.at) > String(r.news.at))) r.news = o.news;
    if (at > reqAt(r)) r.requested_at = at;
    save("requests", r); log('merged the card "' + (o.title || typeOf(o).label) + '" into this card', r.id, r.client_id);
    o.merged_into = r.id; o.status = "done"; o.done_at = now(); delete o.news;
    save("requests", o); log('was merged into the card "' + (r.title || typeOf(r).label) + '"', o.id, o.client_id);
  }
  /* Inside the card: the other requests of the same launch, with a button to merge each one. */
  function linkedHTML(r) {
    const l = linked(r); if (!l.length) return "";
    return `<div class="sec lkd"><h3><i class="ti ti-stack-2"></i><span>Same launch</span><span class="pill" data-i18n>${l.length + 1}</span></h3>
      <p class="note" style="margin:0 0 8px">These requests are for the same client and show as one card on the board. Merge them to keep one task.</p>
      ${l.map(x => `<div class="lkr"><i class="ti ti-${x.src === "sheet" ? "table" : "brand-slack"}"></i><button class="lnk" data-act="open" data-id="${x.id}"><span class="cl">${esc(x.title || typeOf(x).label)}</span><small>${esc(x.src === "sheet" ? "Forecast Sheet" : x.requester || "Slack")}${reqAt(x) ? " · " + esc(fStamp(reqAt(x))) : ""}</small></button><button class="btn sm" data-act="merge" data-id="${r.id}" data-o="${x.id}" title="Move this request into the open card and close it"><i class="ti ti-arrow-merge"></i><span>Merge here</span></button></div>`).join("")}</div>`;
  }
  /* Short date for the small card: day and time in the webinar time zone. The other zones show on hover. */
  function whenShort(r) {
    const u = evUTC(r); if (u == null) return "";
    const z = r.event_tz || "America/Chicago", c = get("clients", r.client_id), gz = c && c.ghl_tz;
    const tip = r.event_time ? [MYLABEL + ": " + fDay(u, MYZ) + " · " + fTime(u, MYZ, BR), gz ? "GHL: " + fDay(u, gz) + " · " + fTime(u, gz) + " " + zAbbr(gz) : ""].filter(Boolean).join("\n") : "Time not set";
    const d = new Date(u).toLocaleDateString("en-US", { timeZone: z, month: "short", day: "numeric" }), h = r.event_time ? fTime(u, z).replace(":00", "") + " " + zAbbr(z) : "";
    return `<span class="ccw" title="${esc(fDay(u, z) + (r.event_time ? " · " + fTime(u, z) + " " + zAbbr(z) : "") + "\n" + tip)}"><i class="ti ti-broadcast"></i>${esc(d)}${h ? " · " + esc(h) : ""}</span>`;
  }
  /* The small card on the board: client, task, date and small icons. Everything else is inside the card (click to open). */
  function cardHTML(r, pos) {
    const g = groupOf(r), p = prog(g.flatMap(x => x.checklist || [])), t = typeOf(r), late = r.due_date && r.due_date < today() && r.status !== "done" && r.status !== "tested";
    const nw = g.find(x => x.news), st = nw && r.status !== "done" ? ["y", "New from Slack"] : stateOf(r), ev = g.find(x => evUTC(x) != null) || r;
    const sl = g.some(fromSlack), sh = g.some(sheetOf);
    return `<div class="card cc st-${st[0]}" draggable="true" data-act="open" data-id="${r.id}" title="${esc(st[1])}">
      <div class="cch">${typeof pos === "number" && r.status !== "done" ? `<span class="rk" title="Priority ${pos + 1}">${pos + 1}</span>` : ""}<span class="cl">${esc(clientName(r.client_id))}</span>${nw ? `<i class="ti ti-bell-ringing nwb" title="${esc((nw.news.by || "Slack") + " · " + (nw.news.text || ""))}"></i>` : ""}<button class="chk${r.status === "done" ? " on" : ""}" data-act="quick" data-id="${r.id}" title="${r.status === "done" ? "Reopen" : g.length > 1 ? "Mark the " + g.length + " linked requests as done" : "Mark as done"}" aria-label="Mark as done">${r.status === "done" ? '<i class="ti ti-check"></i>' : ""}</button></div>
      <div class="cct">${esc(r.title || t.label)}</div>
      <div class="ccm"><i class="ti ${t.icon}" title="${esc(t.label)}"></i>${whenShort(ev)}${r.due_date ? `<span class="${late ? "late" : ""}" title="Due date">Due ${esc(fDue(r.due_date))}</span>` : ""}${p.n ? `<span title="Steps done">${p.d}/${p.n}</span>` : ""}
        <span class="ccs">${g.length > 1 ? `<span class="lk" title="${esc(g.length + " requests for this launch in one card:\n" + g.map(x => "· " + (x.title || typeOf(x).label) + (x.src === "sheet" ? " (sheet)" : " (Slack)")).join("\n"))}"><i class="ti ti-stack-2"></i>${g.length}</span>` : ""}${sl ? `<i class="ti ti-brand-slack" title="Has Slack requests"></i>` : ""}${sh ? `<i class="ti ti-table sh" title="Date from the Forecast Sheet"></i>` : ""}${asg(r).map(n => `<span class="av" title="Assigned to ${esc(n)}">${esc(initials(n))}</span>`).join("")}</span></div></div>`;
  }

  /* Client filter: one chip per client with open requests. The choice is kept in this browser. */
  function clientBar(base) {
    const open = base.filter(r => r.status !== "done" && r.client_id && r.client_id !== "all"), m = new Map();
    open.forEach(r => { const o = m.get(r.client_id) || { n: 0, news: false }; o.n++; if (groupOf(r).some(x => x.news)) o.news = true; m.set(r.client_id, o); });
    if (S.filter && !m.has(S.filter)) m.set(S.filter, { n: 0, news: false });
    const l = [...m].map(([id, o]) => ({ id, ...o, name: clientName(id) })).sort((a, b) => a.name.localeCompare(b.name));
    return `<div class="cbar" role="toolbar" aria-label="Filter by client"><button class="cchip${S.filter ? "" : " on"}" data-act="cfilter" data-id=""><span>All clients</span><b data-i18n>${open.length}</b></button>${l.map(c => `<button class="cchip${S.filter === c.id ? " on" : ""}" data-act="cfilter" data-id="${c.id}" title="Show only ${esc(c.name)}">${c.news ? `<i class="nd" title="New from Slack"></i>` : ""}<span class="cl">${esc(c.name)}</span><b data-i18n>${c.n}</b></button>`).join("")}</div>`;
  }

  /* ---------- views ---------- */
  function vBoard() {
    if (S.filter && !get("clients", S.filter)) S.filter = "";
    /* Merged cards never show. Linked requests of one launch show as one card (the lead). */
    const base = S.items.requests.filter(r => !r.merged_into && isLead(r) && (!S.who || asg(r).includes(S.who) || !asg(r).length));
    const rs = base.filter(r => !S.filter || r.client_id === S.filter);
    const team = [...new Set(S.members.filter(m => m.team === "clicklab").map(m => m.name))];
    return `<div class="top"><h1>Requests</h1>
      <select class="sel" style="width:150px" data-ui="who">${opt("", "Everyone", S.who || "")}${team.map(n => opt(n, n, S.who)).join("")}</select>
      <button class="btn" data-act="colm" title="Add, rename or remove board columns and set the owner of each one"><i class="ti ti-layout-columns"></i><span>Columns</span></button>
      <button class="btn pri" data-act="new"><i class="ti ti-plus"></i>Add request</button></div>
      ${clientBar(base)}
      ${missBanner()}
      <div class="board" style="grid-template-columns:repeat(${6 + cols().length},minmax(215px,1fr))">${[{ id: "new", sub: "client", label: "New clients", color: "#FF6D29", empty: "No new client to build" }, { id: "new", sub: "update", label: "Updates", color: "#8AB8FF", empty: "No new update" }, ...STATUS.slice(1, 3), ...cols().map(c => ({ id: "col:" + c.id, label: c.label, color: c.color || "#C9A8FF", owner: c.owner, custom: true })), ...STATUS.slice(3)].map(s => {
        let l = rs.filter(r => inCol(r, s.id, s.sub));
        const allDone = s.id === "done" ? l.length : 0;
        if (s.id === "done" && !S.doneAll) l = l.filter(r => !r.done_at || ymdIn(+new Date(r.done_at), MYZ) >= weekStart());
        l.sort(s.id === "done" ? (a, b) => (b.done_at || "").localeCompare(a.done_at || "") : byRank);
        if (s.id === "done" && !S.doneAll) l = l.slice(0, 6); /* the 6 latest; the button opens the rest */
        return `<div class="col" data-drop="${s.id}" data-sub="${s.sub || ""}"><div class="colh"><span class="dot" style="background:${esc(s.color)}"></span>${s.custom ? `<span class="cl">${esc(s.label)}</span>` : s.label}${s.owner ? `<span class="av colo" title="Owner: ${esc(s.owner)}">${esc(initials(s.owner))}</span>` : ""}<span class="q">${l.length}</span></div>${s.custom ? `<div class="colow">${s.owner ? `<i class="ti ti-user-check"></i><span>Owner</span> <b class="cl">${esc(s.owner)}</b>` : `<i class="ti ti-user-off"></i><span>No owner</span>`}</div>` : ""}
        ${s.id === "done" ? `<div class="colow"><i class="ti ti-calendar-week"></i><span>${S.doneAll ? "All done tasks" : "Latest done this week"}</span></div>` : ""}${l.map(cardHTML).join("") || `<div class="empty">${s.empty || (s.id === "done" ? "Nothing done this week yet" : "Drag a card here")}</div>`}${s.id === "done" && (S.doneAll || allDone > l.length) ? `<button class="btn sm doneall" data-act="doneall"><i class="ti ti-${S.doneAll ? "calendar-week" : "archive"}"></i><span>${S.doneAll ? "Show this week only" : "See all done tasks"}</span>${S.doneAll ? "" : `<b data-i18n>${allDone}</b>`}</button>` : ""}</div>`;
      }).join("")}</div>`;
  }
  function vClients() {
    if (S.client && get("clients", S.client)) return vClient(get("clients", S.client));
    return `<div class="top"><h1>Clients</h1><button class="btn pri" data-act="newclient"><i class="ti ti-plus"></i>Add client</button></div>
      <div class="grid">${S.items.clients.slice().sort((a, b) => a.name.localeCompare(b.name)).map(c => {
        const p = prog(c.deliverables), open = S.items.requests.filter(r => r.client_id === c.id && r.status !== "done").length;
        const nx = S.items.requests.filter(r => r.client_id === c.id && evUTC(r) > Date.now()).sort((a, b) => evUTC(a) - evUTC(b))[0];
        return `<div class="card" data-act="client" data-id="${c.id}"><div class="cl">${esc(c.name)}</div><div class="sub">${esc(c.brand || "")}</div>
          ${nx ? whenHTML(nx) : `<div class="when"><i class="ti ti-calendar-off" style="color:var(--cinza)"></i><div style="color:var(--cinza)">No webinar date set</div></div>`}
          <div class="ghlf" data-noact><label><span>GHL account name</span><input class="inp" value="${esc(c.ghl_name || "")}" placeholder="Name of the account in GHL" data-f="ghl_name" data-k="clients" data-id="${c.id}"></label><label><span>GHL time zone</span><select class="sel${c.ghl_tz ? "" : " no"}" data-f="ghl_tz" data-k="clients" data-id="${c.id}">${gzOpts(c.ghl_tz)}</select></label></div>
          <div class="bar"><b style="width:${p.pct}%"></b></div>
          <div class="meta"><span>${p.d} of ${p.n} delivered</span>${ghlBtn(c)}${missPill(c)}${valPill(c)}${open ? `<span class="pill o">${open} open</span>` : ""}${c.am ? `<span class="av" style="margin-left:auto" title="${esc(c.am)}">${esc(initials(c.am))}</span>` : ""}</div></div>`;
      }).join("")}</div>`;
  }
  function vClient(c) {
    const rs = S.items.requests.filter(r => r.client_id === c.id).sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""));
    const p = prog(c.deliverables);
    const F = (f, ph, cls) => `<input class="${cls || "inp"}" value="${esc(c[f] || "")}" placeholder="${ph}" data-f="${f}" data-k="clients" data-id="${c.id}">`;
    return `<div class="top"><button class="btn ghost" data-act="clients"><i class="ti ti-arrow-left"></i>Clients</button><h1>${esc(c.name)}</h1>
      ${ghlBtn(c, true)}<label class="tzb${c.ghl_tz ? "" : " no"}" title="The time zone set inside this client's GHL account. It shows on the cards, the checklist and the request."><i class="ti ti-world"></i><span>GHL time zone</span><select data-f="ghl_tz" data-k="clients" data-id="${c.id}">${gzOpts(c.ghl_tz)}</select></label>${valPill(c)}${valBtn("clients", c.id, true)}<button class="btn" data-act="new" data-client="${c.id}"><i class="ti ti-plus"></i>New request</button><button class="btn ghost" data-act="delclient" data-id="${c.id}"><i class="ti ti-trash"></i></button></div>
      ${c.validation ? `<div style="margin-bottom:16px">${valReport(c)}</div>` : ""}
      <div class="steps ctabs"><button class="step${S.ctab !== "cv" ? " on" : ""}" data-act="ctab" data-t="main"><i class="ti ti-layout-columns"></i><span>Overview</span></button><button class="step${S.ctab === "cv" ? " on" : ""}" data-act="ctab" data-t="cv"><i class="ti ti-variable"></i><span>GHL Custom Values</span><b class="n" data-i18n>${(c.cvals || []).length}</b></button></div>
      ${S.ctab === "cv" ? cvHTML(c) : `<div class="two"><div>
        <div class="panel reqp${missing(c).length ? " bad" : ""}" style="margin-bottom:16px"><h3><i class="ti ti-${missing(c).length ? "alert-triangle" : "circle-check"}"></i><span>Needed from Pineda to launch</span><span class="pill ${missing(c).length ? "r" : "g"}" data-i18n style="margin-left:auto;letter-spacing:0;text-transform:none">${(c.requirements || []).filter(x => x.done).length} / ${(c.requirements || []).length}</span></h3>
          <div class="note" style="margin:0 0 8px">Check an item when Pineda sends it. Paste the link beside it.</div>
          ${Array.isArray(c.requirements) ? listHTML("clients", c.id, "requirements", "Add something Pineda must send") : `<button class="btn sm" data-act="reqinit" data-id="${c.id}"><i class="ti ti-plus"></i><span>Create the list</span></button>`}</div>
        <div class="panel"><h3><i class="ti ti-checklist"></i>Deliveries · ${p.d} of ${p.n}</h3>${listHTML("clients", c.id, "deliverables", "Add a delivery (page, automation, funnel)")}</div>
        <div class="panel" style="margin-top:16px"><h3><i class="ti ti-inbox"></i>Requests</h3>
        ${rs.map(r => `<div class="hist go" data-act="open" data-id="${r.id}"><time>${esc(fDue(r.due_date) || "No due date")}</time><span><b>${esc(r.title || typeOf(r).label)}</b> · ${esc(STATUS.find(s => s.id === r.status).label)}</span></div>`).join("") || `<div class="empty">No requests yet</div>`}</div>
      </div><div>
        <div class="panel"><h3><i class="ti ti-id"></i>Details</h3><div class="fg">
          <div><span class="lab">Spokesperson</span>${F("name", "Name")}</div><div><span class="lab">Brand</span>${F("brand", "Brand or program")}</div>
          <div><span class="lab">Account manager</span><select class="sel" data-f="am" data-k="clients" data-id="${c.id}">${memberOpts(c.am)}</select></div>
          <div><span class="lab">Usual time zone</span><select class="sel" data-f="tz" data-k="clients" data-id="${c.id}">${zoneOpts(c.tz, true)}</select></div>
          <div><span class="lab">GHL account name</span>${F("ghl_name", "Name of the account in GHL")}</div><div><span class="lab">GHL time zone</span><select class="sel" data-f="ghl_tz" data-k="clients" data-id="${c.id}">${gzOpts(c.ghl_tz)}</select></div>
          <div class="w"><span class="lab">GHL account link</span>${F("ghl", "https://app.gohighlevel.com/v2/location/...")}</div>
          <div class="w"><span class="lab">Slack channel</span>${F("slack", "pinedapartners-...")}</div>
          <div class="w"><span class="lab">Notes</span><textarea class="txt" style="min-height:150px" data-f="notes" data-k="clients" data-id="${c.id}" placeholder="Brand colours, rules, anything the team must know">${esc(c.notes || "")}</textarea></div></div></div>
        <div class="panel" style="margin-top:16px"><h3><i class="ti ti-link"></i>Links</h3>${linksHTML("clients", c.id)}</div>
        <div class="panel" style="margin-top:16px"><h3><i class="ti ti-history"></i>History</h3><div id="chbox">${histList(S.items.activity.filter(a => a.client_id === c.id))}</div></div>
      </div></div>`}`;
  }
  /* GHL Custom Values tab: the name in GHL, the key to paste in pages and automations, the current value and when to change it. Saved on the client as cvals. */
  function cvHTML(c) {
    const l = c.cvals || [], I = (it, f, ph, cls) => `<input class="bare${cls ? " " + cls : ""}" value="${esc(it[f] || "")}" placeholder="${ph}" data-li="${f}" data-k="clients" data-id="${c.id}" data-fld="cvals" data-it="${it.id}">`;
    return `<div class="panel cvp"><h3><i class="ti ti-variable"></i><span>GHL Custom Values</span>${c.ghl ? `<a class="btn sm" style="margin-left:auto;letter-spacing:0;text-transform:none" href="${esc(c.ghl.replace(/\/dashboard.*$/, "/settings/custom_values"))}" target="_blank" rel="noopener"><i class="ti ti-external-link"></i><span>Open in GHL</span></a>` : ""}</h3>
      <div class="note" style="margin:0 0 10px">GHL › Settings › Custom Values${c.ghl_name ? " · " + esc(c.ghl_name) : ""}. Change the value in GHL first, then here.</div>
      <div class="tbw"><table class="tb cvt"><thead><tr><th>Name in GHL</th><th>Key</th><th>Current value</th><th>When to change</th><th></th></tr></thead><tbody>
      ${l.map(it => `<tr><td>${I(it, "label", "Name")}</td><td><div class="cvk">${I(it, "key", "{{custom_values.…}}", "mono")}${it.key ? `<button class="x" data-act="cvcopy" data-v="${esc(it.key)}" title="Copy the key" aria-label="Copy the key"><i class="ti ti-copy"></i></button>` : ""}</div></td><td>${I(it, "url", "Empty")}</td><td>${I(it, "when", "When to change it")}</td><td><button class="x" data-act="lidel" data-k="clients" data-id="${c.id}" data-fld="cvals" data-it="${it.id}" aria-label="Remove"><i class="ti ti-x"></i></button></td></tr>`).join("") || `<tr><td colspan="5"><div class="empty">No custom values yet</div></td></tr>`}
      </tbody></table></div>
      <div class="add"><button class="btn sm" data-act="cvadd" data-id="${c.id}"><i class="ti ti-plus"></i>Add custom value</button></div></div>`;
  }
  function vCalendar() {
    if (!S.cal) { const t = today().split("-"); S.cal = { y: +t[0], m: +t[1] - 1 }; }
    const { y, m } = S.cal, f = new Date(Date.UTC(y, m, 1)), start = f.getUTCDay(), dim = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    const ev = {}; const push = (d, e) => (ev[d] = ev[d] || []).push(e);
    S.items.requests.forEach(r => {
      const u = evUTC(r);
      if (u != null) push(ymdIn(u, MYZ), { r, cls: r.status === "tested" || r.status === "done" ? "ok" : "", t: (r.event_time ? fTime(u, MYZ, BR) + " " : "") + clientName(r.client_id), tip: fDay(u, r.event_tz) + (r.event_time ? " · " + fTime(u, r.event_tz) + " " + zAbbr(r.event_tz) : "") });
      if (r.due_date && r.status !== "done") push(r.due_date, { r, cls: "due", t: "Due · " + clientName(r.client_id), tip: r.title || "" });
    });
    let cells = ""; const td = today();
    for (let i = 0; i < Math.ceil((start + dim) / 7) * 7; i++) {
      const d = new Date(Date.UTC(y, m, i - start + 1)), key = d.toISOString().slice(0, 10), out = d.getUTCMonth() !== m;
      cells += `<div class="day${out ? " out" : ""}${key === td ? " today" : ""}"><span>${d.getUTCDate()}</span>${(ev[key] || []).map(e => `<button class="ev ${e.cls}" title="${esc(e.tip)}" data-act="open" data-id="${e.r.id}">${esc(e.t)}</button>`).join("")}</div>`;
    }
    return `<div class="top"><h1>${f.toLocaleDateString("en-US", { timeZone: "UTC", month: "long", year: "numeric" })}</h1>
      <span class="pill o">Webinar</span><span class="pill a">Delivery due</span><span class="pill g">Updated & tested</span><span class="pill">Times in ${MYLABEL}</span>
      <button class="btn sm" data-act="cal" data-d="-1"><i class="ti ti-chevron-left"></i></button><button class="btn sm" data-act="cal" data-d="0">Today</button><button class="btn sm" data-act="cal" data-d="1"><i class="ti ti-chevron-right"></i></button></div>
      <div class="cal">${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(d => `<div class="dn">${d}</div>`).join("")}${cells}</div>`;
  }

  /* ---------- dashboard ---------- */
  const DCOL = { delivered: "#E8632A", upd: "#4F8FE8", neu: "#2FA883" };
  const durTxt = ms => ms == null ? "—" : ms < 36e5 ? Math.max(1, Math.round(ms / 6e4)) + " min" : ms < 864e5 ? Math.round(ms / 36e5) + " h" : (ms / 864e5 < 10 ? (ms / 864e5).toFixed(1) : Math.round(ms / 864e5)) + " d";
  const grpOf = r => r.status === "done" ? "done" : (r.status === "doing" || r.status === "tested") ? "prod" : "wait";
  const GRP = { done: ["Done", "g"], prod: ["In production", "o"], wait: ["Waiting", "a"] };
  const waitMs = r => r.created_at ? (r.status === "done" ? (r.done_at ? +new Date(r.done_at) - +new Date(r.created_at) : null) : Date.now() - +new Date(r.created_at)) : null;
  const fDate = iso => iso ? new Date(iso).toLocaleDateString("en-US", { timeZone: MYZ, month: "short", day: "numeric" }) + " · " + fTime(+new Date(iso), MYZ, BR) : "—";
  const weekStart = () => { const t = today().split("-"), d = new Date(Date.UTC(+t[0], +t[1] - 1, +t[2])); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
  const DCOLS = [
    ["client", "Client", r => clientName(r.client_id), r => `<b>${esc(clientName(r.client_id))}</b>`],
    ["title", "Request", r => r.title || "", r => esc(r.title || typeOf(r).label)],
    ["type", "Type", r => r.type === "client" ? "0" : "1", r => `<span class="pill o">${esc(r.type === "client" ? "New client" : typeOf(r).label)}</span>`],
    ["status", "Status", r => STATUS.findIndex(x => x.id === r.status), r => `<span class="pill ${GRP[grpOf(r)][1]}">${esc(STATUS.find(x => x.id === r.status).label)}</span>`],
    ["requested", "Requested on", r => r.created_at || "", r => esc(fDate(r.created_at))],
    ["requester", "Requested by", r => r.requester || "", r => esc(r.requester || "—")],
    ["assignees", "Assigned to", r => asg(r).join(","), r => asg(r).map(n => `<span class="av" title="${esc(n)}">${esc(initials(n))}</span>`).join(" ") || "—"],
    ["done", "Done on", r => r.done_at || "", r => r.status === "done" ? esc(fDate(r.done_at)) : "—"],
    ["wait", "Waiting time", r => waitMs(r) || 0, r => r.status === "done" ? `<span title="Time from request to done">${esc(durTxt(waitMs(r)))}</span>` : `<span class="pill ${waitMs(r) > 2 * 864e5 ? "r" : "a"}" title="Waiting since the request">${esc(durTxt(waitMs(r)))}</span>`],
    ["webinar", "Webinar date", r => evUTC(r) || 0, r => { const u = evUTC(r); return u ? esc(fDay(u, r.event_tz || "America/Chicago") + (r.event_time ? " · " + fTime(u, r.event_tz) + " " + zAbbr(r.event_tz) : "")) : "—"; }],
    ["due", "Due date", r => r.due_date || "9", r => esc(fDue(r.due_date) || "—")],
    ["steps", "Steps", r => prog(r.checklist).pct, r => { const p = prog(r.checklist); return p.n ? p.d + " / " + p.n : "—"; }],
    ["moved", "Moved by", r => movers(r).map(m => m.actor).join(","), r => movers(r).map(m => `<span class="av m" title="${esc(m.actor)}">${esc(initials(m.actor))}</span>`).join(" ") || "—"],
  ];
  function dashState() {
    if (!S.dash) { let cols = null; try { cols = JSON.parse(localStorage.getItem("voxdesk-dcols")); } catch (e) {} S.dash = { period: "all", client: "", type: "", grp: "", who: "", sort: "requested", dir: -1, gran: "day", open: null, cols: Array.isArray(cols) && cols.length ? cols : ["client", "title", "type", "status", "requested", "requester", "assignees", "done", "wait"] }; }
    return S.dash;
  }
  function chartHTML(reqs) {
    const D = dashState(), g = D.gran, B = [], td = today().split("-"), base = new Date(Date.UTC(+td[0], +td[1] - 1, +td[2]));
    const keyOf = iso => { if (!iso) return null; const k = ymdIn(+new Date(iso), MYZ); if (g === "day") return k; if (g === "month") return k.slice(0, 7); const p = k.split("-"), d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
    if (g === "day") { const n = new Date(Date.UTC(+td[0], +td[1], 0)).getUTCDate(); for (let i = 1; i <= n; i++) { const d = new Date(Date.UTC(+td[0], +td[1] - 1, i)); B.push({ k: d.toISOString().slice(0, 10), lab: String(i), full: d.toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" }) }); } }
    else if (g === "week") { const ws = new Date(base); ws.setUTCDate(ws.getUTCDate() - ((ws.getUTCDay() + 6) % 7)); for (let i = 11; i >= 0; i--) { const d = new Date(ws); d.setUTCDate(d.getUTCDate() - i * 7); const l = d.toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" }); B.push({ k: d.toISOString().slice(0, 10), lab: l, full: "Week of " + l }); } }
    else for (let i = 5; i >= 0; i--) { const d = new Date(Date.UTC(+td[0], +td[1] - 1 - i, 1)); B.push({ k: d.toISOString().slice(0, 7), lab: d.toLocaleDateString("en-US", { timeZone: "UTC", month: "short" }), full: d.toLocaleDateString("en-US", { timeZone: "UTC", month: "long", year: "numeric" }) }); }
    const ix = {}; B.forEach((b, i) => { b.delivered = 0; b.upd = 0; b.neu = 0; ix[b.k] = i; });
    reqs.forEach(r => { const c = ix[keyOf(r.created_at)]; if (c != null) B[c][r.type === "client" ? "neu" : "upd"]++; if (r.status === "done") { const d = ix[keyOf(r.done_at)]; if (d != null) B[d].delivered++; } });
    const tot = k => B.reduce((a, b) => a + b[k], 0), max = Math.max(1, ...B.map(b => Math.max(b.delivered, b.upd, b.neu)));
    const step = max <= 5 ? 1 : max <= 10 ? 2 : max <= 25 ? 5 : max <= 50 ? 10 : Math.ceil(max / 5 / 10) * 10, top = Math.ceil(max / step) * step;
    const W = 960, H = 250, L = 30, R = 6, T = 10, Bt = 26, pw = W - L - R, ph = H - T - Bt, bw = pw / B.length, gap = 2, w = Math.max(2, Math.min(16, (bw - 8 - 2 * gap) / 3));
    const y = v => T + ph - (v / top) * ph;
    const bar = (x, v, c) => { if (!v) return ""; const h = (v / top) * ph, r = Math.min(4, w / 2, h); return `<path d="M${x.toFixed(1)} ${(T + ph).toFixed(1)}v${(-(h - r)).toFixed(1)}q0 ${-r} ${r} ${-r}h${(w - 2 * r).toFixed(1)}q${r} 0 ${r} ${r}v${(h - r).toFixed(1)}z" fill="${c}"/>`; };
    let grid = "", bars = "", labs = "", hits = ""; const every = Math.ceil(B.length / 16);
    for (let v = 0; v <= top; v += step) grid += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="rgba(255,255,255,${v ? 0.07 : 0.2})"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" class="ax">${v}</text>`;
    B.forEach((b, i) => { const x0 = L + i * bw + (bw - (3 * w + 2 * gap)) / 2; bars += bar(x0, b.delivered, DCOL.delivered) + bar(x0 + w + gap, b.upd, DCOL.upd) + bar(x0 + 2 * (w + gap), b.neu, DCOL.neu); if (i % every === 0 || g !== "day") labs += `<text x="${L + i * bw + bw / 2}" y="${H - 8}" text-anchor="middle" class="ax${b.k === today() ? " now" : ""}">${esc(b.lab)}</text>`; hits += `<rect class="hit" x="${L + i * bw}" y="${T}" width="${bw}" height="${ph}" fill="transparent" data-tip="${esc(JSON.stringify([b.full, b.delivered, b.upd, b.neu]))}"/>`; });
    const lg = (c, t, n) => `<span class="lg"><i style="background:${c}"></i><span>${t}</span><b data-i18n>${n}</b></span>`;
    return `<div class="panel" style="margin-top:16px"><h3><i class="ti ti-chart-bar"></i><span>Deliveries and requests</span><span style="margin-left:auto;display:flex;gap:6px;letter-spacing:0;text-transform:none">${[["day", "This month, by day"], ["week", "By week"], ["month", "By month"]].map(x => `<button class="step${g === x[0] ? " on" : ""}" data-act="dgran" data-g="${x[0]}">${x[1]}</button>`).join("")}</span></h3>
      <div class="lgs">${lg(DCOL.delivered, "Deliveries done", tot("delivered"))}${lg(DCOL.upd, "Update requests", tot("upd"))}${lg(DCOL.neu, "New client requests", tot("neu"))}</div>
      <div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Deliveries done, update requests and new client requests per period">${grid}${bars}${labs}${hits}</svg><div class="dtip" id="dtip"></div></div></div>`;
  }
  /* Access and invites: only the owner sees this panel. The data comes from the desk_access_status function. */
  const OWNER = "jeferson@clicklabpro.com", isOwner = () => !!(S.me && (S.me.email || "").toLowerCase() === OWNER);
  const AC = { rows: null, busy: false, sending: new Set(), err: "" };
  async function loadAccess() {
    if (!LIVE || !isOwner() || AC.busy) return; AC.busy = true;
    const { data, error } = await sb.rpc("desk_access_status"); AC.busy = false;
    AC.err = error ? "Could not load the access list." : ""; if (!error) AC.rows = data || [];
    if (S.view === "access") renderMain();
  }
  function vAccess() { return `<div class="top"><h1>Access</h1></div>` + accessHTML(); }
  function accessHTML() {
    if (!isOwner()) return "";
    if (!LIVE) return `<div class="panel" style="margin-bottom:16px"><h3><i class="ti ti-mail-forward"></i><span>Access and invites</span></h3><div class="note" style="margin:0">This panel works on the published panel only.</div></div>`;
    if (!AC.rows) { loadAccess(); return `<div class="panel" style="margin-bottom:16px"><h3><i class="ti ti-mail-forward"></i><span>Access and invites</span></h3><div class="note" style="margin:0">${AC.err || "Loading…"}</div></div>`; }
    const st = (at, yes, no) => at ? `<span class="pill g"><i class="ti ti-check"></i><span>${yes}</span></span><small data-i18n>${esc(fStamp(at))}</small>` : `<span class="pill">${no}</span>`;
    const stage = r => r.first_seen ? ["g", "Registered"] : r.clicked_at ? ["g", "Clicked the link"] : r.sent_at ? ["a", "Invite sent · no click yet"] : ["r", "Not invited"];
    return `<div class="panel" style="margin-bottom:16px"><h3><i class="ti ti-mail-forward"></i><span>Access and invites</span><span class="pill" style="margin-left:8px;letter-spacing:0;text-transform:none"><i class="ti ti-lock"></i><span>Only you see this</span></span><button class="btn sm ghost" data-act="acload" style="margin-left:auto"><i class="ti ti-refresh"></i><span>Refresh</span></button></h3>
      <div class="tbw"><table class="tb acc"><thead><tr><th>Person</th><th>Status</th><th>Invite sent</th><th>Clicked the link</th><th>Entered the platform</th><th>Last visit</th><th></th></tr></thead><tbody>
      ${AC.rows.map(r => { const g = stage(r); return `<tr><td><b class="cl">${esc(r.name)}</b><div class="sub" style="margin:0">${esc(r.email)}</div></td><td><span class="stc ${g[0]}"><i></i><span>${g[1]}</span></span></td>
        <td>${st(r.sent_at, "Sent", "Not sent")}${r.sends > 1 ? ` <small data-i18n>×${r.sends}</small>` : ""}</td><td>${st(r.clicked_at, "Clicked", "No click")}</td><td>${st(r.first_seen, "Entered", "Not yet")}</td><td>${r.last_seen ? `<small data-i18n>${esc(fStamp(r.last_seen))}</small>` : "—"}</td>
        <td>${r.email.toLowerCase() === OWNER ? "" : `<button class="btn sm${r.first_seen ? " ghost" : " pri"}" data-act="invite" data-e="${esc(r.email)}"${AC.sending.has(r.email) ? " disabled" : ""}><i class="ti ti-send"></i><span>${AC.sending.has(r.email) ? "Sending…" : r.sent_at ? "Send again" : "Send invite"}</span></button> <button class="btn sm ghost" data-act="acdel" data-e="${esc(r.email)}" data-n="${esc(r.name)}" title="Remove access" aria-label="Remove access"><i class="ti ti-user-minus"></i></button>`}</td></tr>`; }).join("")}
      </tbody></table></div>
      <span class="lab" style="display:block;margin-top:14px">Add person</span>
      <div class="acadd"><input class="inp" id="acname" placeholder="Name" autocomplete="off"><input class="inp" id="acemail" type="email" placeholder="Email" autocomplete="off"><select class="sel" id="acteam">${opt("pineda", "Pineda Partners", "pineda")}${opt("clicklab", "ClickLab", "pineda")}</select><button class="btn pri" data-act="acadd"><i class="ti ti-user-plus"></i><span>Add person</span></button></div>
      <div class="err" id="acerr"></div>
      <div class="note" style="margin:10px 0 0">The invite is an email with a sign-in link. "Invite sent" means the platform sent the email. The platform cannot see if the email arrived in the inbox.</div></div>`;
  }
  function vDash() {
    const D = dashState(), td = today(), start = { all: "", week: weekStart(), month: td.slice(0, 8) + "01", d30: ymdIn(Date.now() - 30 * 864e5, MYZ), d90: ymdIn(Date.now() - 90 * 864e5, MYZ) }[D.period] || "";
    const dk = iso => iso ? ymdIn(+new Date(iso), MYZ) : "";
    const all = S.items.requests, team = [...new Set(S.members.filter(m => m.team === "clicklab").map(m => m.name))];
    const rs = all.filter(r => (!start || dk(r.created_at) >= start) && (!D.client || r.client_id === D.client) && (!D.type || (D.type === "client") === (r.type === "client")) && (!D.grp || grpOf(r) === D.grp) && (!D.who || asg(r).includes(D.who)));
    const served = from => new Set(all.filter(r => r.status === "done" && r.client_id && r.client_id !== "all" && dk(r.done_at) >= from).map(r => r.client_id)).size;
    const doneM = all.filter(r => r.status === "done" && dk(r.done_at) >= td.slice(0, 8) + "01").length, open = all.filter(r => r.status !== "done"), prod = open.filter(r => grpOf(r) === "prod").length, wait = open.filter(r => grpOf(r) === "wait");
    const avg = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : null;
    const kpi = (v, l, sub) => `<div class="kpi"><span>${l}</span><b data-i18n>${v}</b>${sub ? `<small>${sub}</small>` : ""}</div>`;
    const col = DCOLS.find(c => c[0] === D.sort) || DCOLS[4];
    const rows = rs.slice().sort((a, b) => { const x = col[2](a), y = col[2](b); return (x < y ? -1 : x > y ? 1 : 0) * D.dir; });
    const shown = DCOLS.filter(c => D.cols.includes(c[0]));
    const by = {}; rs.forEach(r => { (by[r.client_id || ""] = by[r.client_id || ""] || []).push(r); });
    const cl = Object.keys(by).map(id => { const l = by[id], c = get("clients", id), p = c ? prog(c.deliverables) : null, op = l.filter(r => r.status !== "done"); return { id, name: clientName(id), brand: c ? c.brand : "", l, c, p, done: l.filter(r => r.status === "done").length, prod: l.filter(r => grpOf(r) === "prod").length, wait: l.filter(r => grpOf(r) === "wait").length, avg: avg(l.filter(r => r.status === "done").map(waitMs).filter(v => v != null)), old: op.length ? Math.max(...op.map(waitMs)) : null }; }).sort((a, b) => (b.prod + b.wait) - (a.prod + a.wait) || a.name.localeCompare(b.name));
    const sel = (k, opts) => `<select class="sel" style="width:auto;min-width:130px" data-dash="${k}">${opts.map(o => opt(o[0], o[1], D[k])).join("")}</select>`;
    return `<div class="top"><h1>Dashboard</h1>
      ${sel("period", [["all", "All time"], ["week", "This week"], ["month", "This month"], ["d30", "Last 30 days"], ["d90", "Last 90 days"]])}
      <select class="sel" style="width:auto;min-width:160px" data-dash="client">${opt("", "All clients", D.client)}${clientOpts(D.client)}</select>
      ${sel("type", [["", "All types"], ["client", "New clients"], ["update", "Updates"]])}
      ${sel("grp", [["", "All statuses"], ["done", "Done"], ["prod", "In production"], ["wait", "Waiting"]])}
      ${sel("who", [["", "Everyone"], ...team.map(n => [n, n])])}</div>
      <div class="kpis">${kpi(served(td), "Clients served today")}${kpi(served(weekStart()), "Clients served this week")}${kpi(served(td.slice(0, 8) + "01"), "Clients served this month")}${kpi(doneM, "Deliveries this month")}${kpi(prod, "In production")}${kpi(wait.length, "Waiting", wait.length ? "<span>Average wait</span> " + esc(durTxt(avg(wait.map(waitMs)))) : "")}</div>
      <div class="panel"><h3><i class="ti ti-users"></i><span>By client</span><span class="q" data-i18n style="margin-left:auto;letter-spacing:0">${cl.length}</span></h3>
        <div class="tbw"><table class="tb"><thead><tr><th>Client</th><th>Requests</th><th>Done</th><th>In production</th><th>Waiting</th><th>Average delivery time</th><th>Oldest open request</th><th>Deliveries</th><th>Missing from Pineda</th></tr></thead><tbody>
        ${cl.map(c => `<tr class="go" data-act="dopen" data-id="${esc(c.id)}"><td><i class="ti ti-chevron-${D.open === c.id ? "down" : "right"}"></i> <b class="cl">${esc(c.name)}</b>${c.brand ? ` <span class="sub" style="display:inline;margin:0">· ${esc(c.brand)}</span>` : ""}</td><td>${c.l.length}</td><td><span class="pill g">${c.done}</span></td><td><span class="pill ${c.prod ? "o" : ""}">${c.prod}</span></td><td><span class="pill ${c.wait ? "a" : ""}">${c.wait}</span></td><td>${esc(durTxt(c.avg))}</td><td>${c.old == null ? "—" : `<span class="pill ${c.old > 2 * 864e5 ? "r" : ""}">${esc(durTxt(c.old))}</span>`}</td><td>${c.p ? `<span style="display:inline-flex;align-items:center;gap:8px"><span class="bar" style="width:70px;margin:0"><b style="width:${c.p.pct}%"></b></span>${c.p.d} / ${c.p.n}</span>` : "—"}</td><td>${c.c && missing(c.c).length ? `<span class="pill r" title="${esc(missing(c.c).map(x => x.label).join("\n"))}">${missing(c.c).length}</span>` : c.c && c.c.requirements ? `<span class="pill g">0</span>` : "—"}</td></tr>` +
          (D.open === c.id ? `<tr class="ex"><td colspan="9"><div class="exg"><div><span class="lab">Requests</span>${c.l.slice().sort((a, b) => (b.created_at || "").localeCompare(a.created_at || "")).map(r => `<div class="hist go" data-act="open" data-id="${r.id}"><time>${esc(fDate(r.created_at))}</time><span><b>${esc(r.title || typeOf(r).label)}</b></span><span class="pill ${GRP[grpOf(r)][1]}" style="margin-left:auto">${esc(STATUS.find(x => x.id === r.status).label)}</span><span style="width:64px;text-align:right">${esc(durTxt(waitMs(r)))}</span></div>`).join("")}</div>
            <div>${c.c ? `<span class="lab">Done</span>${c.c.deliverables.filter(x => x.done).map(x => `<div class="hist"><i class="ti ti-check" style="color:var(--verde)"></i><span class="cl" style="font-weight:400">${esc(x.label)}</span>${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener" style="margin-left:auto"><i class="ti ti-external-link"></i></a>` : ""}</div>`).join("") || `<div class="hist">—</div>`}<span class="lab" style="margin-top:12px">Missing</span>${c.c.deliverables.filter(x => !x.done).map(x => `<div class="hist"><i class="ti ti-circle-dashed" style="color:var(--ambar)"></i><span class="cl" style="font-weight:400">${esc(x.label)}</span></div>`).join("") || `<div class="hist">—</div>`}<button class="btn sm" style="margin-top:10px" data-act="client" data-id="${c.c.id}" data-go="1"><i class="ti ti-arrow-up-right"></i><span>Open client</span></button>` : ""}</div></div></td></tr>` : "")).join("") || `<tr><td colspan="9"><div class="empty">No requests match these filters</div></td></tr>`}
        </tbody></table></div></div>
      <div class="panel" style="margin-top:16px"><h3><i class="ti ti-table"></i><span>Requests</span><span class="q" data-i18n style="margin-left:auto;letter-spacing:0">${rows.length}</span></h3>
        <div class="colpick"><span class="lab" style="margin:0">Columns</span>${DCOLS.map(c => `<button class="step${D.cols.includes(c[0]) ? " on" : ""}" data-act="dcol" data-c="${c[0]}">${c[1]}</button>`).join("")}</div>
        <div class="tbw"><table class="tb"><thead><tr>${shown.map(c => `<th class="go" data-act="dsort" data-c="${c[0]}"><span>${c[1]}</span>${D.sort === c[0] ? ` <i class="ti ti-arrow-${D.dir > 0 ? "up" : "down"}"></i>` : ""}</th>`).join("")}</tr></thead><tbody>
        ${rows.map(r => `<tr class="go" data-act="open" data-id="${r.id}">${shown.map(c => `<td>${c[3](r)}</td>`).join("")}</tr>`).join("") || `<tr><td colspan="${shown.length || 1}"><div class="empty">No requests match these filters</div></td></tr>`}
        </tbody></table></div></div>
      ${chartHTML(all.filter(r => (!D.client || r.client_id === D.client) && (!D.who || asg(r).includes(D.who))))}`;
  }

  /* ---------- checklist view: one client at a time, every request as a list of steps ---------- */
  function vList() {
    const open = S.items.requests.filter(r => r.status !== "done");
    const ids = [...new Set(open.map(r => r.client_id || ""))];
    const info = ids.map(id => { const l = open.filter(r => (r.client_id || "") === id).sort(byRank), st = l.reduce((a, r) => { const p = prog(r.checklist); a.d += p.d; a.n += p.n; return a; }, { d: 0, n: 0 }); return { id, name: clientName(id), brand: (get("clients", id) || {}).brand || "", l, st, rank: Math.min(...l.map(r => r.rank == null ? 1e9 : r.rank)), old: Math.min(...l.map(r => +new Date(r.created_at || Date.now()))) }; }).sort((a, b) => a.rank - b.rank || a.old - b.old);
    if (S.listClient == null || (!info.some(c => c.id === S.listClient) && !S.items.requests.some(r => (r.client_id || "") === S.listClient))) S.listClient = info.length ? info[0].id : "";
    const cur = S.listClient, mine = S.items.requests.filter(r => (r.client_id || "") === cur), todo = mine.filter(r => r.status !== "done").sort(byRank), done = mine.filter(r => r.status === "done").sort((a, b) => (b.done_at || "").localeCompare(a.done_at || "")), c = get("clients", cur);
    /* One row for each execution that was requested: the request itself and each message added to it in Slack. */
    const dem = [], fin = [];
    mine.forEach(r => {
      if (r.status !== "done") (r.updates || []).forEach((u, i) => (u.done ? fin : dem).push({ r, u, i, at: u.at, by: u.by, text: u.text, url: u.url, dat: u.done_at }));
      (r.status === "done" ? fin : dem).push({ r, at: r.created_at || r.requested_at, by: r.requester, text: r.source_text || r.details || "", url: r.slack_url, dat: r.done_at });
    });
    dem.sort((a, b) => String(b.at || "").localeCompare(String(a.at || ""))); fin.sort((a, b) => String(b.dat || "").localeCompare(String(a.dat || "")));
    const row = (x, done) => { const r = x.r, t = typeOf(r), p = prog(r.checklist), isU = !!x.u, open = !isU && !done && S.lsteps && S.lsteps[r.id];
      const sh = isU ? isSheetU(x.u) : r.src === "sheet", lnk = sh ? sheetLink(r) : x.url;
      return `<div class="panel dm${done ? " done" : ""}${!done && r.news ? " y" : ""}${sh ? " shrow" : ""}"><button class="chk${done ? " on" : ""}" data-act="dtick" data-id="${r.id}"${isU ? ` data-u="${x.i}"` : ""} title="${done ? "Reopen" : "Mark as done"}" aria-label="${done ? "Reopen" : "Mark as done"}">${done ? '<i class="ti ti-check"></i>' : ""}</button>
        <div class="dmb"><div class="dmh"><b data-i18n>${esc(x.by || "ClickLab")}</b><small data-i18n>${esc(x.at ? fStamp(x.at) : "")}</small>${sh ? `<span class="pill sh"><i class="ti ti-table"></i>From the sheet</span>` : isU ? `<span class="pill a"><i class="ti ti-brand-slack"></i>Added in Slack</span>` : `<span class="pill o"><i class="ti ${t.icon}"></i>${esc(t.label)}</span>`}${done ? (x.dat ? `<span class="pill g"><i class="ti ti-check"></i><span data-i18n>${esc(fDate(x.dat))}</span></span>` : "") : stChip(r)}
          <span style="margin-left:auto;display:inline-flex;gap:6px;align-items:center">${asg(r).map(n => `<span class="av" title="${esc(n)}">${esc(initials(n))}</span>`).join("")}${lnk ? `<a class="x${sh ? " sh" : ""}" href="${esc(lnk)}" target="_blank" rel="noopener" title="${sh ? "Open the Forecast Sheet" : "Open in Slack"}"><i class="ti ti-${sh ? "table" : "brand-slack"}"></i></a>` : ""}<button class="btn sm ghost" data-act="open" data-id="${r.id}" title="Open request" aria-label="Open request"><i class="ti ti-arrow-up-right"></i></button></span></div>
          <div class="dmt cl">${esc(r.title || t.label)}${evUTC(r) && !isU ? ` <small>· webinar ${esc(fDay(evUTC(r), r.event_tz || "America/Chicago"))}</small>` : ""}</div>
          ${x.text ? `<div class="dmx">${mentions(x.text)}</div>` : ""}
          ${!isU && !done ? `<div class="dmf"><button class="btn sm ghost" data-act="lsteps" data-id="${r.id}"><i class="ti ti-chevron-${open ? "up" : "down"}"></i><span>Steps</span><b data-i18n>${p.d} / ${p.n}</b></button>${valPill(r)}${valBtn("requests", r.id, true)}</div>` : ""}
          ${open ? `<div class="dms">${r.validation ? valReport(r) : ""}${listHTML("requests", r.id, "checklist", "Add a step")}</div>` : ""}</div></div>`; };
    return `<div class="top"><h1>Checklist</h1><button class="btn pri" data-act="new" data-client="${c ? c.id : ""}"><i class="ti ti-plus"></i>Add request</button></div>
      <div class="lgrid"><div class="panel lside"><h3><i class="ti ti-users"></i><span>Clients with open work</span></h3>
        ${info.map(x => `<button class="lcl${x.id === cur ? " on" : ""}" data-act="lpick" data-id="${esc(x.id)}"><span style="flex:1;min-width:0"><b class="cl">${esc(x.name)}</b><small class="sub">${esc(x.brand)}</small><span class="bar" style="margin-top:6px"><b style="width:${x.st.n ? Math.round(x.st.d / x.st.n * 100) : 0}%"></b></span></span><span class="pill o">${x.l.reduce((a, r) => a + 1 + (r.updates || []).filter(u => !u.done).length, 0)}</span></button>`).join("") || `<div class="empty">No open work. All done.</div>`}</div>
      <div><div class="lhead"><div><div class="ttl">${esc(clientName(cur))}</div><div class="sub">${esc(c ? c.brand || "" : "")}</div></div>${c ? `<span style="display:flex;gap:8px;align-items:center">${ghlBtn(c)}${gzPill(c, true)}${valPill(c)}${valBtn("clients", c.id, true)}<button class="btn sm" data-act="client" data-id="${c.id}" data-go="1"><i class="ti ti-arrow-up-right"></i><span>Open client</span></button></span>` : ""}</div>
        ${c && c.validation ? `<div style="margin-bottom:14px">${valReport(c)}</div>` : ""}
        <div class="lab dml"><span>Requested executions</span><span class="pill o" data-i18n>${dem.length}</span></div>
        ${dem.map(x => row(x, false)).join("") || `<div class="panel"><div class="empty">Nothing open for this client</div></div>`}
        ${fin.length ? `<div class="lab dml" style="margin-top:18px"><i class="ti ti-circle-check" style="color:var(--verde)"></i><span>Done</span><span class="pill g" data-i18n>${fin.length}</span></div>${fin.slice(0, 40).map(x => row(x, true)).join("")}` : ""}
        ${c && missing(c).length ? `<div class="panel reqp bad lsec" style="margin-top:18px"><h3><i class="ti ti-alert-triangle"></i><span>Needed from Pineda to launch</span><span class="pill r" data-i18n style="margin-left:auto;letter-spacing:0;text-transform:none">${missing(c).length}</span></h3>${listHTML("clients", c.id, "requirements", "Add something Pineda must send")}</div>` : ""}
      </div></div>`;
  }

  /* ---------- private notes + AI assistant (each person sees only their own rows) ---------- */
  const P = { notes: [], ai: [], loaded: false, busy: false };
  const privKey = () => "voxdesk-priv:" + (S.me.email || S.me.name);
  async function loadPriv() {
    if (LIVE) {
      const { data, error } = await sb.from("desk_private").select("id,kind,data,created_at").order("created_at");
      if (error) { toast("Could not load your notes."); return; }
      P.notes = data.filter(r => r.kind === "note").map(r => Object.assign({}, r.data, { id: r.id, at: r.created_at })).reverse();
      P.ai = data.filter(r => r.kind === "ai").map(r => ({ role: r.data.role, text: r.data.text, at: r.created_at })).slice(-60);
    } else { let d = null; try { d = JSON.parse(localStorage.getItem(privKey())); } catch (e) {} P.notes = (d && d.notes) || []; P.ai = (d && d.ai) || []; }
    NS.clear(); P.notes.forEach(n => NS.set(n.id, JSON.stringify(n)));
    P.loaded = true; if (S.view === "notes") { renderMain(); aiScroll(); }
  }
  const privFlush = () => { if (!LIVE) try { localStorage.setItem(privKey(), JSON.stringify({ notes: P.notes, ai: P.ai })); } catch (e) {} };
  const aiScroll = () => { const l = $("#ailist"); if (l) l.scrollTop = l.scrollHeight; };
  const NS = new Map();
  function trackNote(id) {
    const prev = NS.has(id) ? NS.get(id) : null;
    track("pnote:" + id, () => {
      if (prev == null) { P.notes = P.notes.filter(x => x.id !== id); NS.delete(id); if (LIVE) sb.from("desk_private").delete().eq("id", id).then(() => {}); else privFlush(); }
      else { const o = JSON.parse(prev), i = P.notes.findIndex(x => x.id === id); if (i < 0) P.notes.unshift(o); else P.notes[i] = o; saveNoteRaw(o); }
    });
    if (U.cur) { U.cur.priv = true; if (!U.cur.label) U.cur.label = "note"; }
  }
  async function saveNote(n) { trackNote(n.id); return saveNoteRaw(n); }
  async function saveNoteRaw(n) {
    NS.set(n.id, JSON.stringify(n));
    if (!LIVE) return privFlush();
    const data = { title: n.title || "", body: n.body || "", client: n.client || "", done: !!n.done };
    const { error } = await sb.from("desk_private").upsert({ id: n.id, owner: S.me.email.toLowerCase(), kind: "note", data, updated_at: now() });
    if (error) toast("Could not save the note.");
  }
  function vNotes() {
    if (!P.loaded) { setTimeout(loadPriv, 0); return `<div class="top"><h1>Notes</h1></div><div class="empty">Loading…</div>`; }
    const cl = [...new Set(S.items.clients.map(c => c.name))].sort();
    const open = P.notes.filter(n => !n.done), done = P.notes.filter(n => n.done);
    const card = n => `<div class="panel pnote${n.done ? " dn" : ""}"><div class="lh"><button class="chk${n.done ? " on" : ""}" data-act="ntgl" data-id="${n.id}" aria-label="Mark as done">${n.done ? '<i class="ti ti-check"></i>' : ""}</button>
        <input class="bare" style="font-weight:500;font-size:15px" value="${esc(n.title || "")}" placeholder="Title" data-nf="title" data-id="${n.id}">
        <select class="sel" style="width:auto;max-width:170px;padding:5px 8px;font-size:12px" data-nf="client" data-id="${n.id}">${opt("", "No client", n.client || "")}${cl.map(c => opt(c, c, n.client)).join("")}${n.client && !cl.includes(n.client) ? opt(n.client, n.client, n.client) : ""}</select>
        <button class="x" data-act="ndel" data-id="${n.id}" aria-label="Delete"><i class="ti ti-trash"></i></button></div>
        <textarea class="bare nb" data-nf="body" data-id="${n.id}" placeholder="Write here" rows="${Math.min(14, Math.max(2, String(n.body || "").split("\n").length + 1))}">${esc(n.body || "")}</textarea></div>`;
    return `<div class="top"><h1>Notes</h1><span class="pill"><i class="ti ti-lock"></i><span>Private. Only you see this page.</span></span><button class="btn pri" data-act="nnew"><i class="ti ti-plus"></i>New note</button></div>
      <div class="ngrid"><div>${open.map(card).join("") || `<div class="panel"><div class="empty">No notes yet. Click "New note" to write the first one.</div></div>`}
        ${done.length ? `<div class="colh" style="margin:18px 4px 10px"><span class="dot" style="background:#BABABA"></span>Done<span class="q">${done.length}</span></div>${done.map(card).join("")}` : ""}</div>
</div>`;
  }
  function vHistory() {
    const l = S.items.activity.filter(a => !S.hfilter || a.client_id === S.hfilter).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 300);
    return `<div class="top"><h1>History</h1><select class="sel" style="width:220px" data-ui="hfilter">${opt("", "All clients", S.hfilter)}${clientOpts(S.hfilter)}</select></div>
      <div class="panel">${histList(l, true)}</div>`;
  }

  /* ---------- drawer + modals ---------- */
  /* One block of the request that opens with a click. Closed by default. */
  const fold = (k, icon, title, badge, inner) => { const o = !!(S.fold && S.fold[k]); return `<div class="fold${o ? " open" : ""}"><button class="foldh" data-act="fold" data-k="${k}"><i class="ti ${icon}"></i><span>${title}</span>${badge || ""}<i class="ti ti-chevron-${o ? "up" : "down"} ch"></i></button>${o ? `<div class="foldb">${inner()}</div>` : ""}</div>`; };
  function drawerHTML(r) {
    const cm = S.items.comments.filter(c => c.request_id === r.id).sort((a, b) => a.at.localeCompare(b.at));
    const hs = S.items.activity.filter(a => a.ref === r.id).sort((a, b) => b.at.localeCompare(a.at));
    const A = `data-k="requests" data-id="${r.id}"`;
    return `<div class="veil" data-act="close"><div class="drawer" data-stop>
      <div class="dh"><span class="pill o"><i class="ti ${typeOf(r).icon}"></i>${esc(typeOf(r).label)}</span><span class="sp"></span>
        ${valBtn("requests", r.id, true)}<button class="btn ghost sm" data-act="delreq" data-id="${r.id}"><i class="ti ti-trash"></i>Delete</button><button class="btn ghost sm" data-act="close"><i class="ti ti-x"></i></button></div>
      <div id="pbar"></div>
      <input class="bare ttl" value="${esc(r.title || "")}" placeholder="Short title" data-f="title" ${A}>
      <div class="steps">${STATUS.map(s => `<button class="step${r.status === s.id ? " on" : ""}" data-act="status" data-id="${r.id}" data-s="${s.id}">${s.label}</button>`).join("")}</div>
      ${newsHTML(r, true)}
      ${r.status === "tested" ? `<div class="note" style="color:var(--verde)"><i class="ti ti-rocket"></i> Pages and automations are updated and tested. Ads can launch.</div>` : ""}
      <div class="sec panel cinfo"><h3><i class="ti ti-user"></i>Client and webinar${sheetOf(r) ? `<span style="margin-left:auto;letter-spacing:0;text-transform:none">${sheetBtn(r)}</span>` : ""}</h3>
        <div class="fg1"><div><span class="lab" style="display:flex;align-items:center;gap:8px">Client ${gzPill(get("clients", r.client_id))}${get("clients", r.client_id) && get("clients", r.client_id).ghl ? `<a href="${esc(get("clients", r.client_id).ghl)}" target="_blank" rel="noopener" style="margin-left:auto;letter-spacing:0;text-transform:none" data-i18n><i class="ti ti-external-link"></i> GHL</a>` : ""}</span><select class="sel" data-f="client_id" ${A}>${opt("", "No client", r.client_id)}${clientOpts(r.client_id, true)}</select></div></div>
        <div style="display:grid;grid-template-columns:1.2fr 1fr 1.2fr;gap:8px">
          <input type="date" class="inp" value="${esc(r.event_date || "")}" data-f="event_date" ${A}><input type="time" class="inp" value="${esc(r.event_time || "")}" data-f="event_time" ${A}>
          <select class="sel" data-f="event_tz" ${A}>${zoneOpts(r.event_tz || "America/Chicago")}</select></div>
        <div id="tzbox">${tzHTML(r)}</div></div>
      ${r.type === "client" && r.status === "new" ? startBox(get("clients", r.client_id)) : ""}
      ${linkedHTML(r)}
      ${r.source_text && r.src !== "sheet" ? `<div class="srch sl"><i class="ti ti-brand-slack"></i><span>Requests from Slack</span></div><div class="sec cm" style="border-color:rgba(255,109,41,.35)"><div class="h"><i class="ti ti-brand-slack" style="color:var(--laranja);font-size:16px"></i><b>${esc(r.requester || "Slack")}</b>${esc(fStamp(r.created_at || reqAt(r)))}${r.slack_url ? `<a href="${esc(r.slack_url)}" target="_blank" rel="noopener" style="margin-left:auto">Open in Slack</a>` : ""}</div>${mentions(r.source_text)}</div>` : ""}
      ${(r.updates || []).filter(u => !isSheetU(u)).map(u => `<div class="sec cm" style="border-color:rgba(255,200,97,.4)"><div class="h"><i class="ti ti-brand-slack" style="color:var(--ambar);font-size:16px"></i><b>${esc(u.by || "Slack")}</b>${esc(fStamp(u.at))}<span class="pill a" style="margin-left:8px">Added in Slack</span>${u.url ? `<a href="${esc(u.url)}" target="_blank" rel="noopener" style="margin-left:auto">Open in Slack</a>` : ""}</div>${mentions(u.text || "")}</div>`).join("")}
      ${sheetOf(r) ? `<div class="srch sh"><i class="ti ti-table"></i><span>Date updates from the Forecast Sheet</span>${sheetBtn(r)}</div><div class="sec cm shl">${[...(r.src === "sheet" && r.source_text ? [{ at: r.created_at, text: r.source_text }] : []), ...sheetUs(r)].map(u => `<div class="shr"><small>${u.at ? esc(fStamp(u.at)) : ""}</small><span>${esc(sheetText(u.text))}</span></div>`).join("") || `<div class="shr"><span>The webinar date on this card matches the sheet.</span></div>`}</div>` : ""}
      <div class="folds">
      ${fold("det", "ti-adjustments", "Details", `<span class="pill">${esc(asg(r).join(", ") || "Nobody assigned")}</span>`, () => `<div class="fg">
        <div><span class="lab">Type</span><select class="sel" data-f="type" ${A}>${TYPES.map(t => opt(t.id, t.label, r.type)).join("")}</select></div>
        <div><span class="lab">Assigned to</span><div style="display:flex;gap:6px;flex-wrap:wrap">${[...new Set([...S.members.filter(m => m.team === "clicklab").map(m => m.name), ...asg(r)])].map(n => `<button class="step${asg(r).includes(n) ? " on" : ""}" data-act="asg" data-id="${r.id}" data-n="${esc(n)}"><span class="av" style="width:18px;height:18px;font-size:9px">${esc(initials(n))}</span><span data-i18n>${esc(n)}</span></button>`).join("")}</div></div>
        <div><span class="lab">Due date</span><input type="date" class="inp" value="${esc(r.due_date || "")}" data-f="due_date" ${A}></div>
        <div><span class="lab">Requested by</span><select class="sel" data-f="requester" ${A}>${memberOpts(r.requester)}</select></div>
        <div><span class="lab">Waiting on</span><select class="sel" data-f="waiting_on" ${A}>${memberOpts(r.waiting_on, "Nobody")}</select></div>
        ${cols().length ? `<div><span class="lab">Column</span><select class="sel" data-colsel="${r.id}">${opt("", "By status", (colOf(r) || {}).id || "")}${cols().map(c => opt(c.id, c.label + (c.owner ? " · " + c.owner : ""), (colOf(r) || {}).id || "")).join("")}</select></div>` : ""}</div>`)}
      ${fold("chk", "ti-checklist", "Checklist", `<span class="pill" data-i18n>${prog(r.checklist).d} / ${prog(r.checklist).n}</span>`, () => listHTML("requests", r.id, "checklist", "Add a step"))}
      ${fold("val", "ti-shield-check", "Validation", r.validation ? valPill(r) : `<span class="pill">Not run yet</span>`, () => r.validation ? valBody(r) : `<div class="note" style="margin:0">Click Validate at the top of this request.</div>`)}
      ${(c => c && (r.type === "client" || missing(c).length) ? fold("pin", missing(c).length ? "ti-alert-triangle" : "ti-circle-check", "Needed from Pineda to launch", `<span class="pill ${missing(c).length ? "r" : "g"}" data-i18n>${(c.requirements || []).length - missing(c).length} / ${(c.requirements || []).length}</span>`, () => pinedaBox(c)) : "")(get("clients", r.client_id))}
      ${fold("notes", "ti-note", "Notes", r.details ? `<span class="pill o"><i class="ti ti-point-filled"></i></span>` : "", () => `<textarea class="txt" data-f="details" ${A} placeholder="Notes for the team. What is missing, what was decided.">${esc(r.details || "")}</textarea>`)}
      ${fold("links", "ti-link", "Links", `<span class="pill" data-i18n>${(r.links || []).length}</span>`, () => linksHTML("requests", r.id))}
      ${fold("com", "ti-message", "Comments", `<span class="pill${cm.length ? " o" : ""}" data-i18n>${cm.length}</span>`, () => `
        ${cm.map(c => `<div class="cm"><div class="h"><span class="av">${esc(initials(c.author))}</span><b>${esc(c.author)}</b>${esc(fStamp(c.at))}</div>${mentions(c.body)}</div>`).join("")}
        <textarea class="txt" id="cbox" style="min-height:64px" placeholder="Write a comment. Use @ to tag someone."></textarea>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;align-items:center">${S.members.filter((m, i, l) => m.name !== S.me.name && l.findIndex(x => x.name === m.name) === i).map(m => `<button class="btn sm ghost" data-act="at" data-n="${esc(first(m.name))}">@${esc(first(m.name))}</button>`).join("")}
        <button class="btn pri sm" style="margin-left:auto" data-act="comment" data-id="${r.id}">Comment</button></div>`)}
      ${fold("hist", "ti-history", "History", `<span class="pill" data-i18n>${hs.length}</span>`, () => `<div id="hbox">${histList(hs)}</div>`)}
      </div>
    </div></div>`;
  }
  function newHTML() {
    const d = S.modal, t = TYPES.find(x => x.id === d.type);
    return `<div class="veil mid" data-act="closemodal"><div class="modal" data-stop>
      <div class="dh"><span class="ttl">New request</span><span class="sp"></span><button class="btn ghost sm" data-act="closemodal"><i class="ti ti-x"></i></button></div>
      <div class="types">${TYPES.map(x => `<button class="type${x.id === d.type ? " on" : ""}" data-act="ntype" data-t="${x.id}"><i class="ti ${x.icon}"></i><b>${x.label}</b>${x.hint}</button>`).join("")}</div>
      <div class="fg">
        ${d.type === "global" ? "" : `<div><span class="lab">Client</span><select class="sel" data-n="client_id">${opt("", "Choose a client", d.client_id)}${clientOpts(d.client_id)}${opt("+", "+ New client", d.client_id)}</select></div>`}
        <div${d.type === "global" ? ' class="w"' : ""}><span class="lab">${d.type === "global" ? "What changes for every client?" : "Short title"}</span><input class="inp" data-n="title" value="${esc(d.title)}" placeholder="${d.type === "launch" ? "Webinar Nov 12" : d.type === "client" ? "Launch pages and automations" : "What needs to be done"}"></div>
        ${d.client_id === "+" && d.type !== "global" ? `<div><span class="lab">New client name</span><input class="inp" data-n="newname" value="${esc(d.newname)}" placeholder="Spokesperson"></div><div><span class="lab">Brand</span><input class="inp" data-n="newbrand" value="${esc(d.newbrand)}" placeholder="Brand or program"></div>` : ""}
        ${d.type === "launch" ? `<div class="w"><span class="lab">Webinar date, time and zone</span><div style="display:grid;grid-template-columns:1.2fr 1fr 1.2fr;gap:8px">
          <input type="date" class="inp" data-n="event_date" value="${esc(d.event_date)}"><input type="time" class="inp" data-n="event_time" value="${esc(d.event_time)}"><select class="sel" data-n="event_tz">${zoneOpts(d.event_tz)}</select></div><div id="ntz">${tzHTML(d)}</div></div>` : ""}
        <div><span class="lab">Needed by</span><input type="date" class="inp" data-n="due_date" value="${esc(d.due_date)}"></div>
        <div><span class="lab">Link (optional)</span><input class="inp" data-n="link" value="${esc(d.link)}" placeholder="Zoom, Drive, doc"></div>
        <div class="w"><span class="lab">Details (optional)</span><textarea class="txt" data-n="details" placeholder="Paste the copy or the instruction here.">${esc(d.details)}</textarea></div>
      </div>
      <div class="err" id="nerr"></div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:14px;gap:10px"><span class="note" style="margin:0">${t.list.length ? "A checklist with " + t.list.length + " steps is added. You can edit it." : d.type === "global" ? "One checklist line per client is added." : ""}</span><button class="btn pri" data-act="create">Send request</button></div>
    </div></div>`;
  }

  /* ---------- render ---------- */
  function renderMain() {
    const v = { board: vBoard, clients: vClients, calendar: vCalendar, history: vHistory, dash: vDash, list: vList, notes: vNotes, access: vAccess, claude: vClaude, integ: vInteg }[(S.view === "access" && !isOwner()) || ((S.view === "claude" || S.view === "integ") && !isAI()) ? "board" : S.view]();
    $("#main").innerHTML = v;
    const h1 = $("#main .top h1"); if (h1 && window.DESK_HELP && S.view !== "claude" && S.view !== "integ") h1.insertAdjacentHTML("beforeend", `<button class="ibtn" data-act="help" data-h="${S.view}" title="How this screen works" aria-label="How this screen works"><i class="ti ti-info-circle"></i></button>`);
    const n = S.items.requests.filter(r => r.status === "new").length;
    document.querySelectorAll(".nav").forEach(b => b.classList.toggle("on", b.dataset.v === S.view));
    $("#nnew").textContent = n || ""; $("#nnew").style.display = n ? "" : "none";
    onRender();
  }
  function renderOver() {
    const r = S.open && get("requests", S.open);
    const sc = $(".drawer") ? $(".drawer").scrollTop : 0;
    $("#over").innerHTML = (r ? drawerHTML(r) : "") + (S.modal ? newHTML() : "") + colsHTML() + vqHTML() + helpHTML() + confirmHTML();
    if ($(".drawer")) $(".drawer").scrollTop = sc;
    onRender();
  }
  function render() {
    if (!S.me) return;
    if (!$("#main")) {
      $("#app").innerHTML = `<div class="shell"><aside class="side">
        <div class="brand"><img src="assets/vox-simbolo.svg" alt="Vox Digital"><div><b>VOX</b><span>Desk</span></div></div>
        ${[["board", "ti-layout-kanban", "Requests"], ["clients", "ti-users", "Clients"], ["list", "ti-list-check", "Checklist"], ["dash", "ti-chart-bar", "Dashboard"], ["notes", "ti-notebook", "Notes"], ["calendar", "ti-calendar", "Calendar"], ["history", "ti-history", "History"], ...(isAI() ? [["claude", "ti-sparkles", "Claude AI"], ["integ", "ti-plug-connected", "Integrations"]] : []), ...(isOwner() ? [["access", "ti-user-shield", "Access"]] : [])].map(n => `<button class="nav" data-act="view" data-v="${n[0]}"><i class="ti ${n[1]}"></i><span>${n[2]}</span>${n[0] === "board" ? '<b class="n" id="nnew"></b>' : ""}</button>`).join("")}
        <button class="btn sm" data-act="lang" style="margin:0 6px 0;align-self:flex-start" title="Trocar o idioma da interface · Switch the interface language"><i class="ti ti-language"></i><span data-i18n>${window.DESK_I18N && window.DESK_I18N.get() === "pt" ? "Português · EN" : "English · PT"}</span></button>
        <button class="btn sm ghost" data-act="help" data-h="all" style="margin:6px 6px 0;align-self:flex-start"><i class="ti ti-help-circle"></i><span>Help</span></button>
        <div id="online" style="margin:auto 6px 10px"></div>
        <div class="note" id="live" style="margin:10px 6px 0;display:${LIVE ? "block" : "none"}"><span class="dot" style="display:inline-block;background:${S.live ? "var(--verde)" : "var(--cinza)"}"></span> <span>${S.live ? "Live" : "Connecting"}</span></div>
        <div class="note" style="margin:4px 6px 0;line-height:1.5">${window.DESK_IMPORT ? `<i class="ti ti-brand-slack"></i> Slack sync<br>${esc(fStamp(window.DESK_IMPORT.synced_at))}` : ""}</div>
        <div class="me" style="margin-top:10px"><b>${esc(S.me.name)}</b>${esc(S.me.team === "clicklab" ? "ClickLab" : "Pineda Partners")}${LIVE ? "" : " · demo"}<br><button data-act="logout">Sign out</button></div>
      </aside><main class="main" id="main"></main></div><div id="over"></div><div id="chat"></div>`;
    }
    renderMain(); renderOver();
  }
  /* ---------- presence: who is online and what each person has open ---------- */
  let pres = null, lastTrack = "", typing = false;
  const myPresence = () => ({ name: S.me.name, team: S.me.team, view: S.client ? "client" : S.view, open: S.open || null, client: S.client || null, typing });
  function onRender() {
    if (!S.me) return;
    if (pres && S.presOn) { const j = JSON.stringify(myPresence()); if (j !== lastTrack) { lastTrack = j; pres.track(myPresence()); } }
    renderChat(); paintPresence();
  }
  function paintPresence() {
    const pt = window.DESK_I18N && window.DESK_I18N.get() === "pt";
    const W = pt ? { you: "você", edit: "editando", view: "vendo", on: "Online agora", alone: "Só você está online", too: "também está neste pedido", tooP: "também estão neste pedido", views: { board: "no quadro", clients: "em Clientes", client: "em um cliente", calendar: "no calendário", history: "no histórico" } }
                 : { you: "you", edit: "editing", view: "viewing", on: "Online now", alone: "Only you are online", too: "is also in this request", tooP: "are also in this request", views: { board: "on the board", clients: "in Clients", client: "in a client", calendar: "in the calendar", history: "in the history" } };
    const others = (S.online || []).filter(u => u.name !== S.me.name);
    const box = $("#online");
    const un = S.unreadDm || {}, dmBtn = n => `<button class="x dm${un[dmKey(n)] ? " new" : ""}" data-act="dm" data-n="${esc(n)}" title="${pt ? "Conversar com " : "Chat with "}${esc(n)}" aria-label="Chat with ${esc(n)}"><i class="ti ti-message-circle"></i>${un[dmKey(n)] ? `<b>${un[dmKey(n)]}</b>` : ""}</button>`;
    const off = peers().filter(n => !others.some(u => u.name === n));
    if (box) box.innerHTML = `<span class="lab" data-i18n>${W.on} · ${others.length + 1}</span><div class="on"><span class="av live">${esc(initials(S.me.name))}</span><span data-i18n>${esc(S.me.name)} (${W.you})</span></div>` + others.map(u => { const r = u.open && get("requests", u.open); return `<div class="on${r ? " go" : ""}" ${r ? `data-act="open" data-id="${r.id}"` : ""}><span class="av live${u.typing ? " ty" : ""}">${esc(initials(u.name))}</span><span data-i18n><b>${esc(u.name)}</b><small>${r ? (u.typing ? W.edit : W.view) + " · " + esc(r.title || "") : W.views[u.view] || ""}</small></span>${dmBtn(u.name)}</div>`; }).join("") + off.map(n => `<div class="on off"><span class="av">${esc(initials(n))}</span><span data-i18n><b>${esc(n)}</b><small>offline</small></span>${dmBtn(n)}</div>`).join("");
    document.querySelectorAll(".card .pres").forEach(e => e.remove());
    document.querySelectorAll('.card[data-act="open"]').forEach(c => { const here = others.filter(u => u.open === c.dataset.id); if (!here.length) return; c.insertAdjacentHTML("beforeend", `<div class="pres" data-i18n>${here.map(u => `<span class="av live${u.typing ? " ty" : ""}">${esc(initials(u.name))}</span>`).join("")}<span>${here.map(u => esc(u.name)).join(", ")} · ${here.some(u => u.typing) ? W.edit : W.view}</span></div>`); });
    const bar = $("#pbar"); if (bar) { const here = others.filter(u => u.open === S.open); bar.innerHTML = here.length ? `<div class="pres big" data-i18n>${here.map(u => `<span class="av live${u.typing ? " ty" : ""}">${esc(initials(u.name))}</span>`).join("")}<span>${here.map(u => esc(u.name) + (u.typing ? " (" + W.edit + ")" : "")).join(", ")} ${here.length > 1 ? W.tooP : W.too}</span></div>` : ""; }
  }
  window.__deskPresencePreview = l => { S.online = l; paintPresence(); }; /* preview only: changes this browser, nothing is sent */
  function startPresence() {
    pres = sb.channel("desk-presence", { config: { presence: { key: S.me.name } } });
    pres.on("presence", { event: "sync" }, () => { const st = pres.presenceState(); S.online = Object.values(st).map(a => a[a.length - 1]).filter(Boolean); renderChat(); paintPresence(); })
      .subscribe(st => { S.presOn = st === "SUBSCRIBED"; if (S.presOn) { lastTrack = ""; onRender(); } });
    const setTyping = v => { if (typing === v) return; typing = v; onRender(); };
    document.addEventListener("focusin", e => { if (e.target.closest && e.target.closest(".drawer") && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) setTyping(true); });
    document.addEventListener("focusout", () => setTimeout(() => { const a = document.activeElement; if (!(a && a.closest && a.closest(".drawer") && /INPUT|TEXTAREA|SELECT/.test(a.tagName))) setTyping(false); }, 200));
  }
  /* ---------- chat: comments with request_id "team" (everyone) or "dm:A|B" (two people) ---------- */
  const dmKey = n => "dm:" + [S.me.name, n].sort().join("|");
  const dmOther = k => k.slice(3).split("|").find(n => n !== S.me.name) || "";
  const isMyRoom = k => k === "team" || (typeof k === "string" && k.startsWith("dm:") && k.slice(3).split("|").includes(S.me.name));
  const roomMsgs = k => S.items.comments.filter(c => c.request_id === k).sort((a, b) => a.at.localeCompare(b.at));
  const peers = () => [...new Set(S.members.filter(m => m.can_login !== false && m.name !== S.me.name).map(m => m.name))];
  const readMap = () => { try { return JSON.parse(localStorage.getItem("voxdesk-chatread2") || "{}"); } catch (e) { return {}; } };
  const unreadIn = (k, rm) => roomMsgs(k).filter(m => m.author !== S.me.name && m.at > (rm[k] || "")).length;
  function renderChat() {
    const box = $("#chat"); if (!box || !S.me) return;
    S.room = S.room && isMyRoom(S.room) ? S.room : "team";
    const rm = readMap();
    if (S.chat) { rm[S.room] = now(); try { localStorage.setItem("voxdesk-chatread2", JSON.stringify(rm)); } catch (e) {} }
    const rooms = ["team", ...peers().map(dmKey)];
    S.items.comments.forEach(c => { if (isMyRoom(c.request_id) && !rooms.includes(c.request_id)) rooms.push(c.request_id); });
    const un = {}; let total = 0; rooms.forEach(k => { un[k] = S.chat && k === S.room ? 0 : unreadIn(k, rm); total += un[k]; });
    S.unreadDm = un;
    if (!$("#chatbtn")) box.innerHTML = `<button class="chatbtn" id="chatbtn" data-act="chat" aria-label="Chat"><i class="ti ti-messages"></i><b id="chatn"></b></button><div class="chatpanel" id="chatpanel"><div class="chath"><i class="ti ti-messages"></i><span>Chat</span><small id="chaton"></small><button class="btn ghost sm" data-act="chat" style="margin-left:auto"><i class="ti ti-x"></i></button></div><div class="rooms" id="rooms"></div><div class="chatlist" id="chatlist"></div><div class="chatin"><textarea class="txt" id="chatinput" rows="1"></textarea><button class="btn pri sm" data-act="chatsend">Send</button></div></div>`;
    $("#chatpanel").style.display = S.chat ? "flex" : "none";
    $("#chatn").textContent = total || ""; $("#chatn").style.display = total ? "" : "none"; $("#chatbtn").classList.toggle("new", !!total);
    const on = (S.online || []).map(u => u.name);
    $("#rooms").innerHTML = rooms.map(k => { const n = k === "team" ? "" : dmOther(k); return `<button class="step${k === S.room ? " on" : ""}${un[k] ? " new" : ""}" data-act="room" data-r="${esc(k)}">${k === "team" ? '<i class="ti ti-users"></i><span>Team</span>' : `<span class="av${on.includes(n) ? " live" : ""}" style="width:18px;height:18px;font-size:9px">${esc(initials(n))}</span><span data-i18n>${esc(n)}</span>`}${un[k] ? `<b class="n" data-i18n>${un[k]}</b>` : ""}</button>`; }).join("");
    const other = S.room === "team" ? "" : dmOther(S.room);
    $("#chaton").textContent = S.room === "team" ? "" : (on.includes(other) ? "· online" : "· offline");
    $("#chaton").style.color = S.room !== "team" && !on.includes(other) ? "var(--cinza)" : "";
    const inp = $("#chatinput"); inp.placeholder = S.room === "team" ? "Write to the team" : "Private message";
    const list = $("#chatlist"), msgs = roomMsgs(S.room), atEnd = list.scrollHeight - list.scrollTop - list.clientHeight < 60, k0 = list.dataset.k;
    let day = "";
    list.innerHTML = msgs.map(m => { const d = fDay(+new Date(m.at), MYZ), head = d !== day ? `<div class="chatday">${esc(d)}</div>` : ""; day = d; const mine = m.author === S.me.name; return head + `<div class="msg${mine ? " mine" : ""}">${mine ? "" : `<span class="av">${esc(initials(m.author))}</span>`}<div><div class="mh">${mine ? "" : `<b>${esc(m.author)}</b>`}${esc(fTime(+new Date(m.at), MYZ, BR))}</div><div class="mb">${mentions(m.body)}</div></div></div>`; }).join("") || `<div class="empty">${S.room === "team" ? "No messages yet. Say hi to the team." : "No messages yet. Only you two see this chat."}</div>`;
    list.dataset.k = S.room + ":" + msgs.length;
    if (S.chat && (atEnd || k0 !== list.dataset.k)) list.scrollTop = list.scrollHeight;
    if (window.DESK_I18N) window.DESK_I18N.apply(box);
  }
  function toast(t) { const e = document.createElement("div"); e.className = "toast"; e.textContent = t; document.body.appendChild(e); setTimeout(() => e.remove(), 2600); }

  function loginScreen(msg, sent) {
    $("#app").innerHTML = `<div class="login"><div class="modal"><img src="assets/vox-simbolo.svg" alt="Vox Digital"><h1>Vox Desk</h1>
      <p>Requests, deliveries and launch dates in one place.</p>
      ${sent ? `<p style="color:var(--branco)">Check your inbox. We sent a sign-in link to <b>${esc(sent)}</b>.</p>` : `<input class="inp" id="lemail" type="email" placeholder="name@company.com" autocomplete="email" style="text-align:center"><button class="btn pri" data-act="login" style="width:100%;justify-content:center;margin-top:10px">${LIVE ? "Email me a sign-in link" : "Enter"}</button>`}
      <div class="err">${esc(msg || "")}</div><button class="btn sm ghost" data-act="lang" style="margin-top:8px"><i class="ti ti-language"></i><span data-i18n>${window.DESK_I18N && window.DESK_I18N.get() === "pt" ? "Português · EN" : "English · PT"}</span></button><div class="note">${LIVE ? "No password. The link signs you in." : "Demo mode. Data stays in this browser only."}</div></div></div>`;
  }

  /* ---------- actions ---------- */
  function setStatus(r, s) {
    if (r.status === s) return;
    const was = STATUS.find(x => x.id === r.status); r.status = s; r.done_at = s === "done" ? now() : null;
    if (s !== "info") r.waiting_on = r.waiting_on || "";
    save("requests", r); log("set status to " + STATUS.find(x => x.id === s).label, r.id, r.client_id, was ? was.label : "", STATUS.find(x => x.id === s).label);
  }
  const A = {
    view(d) { S.view = d.v; S.client = null; renderMain(); },
    open(d) { S.open = d.id; renderOver(); },
    close() { S.open = null; renderOver(); },
    closemodal() { S.modal = null; renderOver(); },
    client(d) { S.client = d.id; if (d.go) S.view = "clients"; renderMain(); },
    nnew() { const n = { id: uid(), title: "", body: "", client: "", done: false, at: now() }; P.notes.unshift(n); saveNote(n); renderMain(); const i = $('[data-nf="title"][data-id="' + n.id + '"]'); if (i) i.focus(); },
    ntgl(d) { const n = P.notes.find(x => x.id === d.id); if (!n) return; n.done = !n.done; saveNote(n); renderMain(); },
    async ndel(d) { const n = P.notes.find(x => x.id === d.id); if (!n || !confirm("Delete this note?")) return; trackNote(n.id); NS.delete(n.id); P.notes = P.notes.filter(x => x.id !== d.id); if (LIVE) { const { error } = await sb.from("desk_private").delete().eq("id", d.id); if (error) toast("Could not delete."); } else privFlush(); renderMain(); },
    lpick(d) { S.listClient = d.id; renderMain(); window.scrollTo(0, 0); },
    dopen(d) { const D = dashState(); D.open = D.open === d.id ? null : d.id; renderMain(); },
    dgran(d) { dashState().gran = d.g; renderMain(); },
    dsort(d) { const D = dashState(); if (D.sort === d.c) D.dir = -D.dir; else { D.sort = d.c; D.dir = 1; } renderMain(); },
    dcol(d) { const D = dashState(); D.cols = D.cols.includes(d.c) ? D.cols.filter(x => x !== d.c) : DCOLS.map(c => c[0]).filter(x => x === d.c || D.cols.includes(x)); try { localStorage.setItem("voxdesk-dcols", JSON.stringify(D.cols)); } catch (e) {} renderMain(); },
    clients() { S.client = null; renderMain(); },
    ctab(d) { S.ctab = d.t; renderMain(); },
    cvadd(d) { const o = get("clients", d.id); if (!o) return; o.cvals = o.cvals || []; o.cvals.push({ id: uid(), label: "", key: "", url: "", when: "" }); save("clients", o); log("added a GHL custom value", null, o.id); renderMain(); },
    async cvcopy(d) { try { await navigator.clipboard.writeText(d.v); toast("Key copied"); } catch (x) { toast("Select the key and copy it"); } },
    cal(d) { if (d.d === "0") S.cal = null; else { let m = S.cal.m + +d.d, y = S.cal.y; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } S.cal = { y, m }; } renderMain(); },
    new(d) { const c = d.client && get("clients", d.client); S.modal = { type: "launch", client_id: d.client || "", title: "", event_date: "", event_time: "", event_tz: (c && c.tz) || "America/Chicago", due_date: "", link: "", details: "", newname: "", newbrand: "" }; renderOver(); },
    ntype(d) { S.modal.type = d.t; renderOver(); },
    create() {
      const d = S.modal; let cid = d.type === "global" ? "all" : d.client_id;
      if (d.type !== "global" && !cid) return ($("#nerr").textContent = "Choose a client first.");
      if (cid === "+") {
        if (!d.newname.trim()) return ($("#nerr").textContent = "Enter the new client name.");
        const c = { id: uid(), name: d.newname.trim(), brand: d.newbrand.trim(), am: S.me.team === "pineda" ? S.me.name : "", tz: d.event_tz, notes: "", links: [], deliverables: DELIVERABLES.map(l => ({ id: uid(), label: l, done: false, url: "" })), requirements: newReqs() };
        S.items.clients.push(c); save("clients", c); cid = c.id; log("added the client", c.id, c.id);
      }
      if (d.type === "launch" && !d.event_date) return ($("#nerr").textContent = "Pick the webinar date.");
      if (d.type === "global" && !d.title.trim()) return ($("#nerr").textContent = "Describe the change.");
      const t = TYPES.find(x => x.id === d.type);
      const list = d.type === "global" ? S.items.clients.map(c => c.name + (c.brand ? " · " + c.brand : "")) : t.list;
      const r = { id: uid(), client_id: cid, type: d.type, title: d.title.trim() || (d.type === "launch" ? "Webinar " + fDue(d.event_date).replace(/^\w+, /, "") : t.label), status: "new", assignee: "", requester: S.me.name, waiting_on: "", due_date: d.due_date, event_date: d.type === "launch" ? d.event_date : "", event_time: d.type === "launch" ? d.event_time : "", event_tz: d.event_tz, details: d.details, links: d.link.trim() ? [{ id: uid(), label: "Link", url: d.link.trim() }] : [], checklist: list.map(l => ({ id: uid(), label: l, done: false, url: "" })), created_at: now() };
      S.items.requests.push(r); save("requests", r); log("created the request", r.id, cid);
      S.modal = null; S.view = "board"; S.open = r.id; render(); toast("Request sent");
    },
    newclient() { const c = { id: uid(), name: "New client", brand: "", am: "", tz: "America/Chicago", notes: "", links: [], deliverables: DELIVERABLES.map(l => ({ id: uid(), label: l, done: false, url: "" })), requirements: newReqs() }; S.items.clients.push(c); save("clients", c); log("added the client", c.id, c.id); S.client = c.id; renderMain(); },
    delclient(d) { S.confirm = { k: "clients", id: d.id }; renderOver(); const i = $("#delword"); if (i) i.focus(); },
    delreq(d) { S.confirm = { k: "requests", id: d.id }; renderOver(); const i = $("#delword"); if (i) i.focus(); },
    delcancel() { S.confirm = null; renderOver(); },
    delgo() {
      const q = S.confirm, i = $("#delword"); if (!q) return;
      if (!i || i.value !== "DELETE") { const e = $("#delerr"); if (e) e.textContent = (window.DESK_I18N && window.DESK_I18N.get() === "pt") ? "Escreva DELETE em maiúsculas para confirmar." : "Type DELETE in capital letters to confirm."; return i && i.focus(); }
      S.confirm = null;
      if (q.k === "clients") { const c = get("clients", q.id); if (c) { S.items.clients = S.items.clients.filter(x => x.id !== q.id); removeItem("clients", q.id); log('deleted the client "' + c.name + '"', null, null); S.client = null; } }
      else { const r = get("requests", q.id); if (r) { S.items.requests = S.items.requests.filter(x => x.id !== q.id); removeItem("requests", q.id); log('deleted the request "' + (r.title || "") + '"', null, r.client_id); S.open = null; } }
      render(); toast((window.DESK_I18N && window.DESK_I18N.get() === "pt") ? "Apagado. Use Cmd + Z para desfazer." : "Deleted. Press Cmd + Z to undo.");
    },
    status(d) { setStatus(get("requests", d.id), d.s); render(); },
    tgl(d) { const o = get(d.k, d.id), it = o[d.fld].find(x => x.id === d.it); it.done = !it.done; it.by = it.done ? S.me.name : ""; it.at = it.done ? now() : ""; save(d.k, o); log((d.fld === "requirements" ? (it.done ? "received from Pineda" : "marked as missing") : (it.done ? "checked" : "unchecked")) + ' "' + it.label + '"', d.k === "requests" ? o.id : null, d.k === "requests" ? o.client_id : o.id);
      if (d.k === "requests" && d.fld === "checklist" && o.checklist.length) { if (o.checklist.every(x => x.done)) { if (o.status !== "done") { setStatus(o, "done"); toast("All steps checked. Moved to Done."); } } else if (o.status === "done") setStatus(o, "doing"); }
      render(); },
    allchk(d) {
      const o = get(d.k, d.id), l = o[d.fld] || []; if (!l.length) return;
      const on = !l.every(x => x.done), n = l.filter(x => x.done !== on).length;
      l.forEach(it => { if (it.done !== on) { it.done = on; it.by = on ? S.me.name : ""; it.at = on ? now() : ""; } });
      save(d.k, o); log((on ? "checked all " : "unchecked all ") + n + (d.fld === "requirements" ? " items from Pineda" : d.fld === "deliverables" ? " deliveries" : " steps"), d.k === "requests" ? o.id : null, d.k === "requests" ? o.client_id : o.id);
      if (d.k === "requests" && d.fld === "checklist") { if (on) { if (o.status !== "done") { setStatus(o, "done"); toast("All steps checked. Moved to Done."); } } else if (o.status === "done") setStatus(o, "doing"); }
      render();
    },
    undo() { undoLast(); },
    help(d) { S.help = d.h || "all"; renderOver(); },
    helpclose() { S.help = null; renderOver(); },
    doneall() { S.doneAll = !S.doneAll; renderMain(); },
    fold(d) { S.fold = S.fold || {}; S.fold[d.k] = !S.fold[d.k]; renderOver(); },
    validate(d) {
      if (VB.has(d.id)) return;
      const o = get(d.k, d.id); if (!o) return;
      const c = d.k === "clients" ? o : get("clients", o.client_id), r = d.k === "requests" ? o : null;
      const del = re => c ? ((c.deliverables || []).find(x => re.test(x.label || "") && x.url) || {}).url || "" : "";
      const up = c ? S.items.requests.filter(x => x.client_id === c.id && x.event_date && x.event_date >= today()).sort((a, b) => a.event_date.localeCompare(b.event_date))[0] : null;
      const src = r && r.event_date ? r : (!r || r.type === "client") ? up : null;
      S.vq = { k: d.k, id: d.id, name: (c ? c.name + (c.brand ? " · " + c.brand : "") : clientName(o.client_id)) + (r ? " · " + (r.title || typeOf(r).label) : ""), pages: (t => /homework|pre-?call/.test(t) ? [{ role: "homework", url: del(/homework/i) }] : /\breplay\b/.test(t) ? [{ role: "replay", url: del(/replay/i) }] : [{ role: "optin", url: (c && c.val_urls && c.val_urls.optin) || del(/webinar opt-?in page/i) }, { role: "bac", url: (c && c.val_urls && c.val_urls.bac) || del(/book a call funnel/i) }])(r ? ((r.title || "") + " " + (r.source_text || "")).toLowerCase() : ""), date: src ? src.event_date : "", time: src ? src.event_time || "" : "", tz: (src && src.event_tz) || (c && c.tz) || "America/Chicago", useDate: !!src || !!(r && r.type === "launch") };
      renderOver(); const i = $('[data-vk="url"]'); if (i && !i.value) i.focus();
    },
    vqclose() { S.vq = null; renderOver(); },
    vqadd() { if (S.vq && S.vq.pages.length < 6) { S.vq.pages.push({ role: "other", url: "" }); renderOver(); const l = document.querySelectorAll('[data-vk="url"]'); if (l.length) l[l.length - 1].focus(); } },
    vqdel(d) { if (S.vq && S.vq.pages.length > 1) { S.vq.pages.splice(+d.i, 1); renderOver(); } },
    async vqgo() {
      const q = S.vq, err = $("#vqerr"); if (!q) return;
      const pages = q.pages.map(x => ({ role: x.role, url: (x.url || "").trim() })).filter(x => x.url), hasOptin = pages.some(x => x.role === "optin");
      if (!pages.length) { err.textContent = "Paste the link of the page."; return; }
      if (pages.some(x => !/^https?:\/\/\S+\.\S+/i.test(x.url))) { err.textContent = "A link must start with https://"; return; }
      if (q.useDate && hasOptin && !q.date) { err.textContent = "Set the launch date, or clear the box above."; return; }
      if (!LIVE) { err.textContent = "The validator works on the published panel only."; return; }
      S.vq = null; VB.add(q.id); render();
      const body = Object.assign(q.k === "clients" ? { client_id: q.id } : { request_id: q.id }, { pages, event: q.useDate && hasOptin ? { date: q.date, time: q.time || "", tz: q.tz || "America/Chicago" } : null });
      const { data, error } = await sb.functions.invoke("desk-validate", { body });
      VB.delete(q.id);
      if (error || !data || !data.item) { render(); return toast("The validator could not run. Try again."); }
      const l = S.items[data.kind], i = l.findIndex(x => x.id === data.item.id); if (i >= 0) l[i] = data.item; U.shadow.set(data.kind + ":" + data.item.id, JSON.stringify(data.item));
      S.fold = S.fold || {}; S.fold.val = true;
      render();
      toast(data.verdict === "approved" ? "Validation: approved" + (data.warns ? " · " + data.warns + " warning(s)" : "") : "Validation: not approved · " + data.fails + " issue(s)" + (data.moved ? ". Moved back to In progress." : ""));
    },
    quick(d) { const r = get("requests", d.id); if (r.status === "done") setStatus(r, "doing"); else groupOf(r).forEach(x => setStatus(x, "done")); render(); },
    cfilter(d) { S.filter = d.id || ""; try { localStorage.setItem("voxdesk-filter", S.filter); } catch (e) {} renderMain(); },
    merge(d) { const r = get("requests", d.id), o = get("requests", d.o); if (!r || !o || r.id === o.id) return; mergeInto(r, o); render(); toast("Merged into this card"); },
    lidel(d) { const o = get(d.k, d.id), it = o[d.fld].find(x => x.id === d.it); o[d.fld] = o[d.fld].filter(x => x.id !== d.it); save(d.k, o); if (it) log('removed "' + it.label + '"', d.k === "requests" ? o.id : null, d.k === "requests" ? o.client_id : o.id, it.label + (it.url ? "\n" + it.url : ""), ""); render(); },
    liadd(d) {
      const inp = $(`[data-add="${d.k}|${d.id}|${d.fld}"]`), v = inp.value.trim(); if (!v) return inp.focus();
      const o = get(d.k, d.id); o[d.fld] = o[d.fld] || [];
      if (d.fld === "links") { let label = "Link"; try { label = new URL(v).hostname.replace(/^www\./, ""); } catch (e) {} o.links.push({ id: uid(), label, url: v }); }
      else o[d.fld].push({ id: uid(), label: v, done: false, url: "" });
      save(d.k, o); log((d.fld === "links" ? "added the link " : "added ") + '"' + v + '"', d.k === "requests" ? o.id : null, d.k === "requests" ? o.client_id : o.id, "", v); render(); const n = $(`[data-add="${d.k}|${d.id}|${d.fld}"]`); if (n) n.focus();
    },
    acload() { AC.rows = null; renderMain(); },
    async acadd() {
      if (!LIVE || !isOwner()) return;
      const n = ($("#acname").value || "").trim(), e = ($("#acemail").value || "").trim().toLowerCase(), t = $("#acteam").value, err = $("#acerr");
      if (!n) { err.textContent = "Enter the name."; return $("#acname").focus(); }
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) { err.textContent = "Enter a valid email."; return $("#acemail").focus(); }
      const { error } = await sb.rpc("desk_member_add", { p_name: n, p_email: e, p_team: t });
      if (error) { err.textContent = "Could not add the person. Try again."; return; }
      const m = await sb.from("desk_members").select("*"); if (!m.error) S.members = m.data;
      log("gave access to " + n + " (" + e + ")", null, null); toast(n + " can sign in now. Send the invite."); AC.rows = null; render();
    },
    async acdel(d) {
      if (!LIVE || !isOwner()) return;
      const pt = window.DESK_I18N && window.DESK_I18N.get() === "pt";
      if (!confirm(pt ? "Remover o acesso de " + d.n + " (" + d.e + ")? A pessoa não entra mais no painel." : "Remove the access of " + d.n + " (" + d.e + ")? This person can no longer open the panel.")) return;
      const { error } = await sb.rpc("desk_member_remove", { p_email: d.e });
      if (error) return toast("Could not remove the access. Try again.");
      const m = await sb.from("desk_members").select("*"); if (!m.error) S.members = m.data;
      log("removed the access of " + d.n + " (" + d.e + ")", null, null); toast("Access removed."); AC.rows = null; render();
    },
    async invite(d) {
      if (!LIVE || !isOwner() || AC.sending.has(d.e)) return;
      AC.sending.add(d.e); renderMain();
      const { error } = await sb.auth.signInWithOtp({ email: d.e, options: { emailRedirectTo: location.origin + location.pathname } });
      AC.sending.delete(d.e);
      if (error) { renderMain(); return toast("Could not send the invite. Wait 1 minute and try again."); }
      await sb.rpc("desk_invite_log", { p_email: d.e });
      toast("Invite sent to " + d.e); AC.rows = null; renderMain();
    },
    colm() { S.colm = true; renderOver(); const i = $("#colname"); if (i) i.focus(); },
    colclose() { S.colm = false; renderOver(); },
    coladd() {
      const i = $("#colname"), v = (i.value || "").trim(); if (!v) { $("#colerr").textContent = "Enter the column name."; return i.focus(); }
      const l = cols(), c = { id: uid(), label: v, owner: $("#colowner").value || "", color: ["#C9A8FF", "#7FE0D8", "#FFB3D1", "#B8E986", "#8AB8FF"][l.length % 5], pos: (l.length ? Math.max(...l.map(x => x.pos || 0)) : 0) + 10, created_at: now() };
      S.items.columns.push(c); save("columns", c); log('added the board column "' + v + '"' + (c.owner ? " · owner " + c.owner : ""), null, null); render(); const n = $("#colname"); if (n) n.focus();
    },
    coldel(d) {
      const c = get("columns", d.id); if (!c) return;
      const l = S.items.requests.filter(r => r.col === c.id);
      if (!confirm((window.DESK_I18N && window.DESK_I18N.get() === "pt") ? 'Apagar a coluna "' + c.label + '"? Os ' + l.length + " cartões voltam para a coluna do status." : 'Delete the column "' + c.label + '"? Its ' + l.length + " cards go back to their status column.")) return;
      l.forEach(r => { delete r.col; save("requests", r); });
      S.items.columns = S.items.columns.filter(x => x.id !== c.id); removeItem("columns", c.id); log('deleted the board column "' + c.label + '"', null, null); render();
    },
    lsteps(d) { S.lsteps = S.lsteps || {}; S.lsteps[d.id] = !S.lsteps[d.id]; renderMain(); },
    dtick(d) {
      const r = get("requests", d.id); if (!r) return;
      if (d.u != null) { const u = (r.updates || [])[+d.u]; if (!u) return; u.done = !u.done; u.done_by = u.done ? S.me.name : ""; u.done_at = u.done ? now() : ""; save("requests", r); log((u.done ? "completed" : "reopened") + " a request added in Slack", r.id, r.client_id, "", (u.text || "").slice(0, 300)); if (u.done) toast("Moved to Done."); }
      else { setStatus(r, r.status === "done" ? "doing" : "done"); if (r.status === "done") toast("Moved to Done."); }
      render();
    },
    seen(d) { const r = get("requests", d.id); if (!r || !r.news) return; delete r.news; save("requests", r); log("marked the Slack news as seen", r.id, r.client_id); render(); },
    asg(d) { const r = get("requests", d.id), was = asg(r), l = was.includes(d.n) ? was.filter(x => x !== d.n) : [...was, d.n]; r.assignees = l; r.assignee = l[0] || ""; save("requests", r); log(l.length ? "assigned to " + l.join(" and ") : "assigned to nobody", r.id, r.client_id, was.join(", "), l.join(", ")); render(); },
    chat() { S.chat = !S.chat; renderChat(); paintPresence(); if (S.chat) { const l = $("#chatlist"); l.scrollTop = l.scrollHeight; $("#chatinput").focus(); } },
    room(d) { S.room = d.r; S.chat = true; renderChat(); paintPresence(); const l = $("#chatlist"); l.scrollTop = l.scrollHeight; $("#chatinput").focus(); },
    dm(d) { A.room({ r: dmKey(d.n) }); },
    chatsend() { const b = $("#chatinput"), v = b.value.trim(); if (!v) return b.focus(); const c = { id: uid(), request_id: S.room || "team", author: S.me.name, body: v, at: now() }; S.items.comments.push(c); save("comments", c); b.value = ""; renderChat(); const l = $("#chatlist"); l.scrollTop = l.scrollHeight; b.focus(); },
    at(d) { const b = $("#cbox"); b.value += (b.value && !/\s$/.test(b.value) ? " " : "") + "@" + d.n + " "; b.focus(); },
    comment(d) {
      const b = $("#cbox"), v = b.value.trim(); if (!v) return b.focus();
      const r = get("requests", d.id), c = { id: uid(), request_id: r.id, author: S.me.name, body: v, at: now() };
      S.items.comments.push(c); save("comments", c); log("commented", r.id, r.client_id); renderOver();
    },
    async login() {
      const e = ($("#lemail").value || "").trim().toLowerCase(); if (!/.+@.+\..+/.test(e)) return loginScreen("Enter a valid email.");
      if (!LIVE) { const m = S.members.find(x => x.email.toLowerCase() === e) || { email: e, name: e.split("@")[0].replace(/^./, c => c.toUpperCase()), team: "pineda" }; localStorage.setItem("voxdesk-me", JSON.stringify(m)); S.me = m; return render(); }
      const { error } = await sb.auth.signInWithOtp({ email: e, options: { emailRedirectTo: location.origin + location.pathname } });
      loginScreen(error ? "Could not send the link. Try again in a minute." : "", error ? null : e);
    },
    async logout() { if (LIVE) await sb.auth.signOut(); localStorage.removeItem("voxdesk-me"); U.stack = []; P.loaded = false; P.notes = []; P.ai = []; AIS.loaded = false; AIS.list = []; AIS.cur = null; IX.loaded = false; IX.token = null; IX.jobs = []; IX.log = []; IX.secrets = {}; S.me = null; $("#app").innerHTML = ""; loginScreen(); },
  };

  /* ---------- Claude AI: one build sheet (ficha) per client for the GitHub → GHL process ----------
     Only Jeferson and Alex see this tab. Data: table desk_ai (RLS allows the same 2 emails only).
     Each ficha has the funnel data, the table of funnel steps and 16 stages. Jeferson approves the stages in order. */
  const AI_USERS = ["jeferson@clicklabpro.com", "alex@clicklabpro.com"];
  const myMail = () => ((S.me && S.me.email) || "").toLowerCase();
  const isAI = () => AI_USERS.includes(myMail());
  const canApprove = () => myMail() === OWNER;
  const AI_PHASES = ["Ficha e conteúdo", "GitHub e host", "GHL", "Conferência e publicação"];
  const AI_STAGES = [
    [0, "ficha", "Ficha do funil completa", "Todos os steps estão na tabela da ficha, em ordem. Cada step tem o elemento nativo, o redirecionamento e o uso de nome do lead e de Custom Values."],
    [0, "copy", "Copy e assets recebidos", "A copy de cada step e os assets do Drive estão na pasta do cliente. As cores da marca e a fonte estão confirmadas."],
    [0, "max_req", "HTML pedido ao Max", "O pedido ao Max tem a copy, as cores, a fonte e a lista de blocos de cada step (bloco 1 acima do form, bloco 2 abaixo)."],
    [0, "max_ok", "HTML recebido e revisado", "Cada bloco abre em 1440 px e em 375 px sem erro e segue o PADRAO_LAYOUT. O texto é igual à copy."],
    [1, "github", "Artefato no GitHub", "A pasta do cliente existe no GitHub. Ela tem bloco1.html e bloco2.html de cada step e o config.json (data, hora, fuso e links)."],
    [1, "host", "Host publicando", "A URL de cada bloco abre no navegador. Uma alteração no GitHub aparece no host em até 2 minutos."],
    [2, "funil", "Funil criado no GHL", "O funil está na subconta certa. Os steps têm os nomes e as URLs da ficha. SEO, favicon e domínio estão certos."],
    [2, "loader", "Loaders instalados", "Cada step tem o Custom Code do bloco 1 e do bloco 2 no lugar certo. A página mostra o conteúdo do host."],
    [2, "forms", "Forms e surveys nativos", "Os forms e surveys têm os campos, os campos ocultos e as perguntas obrigatórias. O visual combina com os blocos."],
    [2, "redir", "Redirecionamentos e regras", "Cada form leva para o step certo. A regra de qualificação manda cada lead para a página certa."],
    [2, "values", "Nome do lead e Custom Values", "Os textos com o nome do lead estão em elementos nativos. Os Custom Values têm a mesma data do config.json."],
    [2, "auto", "Automação montada", "A automação do evento está montada em Draft, com as datas, os textos e os links do cliente."],
    [3, "e2e", "Teste de ponta a ponta", "Um lead de teste passou por todos os steps. O contato, as tags e o workflow estão certos no GHL."],
    [3, "valid", "Validação", "O Validate (nível 1) e o validador-lancamento (nível 2) deram APROVADO."],
    [3, "publish", "Publicação", "O Jefferson aprovou a publicação. As páginas e a automação estão publicadas."],
    [3, "change", "Teste de alteração pelo GitHub", "Uma alteração de texto feita só no GitHub apareceu na página publicada, sem login no GHL."],
  ];
  const AI_ST = { todo: ["A fazer", ""], doing: ["Em andamento", "o"], review: ["Feito · aguardando aprovação", "a"], changes: ["Ajuste pedido", "r"], approved: ["Aprovado", "g"] };
  const AI_KINDS = [["optin", "Optin"], ["thanks", "Thank You"], ["more", "Continuação do cadastro"], ["replay", "Recording / Replay"], ["application", "Application"], ["calendar", "Calendar"], ["confirm", "Confirmation"], ["disq", "Disqualified"], ["homework", "Homework"], ["other", "Outra"]];
  const AI_NATIVE = [["", "Escolha"], ["form", "Form"], ["survey", "Survey"], ["calendar", "Calendário"], ["video", "Vídeo do GHL"], ["none", "Nenhum"]];
  const AIS = { list: [], loaded: false, busy: false, err: "", cur: null, open: {}, fix: null, adding: false };

  async function aiLoad() {
    if (AIS.busy) return; AIS.busy = true;
    if (LIVE) {
      const { data, error } = await sb.from("desk_ai").select("id,data").eq("kind", "ficha");
      AIS.err = error ? "Não foi possível carregar as fichas." : "";
      if (!error) AIS.list = data.map(r => Object.assign({}, r.data, { id: r.id }));
    } else { try { AIS.list = JSON.parse(localStorage.getItem("voxdesk-ai")) || []; } catch (e) { AIS.list = []; } }
    AIS.busy = false; AIS.loaded = true;
    if (!AIS.list.some(f => f.id === AIS.cur)) AIS.cur = (AIS.list.find(f => f.status !== "done") || AIS.list[0] || {}).id || null;
    const a = document.activeElement;
    if (S.view === "claude" && !(a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.closest("#main"))) renderMain();
  }
  async function aiSave(f, text) {
    if (text) (f.log = f.log || []).push({ at: now(), by: S.me.name, text });
    f.updated_at = now(); f.updated_by = S.me.name;
    if (!LIVE) { try { localStorage.setItem("voxdesk-ai", JSON.stringify(AIS.list)); } catch (e) {} return; }
    const data = Object.assign({}, f); delete data.id;
    const { error } = await sb.from("desk_ai").upsert({ id: f.id, kind: "ficha", data, updated_at: now(), updated_by: S.me.email });
    if (error) toast("Não foi possível salvar a ficha.");
  }
  const aiCur = () => AIS.list.find(f => f.id === AIS.cur);
  const aiSt = (f, k) => { f.st = f.st || {}; return f.st[k] = f.st[k] || { status: "todo" }; };
  const aiNext = f => AI_STAGES.findIndex(s => aiSt(f, s[1]).status !== "approved");
  const aiDone = f => AI_STAGES.filter(s => aiSt(f, s[1]).status === "approved").length;
  const aiPill = st => `<span class="pill ${AI_ST[st][1]}">${st === "approved" ? '<i class="ti ti-check"></i>' : ""}${AI_ST[st][0]}</span>`;

  function vClaude() {
    if (!isAI()) return vBoard();
    if (!AIS.loaded) { setTimeout(aiLoad, 0); return `<div class="top"><h1>Claude AI</h1></div><div class="empty">Carregando…</div>`; }
    const l = AIS.list.slice().sort((a, b) => (a.status === "done") - (b.status === "done") || String(b.created_at || "").localeCompare(String(a.created_at || ""))), f = aiCur(), N = AI_STAGES.length;
    const side = l.map(x => { const i = aiNext(x), d = aiDone(x); return `<button class="lcl${x.id === AIS.cur ? " on" : ""}" data-act="aipick" data-id="${x.id}"><span style="flex:1;min-width:0"><b class="cl">${esc(x.name)}</b><small>${i < 0 ? "Cliente completo" : "Etapa " + (i + 1) + " · " + esc(AI_STAGES[i][2])}</small><span class="bar" style="margin-top:6px"><b style="width:${Math.round(d / N * 100)}%"></b></span></span><span class="pill ${i < 0 ? "g" : "o"}">${d}/${N}</span></button>`; }).join("");
    const add = AIS.adding ? `<div class="aiadd"><input class="inp" id="ainame" placeholder="Nome da ficha (ex.: Gospel Homes · Webinar)" autocomplete="off"><select class="sel" id="aiclient">${opt("", "Cliente do Desk (opcional)", "")}${S.items.clients.slice().sort((a, b) => a.name.localeCompare(b.name)).map(c => opt(c.id, c.name + (c.brand ? " · " + c.brand : ""), "")).join("")}</select><div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn sm ghost" data-act="ainew">Cancelar</button><button class="btn sm pri" data-act="aicreate"><i class="ti ti-check"></i>Criar ficha</button></div></div>` : "";
    return `<div class="aiv" data-i18n><div class="top"><h1>Claude AI</h1><span class="pill"><i class="ti ti-lock"></i><span>Só Jefferson e Alex veem esta aba</span></span>${AIS.err ? `<span class="pill r">${esc(AIS.err)}</span>` : ""}<button class="btn sm ghost" data-act="aiload" title="Buscar as mudanças feitas pelo Claude ou pelo Alex"><i class="ti ti-refresh"></i><span>Atualizar</span></button><button class="btn pri" data-act="ainew"><i class="ti ti-plus"></i>Nova ficha</button></div>
      <div class="lgrid"><div class="panel lside"><h3><i class="ti ti-files"></i><span>Fichas</span></h3>${add}${side || (AIS.adding ? "" : `<div class="empty">Nenhuma ficha ainda.</div>`)}
        <div class="note">1 ficha = 1 cliente completo. O Claude faz cada etapa e coloca a prova. O Jefferson aprova as etapas em ordem.</div></div>
      <div>${f ? aiFicha(f) : `<div class="panel"><div class="empty">Clique em "Nova ficha" para começar.</div></div>`}</div></div></div>`;
  }

  function aiFicha(f) {
    const N = AI_STAGES.length, ni = aiNext(f), d = aiDone(f), I = f.info || {}, c = f.client_id && get("clients", f.client_id);
    const fld = (k, lab, ph, type) => `<div class="w"><span class="lab">${lab}</span><input class="inp" ${type ? `type="${type}" ` : ""}data-aif="info.${k}" value="${esc(I[k] || "")}" placeholder="${esc(ph || "")}" autocomplete="off" spellcheck="false"></div>`;
    const lnk = v => /^https?:\/\//.test(v || "") ? `<a class="x" href="${esc(v)}" target="_blank" rel="noopener" title="Abrir"><i class="ti ti-external-link"></i></a>` : "";
    const stage = (s, i) => {
      const k = s[1], o = aiSt(f, k), cur = i === ni, open = cur || o.status === "review" || o.status === "changes" || AIS.open[f.id + k];
      const who = [o.done_by ? `Feito por ${esc(o.done_by)} · ${esc(fStamp(o.done_at))}` : "", o.approved_by ? `Aprovado por ${esc(o.approved_by)} · ${esc(fStamp(o.approved_at))}` : ""].filter(Boolean).join(" · ");
      let act = "";
      if (o.status === "review") {
        if (canApprove()) act = cur ? `<button class="btn sm pri" data-act="aiok" data-k="${k}"><i class="ti ti-check"></i>Aprovar</button><button class="btn sm" data-act="aifix" data-k="${k}"><i class="ti ti-arrow-back-up"></i>Pedir ajuste</button>` : `<span class="note" style="margin:0">Aprove antes a etapa ${ni + 1}.</span><button class="btn sm" data-act="aifix" data-k="${k}"><i class="ti ti-arrow-back-up"></i>Pedir ajuste</button>`;
        else act = `<span class="note" style="margin:0">Aguardando a aprovação do Jeferson.</span>`;
      } else if (o.status === "approved") { if (canApprove()) act = `<button class="btn sm ghost" data-act="aireopen" data-k="${k}"><i class="ti ti-rotate"></i>Reabrir</button>`; }
      else act = `${o.status === "todo" ? `<button class="btn sm ghost" data-act="aistart" data-k="${k}"><i class="ti ti-player-play"></i>Começar</button>` : ""}<button class="btn sm" data-act="aidone" data-k="${k}"><i class="ti ti-circle-check"></i>Marcar como feito</button>`;
      const fix = AIS.fix === k ? `<div class="aifb"><textarea class="txt" id="aifbt" rows="2" placeholder="O que precisa mudar nesta etapa?"></textarea><div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn sm ghost" data-act="aifix" data-k="">Cancelar</button><button class="btn sm pri" data-act="aifixgo" data-k="${k}">Enviar ajuste</button></div></div>` : "";
      return `${i === 0 || AI_STAGES[i - 1][0] !== s[0] ? `<div class="aiph"><span>Fase ${s[0] + 1}</span>${esc(AI_PHASES[s[0]])}</div>` : ""}
        <div class="ais ${o.status}${cur ? " cur" : ""}"><div class="aisn">${o.status === "approved" ? '<i class="ti ti-check"></i>' : i + 1}</div>
        <div class="aisb"><div class="aish" data-act="aiopen" data-k="${k}"><b>${esc(s[2])}</b>${aiPill(o.status)}${cur ? `<span class="pill o">Etapa atual</span>` : ""}${o.evidence && !open ? lnk(o.evidence) : ""}<i class="ti ti-chevron-${open ? "up" : "down"} aich"></i></div>
        ${open ? `<div class="aisw">${esc(s[3])}</div>
          ${o.status === "changes" && o.feedback ? `<div class="aisf"><i class="ti ti-message-exclamation"></i><span>${esc(o.feedback)}</span></div>` : ""}
          <div class="aisx"><input class="inp" data-aif="st.${k}.evidence" value="${esc(o.evidence || "")}" placeholder="Link da prova (página, commit, print, relatório)" autocomplete="off" spellcheck="false">${lnk(o.evidence)}</div>
          <textarea class="txt" data-aif="st.${k}.note" rows="${Math.min(10, Math.max(2, String(o.note || "").split("\n").length + 1))}" placeholder="O que foi feito, o que falta, o que foi decidido">${esc(o.note || "")}</textarea>
          ${who ? `<div class="aiwho">${who}</div>` : ""}<div class="aisa">${act}</div>${fix}` : who ? `<div class="aiwho">${who}</div>` : ""}</div></div>`;
    };
    const P = f.pages || [];
    const ck = (p, k) => `<input type="checkbox" data-aif="pg.${p.id}.${k}"${p[k] ? " checked" : ""}>`;
    const rows = P.map((p, i) => `<tr><td>${i + 1}</td><td><input class="inp" data-aif="pg.${p.id}.name" value="${esc(p.name || "")}" placeholder="Nome do step"></td><td><input class="inp" data-aif="pg.${p.id}.path" value="${esc(p.path || "")}" placeholder="/optin"></td>
      <td><select class="sel" data-aif="pg.${p.id}.kind">${AI_KINDS.map(x => opt(x[0], x[1], p.kind || "other")).join("")}</select></td><td><select class="sel" data-aif="pg.${p.id}.native">${AI_NATIVE.map(x => opt(x[0], x[1], p.native || "")).join("")}</select></td>
      <td><input class="inp" data-aif="pg.${p.id}.form" value="${esc(p.form || "")}" placeholder="Nome no GHL"></td><td><input class="inp" data-aif="pg.${p.id}.next" value="${esc(p.next || "")}" placeholder="Para onde vai o lead"></td>
      <td class="c">${ck(p, "lead_name")}</td><td class="c">${ck(p, "custom_values")}</td><td class="c">${ck(p, "video")}</td>
      <td class="c" style="white-space:nowrap"><button class="btn sm ghost" data-act="aipgmv" data-id="${p.id}" data-d="-1" aria-label="Subir"${i ? "" : " disabled"}><i class="ti ti-arrow-up"></i></button><button class="btn sm ghost" data-act="aipgdel" data-id="${p.id}" aria-label="Apagar"><i class="ti ti-trash"></i></button></td></tr>`).join("");
    const gaps = P.filter(p => !p.native || !p.next).length;
    return `<div class="panel aihd"><div class="aih1"><input class="bare ttl" data-aif="name" value="${esc(f.name || "")}" placeholder="Nome da ficha"><span class="pill ${ni < 0 ? "g" : "o"}">${ni < 0 ? "Cliente completo" : "Etapa " + (ni + 1) + " de " + N}</span></div>
        <div class="bar"><b style="width:${Math.round(d / N * 100)}%"></b></div>
        <div class="aimeta"><span>${d} de ${N} etapas aprovadas</span>${c ? `<button class="btn sm ghost" data-act="client" data-id="${c.id}" data-go="1"><i class="ti ti-user"></i><span class="cl">${esc(c.name)}</span></button>` : ""}<span>Criada por ${esc(f.created_by || "—")}${f.created_at ? " · " + esc(fStamp(f.created_at)) : ""}</span>${canApprove() ? `<button class="btn sm ghost" data-act="aidel" style="margin-left:auto" title="Apagar esta ficha"><i class="ti ti-trash"></i><span>Apagar ficha</span></button>` : ""}</div></div>
      <div class="aigrid"><div class="panel"><h3><i class="ti ti-list-numbers"></i><span>Etapas</span></h3>${AI_STAGES.map(stage).join("")}</div>
      <div><div class="panel"><h3><i class="ti ti-id"></i><span>Dados do cliente</span></h3><div class="aif">
          <div class="w"><span class="lab">Cliente do Desk</span><select class="sel" data-aif="client_id">${opt("", "Nenhum", f.client_id || "")}${clientOpts(f.client_id || "")}</select></div>
          ${fld("ghl", "Conta GHL e subconta", "ClickLab · Vox Digital")}${fld("location", "Location ID", "8DuBtGMDwYhV58gMQFDl")}
          ${fld("funnel", "Funil", "Nome do funil no GHL")}${fld("funnel_id", "Funnel ID", "ID na URL do funil")}${fld("domain", "Domínio", "webinar.cliente.com")}
          ${fld("repo", "Repositório GitHub", "https://github.com/…")}${fld("folder", "Pasta do cliente", "clientes/nome-do-cliente")}${fld("host", "URL do host", "https://paginas…/cliente/")}
          ${fld("max", "Conversa com o Max", "Link ou nome da conversa")}${fld("event_date", "Data do evento", "", "date")}${fld("event_time", "Hora do evento", "", "time")}
          <div class="w"><span class="lab">Fuso do evento</span><select class="sel" data-aif="info.event_tz">${gzOpts(I.event_tz || "")}</select></div></div>
        <div class="w" style="margin-top:10px"><span class="lab">Notas</span><textarea class="txt" data-aif="info.notes" rows="3" placeholder="Regras do cliente, decisões, o que falta da Pineda">${esc(I.notes || "")}</textarea></div></div>
      <div class="panel" style="margin-top:16px"><h3><i class="ti ti-history"></i><span>Histórico da ficha</span></h3>${(f.log || []).slice().reverse().slice(0, 40).map(x => `<div class="hist"><time>${esc(fStamp(x.at))}</time><span><b>${esc(x.by)}</b> ${esc(x.text)}</span></div>`).join("") || `<div class="empty">Nada ainda.</div>`}</div></div></div>
      <div class="panel" style="margin-top:16px"><h3><i class="ti ti-route"></i><span>Steps do funil</span>${gaps ? `<span class="pill a" title="Steps sem elemento nativo ou sem redirecionamento">${gaps} incompletos</span>` : ""}<button class="btn sm" data-act="aipgadd" style="margin-left:auto"><i class="ti ti-plus"></i><span>Adicionar step</span></button></h3>
        <div class="tbw"><table class="tb aipg"><thead><tr><th>#</th><th>Step</th><th>URL</th><th>Tipo</th><th>Elemento nativo</th><th>Form / survey</th><th>Depois do envio</th><th title="A página mostra o nome do lead">Nome</th><th title="A página usa Custom Values">C. Values</th><th title="Uma automação usa o vídeo do GHL">Vídeo</th><th></th></tr></thead><tbody>${rows || `<tr><td colspan="11"><div class="empty">Nenhum step ainda. Adicione os steps na ordem do funil.</div></td></tr>`}</tbody></table></div>
        <div class="note">Nome = a página mostra o nome do lead (precisa de elemento nativo). C. Values = a página usa Custom Values (a data vai também no config.json). Vídeo = uma automação usa o vídeo do GHL.</div></div>`;
  }

  function aiChange(t, d) {
    const f = aiCur(); if (!f) return;
    const p = d.aif.split("."), v = t.type === "checkbox" ? t.checked : t.value;
    if (p[0] === "name") { if (!String(v).trim() || f.name === v.trim()) return; const was = f.name; f.name = v.trim(); aiSave(f, `renomeou a ficha ("${was}" → "${f.name}")`); return renderMain(); }
    if (p[0] === "client_id") { f.client_id = v; aiSave(f, "ligou a ficha ao cliente " + (v ? clientName(v) : "nenhum")); return renderMain(); }
    if (p[0] === "info") { f.info = f.info || {}; if ((f.info[p[1]] || "") === v) return; f.info[p[1]] = v; return aiSave(f); }
    if (p[0] === "st") { const o = aiSt(f, p[1]); if ((o[p[2]] || "") === v) return; o[p[2]] = v; aiSave(f); if (p[2] === "evidence") renderMain(); return; }
    if (p[0] === "pg") { const g = (f.pages || []).find(x => x.id === p[1]); if (!g || g[p[2]] === v) return; g[p[2]] = v; aiSave(f); if (p[2] === "native" || p[2] === "next") renderMain(); }
  }
  const aiMove = (f, k, status, text, extra) => { const o = aiSt(f, k), s = AI_STAGES.find(x => x[1] === k); Object.assign(o, { status }, extra || {}); AIS.fix = null; aiSave(f, text + ' a etapa "' + s[2] + '"'); renderMain(); };
  Object.assign(A, {
    aiload() { AIS.loaded = false; renderMain(); },
    aipick(d) { AIS.cur = d.id; AIS.fix = null; renderMain(); },
    ainew() { AIS.adding = !AIS.adding; renderMain(); const n = $("#ainame"); if (n) n.focus(); },
    aicreate() {
      const n = ($("#ainame").value || "").trim(), cid = $("#aiclient").value; if (!n) return $("#ainame").focus();
      const f = { id: uid(), name: n, client_id: cid || "", status: "active", created_at: now(), created_by: S.me.name, info: {}, pages: [], st: {}, log: [] };
      AIS.list.push(f); AIS.cur = f.id; AIS.adding = false; aiSave(f, "criou a ficha"); renderMain();
    },
    aiopen(d) { const f = aiCur(); if (!f) return; const k = f.id + d.k; AIS.open[k] = !AIS.open[k]; renderMain(); },
    aistart(d) { const f = aiCur(); if (f) aiMove(f, d.k, "doing", "começou"); },
    aidone(d) { const f = aiCur(); if (f) aiMove(f, d.k, "review", "marcou como feita", { done_by: S.me.name, done_at: now(), feedback: "" }); },
    aiok(d) { const f = aiCur(); if (!f || !canApprove()) return; aiMove(f, d.k, "approved", "aprovou", { approved_by: S.me.name, approved_at: now() }); if (aiNext(f) < 0 && f.status !== "done") { f.status = "done"; aiSave(f, "concluiu o cliente: todas as etapas aprovadas"); renderMain(); } },
    aifix(d) { AIS.fix = d.k || null; renderMain(); const t = $("#aifbt"); if (t) t.focus(); },
    aifixgo(d) { const f = aiCur(), v = ($("#aifbt").value || "").trim(); if (!f || !canApprove()) return; if (!v) return $("#aifbt").focus(); aiMove(f, d.k, "changes", "pediu ajuste em", { feedback: v, approved_by: "", approved_at: "" }); },
    aireopen(d) { const f = aiCur(); if (!f || !canApprove()) return; f.status = "active"; aiMove(f, d.k, "review", "reabriu", { approved_by: "", approved_at: "" }); },
    aipgadd() { const f = aiCur(); if (!f) return; (f.pages = f.pages || []).push({ id: uid(), name: "", path: "", kind: "other", native: "", form: "", next: "" }); aiSave(f, "adicionou um step ao funil"); renderMain(); const l = document.querySelectorAll('.aipg [data-aif$=".name"]'); if (l.length) l[l.length - 1].focus(); },
    aipgdel(d) { const f = aiCur(); if (!f) return; const g = (f.pages || []).find(x => x.id === d.id); if (!g || ((g.name || g.path) && !confirm('Apagar o step "' + (g.name || g.path) + '"?'))) return; f.pages = f.pages.filter(x => x.id !== d.id); aiSave(f, 'apagou o step "' + (g.name || g.path || "sem nome") + '"'); renderMain(); },
    aipgmv(d) { const f = aiCur(); if (!f) return; const l = f.pages || [], i = l.findIndex(x => x.id === d.id), j = i + (+d.d); if (i < 0 || j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; aiSave(f, "mudou a ordem dos steps"); renderMain(); },
    async aidel() {
      const f = aiCur(); if (!f || !canApprove() || !confirm('Apagar a ficha "' + f.name + '"? Esta ação não pode ser desfeita.')) return;
      AIS.list = AIS.list.filter(x => x.id !== f.id); AIS.cur = (AIS.list[0] || {}).id || null;
      if (LIVE) { const { error } = await sb.from("desk_ai").delete().eq("id", f.id); if (error) toast("Não foi possível apagar a ficha."); } else try { localStorage.setItem("voxdesk-ai", JSON.stringify(AIS.list)); } catch (e) {}
      renderMain();
    },
  });
  window.addEventListener("focus", () => { if (S.me && S.view === "claude" && isAI() && AIS.loaded) aiLoad(); });

  /* ---------- Integrações: Max (ClickLab AI), GitHub and webhook. Only Jeferson and Alex see this tab. ----------
     Keys go to the Edge Function desk-integrations, which saves them in desk_secrets. The browser never reads a key back:
     it sees only the last 4 characters. Max talks to the Desk through the Edge Function desk-max (queue desk_max_jobs). */
  const IX = { loaded: false, busy: false, err: "", ints: {}, secrets: {}, jobs: [], log: [], token: null, adding: false, show: {} };
  const IX_URL = LIVE ? CFG.supabaseUrl.replace(/\/$/, "") + "/functions/v1/desk-max" : "https://<projeto>.supabase.co/functions/v1/desk-max";
  const IX_JOB = { pending: ["Na fila", "a"], taken: ["Com o Max", "o"], delivered: ["Entregue", "g"], error: ["Erro", "r"], cancelled: ["Cancelado", ""] };
  const IX_EV = { max_online: "O Max ficou online", max_token_new: "gerou um token novo para o Max", webhook_secret_new: "gerou um segredo novo para o webhook", github_token_set: "salvou o token do GitHub", github_test: "testou o GitHub", webhook_test: "testou o webhook", webhook_notify: "avisou o Max pelo webhook", secret_deleted: "apagou uma chave", config_github: "mudou os dados do GitHub", config_webhook: "mudou a URL do webhook", config_max: "mudou os dados do Max", job_taken: "O Max pegou o pedido", job_delivered: "O Max entregou o pedido", job_error: "O Max deu erro no pedido" };
  const ixDemo = () => { let d = null; try { d = JSON.parse(localStorage.getItem("voxdesk-ix")); } catch (e) {} return d || { ints: { max: { id: "max", status: "off", message: "Sem token. Gere o token do Max.", config: {} }, github: { id: "github", status: "off", message: "Sem token do GitHub.", config: {} }, webhook: { id: "webhook", status: "off", message: "Opcional. Sem URL.", config: {} } }, secrets: {}, jobs: [], log: [] }; };
  const ixDemoSave = () => { try { localStorage.setItem("voxdesk-ix", JSON.stringify({ ints: IX.ints, secrets: IX.secrets, jobs: IX.jobs, log: IX.log })); } catch (e) {} };
  const ixAgo = iso => { if (!iso) return "nunca"; const m = Math.round((Date.now() - Date.parse(iso)) / 60000); return m < 1 ? "agora" : m < 60 ? "há " + m + " min" : m < 1440 ? "há " + Math.round(m / 60) + " h" : fStamp(iso); };
  function ixMax() {
    const m = IX.ints.max || {}, seen = m.last_seen ? (Date.now() - Date.parse(m.last_seen)) / 60000 : null;
    if (!IX.secrets.max_token) return ["Sem token", "", "off"];
    if (seen != null && seen <= 3) return ["Online", "g", "ok"];
    if (seen != null) return ["Offline · último contato " + ixAgo(m.last_seen), "r", "down"];
    return ["Aguardando o primeiro contato", "a", "wait"];
  }

  async function ixFn(action, extra) {
    if (!LIVE) return ixFake(action, extra || {});
    const { data, error } = await sb.functions.invoke("desk-integrations", { body: Object.assign({ action }, extra || {}) });
    if (error) { let m = ""; try { m = (await error.context.json()).message || ""; } catch (e) {} return { error: m || "Não foi possível falar com o servidor." }; }
    return data || {};
  }
  function ixFake(action, x) {
    const t = now(), l4 = s => s.slice(-4), lg = (event, detail) => IX.log.unshift({ at: t, source: "desk", event, detail: Object.assign({ by: S.me.name }, detail || {}) });
    if (action === "gen_token") { const tok = (x.name === "max_token" ? "vxmax_" : "vxwh_") + "demo" + Math.random().toString(36).slice(2, 12); IX.secrets[x.name] = { name: x.name, last4: l4(tok), updated_at: t, updated_by: S.me.name }; if (x.name === "max_token") Object.assign(IX.ints.max, { status: "waiting", last_seen: null }); lg(x.name === "max_token" ? "max_token_new" : "webhook_secret_new", { last4: l4(tok) }); ixDemoSave(); return { token: tok, last4: l4(tok) }; }
    if (action === "set_secret") { IX.secrets[x.name] = { name: x.name, last4: l4(x.value), updated_at: t, updated_by: S.me.name }; Object.assign(IX.ints.github, { status: "error", message: "Modo demo: o teste do GitHub só roda no Desk publicado.", last_check: t }); lg("github_token_set", { last4: l4(x.value) }); ixDemoSave(); return { last4: l4(x.value) }; }
    if (action === "del_secret") { delete IX.secrets[x.name]; if (x.name === "max_token") Object.assign(IX.ints.max, { status: "off", last_seen: null }); lg("secret_deleted", { name: x.name }); ixDemoSave(); return { ok: true }; }
    if (action === "set_config") { IX.ints[x.id].config = Object.assign({}, IX.ints[x.id].config, x.config); lg("config_" + x.id, {}); ixDemoSave(); return { ok: true }; }
    if (action === "test") { Object.assign(IX.ints[x.id], { status: "error", message: "Modo demo: o teste só roda no Desk publicado.", last_check: t }); ixDemoSave(); return { ok: false, message: "Modo demo: o teste só roda no Desk publicado." }; }
    return { ok: false };
  }

  async function ixLoad(quiet) {
    if (IX.busy) return; IX.busy = true;
    if (!AIS.loaded) await aiLoad();
    if (LIVE) {
      const [st, jb, lg] = await Promise.all([ixFn("status"), sb.from("desk_max_jobs").select("id,ficha_id,title,step,status,brief,result,error,attempts,created_at,created_by,taken_at,delivered_at").order("created_at", { ascending: false }).limit(60), sb.from("desk_int_log").select("id,at,source,event,detail").order("at", { ascending: false }).limit(60)]);
      IX.err = st.error || jb.error || lg.error ? "Não foi possível carregar tudo. Clique em Atualizar." : "";
      if (!st.error) { IX.ints = {}; (st.integrations || []).forEach(r => IX.ints[r.id] = r); IX.secrets = {}; (st.secrets || []).forEach(r => IX.secrets[r.name] = r); }
      if (!jb.error) IX.jobs = jb.data; if (!lg.error) IX.log = lg.data;
    } else { const d = ixDemo(); Object.assign(IX, d); }
    IX.busy = false; IX.loaded = true;
    const a = document.activeElement;
    if (S.view === "integ" && !(quiet && a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.closest("#main"))) renderMain();
  }
  setInterval(() => { if (S.me && S.view === "integ" && isAI() && IX.loaded && !document.hidden) ixLoad(true); }, 30000);
  window.addEventListener("focus", () => { if (S.me && S.view === "integ" && isAI() && IX.loaded) ixLoad(true); });

  const ixKit = tok => `Endereço: POST ${IX_URL}
Cabeçalhos: Authorization: Bearer ${tok} · Content-Type: application/json

1. A cada 1 minuto, pergunte se há pedido:
{ "action": "next" }
Sem pedido, a resposta é { "job": null }.
Com pedido, a resposta traz "job" (id, title, step, brief) e "ficha" (name, info, pages).

2. Quando o HTML estiver pronto, entregue:
{ "action": "deliver", "id": "<job.id>", "note": "o que foi feito",
  "files": [ { "path": "optin/bloco1.html", "content": "<section>…</section>" } ] }

3. Se não conseguir fazer o pedido:
{ "action": "fail", "id": "<job.id>", "error": "motivo" }

Outras ações: { "action": "hello" } diz que o Max está online. { "action": "get", "id": "<job.id>" } lê um pedido de novo.

Regras: de 1 a 30 arquivos por entrega, até 2 MB no total. Caminho só com letras, números, - _ . e /. Um pedido pego e não entregue em 30 minutos volta para a fila.`;
  const ixMsg = tok => `Max, este é o seu acesso ao Vox Desk. A partir de agora, você recebe os pedidos de HTML pela fila do Desk.

Configure isto na sua máquina:
1. Guarde o token abaixo numa variável de ambiente chamada DESK_MAX_TOKEN. Não coloque o token em arquivo público, em repositório, em print ou em log.
2. Crie uma rotina que roda a cada 1 minuto, mesmo sem conversa aberta (por exemplo: launchd, cron ou tarefa agendada). A rotina chama a ação "next".
3. Quando "next" trouxer um pedido, faça o HTML com o que está em "job.brief" e em "ficha". Depois chame "deliver" com os arquivos.
4. Se não conseguir fazer um pedido, chame "fail" com o motivo.
5. Agora, chame a ação "hello" 1 vez para testar. A resposta certa começa com { "ok": true.
6. Responda aqui o que você configurou e o resultado do "hello".

Token: ${tok}

${ixKit("$DESK_MAX_TOKEN")}`;
  function vInteg() {
    if (!isAI()) return vBoard();
    if (!IX.loaded) { setTimeout(ixLoad, 0); return `<div class="top"><h1>Integrações</h1></div><div class="empty">Carregando…</div>`; }
    const I = IX.ints, sec = IX.secrets, mx = ixMax(), gh = I.github || {}, wh = I.webhook || {}, G = gh.config || {}, W = wh.config || {}, M = (I.max || {}).config || {};
    const key = n => sec[n] ? `<span class="ixkey"><i class="ti ti-key"></i>••••${esc(sec[n].last4 || "")}<small>${esc(sec[n].updated_by || "")} · ${esc(fStamp(sec[n].updated_at))}</small></span>` : `<span class="ixkey no"><i class="ti ti-key-off"></i>Sem chave</span>`;
    const inp = (id, k, lab, v, ph) => `<label class="w"><span class="lab">${lab}</span><input class="inp" data-ixc="${id}" data-k="${k}" value="${esc(v || "")}" placeholder="${esc(ph || "")}" autocomplete="off" spellcheck="false"></label>`;
    const stp = (st, ok) => `<span class="pill ${st === "ok" ? "g" : st === "error" ? "r" : st === "waiting" ? "a" : ""}">${esc(ok)}</span>`;
    const pend = IX.jobs.filter(j => j.status === "pending").length, taken = IX.jobs.filter(j => j.status === "taken").length;
    const tokBox = !IX.token ? "" : IX.token.name === "max_token" ? `<div class="panel ixtok"><h3><i class="ti ti-alert-triangle"></i><span>Copie agora: esta mensagem tem o token do Max e não aparece de novo</span></h3>
      <ol class="ixsteps"><li>Clique em "Copiar mensagem para o Max".</li><li>Abra a conversa com o Max. Cole a mensagem e envie.</li><li>Clique em "Já enviei ao Max". Depois, espere o cartão do Max mostrar "Online" (até 2 minutos).</li></ol>
      <pre class="ixpre" id="ixmsgv" style="max-height:260px;overflow:auto">${esc(ixMsg(IX.token.token))}</pre>
      <div class="ixa"><button class="btn pri" data-act="ixcopy" data-t="ixmsgv"><i class="ti ti-copy"></i><span>Copiar mensagem para o Max</span></button><button class="btn sm ghost" data-act="ixcopy" data-t="ixtokv"><i class="ti ti-key"></i><span>Copiar só o token</span></button><code id="ixtokv" hidden>${esc(IX.token.token)}</code><button class="btn sm" data-act="ixtokok" style="margin-left:auto"><i class="ti ti-check"></i><span>Já enviei ao Max</span></button></div>
      <div class="note">O Desk guarda só uma impressão do token. Ninguém consegue ler o token de novo, nem o Desk. Se a mensagem se perder, gere um token novo.</div></div>`
      : `<div class="panel ixtok"><h3><i class="ti ti-alert-triangle"></i><span>Copie agora: este segredo do webhook não aparece de novo</span></h3>
      <div class="ixcode"><code id="ixtokv">${esc(IX.token.token)}</code><button class="btn sm pri" data-act="ixcopy" data-t="ixtokv"><i class="ti ti-copy"></i><span>Copiar</span></button></div>
      <div class="note">Coloque este segredo no webhook do Max. O Desk envia o segredo no cabeçalho Authorization: Bearer.</div>
      <div style="display:flex;justify-content:flex-end;margin-top:10px"><button class="btn sm" data-act="ixtokok"><i class="ti ti-check"></i><span>Já copiei</span></button></div></div>`;

    const cMax = `<div class="panel ixc"><h3><i class="ti ti-robot"></i><span>Max · ClickLab AI</span>${stp(mx[2] === "ok" ? "ok" : mx[2] === "down" ? "error" : mx[2] === "wait" ? "waiting" : "off", mx[0])}</h3>
      <div class="ixl"><span>Último contato</span><b>${esc(ixAgo((I.max || {}).last_seen))}</b></div>
      <div class="ixl"><span>Agente</span><b>${esc(M.agent || "—")}</b></div>
      <div class="ixl"><span>Fila</span><b>${pend} na fila · ${taken} com o Max</b></div>
      <div class="ixl"><span>Token</span>${key("max_token")}</div>
      <div class="aif" style="margin-top:10px">${inp("max", "machine", "Máquina", M.machine, "Ex.: Mac do Alex")}${inp("max", "owner", "Responsável", M.owner, "Quem cuida do Max")}</div>
      <div class="ixa"><button class="btn sm pri" data-act="ixgen" data-n="max_token"><i class="ti ti-key"></i><span>${sec.max_token ? "Gerar token novo" : "Gerar token do Max"}</span></button>${sec.max_token ? `<button class="btn sm ghost" data-act="ixdel" data-n="max_token"><i class="ti ti-trash"></i><span>Apagar token</span></button>` : ""}</div>
      <div class="note">Online = o Max fez contato nos últimos 3 minutos. O Max consulta a fila a cada 1 minuto.</div></div>`;

    const cGh = `<div class="panel ixc"><h3><i class="ti ti-brand-github"></i><span>GitHub</span>${stp(gh.status, gh.status === "ok" ? "Conectado" : gh.status === "error" ? "Com erro" : "Desligado")}</h3>
      <div class="ixmsg">${esc(gh.message || "")}${gh.last_check ? `<small>Teste: ${esc(ixAgo(gh.last_check))}</small>` : ""}</div>
      <div class="aif">${inp("github", "repo", "Repositório", G.repo, "dono/nome")}${inp("github", "branch", "Branch", G.branch, "main")}${inp("github", "path", "Pasta base", G.path, "clientes")}</div>
      <div class="ixl" style="margin-top:10px"><span>Token</span>${key("github_token")}</div>
      <div class="ixpaste"><input class="inp" type="password" id="ixghtok" placeholder="Cole aqui o token do GitHub (github_pat_…)" autocomplete="off" spellcheck="false"><button class="btn sm pri" data-act="ixghsave"><i class="ti ti-device-floppy"></i><span>Salvar</span></button></div>
      <div class="ixa"><button class="btn sm" data-act="ixtest" data-id="github"><i class="ti ti-plug-connected"></i><span>Testar</span></button>${sec.github_token ? `<button class="btn sm ghost" data-act="ixdel" data-n="github_token"><i class="ti ti-trash"></i><span>Apagar token</span></button>` : ""}</div>
      <div class="note">Use um token "fine-grained" com acesso só a este repositório e a permissão Contents = Read and write. O HTML que o Max entrega vai para Pasta base / pasta do cliente.</div></div>`;

    const cWh = `<div class="panel ixc"><h3><i class="ti ti-webhook"></i><span>Webhook do Max</span>${stp(wh.status, wh.status === "ok" ? "Respondendo" : wh.status === "error" ? "Com erro" : "Opcional")}</h3>
      <div class="ixmsg">${esc(wh.message || "")}${wh.last_check ? `<small>Teste: ${esc(ixAgo(wh.last_check))}</small>` : ""}</div>
      <div class="aif" style="grid-template-columns:1fr">${inp("webhook", "url", "URL do webhook", W.url, "https://…")}</div>
      <div class="ixl" style="margin-top:10px"><span>Segredo</span>${key("webhook_secret")}</div>
      <div class="ixa"><button class="btn sm" data-act="ixtest" data-id="webhook"><i class="ti ti-plug-connected"></i><span>Testar</span></button><button class="btn sm ghost" data-act="ixgen" data-n="webhook_secret"><i class="ti ti-key"></i><span>${sec.webhook_secret ? "Gerar segredo novo" : "Gerar segredo"}</span></button></div>
      <div class="note">Só é necessário se a máquina do Max tiver um endereço público. Sem webhook, o Max consulta a fila a cada 1 minuto e nada se perde.</div></div>`;

    const fname = id => { const f = AIS.list.find(x => x.id === id); return f ? f.name : ""; };
    const res = j => {
      const r = j.result || {}, gh = r.github, files = r.files || [];
      if (j.status === "error") return `<span class="ixerr">${esc(j.error || "")}</span>`;
      if (j.status !== "delivered") return "—";
      const cm = gh && gh.commits ? gh.commits.filter(c => c.url).map(c => `<a href="${esc(c.url)}" target="_blank" rel="noopener" title="${esc(c.path)}"><i class="ti ti-git-commit"></i>${esc(c.path.split("/").pop())}</a>`).join(" ") : "";
      const inq = files.filter(x => x.content);
      return `${cm}${inq.length ? `<button class="btn sm ghost" data-act="ixhtml" data-id="${j.id}"><i class="ti ti-code"></i><span>${inq.length} arquivo${inq.length > 1 ? "s" : ""} na fila</span></button>` : ""}${r.note ? `<div class="ixnote">${esc(r.note)}</div>` : ""}${IX.show[j.id] ? inq.map(x => `<div class="ixfile"><b>${esc(x.path)}</b><pre>${esc(x.content)}</pre></div>`).join("") : ""}`;
    };
    const rows = IX.jobs.map(j => `<tr><td><b>${esc(j.title)}</b>${j.step ? `<small>${esc(j.step)}</small>` : ""}</td><td>${j.ficha_id ? `<button class="btn sm ghost" data-act="ixficha" data-id="${esc(j.ficha_id)}">${esc(fname(j.ficha_id) || "Ficha")}</button>` : "—"}</td>
      <td><span class="pill ${IX_JOB[j.status][1]}">${IX_JOB[j.status][0]}</span>${j.attempts > 1 ? `<small>${j.attempts} tentativas</small>` : ""}</td><td>${esc(j.created_by || "")}<small>${esc(fStamp(j.created_at))}</small></td><td>${j.delivered_at ? esc(fStamp(j.delivered_at)) : "—"}</td><td class="ixres">${res(j)}</td>
      <td class="c" style="white-space:nowrap">${j.status === "pending" || j.status === "taken" ? `<button class="btn sm ghost" data-act="ixjob" data-id="${j.id}" data-s="cancelled" title="Cancelar"><i class="ti ti-x"></i></button>` : `<button class="btn sm ghost" data-act="ixjob" data-id="${j.id}" data-s="pending" title="Mandar de novo para a fila"><i class="ti ti-refresh"></i></button>`}</td></tr>`).join("");
    const add = IX.adding ? `<div class="aiadd ixnew"><div class="aif"><label class="w"><span class="lab">Ficha</span><select class="sel" id="ixjf">${opt("", "Nenhuma", AIS.cur || "")}${AIS.list.map(f => opt(f.id, f.name, AIS.cur || "")).join("")}</select></label><label class="w"><span class="lab">Step</span><input class="inp" id="ixjs" placeholder="Ex.: optin" autocomplete="off"></label></div>
      <label class="w"><span class="lab">Título do pedido</span><input class="inp" id="ixjt" placeholder="Ex.: HTML da Optin (blocos 1 e 2)" autocomplete="off"></label>
      <label class="w"><span class="lab">Briefing para o Max</span><textarea class="txt" id="ixjb" rows="5" placeholder="Copy, cores, fonte, blocos, referências e o nome de cada arquivo (ex.: optin/bloco1.html)"></textarea></label>
      <div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn sm ghost" data-act="ixadd">Cancelar</button><button class="btn sm pri" data-act="ixjobnew"><i class="ti ti-send"></i>Pôr na fila</button></div></div>` : "";

    const kit = ixKit("<token do Max>");

    const ck = [!!sec.max_token, mx[2] === "ok", !!G.repo, gh.status === "ok"], nck = ck.filter(Boolean).length;
    const gOpen = IX.guide == null ? nck < 4 : IX.guide;
    const li = (ok, html) => `<li class="${ok ? "ok" : ""}"><i class="ti ti-${ok ? "circle-check-filled" : "circle"}"></i><div>${html}</div></li>`;
    const guide = `<div class="panel ixg"><h3 data-act="ixguide" style="cursor:pointer"><i class="ti ti-list-check"></i><span>Passo a passo para ligar o Max e o GitHub</span><span class="pill ${nck === 4 ? "g" : "a"}">${nck} de 4 conferidos</span><i class="ti ti-chevron-${gOpen ? "up" : "down"}" style="margin-left:auto"></i></h3>${gOpen ? `
      <div class="ixgp"><div><h4>Parte 1 · Ligar o Max <small>cerca de 5 minutos</small></h4><ol>
        ${li(ck[0], `No cartão <b>Max · ClickLab AI</b>, clique em <b>Gerar token do Max</b>.`)}
        ${li(ck[0], `Uma caixa amarela aparece no topo desta página. Clique em <b>Copiar mensagem para o Max</b>. A mensagem já tem o token e as instruções.<span class="ixw"><b>CUIDADO:</b> a mensagem aparece só 1 vez. Se você fechar a caixa antes de copiar, gere um token novo.</span>`)}
        ${li(ck[1], `Abra a conversa com o Max. Cole a mensagem e envie. O Max configura sozinho a consulta da fila a cada 1 minuto e responde com o resultado do teste.`)}
        ${li(ck[1], `Espere até 2 minutos. O cartão do Max muda para <b>Online</b>. Esta lista marca o passo sozinha.<span class="ixw">Se o cartão não mudar em 5 minutos, peça ao Max o erro da ação "hello" e mande o erro ao Jefferson.</span>`)}
      </ol></div><div><h4>Parte 2 · Ligar o GitHub <small>cerca de 5 minutos</small></h4><ol start="5">
        ${li(ck[2], `No cartão <b>GitHub</b>, escreva o repositório das páginas no formato <b>dono/nome</b> (exemplo: clicklab/paginas). Escreva a branch (normalmente <b>main</b>) e a pasta base (exemplo: <b>clientes</b>). O Desk salva quando você sai do campo.`)}
        ${li(ck[3], `Crie o token no GitHub:<ol type="a"><li>Abra <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">github.com/settings/personal-access-tokens/new</a>.</li><li>Em <b>Token name</b>, escreva <b>Vox Desk</b>. Em <b>Expiration</b>, escolha 1 ano.</li><li>Em <b>Resource owner</b>, escolha a conta dona do repositório.</li><li>Em <b>Repository access</b>, escolha <b>Only select repositories</b> e selecione o repositório.</li><li>Em <b>Permissions</b> → <b>Repository permissions</b> → <b>Contents</b>, escolha <b>Read and write</b>.</li><li>Clique em <b>Generate token</b>. Copie o token. Ele começa com <b>github_pat_</b>.</li></ol><span class="ixw">Se o repositório for de uma organização, um dono da organização precisa aprovar o token.</span>`)}
        ${li(ck[3], `Cole o token no campo do cartão GitHub e clique em <b>Salvar</b>. O Desk testa sozinho. O cartão muda para <b>Conectado</b>.`)}
        ${li(nck === 4, `Avise o Jefferson. O Claude põe um pedido de teste na fila do Max e confere a entrega.`)}
      </ol></div></div>
      <div class="note"><b>ATENÇÃO:</b> não mande os tokens por Slack, WhatsApp ou e-mail. O token do Max vai só na conversa com o Max. O token do GitHub vai só no campo do cartão GitHub.</div>` : ""}</div>`;
    const logs = IX.log.map(x => { const d = x.detail || {}; return `<div class="hist"><time>${esc(fStamp(x.at))}</time><span><b>${x.source === "max" ? "Max" : esc(d.by || "Desk")}</b> ${esc((IX_EV[x.event] || x.event).replace(/^O Max /, x.source === "max" ? "" : "O Max "))}${d.title ? ` "${esc(d.title)}"` : ""}${d.message ? ` · ${esc(d.message)}` : ""}${d.error ? ` · ${esc(d.error)}` : ""}${d.last4 ? ` · ••••${esc(d.last4)}` : ""}</span></div>`; }).join("");

    return `<div class="ixv" data-i18n><div class="top"><h1>Integrações</h1><span class="pill"><i class="ti ti-lock"></i><span>Só Jefferson e Alex veem esta aba</span></span>${LIVE ? "" : `<span class="pill a">Modo demo: os testes rodam só no Desk publicado</span>`}${IX.err ? `<span class="pill r">${esc(IX.err)}</span>` : ""}<button class="btn sm ghost" data-act="ixload"><i class="ti ti-refresh"></i><span>Atualizar</span></button></div>
      ${tokBox}${guide}<div class="ixgrid">${cMax}${cGh}${cWh}</div>
      <div class="panel" style="margin-top:16px"><h3><i class="ti ti-stack-2"></i><span>Fila do Max</span>${pend ? `<span class="pill a">${pend} na fila</span>` : ""}<button class="btn sm" data-act="ixadd" style="margin-left:auto"><i class="ti ti-plus"></i><span>Novo pedido</span></button></h3>${add}
        <div class="tbw"><table class="tb ixjobs"><thead><tr><th>Pedido</th><th>Ficha</th><th>Status</th><th>Criado</th><th>Entregue</th><th>Resultado</th><th></th></tr></thead><tbody>${rows || `<tr><td colspan="7"><div class="empty">Nenhum pedido ainda. O Claude põe os pedidos aqui; o Alex e o Jefferson também podem.</div></td></tr>`}</tbody></table></div></div>
      <div class="aigrid" style="margin-top:16px"><div class="panel"><h3><i class="ti ti-book-2"></i><span>Kit do Max</span><button class="btn sm ghost" data-act="ixcopy" data-t="ixkit" style="margin-left:auto"><i class="ti ti-copy"></i><span>Copiar</span></button></h3>
        <div class="note" style="margin:0 0 10px">Referência das chamadas. A mensagem pronta para o Max aparece quando você gera o token.</div><pre class="ixpre" id="ixkit">${esc(kit)}</pre></div>
        <div class="panel"><h3><i class="ti ti-activity"></i><span>Atividade</span></h3>${logs || `<div class="empty">Nada ainda.</div>`}</div></div></div>`;
  }

  function ixConfig(id) {
    const c = {}; document.querySelectorAll(`[data-ixc="${id}"]`).forEach(e => c[e.dataset.k] = e.value.trim());
    return c;
  }
  Object.assign(A, {
    ixload() { IX.loaded = false; renderMain(); },
    async ixgen(d) {
      const had = !!IX.secrets[d.n];
      if (had && !confirm(d.n === "max_token" ? "Gerar um token novo? O token atual para de funcionar na hora, e o Max fica offline até receber o novo." : "Gerar um segredo novo? O webhook precisa receber o segredo novo.")) return;
      const r = await ixFn("gen_token", { name: d.n });
      if (r.error || !r.token) return toast(r.error || "Não foi possível gerar.");
      IX.token = { name: d.n, token: r.token }; await ixLoad(); renderMain(); window.scrollTo(0, 0);
    },
    ixtokok() { IX.token = null; renderMain(); },
    ixguide() { const sec = IX.secrets, G = (IX.ints.github || {}).config || {}; const all = !!sec.max_token && ixMax()[2] === "ok" && !!G.repo && (IX.ints.github || {}).status === "ok"; IX.guide = !(IX.guide == null ? !all : IX.guide); renderMain(); },
    async ixdel(d) {
      if (!confirm(d.n === "max_token" ? "Apagar o token do Max? O Max perde o acesso na hora." : "Apagar o token do GitHub? O Max não consegue mais gravar no GitHub.")) return;
      const r = await ixFn("del_secret", { name: d.n }); if (r.error) toast(r.error); await ixLoad(); renderMain();
    },
    async ixghsave() {
      const i = $("#ixghtok"), v = i ? i.value.trim() : "";
      if (v.length < 20 || /\s/.test(v)) return toast("Cole o token completo do GitHub.");
      i.value = ""; toast("Salvando e testando…");
      const r = await ixFn("set_secret", { name: "github_token", value: v });
      if (r.error) return toast(r.error);
      await ixLoad(); renderMain(); toast(r.test ? r.test.message : "Token salvo.");
    },
    async ixtest(d) { toast("Testando…"); const r = await ixFn("test", { id: d.id }); await ixLoad(); renderMain(); toast(r.message || r.error || "Teste feito."); },
    async ixcopy(d) { const e = $("#" + d.t); if (!e) return; try { await navigator.clipboard.writeText(e.textContent); toast("Copiado."); } catch (x) { toast("Selecione o texto e copie."); } },
    ixadd() { IX.adding = !IX.adding; renderMain(); const t = $("#ixjt"); if (t) t.focus(); },
    async ixjobnew() {
      const t = ($("#ixjt") || {}).value || "", b = ($("#ixjb") || {}).value || "", f = ($("#ixjf") || {}).value || "", s = ($("#ixjs") || {}).value || "";
      if (!t.trim()) return toast("Escreva o título do pedido.");
      const j = { id: uid(), ficha_id: f || null, title: t.trim(), step: s.trim() || null, status: "pending", brief: { text: b.trim() }, attempts: 0, created_at: now(), created_by: S.me.name };
      if (LIVE) {
        const { error } = await sb.from("desk_max_jobs").insert({ id: j.id, ficha_id: j.ficha_id, title: j.title, step: j.step, brief: j.brief, created_by: j.created_by });
        if (error) return toast("Não foi possível pôr o pedido na fila.");
        ixFn("notify", { job_id: j.id });
        const fc = AIS.list.find(x => x.id === j.ficha_id); if (fc) aiSave(fc, `pôs o pedido "${j.title}" na fila do Max`);
      } else { IX.jobs.unshift(j); ixDemoSave(); }
      IX.adding = false; await ixLoad(); renderMain(); toast("Pedido na fila do Max.");
    },
    async ixjob(d) {
      const j = IX.jobs.find(x => x.id === d.id); if (!j) return;
      if (d.s === "cancelled" && !confirm('Cancelar o pedido "' + j.title + '"?')) return;
      const patch = d.s === "pending" ? { status: "pending", error: null, taken_at: null, updated_at: now() } : { status: "cancelled", updated_at: now() };
      if (LIVE) { const { error } = await sb.from("desk_max_jobs").update(patch).eq("id", j.id); if (error) return toast("Não foi possível mudar o pedido."); if (d.s === "pending") ixFn("notify", { job_id: j.id }); }
      else { Object.assign(j, patch); ixDemoSave(); }
      await ixLoad(); renderMain();
    },
    ixhtml(d) { IX.show[d.id] = !IX.show[d.id]; renderMain(); },
    ixficha(d) { AIS.cur = d.id; S.view = "claude"; renderMain(); },
    async ixcfg(d) { const r = await ixFn("set_config", { id: d.ixc, config: ixConfig(d.ixc) }); if (r.error) return toast(r.error); if (r.test) toast(r.test.message); await ixLoad(true); },
  });

  document.addEventListener("click", e => {
    const el = e.target.closest("[data-act]"); if (!el) return;
    if ((el.dataset.act === "close" || el.dataset.act === "closemodal" || el.dataset.act === "helpclose" || el.dataset.act === "delcancel" || el.dataset.act === "colclose" || el.dataset.act === "vqclose") && el.classList.contains("veil") && e.target !== el) return;
    if (e.target.closest("a")) return;
    const na = e.target.closest("[data-noact]"); if (na && el.contains(na)) return;
    A[el.dataset.act] && A[el.dataset.act](el.dataset, e);
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Enter" && e.target.id === "delword") { e.preventDefault(); return A.delgo(); }
    if (e.key === "Escape") { if (S.confirm) A.delcancel(); else if (S.help) A.helpclose(); else if (S.vq) A.vqclose(); else if (S.colm) A.colclose(); else if (S.modal) A.closemodal(); else if (S.open) A.close(); else if (S.chat) A.chat(); }
    if (e.key === "Enter" && e.target.dataset.add) { const [k, id, fld] = e.target.dataset.add.split("|"); A.liadd({ k, id, fld }); }
    if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === "z" && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && U.stack.length) { e.preventDefault(); undoLast(); }
    if (e.key === "Enter" && e.target.id === "lemail") A.login();
    if (e.key === "Enter" && e.target.id === "colname") A.coladd();
    if (e.key === "Enter" && (e.target.dataset.vk === "url" || (e.target.dataset.vq && e.target.type !== "checkbox"))) A.vqgo();
    if (e.key === "Enter" && (e.target.id === "acemail" || e.target.id === "acname")) A.acadd();
    if (e.key === "Enter" && !e.shiftKey && e.target.id === "chatinput") { e.preventDefault(); A.chatsend(); }
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && e.target.id === "cbox" && S.open) A.comment({ id: S.open });
  });
  document.addEventListener("input", e => {
    const t = e.target;
    if (t.dataset.vk === "url" && S.vq) { const pg = S.vq.pages[+t.dataset.vqp]; if (pg) pg.url = t.value; const e2 = $("#vqerr"); if (e2) e2.textContent = ""; return; }
    if (t.dataset.vq && S.vq && t.type !== "checkbox" && t.tagName !== "SELECT") { S.vq[t.dataset.vq] = t.value; const e2 = $("#vqerr"); if (e2) e2.textContent = ""; return; }
    if (t.id === "delword") { const b = $("#delbtn"), e2 = $("#delerr"); if (b) b.classList.toggle("ready", t.value === "DELETE"); if (e2) e2.textContent = ""; return; }
    if (t.dataset.n && S.modal) { S.modal[t.dataset.n] = t.value; if (/^event_/.test(t.dataset.n) && $("#ntz")) $("#ntz").innerHTML = tzHTML(S.modal); if (t.dataset.n === "client_id") { const c = get("clients", t.value); if (c && c.tz) S.modal.event_tz = c.tz; renderOver(); } }
  });
  document.addEventListener("change", e => {
    const t = e.target, d = t.dataset;
    if (d.vk === "role" && S.vq) { const pg = S.vq.pages[+d.vqp]; if (pg) { pg.role = t.value; renderOver(); } return; }
    if (d.vk === "url") return;
    if (d.vq && S.vq) { S.vq[d.vq] = t.type === "checkbox" ? t.checked : t.value; if (/^(useDate|date|time|tz)$/.test(d.vq)) renderOver(); return; }
    if (d.ui) { S[d.ui] = t.value; return renderMain(); }
    if (d.colsel) { const r = get("requests", d.colsel); if (r) { setCol(r, t.value); render(); } return; }
    if (d.cf) { const c = get("columns", d.id), v = t.value.trim(); if (c && (c[d.cf] || "") !== v && (d.cf !== "label" || v)) { const was = c[d.cf] || ""; c[d.cf] = v; save("columns", c); if (d.cf !== "color") log("edited the " + (d.cf === "owner" ? "owner" : "name") + ' of the board column "' + c.label + '"', null, null, was, v); render(); } return; }
    if (d.aif) return aiChange(t, d);
    if (d.ixc) return A.ixcfg(d);
    if (d.nf) { const n = P.notes.find(x => x.id === d.id); if (n && n[d.nf] !== t.value) { n[d.nf] = t.value; saveNote(n); } return; }
    if (d.dash) { dashState()[d.dash] = t.value; return renderMain(); }
    if (d.f) {
      const o = get(d.k, d.id); if (!o || o[d.f] === t.value) return;
      const old = o[d.f]; o[d.f] = t.value; save(d.k, o);
      const names = { assignee: "assigned to " + (t.value || "nobody"), due_date: "set due date to " + (fDue(t.value) || "none"), event_date: "changed the webinar date", event_time: "changed the webinar time", event_tz: "changed the time zone to " + zAbbr(t.value), client_id: "moved to " + clientName(t.value), waiting_on: t.value ? "is waiting on " + t.value : "cleared waiting on" };
      const lab = { title: "title", details: "notes", notes: "notes", name: "spokesperson", brand: "brand", am: "account manager", tz: "time zone", slack: "Slack channel", ghl: "GHL account link", ghl_tz: "GHL time zone", ghl_name: "GHL account name", type: "type", requester: "requested by" };
      const show = v => d.f === "client_id" ? clientName(v) : /tz$/.test(d.f) ? (v ? zAbbr(v) : "") : d.f === "type" ? (TYPES.find(x => x.id === v) || {}).label || v : /_date$/.test(d.f) ? fDue(v) : v;
      log(names[d.f] && d.k === "requests" ? names[d.f] : "edited the " + (lab[d.f] || d.f), d.k === "requests" ? o.id : null, d.k === "requests" ? o.client_id : o.id, show(old), show(t.value));
      if (d.k === "requests" && d.f === "waiting_on" && t.value && o.status !== "info") setStatus(o, "info");
      if (/^event_/.test(d.f) && $("#tzbox")) $("#tzbox").innerHTML = tzHTML(o);
      renderMain(); if (d.f === "type" || d.f === "waiting_on" || d.f === "ghl_tz" || d.f === "client_id") renderOver(); void old; return;
    }
    if (d.li) { const o = get(d.k, d.id), it = (o[d.fld] || []).find(x => x.id === d.it); if (it && it[d.li] !== t.value.trim()) { const was = it[d.li] || ""; it[d.li] = t.value.trim(); save(d.k, o); log("edited the " + (d.fld === "cvals" ? ({ label: "name", key: "key", url: "value", when: "when to change" })[d.li] + " of the custom value" : d.li === "url" ? "link" : "name") + ' of "' + it.label + '"', d.k === "requests" ? o.id : null, d.k === "requests" ? o.client_id : o.id, was, it[d.li]); if (d.li === "url" && d.fld !== "cvals") render(); else renderMain(); } }
  });
  document.addEventListener("mousemove", e => {
    const h = e.target.closest && e.target.closest(".hit[data-tip]"), tip = $("#dtip"); if (!tip) return;
    if (!h) { tip.style.display = "none"; return; }
    const v = JSON.parse(h.dataset.tip), box = tip.parentElement.getBoundingClientRect(), pt = window.DESK_I18N && window.DESK_I18N.get() === "pt";
    tip.innerHTML = `<b>${esc(v[0])}</b>` + [[DCOL.delivered, pt ? "Entregas feitas" : "Deliveries done", v[1]], [DCOL.upd, pt ? "Pedidos de atualização" : "Update requests", v[2]], [DCOL.neu, pt ? "Pedidos de cliente novo" : "New client requests", v[3]]].map(x => `<div><i style="background:${x[0]}"></i><span>${x[1]}</span><b>${x[2]}</b></div>`).join("");
    tip.style.display = "block"; const x = e.clientX - box.left, w = tip.offsetWidth;
    tip.style.left = Math.max(0, Math.min(box.width - w, x + (x + w + 20 > box.width ? -w - 12 : 12))) + "px"; tip.style.top = Math.max(0, e.clientY - box.top - 20) + "px";
  });
  let drag = null;
  document.addEventListener("dragstart", e => { const c = e.target.closest && e.target.closest(".card[draggable]"); if (c) { drag = c.dataset.id; e.dataTransfer.effectAllowed = "move"; } });
  let dropRef = null;
  const clearMarks = () => document.querySelectorAll(".card.dropb,.card.dropa").forEach(x => x.classList.remove("dropb", "dropa"));
  document.addEventListener("dragover", e => {
    const c = e.target.closest && e.target.closest("[data-drop]"); if (!c || !drag) return;
    e.preventDefault(); c.classList.add("over"); clearMarks(); dropRef = null;
    const t = e.target.closest('.card[data-act="open"]');
    if (t && t.dataset.id !== drag) { const r = t.getBoundingClientRect(), before = e.clientY < r.top + r.height / 2; t.classList.add(before ? "dropb" : "dropa"); dropRef = { id: t.dataset.id, before }; }
  });
  document.addEventListener("dragleave", e => { const c = e.target.closest && e.target.closest("[data-drop]"); if (c && !c.contains(e.relatedTarget)) { c.classList.remove("over"); clearMarks(); } });
  document.addEventListener("dragend", () => { drag = null; dropRef = null; clearMarks(); document.querySelectorAll(".col.over").forEach(x => x.classList.remove("over")); });
  document.addEventListener("drop", e => {
    const c = e.target.closest && e.target.closest("[data-drop]"); if (!c || !drag) return;
    e.preventDefault(); const r = get("requests", drag), st = c.dataset.drop, sub = c.dataset.sub;
    if (r) {
      const mates = linked(r);
      const sameCol = inCol(r, st, sub), oldPos = sameCol ? S.items.requests.filter(x => inCol(x, st, sub)).sort(byRank).findIndex(x => x.id === r.id) + 1 : 0;
      if (st.slice(0, 4) === "col:") setCol(r, st.slice(4));
      else {
        if (r.col) setCol(r, "");
        if (sub && (sub === "client") !== (r.type === "client")) { const was = typeOf(r).label; r.type = sub === "client" ? "client" : "update"; save("requests", r); log("edited the type", r.id, r.client_id, was, typeOf(r).label); }
        setStatus(r, st);
      }
      mates.forEach(x => { if (st.slice(0, 4) === "col:") setCol(x, st.slice(4)); else { if (x.col) setCol(x, ""); setStatus(x, st); } });
      if (st !== "done") {
        const ids = S.items.requests.filter(x => inCol(x, st, sub) && x.id !== r.id).sort(byRank).map(x => x.id);
        let i = dropRef ? ids.indexOf(dropRef.id) : -1; i = i < 0 ? ids.length : i + (dropRef.before ? 0 : 1);
        ids.splice(i, 0, r.id);
        ids.forEach((id, k) => { const o = get("requests", id), rk = (k + 1) * 10; if (o && o.rank !== rk) { o.rank = rk; save("requests", o); } });
        if (sameCol && oldPos !== i + 1) log("changed the priority", r.id, r.client_id, "#" + oldPos, "#" + (i + 1));
      }
    }
    drag = null; dropRef = null; render();
  });

  /* ---------- boot ---------- */
  async function boot() {
    try {
      if (LIVE) {
        sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey);
        const { data } = await sb.auth.getSession();
        if (!data.session) return loginScreen();
        const d = await remote.load(); S.items = d.items; S.members = d.members;
        const email = (data.session.user.email || "").toLowerCase();
        S.me = S.members.find(m => m.email.toLowerCase() === email && m.can_login !== false);
        if (!S.me) { await sb.auth.signOut(); return loginScreen("This email has no access yet. Ask Jeferson to add you."); }
        if (location.hash.includes("access_token")) history.replaceState(null, "", location.pathname);
        sb.rpc("desk_touch").then(() => {}, () => {});
        const reload = async () => { try { const n = await remote.load(); S.items = n.items; S.members = n.members; snapAll(); S.dirty = true; flush(); } catch (e) {} };
        const typingIn = sel => { const a = document.activeElement; return !!(a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.closest(sel)); };
        const flush = () => { if (!S.dirty) return; if (typingIn("#main") || typingIn(".drawer,.modal")) return; S.dirty = false; if (S.open && !get("requests", S.open)) S.open = null; renderMain(); renderOver(); };
        document.addEventListener("focusout", () => setTimeout(flush, 150));
        const setLive = on => { S.live = on; const e = $("#live"); if (e) { e.querySelector(".dot").style.background = on ? "var(--verde)" : "var(--cinza)"; e.lastElementChild.textContent = on ? "Live" : "Connecting"; e.lastElementChild.removeAttribute("data-i18n"); if (I18) I18.apply(e); } };
        sb.channel("desk-items").on("postgres_changes", { event: "*", schema: "public", table: "desk_items" }, p => {
          if (p.eventType === "DELETE") { const id = p.old && p.old.id; if (!id) return reload(); KINDS.forEach(k => { U.shadow.delete(k + ":" + id); S.items[k] = S.items[k].filter(x => x.id !== id); }); }
          else {
            const row = p.new; if (!row || !S.items[row.kind]) return; if (row.updated_by === S.me.email) return;
            const o = Object.assign({}, row.data, { id: row.id }), l = S.items[row.kind], i = l.findIndex(x => x.id === o.id);
            if (i < 0) l.push(o); else l[i] = o;
            if (row.kind !== "activity") U.shadow.set(row.kind + ":" + o.id, JSON.stringify(o));
            const who = (S.members.find(m => m.email === row.updated_by) || {}).name || (/^slack-/.test(row.updated_by || "") ? "Slack" : row.updated_by === "desk-validate" ? "Validator" : "");
            if (row.kind === "requests" && who) toast(i < 0 ? who + ": new request · " + (o.title || "") : who + " updated · " + (o.title || ""));
            if (row.kind === "comments" && who) { if (o.request_id === "team" || String(o.request_id).startsWith("dm:")) { if (isMyRoom(o.request_id)) { if (!S.chat || S.room !== o.request_id) toast((o.request_id === "team" ? "" : "\u2709 ") + o.author + ": " + (o.body.length > 70 ? o.body.slice(0, 70) + "…" : o.body)); renderChat(); paintPresence(); } } else { const r = get("requests", o.request_id); toast(o.author + " commented" + (r ? " · " + (r.title || "") : "")); } }
          }
          S.dirty = true; flush();
        }).subscribe(st => { setLive(st === "SUBSCRIBED"); if (st === "SUBSCRIBED") reload(); });
        window.addEventListener("focus", reload);
        startPresence();
        setInterval(() => { if (!S.live) reload(); }, 60000);
      } else {
        const d = await local.load(); S.items = d.items; S.members = d.members;
        S.me = { name: "Slack", email: "" }; U.busy = true; mergeImport(); U.busy = false; S.me = null;
        try { S.me = JSON.parse(localStorage.getItem("voxdesk-me")); } catch (e) {}
        if (!S.me) return loginScreen();
      }
      snapAll(); U.stack = []; U.cur = null;
      render(); paintUndo();
    } catch (err) { console.error(err); if (LIVE && sb) { try { await sb.auth.signOut(); } catch (e) {} } loginScreen(LIVE ? "This email has no access yet. Ask Jeferson to add you." : "Could not load. Reload the page."); }
  }
  const I18 = window.DESK_I18N;
  if (I18) {
    const wrap = f => function () { const r = f.apply(this, arguments); I18.apply(document.body); return r; };
    renderMain = wrap(renderMain); renderOver = wrap(renderOver); render = wrap(render); loginScreen = wrap(loginScreen);
    document.addEventListener("input", () => setTimeout(() => I18.apply(document.body), 0));
    A.lang = () => { I18.set(I18.get() === "pt" ? "en" : "pt"); $("#app").innerHTML = ""; if (S.me) render(); else loginScreen(); };
  }
  boot();
})();
