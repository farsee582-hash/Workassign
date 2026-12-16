/* Business Assistant — clickable sample UI. No network calls. */
(function () {
  "use strict";
  const E = Engine, S = E.state;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const user = (id) => USERS.find((u) => u.id === id);

  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.remove("hidden");
    clearTimeout(toast.t);
    toast.t = setTimeout(() => t.classList.add("hidden"), 2800);
  }

  /* ================= charts (inline SVG) ================= */
  const TONE = { navy: ["#0f2a44", "#5b7a99"], teal: ["#0f766e", "#5fa8a1"], gold: ["#b7791f", "#d9b26f"] };
  function barsSVG(ch) {
    const rows = ch.rows, rowH = 24, labelW = 112, barMax = 128;
    const max = Math.max(...rows.map((r) => Math.abs(r.value))) || 1;
    const [hi, lo] = TONE[ch.tone || "navy"];
    let s = `<svg class="chart" viewBox="0 0 300 ${rows.length * rowH + 4}" role="img" aria-label="Bar chart">`;
    rows.forEach((r, i) => {
      const y = i * rowH + 2, w = Math.max(3, (Math.abs(r.value) / max) * barMax);
      s += `<text x="0" y="${y + 15}" class="cl">${esc(r.label.length > 20 ? r.label.slice(0, 19) + "…" : r.label)}</text>`;
      s += `<rect x="${labelW}" y="${y + 4}" width="${w.toFixed(1)}" height="15" rx="3" fill="${r.hi || i === 0 ? hi : lo}"/>`;
      s += `<text x="${(labelW + w + 5).toFixed(1)}" y="${y + 15}" class="cv">${esc(r.text)}</text>`;
    });
    return s + "</svg>";
  }
  function lineSVG(values, labels, opts = {}) {
    const W = opts.w || 300, H = opts.h || 120, pad = 26;
    const min = opts.min != null ? opts.min : Math.min(...values) * 0.95, max = opts.max != null ? opts.max : Math.max(...values) * 1.03;
    const x = (i) => pad + (i / (values.length - 1)) * (W - pad - 8);
    const y = (v) => 8 + (1 - (v - min) / (max - min)) * (H - 28);
    const pts = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
    let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Line chart">`;
    (opts.ticks || []).forEach((t) => { s += `<line x1="${pad}" x2="${W - 8}" y1="${y(t)}" y2="${y(t)}" stroke="#e8ecf0"/><text x="0" y="${y(t) + 3}" class="cv">${t}</text>`; });
    s += `<polyline points="${pts}" fill="none" stroke="#0f766e" stroke-width="2"/>`;
    s += `<circle cx="${x(values.length - 1)}" cy="${y(values[values.length - 1])}" r="3.5" fill="#0f766e"/>`;
    s += `<text x="${pad}" y="${H - 3}" class="cv">${esc(labels[0])}</text><text x="${W - 8}" y="${H - 3}" class="cv" text-anchor="end">${esc(labels[1])}</text>`;
    return s + "</svg>";
  }
  function chartHTML(ch, note) {
    if (!ch) return "";
    let inner = "";
    if (ch.kind === "bars") inner = barsSVG(ch);
    else if (ch.kind === "line") inner = lineSVG(ch.values, ch.labels);
    else if (ch.kind === "table") {
      inner = `<table class="mini-table"><thead><tr>${ch.cols.map((c, i) => `<th class="${i ? "num" : ""}">${esc(c)}</th>`).join("")}</tr></thead><tbody>` +
        ch.rows.map((r) => `<tr>${r.map((c, i) => `<td class="${i ? "num" : ""}">${esc(c)}</td>`).join("")}</tr>`).join("") + "</tbody></table>" +
        (ch.more > 0 ? `<div class="chart-note">+ ${ch.more} more in the download</div>` : "");
    }
    return `<div class="chart-wrap" dir="ltr">${note ? `<div class="chart-note">${esc(note)}</div>` : ""}${inner}</div>`;
  }

  /* ================= downloads (made in the browser) ================= */
  function save(blob, name) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function downloadExcel(res, u) {
    const t = res.table;
    const lines = [[res.title], [`Data as of ${DATA.asOf} · ${res.source} · for ${u.name} (${u.roleLabel})`], ["SAMPLE DATA — made up for a demo"], [], t.cols, ...t.rows];
    if (t.total) lines.push(t.total);
    const csv = "﻿" + lines.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\r\n");
    save(new Blob([csv], { type: "text/csv;charset=utf-8" }), res.file + ".csv");
    E.logDownload(u, res, "Excel");
    toast("Excel file downloaded (.csv) — logged in the download log");
  }
  function downloadPDF(res, u) {
    const t = res.table;
    const ascii = (s) => String(s).replace(/[^\x20-\x7E]/g, "");
    const pesc = (s) => ascii(s).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
    const all = [t.cols, ...t.rows, ...(t.total ? [t.total] : [])];
    const w = t.cols.map((_, i) => Math.max(...all.map((r) => ascii(r[i]).length)));
    const isNum = (c) => /^[\d,.\s-]+$/.test(String(c));
    const fmt = (r) => r.map((c, i) => (isNum(c) ? ascii(c).padStart(w[i]) : ascii(c).padEnd(w[i]))).join("   ");
    const rule = w.map((n) => "-".repeat(n)).join("   ");
    const title = ascii(res.title) || res.file;
    const lines = [`Data as of ${DATA.asOf}  |  Source: ${res.source}  |  For: ${u.name} (${u.roleLabel})`, ascii(res.value + " - " + res.delta.text), "",
      fmt(t.cols), rule, ...t.rows.map(fmt), ...(t.total ? [rule, fmt(t.total)] : []), "", "",
      "SAMPLE DATA - made up for a Business Assistant demo. Not real business figures."];
    const stream = `BT /F2 15 Tf 50 790 Td (${pesc(title)}) Tj /F1 9 Tf 13 TL 0 -28 Td ` + lines.map((l) => `(${pesc(l)}) Tj T*`).join(" ") + " ET";
    const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>",
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
      "<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>"];
    let pdf = "%PDF-1.4\n";
    const offs = [];
    objs.forEach((o, i) => { offs.push(pdf.length); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const x = pdf.length;
    pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("") +
      `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
    save(new Blob([pdf], { type: "application/pdf" }), res.file + ".pdf");
    E.logDownload(u, res, "PDF");
    toast("PDF downloaded — logged in the download log");
  }

  /* ================= read aloud (device voices only) ================= */
  function speak(res) {
    const synth = window.speechSynthesis;
    const want = res.lang === "ar" ? "ar" : "en";
    const voice = synth && synth.getVoices().find((v) => v.localService && v.lang.toLowerCase().startsWith(want));
    if (!voice) { toast("Read-aloud needs a voice installed on this device. The real product would use a text-to-speech service."); return; }
    synth.cancel();
    const u = new SpeechSynthesisUtterance(`${res.title}. ${res.value}. ${res.delta.text}. ${res.explain}`);
    u.voice = voice;
    u.lang = voice.lang;
    synth.speak(u);
  }

  /* ================= chat ================= */
  function Chat(o) {
    const msgs = o.msgs;
    const scroll = () => { msgs.scrollTop = msgs.scrollHeight; };
    function bubble(html, side, cls = "") {
      const b = document.createElement("div");
      b.className = `bubble ${side} ${cls}`;
      b.innerHTML = html + `<span class="meta">${E.now()}${side === "out" ? " ✓✓" : ""}</span>`;
      msgs.appendChild(b);
      scroll();
      return b;
    }
    function chip(text) {
      const c = document.createElement("div");
      c.className = "day-chip";
      c.textContent = text;
      msgs.appendChild(c);
      scroll();
    }
    function typing(ms, fn) {
      const b = document.createElement("div");
      b.className = "bubble in";
      b.innerHTML = '<span class="typing"><i></i><i></i><i></i></span>';
      msgs.appendChild(b);
      scroll();
      setTimeout(() => { b.remove(); fn(); o.after && o.after(); }, ms);
    }
    function followRow(list, lang) {
      if (!list || !list.length) return;
      const row = document.createElement("div");
      row.className = "follow";
      list.forEach((f) => {
        const btn = document.createElement("button");
        btn.textContent = lang === "ar" ? f.ar : f.en;
        btn.addEventListener("click", () => send(f.q));
        row.appendChild(btn);
      });
      msgs.appendChild(row);
      scroll();
    }

    function renderAnswer(res, u) {
      const ar = res.lang === "ar";
      const tr = res.trace || {};
      let notes = "";
      if (tr.who && !/all branches/.test(tr.who)) notes += `<div class="note role" dir="ltr">Showing what your role can see: ${esc(tr.who)}</div>`;
      if (tr.hits && tr.hits.length) notes += `<div class="note dict" dir="ltr">Read with your word dictionary: ${tr.hits.map((h) => `<b>${esc(h.word)}</b> = ${esc(h.means)}`).join(", ")}</div>`;
      notes += res.saved ? `<div class="note saved" dir="ltr">⚡ Saved question · no AI call</div>` : `<div class="note ai" dir="ltr">AI wrote 1 read-only query · about AED ${AI_COST_PER_CALL.toFixed(2)}</div>`;
      const dlTitle = res.canDownload ? "" : ' title="Downloads are off for your role"';
      const b = bubble(`
        <div class="c-title" dir="auto">${esc(res.title)}</div>
        <div class="c-big" dir="auto">${esc(res.value)}</div>
        <div class="c-delta ${res.delta.dir}" dir="auto">${res.delta.dir === "up" ? "▲ " : res.delta.dir === "down" ? "▼ " : ""}${esc(res.delta.text)}</div>
        <p class="c-explain" dir="auto">${esc(res.explain)}</p>
        ${chartHTML(res.chart, res.chartNote)}
        ${notes}
        <div class="asof">${ar ? "البيانات حتى" : "Data as of"} ${DATA.asOf} · ${esc(res.source)}</div>
        <div class="links">
          <button class="link" data-a="how" type="button">${ar ? "كيف تم الحساب" : "How this was calculated"}</button>
          <button class="link" data-a="play" type="button">▶ ${ar ? "استمع للإجابة" : "Play answer"}</button>
        </div>
        <div class="calc hidden" dir="ltr">
          <ol>${res.steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>
          <div class="trace"><dl>
            <dt>Question in</dt><dd>${esc(tr.channel)}</dd>
            <dt>Who is asking</dt><dd>${esc(tr.who)}</dd>
            <dt>Words mapped</dt><dd>${tr.hits && tr.hits.length ? tr.hits.map((h) => `${esc(h.word)} → ${esc(h.code)}`).join(", ") : "None needed"}</dd>
            <dt>Saved answer?</dt><dd>${esc(tr.savedText)}</dd>
            <dt>Checks</dt><dd>Single SELECT ✓ · approved views only ✓ · ${esc(tr.filter)} · 10 s limit, 5,000-row cap ✓</dd>
            <dt>Ran on</dt><dd>${esc(tr.ran)}</dd>
            <dt>Numbers</dt><dd>Every number in this reply comes from the query result ✓</dd>
          </dl>
          <button class="link" data-a="sql" type="button" style="margin-top:6px">Show the query</button>
          <pre class="sql hidden">${esc(res.sql)}</pre></div>
        </div>
        <div class="c-actions">
          <button class="pill-btn" data-a="xls" type="button"${res.canDownload ? "" : " disabled"}${dlTitle}>${ar ? "تنزيل Excel" : "Download Excel"}</button>
          <button class="pill-btn" data-a="pdf" type="button"${res.canDownload ? "" : " disabled"}${dlTitle}>${ar ? "تنزيل PDF" : "Download PDF"}</button>
          <span class="thumbs"><button data-a="up" type="button" aria-label="Correct">👍</button><button data-a="down" type="button" aria-label="Wrong">👎</button></span>
        </div>`, "in", "wide");
      const on = (a, fn) => $(`[data-a="${a}"]`, b).addEventListener("click", fn);
      on("how", () => $(".calc", b).classList.toggle("hidden"));
      on("sql", () => { const p = $("pre.sql", b); p.classList.toggle("hidden"); $('[data-a="sql"]', b).textContent = p.classList.contains("hidden") ? "Show the query" : "Hide the query"; });
      on("play", () => speak(res));
      on("xls", () => downloadExcel(res, u));
      on("pdf", () => downloadPDF(res, u));
      on("up", (e) => {
        if (e.currentTarget.classList.contains("on")) return;
        e.currentTarget.classList.add("on");
        const r = E.thumbs(res, true, u);
        toast(r === "saved" ? "Saved for this client — next time this is answered with no AI call" : "Thanks — marked as correct");
      });
      on("down", (e) => { e.currentTarget.classList.add("on"); E.thumbs(res, false, u); toast("Thanks — sent to our team as a map fix"); });
      if (!res.canDownload) $(".c-actions", b).insertAdjacentHTML("beforeend", `<div class="chart-note" style="width:100%">Downloads are off for your role (set by the owner).</div>`);
      followRow(res.follow, res.lang);
      if (res.learned) toast("Saved for this client: next time this is answered with no AI call");
    }

    function render(res, u, q) {
      if (res.type === "answer") return renderAnswer(res, u);
      if (res.type === "blocked") return bubble(`<div dir="auto">${esc(res.text)}</div>${res.why ? `<div class="gap-note">Rule applied by the engine · ${esc(res.why)}</div>` : ""}`, "in", "blocked");
      if (res.type === "limit") return bubble(`<div dir="auto">${esc(res.text)}</div>`, "in", "blocked");
      if (res.type === "clarify") {
        const b = bubble(`<div dir="auto">${esc(res.text)}</div><div class="q-prompt" dir="auto">${esc(res.ask)}</div>
          <div class="options">${res.options.map((op) => `<button type="button" data-i="${op.intent}" dir="auto">${esc(op.label)}</button>`).join("")}</div>
          <div class="gap-note">${esc(res.gap)}</div>`, "in");
        $$("[data-i]", b).forEach((btn) => btn.addEventListener("click", () => {
          $$("[data-i]", b).forEach((x) => { x.disabled = true; });
          btn.classList.add("chosen");
          bubble(`<div dir="auto">${esc(btn.textContent)}</div>`, "out");
          typing(650, () => render(E.answerOption(btn.dataset.i, res.q, u, res.lang), u));
        }));
        return b;
      }
      if (res.type === "word") {
        const ar = res.lang === "ar";
        const b = bubble(`<div dir="auto">${esc(res.text)}</div><div class="q-prompt" dir="auto">${esc(res.ask)}</div>
          <div class="options"><button type="button" data-w="yes">${ar ? "نعم، صحيح" : "Yes, that's right"}</button><button type="button" data-w="no">${ar ? "لا، شيء آخر" : "No, something else"}</button></div>
          <div class="gap-note">Asked once. Your answer is saved to ${esc(DATA.client)}'s word dictionary.</div>`, "in");
        $$("[data-w]", b).forEach((btn) => btn.addEventListener("click", () => {
          $$("[data-w]", b).forEach((x) => { x.disabled = true; });
          btn.classList.add("chosen");
          bubble(`<div dir="auto">${esc(btn.textContent)}</div>`, "out");
          if (btn.dataset.w === "yes") {
            E.confirmWord(res.word, u);
            toast(`"${res.word.term}" added to the dictionary — nobody will be asked again`);
            typing(650, () => render(E.ask(res.q, { user: u, lang: o.lang(), web: o.web, free: true }), u, res.q));
          } else {
            typing(500, () => bubble(`<div dir="auto">${ar ? "شكراً. أرسلت الكلمة إلى المسؤول لإعدادها. لن أخمّن رقماً." : `Thanks. I've sent "${esc(res.word.term)}" to your admin to set up. I won't guess a number.`}</div>`, "in"));
          }
        }));
        return b;
      }
      if (res.type === "schedule") {
        const r = res.report;
        const b = bubble(`<div dir="auto">📅 ${esc(res.text)}</div><p class="c-explain" dir="auto">${esc(res.note)}</p>
          <table class="mini-table"><tr><td>When</td><td class="num">${esc(r.when)}</td></tr><tr><td>Sent as</td><td class="num">${esc(r.channel)}</td></tr><tr><td>To</td><td class="num">${esc(r.to)}</td></tr></table>
          <div class="c-actions"><button class="pill-btn solid" data-s="preview" type="button">Preview tonight's report</button><button class="pill-btn" data-s="cancel" type="button">Cancel</button></div>
          <div class="gap-note">Sent outside the 24-hour chat window, so each one is a paid WhatsApp utility message.</div>`, "in", "wide");
        $('[data-s="preview"]', b).addEventListener("click", () => typing(500, () => render(E.preview(u, res.lang), u)));
        $('[data-s="cancel"]', b).addEventListener("click", (e) => { r.on = false; e.currentTarget.disabled = true; toast("Closing report cancelled"); });
        return b;
      }
      // unknown
      const b = bubble(`<div dir="auto">${esc(res.text)}</div><div class="q-prompt" dir="auto">${res.lang === "ar" ? "جرّب:" : "Try:"}</div>
        <div class="options">${res.options.map((op) => `<button type="button" data-q="${esc(op.q)}" dir="auto">${esc(op.label)}</button>`).join("")}</div>
        <div class="gap-note">Logged so our team can see which data clients ask for most.</div>`, "in");
      $$("[data-q]", b).forEach((btn) => btn.addEventListener("click", () => send(btn.dataset.q)));
      return b;
    }

    function send(text, opts = {}) {
      text = (text || "").trim();
      if (!text) return;
      const u = o.user();
      if (opts.voice) {
        const bars = Array.from({ length: 30 }, (_, i) => `<span style="height:${6 + Math.round(Math.abs(Math.sin(i * 1.9 + text.length)) * 17)}px"></span>`).join("");
        bubble(`<div class="voice" dir="ltr"><button class="play" type="button" aria-label="Play"><svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M8 5v14l11-7z"/></svg></button>
          <div class="wave">${bars}</div><span class="dur">0:0${opts.dur || 6}</span></div>
          <div class="heard" dir="auto">${E.isArabic(text) ? "سمعت:" : "Heard:"} “${esc(text)}”</div>`, "out");
      } else {
        bubble(`<div dir="auto">${esc(text)}</div>`, "out");
      }
      const res = E.ask(text, { user: u, lang: o.lang(), voice: !!opts.voice, web: o.web });
      typing(opts.voice ? 1000 : 700, () => render(res, u, text));
    }

    o.form.addEventListener("submit", (e) => {
      e.preventDefault();
      const v = o.input.value;
      o.input.value = "";
      send(v);
    });
    return { send, bubble, chip };
  }

  /* ================= phone ================= */
  let lang = "auto";
  const PHONE_USERS = ["owner", "omar", "rashid", "priya", "fatima"];
  let phoneUser = "owner";
  const phone = Chat({ msgs: $("#phoneMsgs"), form: $("#phoneForm"), input: $("#phoneQ"), user: () => user(phoneUser), lang: () => lang, web: false, after: updateQuota });

  function updateQuota() {
    const u = user(phoneUser);
    const q = $("#quota");
    q.textContent = `${u.today}/${FAIR_USE_LIMIT} today`;
    q.className = "quota" + (u.today >= FAIR_USE_LIMIT ? " bad" : u.today >= 24 ? " warn" : "");
  }
  $("#asUser").innerHTML = PHONE_USERS.map((id) => { const u = user(id); return `<option value="${id}">${u.name} — ${u.roleLabel}${u.branch ? ", " + u.branch : ""}</option>`; }).join("");
  $("#asUser").addEventListener("change", (e) => {
    phoneUser = e.target.value;
    const u = user(phoneUser);
    phone.chip(`Now asking as ${u.name} (${u.roleLabel}${u.branch ? ", " + u.branch : ""})`);
    updateQuota();
  });
  $("#langBtn").addEventListener("click", () => {
    lang = lang === "auto" ? "en" : lang === "en" ? "ar" : "auto";
    $("#langBtn").textContent = { auto: "EN | ع", en: "EN", ar: "ع" }[lang];
    toast({ auto: "Replies follow the question's language", en: "Replies in English", ar: "الردود باللغة العربية" }[lang]);
  });

  const VOICE = [
    { text: "What is our profit on gold chains this month?", dur: 8, tag: "EN" },
    { text: "ما هو ربحنا من السلاسل الذهبية هذا الشهر؟", dur: 6, tag: "AR" },
    { text: "Old gold received today", dur: 3, tag: "EN · new word" },
    { text: "كم مبيعات اليوم حسب الفرع؟", dur: 4, tag: "AR" }
  ];
  const GROUPS = [
    { h: "From the plan", items: [
      { q: "What are today's sales by branch?" },
      { q: "How much 22K chain stock is in the warehouse and in each showroom?" },
      { q: "Which salesperson sold the most this month, and how many days were they on leave?" },
      { q: "How many leads from last week's Instagram campaign became bills?" },
      { q: "Which customers owe us money for more than 60 days?" },
      { v: 0 },
      { q: "Send me the closing report every night at 9 pm" }] },
    { h: "Learning and the word dictionary", items: [
      { q: "How much 22kt chain stock is in the godown?", tag: "Dictionary", cls: "learn" },
      { v: 2, tag: "New word", cls: "learn" },
      { q: "What were gold chain sales this month?", tag: "AI call → 👍 saves it", cls: "learn" }] },
    { h: "Arabic", items: [{ q: "كم مبيعات اليوم حسب الفرع؟" }, { v: 1 }] },
    { h: "Roles (switch “Asking as” first)", items: [
      { q: "Which customers owe us money for more than 60 days?", as: "rashid", tag: "Salesperson", cls: "role" },
      { q: "What are today's sales by branch?", as: "omar", tag: "Branch manager", cls: "role" },
      { q: "What are today's sales by branch?", as: "fatima", tag: "At the 30/day limit", cls: "role" }] },
    { h: "Not in the data", items: [{ q: "What will the gold rate be next week?" }] }
  ];
  function renderGuide() {
    let h = `<h2>Try a question</h2><p class="muted">Tap one to send it, or type your own. Answers come only from the sample data — the assistant never makes up a number.</p>`;
    GROUPS.forEach((g, gi) => {
      h += `<h3>${esc(g.h)}</h3><div class="sample-list">`;
      g.items.forEach((it, ii) => {
        const text = it.v != null ? VOICE[it.v].text : it.q;
        h += `<button class="sample" data-g="${gi}" data-i="${ii}" dir="auto">${it.v != null ? "🎤 " : ""}<span>${esc(text)}</span><span class="tag ${it.cls || ""}">${esc(it.tag || (it.v != null ? "Voice · " + VOICE[it.v].tag : E.isArabic(text) ? "AR" : "EN"))}</span></button>`;
      });
      h += "</div>";
    });
    $("#guide").innerHTML = h;
    $$("#guide .sample").forEach((b) => b.addEventListener("click", () => {
      const it = GROUPS[+b.dataset.g].items[+b.dataset.i];
      if (it.as && it.as !== phoneUser) { $("#asUser").value = it.as; $("#asUser").dispatchEvent(new Event("change")); }
      if (it.v != null) phone.send(VOICE[it.v].text, { voice: true, dur: VOICE[it.v].dur });
      else phone.send(it.q);
    }));
    $("#vsList").innerHTML = VOICE.map((v, i) => `<button class="vs-item" data-v="${i}" dir="auto">🎤 <span>${esc(v.text)}</span><span class="tag">${v.tag} · 0:0${v.dur}</span></button>`).join("");
    $$("#vsList [data-v]").forEach((b) => b.addEventListener("click", () => {
      $("#voiceSheet").classList.add("hidden");
      const v = VOICE[+b.dataset.v];
      phone.send(v.text, { voice: true, dur: v.dur });
    }));
  }
  $("#micBtn").addEventListener("click", () => $("#voiceSheet").classList.toggle("hidden"));
  $("#vsClose").addEventListener("click", () => $("#voiceSheet").classList.add("hidden"));

  phone.chip("Today");
  phone.bubble(`<div>Hello 👋 Ask about sales, stock, gold, leads, staff or money owed — type or send a voice note, in English or Arabic.<div class="gap-note">I only answer from your connected data. This demo uses made-up sample data.</div></div>`, "in");
  updateQuota();
  renderGuide();

  /* ================= web app ================= */
  let page = "dashboard";
  let webChat = null;
  const webMsgs = document.createElement("div");
  const pages = {};

  function showPage(p) {
    page = p;
    $$("#side [data-page]").forEach((b) => b.classList.toggle("active", b.dataset.page === p));
    pages[p]();
    const waiting = E.client("jw").dictionary.filter((d) => d.status === "waiting").length;
    const dictBtn = $('#side [data-page="dictionary"]');
    dictBtn.innerHTML = "Dictionary" + (waiting ? ` <span class="badge-n">${waiting}</span>` : "");
  }
  $$("#side [data-page]").forEach((b) => b.addEventListener("click", () => showPage(b.dataset.page)));
  const W = () => $("#webMain");
  const fresh = (list) => list.forEach((x) => { delete x.fresh; });
  const fromBadge = (f) => {
    const m = { "Saved question": "b-ok", "AI query": "b-ai", "Asked to clarify": "b-info", "Blocked by role": "b-warn", "Fair-use limit": "b-bad", "Not in data": "b-grey", "Asked about a new word": "b-info", "Scheduled a report": "b-info" };
    return `<span class="badge ${m[f] || "b-grey"}">${esc(f)}</span>`;
  };
  function usageCell(n) {
    const p = Math.min(100, (n / FAIR_USE_LIMIT) * 100);
    const c = n >= FAIR_USE_LIMIT ? "bad" : n >= FAIR_USE_LIMIT * 0.8 ? "warn" : "";
    return `<div class="usage"><div class="bar"><i class="${c}" style="width:${p}%"></i></div><span class="n">${n} / ${FAIR_USE_LIMIT}</span></div>`;
  }
  function clientPicker(cb) {
    return `<div class="client-select">${CLIENTS.map((c) => `<button class="client-btn ${c.id === S.clientId ? "active" : ""}" data-client="${c.id}">${esc(c.name)}<small>${esc(c.type)}</small></button>`).join("")}</div>`;
  }
  function bindClientPicker(again) {
    $$("[data-client]", W()).forEach((b) => b.addEventListener("click", () => { S.clientId = b.dataset.client; again(); }));
  }

  pages.ask = function () {
    W().innerHTML = `<div class="w-head"><div><h1>Ask</h1><p>Same assistant as WhatsApp, with full charts and downloads. Signed in as Mr. Hamdan (Owner).</p></div></div>
      <div class="web-chat"><div id="webMsgsHost" style="flex:1;min-height:0;display:flex;flex-direction:column"></div>
      <form class="composer" id="webForm" autocomplete="off"><input id="webQ" placeholder="Ask anything about your business…" dir="auto">
      <button type="submit" class="icon-btn" aria-label="Send"><svg viewBox="0 0 24 24" width="20" height="20"><path fill="currentColor" d="M2 21l21-9L2 3v7l15 2-15 2z"/></svg></button></form></div>`;
    webMsgs.className = "msgs";
    $("#webMsgsHost").appendChild(webMsgs);
    webChat = Chat({ msgs: webMsgs, form: $("#webForm"), input: $("#webQ"), user: () => user("owner"), lang: () => "auto", web: true });
    if (!webMsgs.children.length) webChat.bubble(`<div>Good evening, Mr. Hamdan. Ask anything — every answer shows its data time and how it was calculated.</div>`, "in");
    webMsgs.scrollTop = webMsgs.scrollHeight;
    $("#webQ").focus();
  };

  pages.dashboard = function () {
    const s = E.A.sales_branch({ user: user("owner"), lang: "en" });
    const recTotal = E.sum(DATA.receivables, (r) => r.amount);
    const last14 = DATA.daily.slice(-14);
    const qToday = E.sum(USERS, (u) => u.today);
    const a = S.activity;
    const noAi = Math.round((a.savedAnswers / (a.savedAnswers + a.aiCalls)) * 100);
    const month = Object.entries(DATA.salesMonthByBranch).map(([b, v]) => ({ label: b, value: v, text: E.kfmt(v) }));
    W().innerHTML = `
      <div class="w-head"><div><h1>Good evening, ${esc(DATA.client)}</h1><p>${DATA.today}</p></div><p>Data as of ${DATA.asOf}</p></div>
      <form class="ask-bar" id="dashAsk"><input placeholder="Ask anything about your business…" dir="auto" id="dashQ"><button class="icon-btn" type="submit" aria-label="Ask"><svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M2 21l21-9L2 3v7l15 2-15 2z"/></svg></button></form>
      <div class="kpis">
        <div class="kpi"><div class="l">Today's sales</div><div class="v">${s.value}</div><div class="s up">▲ ${esc(s.delta.text)}</div></div>
        <div class="kpi"><div class="l">Gold sold today</div><div class="v">${E.gfmt(DATA.goldToday.total)}</div><div class="s">22K: ${E.gfmt(DATA.goldToday.k22)}</div></div>
        <div class="kpi"><div class="l">Gold in stock</div><div class="v">${DATA.goldStockKg} kg</div><div class="s">5 locations · no AED value: purchase costs not connected</div></div>
        <div class="kpi"><div class="l">Owed over 60 days</div><div class="v">${E.aed(recTotal)}</div><div class="s down">${DATA.receivables.length} customers</div></div>
      </div>
      <div class="grid2">
        <div class="panel"><h2>Sales, last 14 days (AED thousands)</h2><p class="sub">2 to 15 December · today up to ${DATA.asOf}</p>
          ${lineSVG(last14, ["2 Dec", "15 Dec"], { w: 520, h: 170, min: 120, max: 200, ticks: [120, 160, 200] })}
          <div class="foot">Pinned by the owner, refreshes itself</div></div>
        <div class="panel"><h2>Sales by branch, this month (AED)</h2><p class="sub">1 to 15 December · total ${E.aed(E.sum(month, (m) => m.value))}</p>
          ${barsSVG({ rows: month, tone: "navy" })}
          <div class="foot">Pinned by the owner, refreshes itself</div></div>
      </div>
      <div class="grid2">
        <div class="panel"><h2>Recent questions</h2><p class="sub">Live from WhatsApp and the web app. Full list in the download log.</p>
          <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Time</th><th>User</th><th>Question</th><th>Answered from</th></tr></thead><tbody>
          ${S.audit.slice(0, 8).map((r) => `<tr class="${r.fresh ? "fresh" : ""}"><td>${esc(r.time)}</td><td>${esc(r.user)}</td><td dir="auto">${esc(r.q)}</td><td>${fromBadge(r.from)}</td></tr>`).join("")}
          </tbody></table></div></div>
        <div class="panel"><h2>Usage today</h2><p class="sub">Fair use: ${FAIR_USE_LIMIT} questions per user per day</p>
          <div class="kpis" style="grid-template-columns:repeat(3,1fr);margin-bottom:10px">
            <div class="kpi"><div class="l">Questions</div><div class="v">${qToday}</div></div>
            <div class="kpi"><div class="l">No AI call</div><div class="v">${noAi}%</div><div class="s">saved questions</div></div>
            <div class="kpi"><div class="l">AI cost</div><div class="v">AED ${(a.aiCalls * AI_COST_PER_CALL).toFixed(2)}</div><div class="s">${a.aiCalls} calls</div></div>
          </div>
          <table class="tbl"><tbody>${USERS.filter((u) => u.active).sort((x, y) => y.today - x.today).map((u) => `<tr><td>${esc(u.name)}<div class="muted" style="font-size:11.5px">${esc(u.roleLabel)}</div></td><td>${usageCell(u.today)}</td></tr>`).join("")}</tbody></table>
          <div class="foot"><button class="btn sm ghost" id="toUsers">Manage users and limits</button></div></div>
      </div>
      <div class="panel"><h2>Connected data</h2><p class="sub">Read-only. The assistant answers only from these.</p>
        <ul class="src-list">${Object.values(DATA.sources).map((x) => `<li><span>${esc(x.name)}</span><span class="muted">${esc(x.how)} · synced ${esc(x.synced)}</span></li>`).join("")}
        ${DATA.notConnected.map((n) => `<li><span>${esc(n)}</span><span class="badge b-grey">Not connected — so no profit or stock value</span></li>`).join("")}</ul></div>`;
    fresh(S.audit);
    $("#dashAsk").addEventListener("submit", (e) => { e.preventDefault(); const q = $("#dashQ").value; if (!q.trim()) return; showPage("ask"); webChat.send(q); });
    $("#toUsers").addEventListener("click", () => showPage("users"));
  };

  const INTENT_LABEL = { sales_branch: "Today's sales by branch", chain_stock: "22K chain stock by location", receivables: "Customers owing over 60 days", top_sales: "Top salesperson this month", chain_sales: "Gold chain sales this month", chain_grams: "Gold chain grams sold", chain_making: "Making charges on chains", month_sales: "Sales this month", gold_today: "Gold sold today", instagram: "Instagram campaign funnel", compare_yesterday: "Today vs yesterday", by_salesperson: "Today by salesperson", exchange_gold: "Exchange gold received", receivables_90: "Owing over 90 days", "-": "Client report" };
  pages.saved = function () {
    const c = E.client();
    W().innerHTML = `<div class="w-head"><div><h1>Saved questions</h1><p>Questions confirmed for ${esc(c.name)}. They are answered straight away with no AI call, and kept for this client only.</p></div>${clientPicker()}</div>
      <div class="panel"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Question</th><th>Answers with</th><th class="num">Used</th><th>How it was learned</th><th></th></tr></thead><tbody>
      ${c.saved.map((s, i) => `<tr class="${s.fresh ? "fresh" : ""}"><td><b>${esc(s.q)}</b></td><td>${esc(INTENT_LABEL[s.intent] || s.intent)}</td><td class="num">${s.uses} times<div class="muted" style="font-size:11px">no AI call</div></td>
        <td>${/Learned|Thumbs/.test(s.source) ? `<span class="badge b-ok">${esc(s.source)}</span>` : esc(s.source)}</td><td><button class="btn sm danger" data-del="${i}">Remove</button></td></tr>`).join("")}
      </tbody></table></div>
      <div class="foot">A saved question is a checked query with blanks for the date range, branch and role filter — so "sales today" and "sales yesterday" share one template but never share an answer.</div></div>`;
    fresh(c.saved);
    bindClientPicker(pages.saved);
    $$("[data-del]", W()).forEach((b) => b.addEventListener("click", () => { const s = c.saved.splice(+b.dataset.del, 1)[0]; toast(`Removed "${s.q}" — it will need an AI call next time`); pages.saved(); }));
  };

  pages.reports = function () {
    W().innerHTML = `<div class="w-head"><div><h1>Reports</h1><p>Saved answers sent automatically. Ask on WhatsApp: “Send me the closing report every night at 9 pm”.</p></div></div>
      <div class="panel"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Report</th><th>When</th><th>Sent as</th><th>To</th><th>Status</th><th></th></tr></thead><tbody>
      ${S.reports.map((r, i) => `<tr class="${r.fresh ? "fresh" : ""}"><td><b>${esc(r.name)}</b></td><td>${esc(r.when)}</td><td>${esc(r.channel)}</td><td>${esc(r.to)}</td>
        <td>${r.on ? '<span class="badge b-ok">On</span>' : '<span class="badge b-grey">Paused</span>'}</td>
        <td><div class="row-actions"><button class="btn sm ghost" data-t="${i}">${r.on ? "Pause" : "Resume"}</button><button class="btn sm danger" data-x="${i}">Delete</button></div></td></tr>`).join("")}
      </tbody></table></div>
      <div class="foot">Reports use the same role filters as questions. WhatsApp reports sent outside the 24-hour chat window are paid utility messages (about AED 3 per user a month in the plan).</div></div>`;
    fresh(S.reports);
    $$("[data-t]", W()).forEach((b) => b.addEventListener("click", () => { const r = S.reports[+b.dataset.t]; r.on = !r.on; pages.reports(); }));
    $$("[data-x]", W()).forEach((b) => b.addEventListener("click", () => { S.reports.splice(+b.dataset.x, 1); toast("Report deleted"); pages.reports(); }));
  };

  pages.dictionary = function () {
    const c = E.client();
    const waiting = c.dictionary.map((d, i) => ({ d, i })).filter((x) => x.d.status === "waiting");
    const status = (d) => d.status === "waiting" ? '<span class="badge b-warn">Waiting</span>' : d.status === "confirmed" ? `<span class="badge b-ok">User, confirmed</span>` : '<span class="badge b-grey">Onboarding</span>';
    W().innerHTML = `<div class="w-head"><div><h1>Word dictionary, ${esc(c.name)}</h1><p>How this client's staff talk, mapped to their ERP. Each client has its own.</p></div>${clientPicker()}</div>
      <div class="grid2" style="grid-template-columns:1.6fr 1fr">
      <div class="panel"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Word staff use</th><th>Means in the ERP</th><th>Added by</th><th></th></tr></thead><tbody>
      ${c.dictionary.map((d, i) => `<tr class="${d.status === "waiting" ? "waiting" : ""} ${d.fresh ? "fresh" : ""}"><td dir="auto"><b>${esc([d.term].concat(d.alt || []).join(", "))}</b></td>
        <td>${esc(d.means)} <code class="col">${esc(d.code)}</code></td><td>${status(d)}<div class="muted" style="font-size:11.5px">${esc(d.by)}</div></td>
        <td><button class="btn sm danger" data-del="${i}">Remove</button></td></tr>`).join("")}
      </tbody></table></div>
      <form class="add-form" id="addWord"><input name="term" placeholder="Word (e.g. pcs)" required dir="auto"><input name="means" placeholder="Means (e.g. pieces)" required><input name="code" placeholder="Column or code (e.g. QTY)"><button class="btn" type="submit">Add word</button></form></div>
      <div>${waiting.length ? waiting.map(({ d, i }) => `<div class="wait-card" data-w="${i}"><h3>New word waiting for a yes</h3>
          <p>${esc(d.by)}.<br>Did you mean <b>${esc(d.means)}</b> (<code class="col">${esc(d.code)}</code>)?</p>
          <div class="row-actions"><button class="btn sm" data-ok="${i}">Confirm</button><button class="btn sm ghost" data-ch="${i}">Change</button></div>
          <form class="add-form hidden" data-form="${i}"><input name="means" value="${esc(d.means)}" required><input name="code" value="${esc(d.code)}" required><button class="btn sm" type="submit">Save</button></form></div>`).join("")
        : `<div class="panel"><h2>No words waiting</h2><p class="sub">When someone uses a word the dictionary doesn't know, the assistant asks them once and the word waits here for a yes.</p></div>`}
        <div class="callout" style="margin-top:12px">The assistant learns <b>meanings</b> here, never numbers. Every number is read fresh from the client's data.</div></div>
      </div>`;
    fresh(c.dictionary);
    bindClientPicker(pages.dictionary);
    $$("[data-del]", W()).forEach((b) => b.addEventListener("click", () => { const d = c.dictionary.splice(+b.dataset.del, 1)[0]; toast(`Removed "${d.term}"`); showPage("dictionary"); }));
    $$("[data-ok]", W()).forEach((b) => b.addEventListener("click", () => { const d = c.dictionary[+b.dataset.ok]; d.status = "confirmed"; d.by = "Admin, confirmed"; d.fresh = true; toast(`"${d.term}" confirmed — the assistant now answers it directly`); showPage("dictionary"); }));
    $$("[data-ch]", W()).forEach((b) => b.addEventListener("click", () => $(`[data-form="${b.dataset.ch}"]`, W()).classList.remove("hidden")));
    $$("[data-form]", W()).forEach((f) => f.addEventListener("submit", (e) => {
      e.preventDefault();
      const d = c.dictionary[+f.dataset.form], fd = new FormData(f);
      Object.assign(d, { means: fd.get("means"), code: fd.get("code"), status: "confirmed", by: "Admin, changed", fresh: true });
      toast(`"${d.term}" saved`);
      showPage("dictionary");
    }));
    $("#addWord").addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      c.dictionary.push({ term: fd.get("term").trim(), alt: [], means: fd.get("means").trim(), code: (fd.get("code") || "").trim() || "—", status: "confirmed", by: "Admin", fresh: true });
      toast(`Added "${fd.get("term").trim()}"`);
      showPage("dictionary");
    });
  };

  pages.users = function () {
    const sees = (u) => !u.active ? "—" : u.role === "sales" ? `Own numbers (${u.branch || "—"})` : u.role === "manager" ? `${u.branch} branch` : u.role === "hr" ? "All branches, staff & leave" : "All branches";
    W().innerHTML = `<div class="w-head"><div><h1>Users</h1><p>Who can ask, what each person sees, and fair use. Roles are enforced by the engine on every query, not by the AI.</p></div></div>
      <div class="panel"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Name</th><th>Role</th><th>Sees</th><th>Downloads</th><th>Today</th><th>Status</th><th></th></tr></thead><tbody>
      ${USERS.map((u) => `<tr style="${u.active ? "" : "opacity:.55"}"><td><b>${esc(u.name)}</b><div class="muted" style="font-size:11.5px">Replies in ${esc(u.lang)}</div></td><td>${esc(u.roleLabel)}</td><td>${esc(sees(u))}</td>
        <td>${u.active ? `<button class="btn sm ${u.downloads ? "" : "ghost"}" data-dl="${u.id}">${u.downloads ? "Allowed" : "Off"}</button>` : "—"}</td>
        <td>${u.active ? usageCell(u.today) : "—"}</td>
        <td>${!u.active ? `<span class="badge b-grey">Access removed</span><div class="muted" style="font-size:11.5px">${esc(u.exited)}</div>` : u.today >= FAIR_USE_LIMIT ? '<span class="badge b-bad">Limit reached</span>' : u.today >= 24 ? '<span class="badge b-warn">Near limit</span>' : '<span class="badge b-ok">OK</span>'}</td>
        <td>${u.active && u.today >= FAIR_USE_LIMIT ? `<button class="btn sm ghost" data-more="${u.id}">Add 10 from a pack</button>` : ""}</td></tr>`).join("")}
      </tbody></table></div>
      <div class="foot">Fair use: ${FAIR_USE_LIMIT} questions per user per day, reset at midnight. Above that, the client buys an extra question pack (about AED 150 per 1,000 questions). Access is removed automatically when HRMS marks someone as left, and reviewed every quarter.</div></div>`;
    $$("[data-dl]", W()).forEach((b) => b.addEventListener("click", () => { const u = user(b.dataset.dl); u.downloads = !u.downloads; toast(`${u.name}: downloads ${u.downloads ? "allowed" : "off"}`); pages.users(); }));
    $$("[data-more]", W()).forEach((b) => b.addEventListener("click", () => { const u = user(b.dataset.more); u.today = FAIR_USE_LIMIT - 10; updateQuota(); toast(`${u.name} can ask 10 more today (from the extra question pack)`); pages.users(); }));
  };

  pages.log = function () {
    W().innerHTML = `<div class="w-head"><div><h1>Download log and audit</h1><p>Every download and every question is logged with the user and time, and kept for at least one year.</p></div></div>
      <div class="panel" style="margin-bottom:14px"><h2>Downloads</h2><p class="sub">Data leaving the system.</p><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Time</th><th>User</th><th>File</th><th>Format</th><th class="num">Rows</th></tr></thead><tbody>
      ${S.downloads.map((d) => `<tr class="${d.fresh ? "fresh" : ""}"><td>${esc(d.time)}</td><td>${esc(d.user)}</td><td><code class="col">${esc(d.file)}</code></td><td>${esc(d.format)}</td><td class="num">${d.rows}</td></tr>`).join("")}
      </tbody></table></div></div>
      <div class="panel"><h2>Questions</h2><p class="sub">Question, channel, how it was answered and rows returned. The real log also stores the query and the voice transcript.</p><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Time</th><th>User</th><th>Question</th><th>Channel</th><th>Answered from</th><th class="num">Rows</th></tr></thead><tbody>
      ${S.audit.map((r) => `<tr class="${r.fresh ? "fresh" : ""}"><td>${esc(r.time)}</td><td>${esc(r.user)}</td><td dir="auto">${esc(r.q)}</td><td>${esc(r.channel)}</td><td>${fromBadge(r.from)}</td><td class="num">${r.rows}</td></tr>`).join("")}
      </tbody></table></div></div>`;
    fresh(S.downloads);
    fresh(S.audit);
  };

  /* ================= plan check ================= */
  const WD = 26, VOICE_AED_MIN = 1 / 13;
  const fixedCost = (u) => (u <= 25 ? 300 : u <= 100 ? 550 : u <= 500 ? 1350 : 2250);
  const priceV2 = (u) => (u <= 28 ? 1000 : u <= 50 ? 35 * u : u <= 200 ? 30 * u : u <= 500 ? 25 * u : 20 * u);
  const clamp0 = (n) => Math.max(0, n);
  const priceGrad = (u) => 1000 + 35 * clamp0(Math.min(u, 50) - 28) + 30 * clamp0(Math.min(u, 200) - 50) + 25 * clamp0(Math.min(u, 500) - 200) + 20 * clamp0(u - 500);
  const perUser = (q, voice, saved) => {
    const m = q * WD;
    const ai = m * (1 - saved) * AI_COST_PER_CALL, v = m * voice * 0.25 * VOICE_AED_MIN;
    return { ai, v, wa: 3, st: 1, total: ai + v + 4 };
  };
  const monthlyCost = (u, c) => u * c.total + fixedCost(u);
  const P = { users: 50, q: 10, voice: 0.2, saved: 0.3 };

  function planChart(c) {
    const Wd = 640, H = 230, pl = 52, pr = 22, pt = 10, pb = 26, maxU = 1000;
    const xs = [];
    for (let u = 10; u <= maxU; u += 10) xs.push(u);
    [28, 29, 50, 51, 200, 201, 500, 501].forEach((u) => xs.push(u));
    xs.sort((a, b) => a - b);
    const maxY = Math.max(priceGrad(maxU), monthlyCost(maxU, c)) * 1.05;
    const X = (u) => pl + (u / maxU) * (Wd - pl - pr), Y = (v) => pt + (1 - v / maxY) * (H - pt - pb);
    const path = (f) => xs.map((u, i) => `${i ? "L" : "M"}${X(u).toFixed(1)},${Y(f(u)).toFixed(1)}`).join(" ");
    let s = `<svg class="chart" viewBox="0 0 ${Wd} ${H}" role="img" aria-label="Monthly price and cost by number of users">`;
    for (let i = 0; i <= 4; i++) { const v = (maxY / 4) * i; s += `<line x1="${pl}" x2="${Wd - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="#eef1f4"/><text x="${pl - 6}" y="${Y(v) + 3}" text-anchor="end" class="cv">${Math.round(v / 1000)}k</text>`; }
    [0, 200, 400, 600, 800, 1000].forEach((u) => { s += `<text x="${X(u)}" y="${H - 8}" text-anchor="middle" class="cv">${u}</text>`; });
    s += `<path d="${path((u) => monthlyCost(u, c))}" fill="none" stroke="#b7791f" stroke-width="2" stroke-dasharray="5 4"/>`;
    s += `<path d="${path(priceV2)}" fill="none" stroke="#0f2a44" stroke-width="2"/>`;
    s += `<path d="${path(priceGrad)}" fill="none" stroke="#0f766e" stroke-width="2.5"/>`;
    [50, 200, 500].forEach((u) => { s += `<circle cx="${X(u + 1)}" cy="${Y(priceV2(u + 1))}" r="4" fill="none" stroke="#b42318" stroke-width="2"/>`; });
    s += `<line x1="${X(P.users)}" x2="${X(P.users)}" y1="${pt}" y2="${H - pb}" stroke="#66727f" stroke-dasharray="2 3"/>`;
    return s + "</svg>";
  }

  const FINDINGS = [
    ["high", "Price drops when a client adds users", "At 50 users the plan charges AED 1,750, but at 51 users AED 1,530. The same happens at 200 → 201 (AED 6,000 → 5,025) and 500 → 501 (AED 12,500 → 10,020). Clients will notice and argue.", "Price in bands like a tax table: the first 28 users are in the AED 1,000 minimum, users 29–50 cost AED 35 each, 51–200 AED 30, and so on. The bill then only ever goes up, and big clients still pay less per user."],
    ["high", "The fair-use limit is higher than the price covers", "Costs assume 10 questions a day, but the limit allows 30. A user who asks 30 a day costs about AED 29 a month on AI, voice and WhatsApp, which is close to or above the AED 20–30 per-user price on the larger plans.", "Set the allowance per client and per month (for example 12 questions × users × 26 days), keep 30 a day only as a hard stop, and sell extra packs above the allowance."],
    ["high", "Sample numbers in the screen designs don't add up", "Figure 2 shows 1,920 g of gold sold today, which is worth well over AED 184,300 in sales. Month-to-date branch sales of AED 4.22M don't fit a 14-day trend of AED 140k–185k a day. Figure 1's chains give about AED 321 a gram including making charges, which looks low for 22K. A jeweller will spot these at once.", "Use one set of sample data where totals tie up (this prototype does: today = branches = staff; month = sum of days; about AED 475 a gram)."],
    ["high", "\"Stock value\" contradicts the profit answer", "The dashboard shows Stock value AED 6.2M, but the voice-note screen says purchase costs can't be seen. Without costs there is no stock value at cost.", "Show stock in grams and pieces, or value it at today's gold rate and say so clearly."],
    ["med", "\"The AI never invents numbers\" also needs to cover the sentence", "The AI writes the query, but if it also writes the explanation it can still state a wrong number in the text.", "Build sentences from templates filled with the query result, or check that every number in the reply appears in the result before sending it."],
    ["med", "Saved answers matched by \"very similar\" text are risky", "\"Sales today\" and \"sales yesterday\" are nearly identical text but different questions. A cache matched on similarity can return the wrong day.", "Save checked queries as templates with blanks for dates, branches and the role filter, and fill the blanks for each question."],
    ["med", "The sync agent misses deleted and cancelled bills", "Reading rows by modified date doesn't see rows that were deleted. Totals will drift from the ERP's own reports.", "Run a nightly count-and-total check per day and branch against the live database, and reload any day that differs."],
    ["med", "Team cost vs margin isn't connected", "The team costs about INR 5–7 lakh a month at scale (roughly AED 21,000–30,000 at about 24 INR per AED; check the current rate). At about AED 375–575 margin a month from a 25–50 user client, that needs roughly 35–80 clients to break even, before setup fees.", "Add a break-even line to the plan and make setup fees part of the cash plan."],
    ["low", "Gate 2 should count wrong answers on their own", "\"9 in 10 test answers right\" treats a refusal and a wrong number the same, but one wrong number loses an owner's trust.", "Track two numbers: at least 90% answered correctly, and close to 0% answered wrongly (when unsure, ask instead)."],
    ["low", "Start WhatsApp approval in month 1", "Business verification, number approval and message templates take time and sit on the critical path for the MVP.", "Start Meta business verification and template approval during Validate, not in Build."]
  ];

  function renderPlan() {
    const c = perUser(P.q, P.voice, P.saved);
    const cost = monthlyCost(P.users, c);
    const v2 = priceV2(P.users), gr = priceGrad(P.users);
    const m2 = v2 - cost, mg = gr - cost;
    const cliff = priceV2(P.users + 1) < v2;
    const heavy = perUser(30, P.voice, P.saved).total;
    $("#view-plan").innerHTML = `<div class="plan">
      <h1>Plan check: AI Business Assistant build plan, version 2</h1>
      <p class="lede">A review of the 22-page plan. The product idea, pipeline and risks are strong. The main fixes are in pricing, fair use and the sample numbers. Move the sliders to test the plan's own cost assumptions. The full written review is in <a href="PLAN-REVIEW.md">PLAN-REVIEW.md</a>.</p>
      <div class="calc-grid">
        <div class="panel">
          <h2>Assumptions</h2><p class="sub">Defaults are the plan's numbers.</p>
          <div class="ctrl"><label>Users at the client <span>${P.users}</span></label><input type="range" min="10" max="1000" step="1" value="${P.users}" data-p="users"><small>Try 50 → 51, 200 → 201, 500 → 501</small></div>
          <div class="ctrl"><label>Questions per user per day <span>${P.q}</span></label><input type="range" min="2" max="30" step="1" value="${P.q}" data-p="q"><small>Plan assumes 10; the fair-use limit allows 30</small></div>
          <div class="ctrl"><label>Share asked by voice <span>${Math.round(P.voice * 100)}%</span></label><input type="range" min="0" max="0.6" step="0.05" value="${P.voice}" data-p="voice"><small>15 seconds each, about AED 1 per 13 minutes</small></div>
          <div class="ctrl"><label>Answered from saved questions <span>${Math.round(P.saved * 100)}%</span></label><input type="range" min="0.1" max="0.7" step="0.05" value="${P.saved}" data-p="saved"><small>No AI call for these. Plan: 30% small, 45% large</small></div>
          <div class="foot">AI AED ${AI_COST_PER_CALL} per AI-answered question · WhatsApp reports AED 3 and storage AED 1 per user a month · fixed AED 300 / 550 / 1,350 / 2,250 by client size · 26 working days.</div>
        </div>
        <div class="panel">
          <div class="res-grid">
            <div class="res"><div class="l">Cost per user a month</div><div class="v">AED ${c.total.toFixed(1)}</div><div class="s">AI ${c.ai.toFixed(1)} · voice ${c.v.toFixed(1)} · WhatsApp 3 · storage 1</div></div>
            <div class="res"><div class="l">Monthly cost to serve</div><div class="v">AED ${E.num(cost)}</div><div class="s">incl. AED ${E.num(fixedCost(P.users))} fixed</div></div>
            <div class="res"><div class="l">Plan v2 price</div><div class="v ${m2 < 0 ? "bad" : ""}">AED ${E.num(v2)}</div><div class="s">margin ${m2 < 0 ? "−" : ""}AED ${E.num(Math.abs(m2))} (${Math.round((m2 / v2) * 100)}%)${cliff ? " · <b style='color:#b42318'>adding 1 user lowers the price</b>" : ""}</div></div>
            <div class="res"><div class="l">Banded price (suggested)</div><div class="v ${mg < 0 ? "bad" : "good"}">AED ${E.num(gr)}</div><div class="s">margin ${mg < 0 ? "−" : ""}AED ${E.num(Math.abs(mg))} (${Math.round((mg / gr) * 100)}%) · AED ${(gr / P.users).toFixed(1)} a user</div></div>
          </div>
          <div class="legend"><span><i style="background:#0f2a44"></i>Plan v2 monthly price</span><span><i style="background:#0f766e"></i>Banded price</span><span><i style="background:#b7791f"></i>Cost to serve (your settings)</span><span><i style="background:none;border:2px solid #b42318;width:10px;height:10px;border-radius:50%"></i>Price drops</span></div>
          ${planChart(c)}
          <div class="foot">Number of users across the bottom; monthly AED up the side. If every user asks 30 a day, cost per user is about <b>AED ${heavy.toFixed(1)}</b> against a price of AED ${(v2 / P.users).toFixed(1)} per user at ${P.users} users.</div>
        </div>
      </div>
      <h2 style="color:var(--navy);font-size:18px;margin:18px 0 8px">What to fix</h2>
      ${FINDINGS.map(([sev, h, p, fix]) => `<div class="finding ${sev}"><h3>${esc(h)}</h3><p>${esc(p)}</p><p style="margin-top:4px"><span class="fix">Fix:</span> ${esc(fix)}</p></div>`).join("")}
      <h2 style="color:var(--navy);font-size:18px;margin:18px 0 8px">What this prototype now shows from the plan</h2>
      <div class="panel"><ul style="margin:0;padding-left:18px;font-size:14px;line-height:1.7">
        <li>Figure 1: typed question with the follow-up chips, and the voice note with “Is this what you meant?” and <i>Play answer</i>.</li>
        <li>Figure 2: owner dashboard with the ask bar, key numbers, 14-day trend and pinned branch chart.</li>
        <li>Figure 3: word dictionary with a new word waiting for a yes, and saved questions with “used N times, no AI call”.</li>
        <li>Figure 5: “How this was calculated” shows each pipeline step, the read-only query and the checks.</li>
        <li>Section 9: roles enforced by the engine (owner, branch manager, salesperson, accounts), downloads by role, download log, and access removed for a leaver.</li>
        <li>Sections 7 and 10: scheduled closing report, and fair use with extra question packs.</li>
      </ul></div>
    </div>`;
    $$("#view-plan [data-p]").forEach((inp) => inp.addEventListener("input", () => {
      P[inp.dataset.p] = parseFloat(inp.value);
      const y = window.scrollY;
      renderPlan();
      window.scrollTo(0, y);
      const again = $(`#view-plan [data-p="${inp.dataset.p}"]`);
      again && again.focus();
    }));
  }

  /* ================= top tabs ================= */
  function show(view) {
    $$(".tab").forEach((t) => t.classList.toggle("active", t.dataset.view === view));
    $$(".view").forEach((v) => v.classList.toggle("active", v.id === "view-" + view));
    if (view === "web") showPage(page);
    if (view === "plan") renderPlan();
    if (location.hash !== "#" + view) history.replaceState(null, "", "#" + view);
  }
  $$(".tab").forEach((t) => t.addEventListener("click", () => show(t.dataset.view)));
  const start = location.hash.slice(1);
  show(["phone", "web", "plan"].includes(start) ? start : "phone");
})();
