/* Business Assistant — clickable sample. No network calls, no AI service.
   Questions are matched to a fixed set of answers built from data.js. */
(function () {
  "use strict";

  /* ---------------- helpers ---------------- */
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const aed = (n) => "AED " + Math.round(n).toLocaleString("en-US");
  const k = (n) => (n / 1000).toFixed(1) + "k";
  const g = (n) => n.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + " g";
  const sum = (arr, f) => arr.reduce((a, x) => a + f(x), 0);
  const isArabic = (s) => /[؀-ۿ]/.test(s);
  const norm = (s) => s.toLowerCase().replace(/[؟?!.,'"’]/g, " ").replace(/\s+/g, " ").trim();

  let clock = { h: 18, m: 41 }; // 6:41 pm, advances one minute per question
  const nowLabel = () => {
    const h12 = ((clock.h + 11) % 12) + 1;
    return `${h12}:${String(clock.m).padStart(2, "0")} ${clock.h >= 12 ? "pm" : "am"}`;
  };
  const tick = () => { clock.m++; if (clock.m > 59) { clock.m = 0; clock.h++; } };

  const state = {
    lang: "auto",               // auto | en | ar
    recent: RECENT_SEED.slice(),
    newRecent: 0,
    clientId: "jw",
    stats: { answered: 431, clarified: 27, notInData: 12 }
  };
  const chatUser = USERS.find((u) => u.id === CHAT_USER_ID);
  const client = (id = state.clientId) => CLIENTS.find((c) => c.id === id);

  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.remove("hidden");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.add("hidden"), 2600);
  }

  /* ---------------- charts (inline SVG, no libraries) ---------------- */
  function barChart(rows, label, value, fmt, alt) {
    const max = Math.max(...rows.map(value));
    const rowH = 24, labelW = 104, barMax = 140;
    const h = rows.length * rowH + 4;
    let s = `<svg class="chart" viewBox="0 0 300 ${h}" role="img" aria-label="Bar chart">`;
    rows.forEach((r, i) => {
      const y = i * rowH + 2;
      const w = Math.max(3, (value(r) / max) * barMax);
      s += `<text x="0" y="${y + 15}" class="cl">${esc(label(r))}</text>`;
      s += `<rect x="${labelW}" y="${y + 4}" width="${w.toFixed(1)}" height="15" rx="3" class="cb${alt ? " alt" : ""}"/>`;
      s += `<text x="${(labelW + w + 5).toFixed(1)}" y="${y + 15}" class="cv">${esc(fmt(value(r)))}</text>`;
    });
    return `<div class="chart-wrap" dir="ltr">${s}</svg></div>`;
  }

  function miniTable(cols, rows, numCols = []) {
    const th = cols.map((c, i) => `<th class="${numCols.includes(i) ? "num" : ""}">${esc(c)}</th>`).join("");
    const tr = rows.map((r) => `<tr>${r.map((c, i) => `<td class="${numCols.includes(i) ? "num" : ""}">${esc(c)}</td>`).join("")}</tr>`).join("");
    return `<table class="mini-table" dir="ltr"><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table>`;
  }

  /* ---------------- downloads (generated in the browser) ---------------- */
  function save(blob, filename) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function downloadExcel(ans) {
    const t = ans.table;
    const lines = [[ans.titleEn], [`Data as of ${DATA.asOf} · ${ans.source}`], ["SAMPLE DATA — made up for a demo"], [], t.cols, ...t.rows];
    if (t.total) lines.push(t.total);
    const csv = "﻿" + lines.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\r\n");
    save(new Blob([csv], { type: "text/csv;charset=utf-8" }), ans.file + ".csv");
    toast("Excel file downloaded (.csv — opens in Excel)");
  }

  function downloadPDF(ans) {
    const t = ans.table;
    const ascii = (s) => String(s).replace(/[^\x20-\x7E]/g, "");
    const pesc = (s) => ascii(s).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
    const all = [t.cols, ...t.rows, ...(t.total ? [t.total] : [])];
    const widths = t.cols.map((_, i) => Math.max(...all.map((r) => ascii(r[i]).length)));
    const fmtRow = (r) => r.map((c, i) => (typeof c === "number" || /^[\d,.\sAEDg%-]+$/.test(String(c)) ? ascii(c).padStart(widths[i]) : ascii(c).padEnd(widths[i]))).join("   ");
    const rule = widths.map((w) => "-".repeat(w)).join("   ");
    const lines = [
      `Data as of ${DATA.asOf}  |  Source: ${ans.source}`,
      ascii(ans.summaryEn),
      "",
      fmtRow(t.cols), rule, ...t.rows.map(fmtRow),
      ...(t.total ? [rule, fmtRow(t.total)] : []),
      "", "", "SAMPLE DATA - made up for a Business Assistant demo. Not real business figures."
    ];
    const stream = `BT /F2 16 Tf 50 790 Td (${pesc(ans.titleEn)}) Tj /F1 9 Tf 13 TL 0 -28 Td ` +
      lines.map((l) => `(${pesc(l)}) Tj T*`).join(" ") + " ET";
    const objs = [
      "<< /Type /Catalog /Pages 2 0 R >>",
      "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>",
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
      "<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>"
    ];
    let pdf = "%PDF-1.4\n";
    const offs = [];
    objs.forEach((o, i) => { offs.push(pdf.length); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const xref = pdf.length;
    pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("") +
      `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
    save(new Blob([pdf], { type: "application/pdf" }), ans.file + ".pdf");
    toast("PDF downloaded");
  }

  /* ---------------- answers, built only from DATA ---------------- */
  const A = {};

  A.sales_branch = () => {
    const rows = DATA.salesToday;
    const total = sum(rows, (r) => r.amount);
    const pct = Math.round(((total - DATA.salesLastTuesday) / DATA.salesLastTuesday) * 100);
    const top = rows.reduce((a, b) => (b.amount > a.amount ? b : a));
    return {
      titleEn: "Today's sales by branch", titleAr: "مبيعات اليوم حسب الفرع",
      value: aed(total),
      delta: { dir: pct >= 0 ? "up" : "down", en: `${pct >= 0 ? "Up" : "Down"} ${Math.abs(pct)}% on last Tuesday`, ar: `${pct >= 0 ? "ارتفاع" : "انخفاض"} ${Math.abs(pct)}٪ عن الثلاثاء الماضي` },
      explainEn: `${top.branch} is the top branch with ${aed(top.amount)}. ${sum(rows, (r) => r.bills)} bills across 4 branches so far today.`,
      explainAr: `فرع ${top.branch} هو الأعلى بمبلغ ${aed(top.amount)}. تم إصدار ${sum(rows, (r) => r.bills)} فاتورة في 4 فروع حتى الآن اليوم.`,
      chart: barChart(rows, (r) => r.branch, (r) => r.amount, k),
      source: DATA.sources.erp.name,
      calc: [
        "Source: sales invoices from ERP / Tally, synced at " + DATA.sources.erp.synced + ".",
        "Kept invoices dated today with status Posted; removed returns and cancelled bills.",
        "Added up net amount (before VAT) for each branch.",
        `Total = ${rows.map((r) => k(r.amount)).join(" + ")} = ${aed(total)}.`,
        `Compared with last Tuesday up to the same time: ${aed(DATA.salesLastTuesday)} → ${pct >= 0 ? "+" : ""}${pct}%.`
      ],
      table: { cols: ["Branch", "Bills", "Net sales (AED)"], rows: rows.map((r) => [r.branch, r.bills, r.amount.toLocaleString("en-US")]), total: ["Total", sum(rows, (r) => r.bills), total.toLocaleString("en-US")] },
      file: "todays-sales-by-branch",
      summaryEn: `Total ${aed(total)}, ${pct >= 0 ? "up" : "down"} ${Math.abs(pct)}% on last Tuesday.`
    };
  };

  A.chain_stock = () => {
    const rows = DATA.chainStock22k;
    const pcs = sum(rows, (r) => r.pcs), grams = sum(rows, (r) => r.grams);
    const wh = rows.find((r) => /warehouse/i.test(r.location));
    return {
      titleEn: "22K chain stock by location", titleAr: "مخزون سلاسل 22 قيراط حسب الموقع",
      value: g(grams),
      delta: { dir: "neutral", en: `${pcs} pieces in 5 locations`, ar: `${pcs} قطعة في 5 مواقع` },
      explainEn: `${Math.round((wh.grams / grams) * 100)}% of 22K chain stock is in the Al Quoz warehouse (${wh.pcs} pcs). Deira has the most on display.`,
      explainAr: `${Math.round((wh.grams / grams) * 100)}٪ من مخزون سلاسل 22 قيراط موجود في مستودع القوز (${wh.pcs} قطعة). فرع ديرة لديه أكبر كمية معروضة.`,
      chart: barChart(rows, (r) => r.location.replace(" showroom", ""), (r) => r.grams, (v) => g(v), true),
      source: DATA.sources.erp.name,
      calc: [
        "Source: stock items from ERP / Tally, synced at " + DATA.sources.erp.synced + ".",
        "Filtered category = Chain and karat = 22.",
        "Used net weight (gold only), not gross weight — set in this client's dictionary.",
        "Grouped by location and added up pieces and grams.",
        `Total = ${g(grams)} across ${pcs} pieces.`
      ],
      table: { cols: ["Location", "Pieces", "Net grams"], rows: rows.map((r) => [r.location, r.pcs, r.grams.toFixed(1)]), total: ["Total", pcs, grams.toFixed(1)] },
      file: "22k-chain-stock-by-location",
      summaryEn: `${g(grams)} of 22K chains, ${pcs} pieces.`
    };
  };

  A.top_sales = () => {
    const rows = DATA.salespeople.slice().sort((a, b) => b.sales - a.sales);
    const t = rows[0];
    return {
      titleEn: "Top salesperson this month", titleAr: "أفضل موظف مبيعات هذا الشهر",
      value: t.name,
      delta: { dir: "up", en: `${aed(t.sales)} · ${t.bills} bills · ${t.leave} leave day${t.leave === 1 ? "" : "s"}`, ar: `${aed(t.sales)} · ${t.bills} فاتورة · ${t.leave} يوم إجازة` },
      explainEn: `${t.name} (${t.branch}) leads by ${aed(t.sales - rows[1].sales)} over ${rows[1].name}, and took ${t.leave} day of leave this month.`,
      explainAr: `${t.name} (${t.branch}) في المقدمة بفارق ${aed(t.sales - rows[1].sales)} عن ${rows[1].name}، وأخذ ${t.leave} يوم إجازة هذا الشهر.`,
      chart: barChart(rows, (r) => `${r.name} (${r.leave}d leave)`, (r) => r.sales, k),
      source: "ERP sales + HRMS leave",
      calc: [
        "Sales: posted invoices from 1st of this month to today, by salesperson (ERP, synced " + DATA.sources.erp.synced + ").",
        "Leave: approved leave days this month from HRMS (synced " + DATA.sources.hrms.synced + ").",
        "Matched the two using the staff ID.",
        "Sorted by net sales, highest first."
      ],
      table: { cols: ["Salesperson", "Branch", "Net sales (AED)", "Bills", "Leave days"], rows: rows.map((r) => [r.name, r.branch, r.sales.toLocaleString("en-US"), r.bills, r.leave]) },
      file: "top-salespeople-this-month",
      summaryEn: `${t.name} is top with ${aed(t.sales)} and ${t.leave} leave day.`
    };
  };

  A.instagram = () => {
    const f = DATA.instagram.funnel;
    const leads = f[0].count, billed = f[f.length - 1].count;
    const conv = ((billed / leads) * 100).toFixed(1);
    return {
      titleEn: "Instagram leads that became bills", titleAr: "عملاء انستغرام الذين اشتروا",
      value: `${billed} of ${leads} leads`,
      delta: { dir: "up", en: `${conv}% became bills · ${aed(DATA.instagram.billedValue)} billed`, ar: `${conv}٪ تحولوا إلى فواتير · ${aed(DATA.instagram.billedValue)}` },
      explainEn: `This month ${leads} leads came from Instagram. ${billed} bought, worth ${aed(DATA.instagram.billedValue)} — about ${aed(DATA.instagram.billedValue / billed)} per bill.`,
      explainAr: `هذا الشهر جاء ${leads} عميلاً محتملاً من انستغرام. اشترى ${billed} منهم بقيمة ${aed(DATA.instagram.billedValue)}.`,
      chart: barChart(f, (r) => r.stage, (r) => r.count, (v) => String(v)),
      source: "CRM leads + ERP bills",
      calc: [
        "Leads: CRM records created this month with source = Instagram (synced " + DATA.sources.crm.synced + ").",
        "Billed: a lead counts if its phone number matches a posted ERP bill after the lead date.",
        `Conversion = ${billed} ÷ ${leads} = ${conv}%.`,
        "Bill value = sum of those bills, before VAT."
      ],
      table: { cols: ["Stage", "Count"], rows: f.map((r) => [r.stage, r.count]), total: ["Billed value (AED)", DATA.instagram.billedValue.toLocaleString("en-US")] },
      file: "instagram-leads-to-bills",
      summaryEn: `${billed} of ${leads} Instagram leads became bills (${conv}%).`
    };
  };

  A.receivables = () => {
    const rows = DATA.receivables.filter((r) => r.days > 60).sort((a, b) => b.amount - a.amount);
    const total = sum(rows, (r) => r.amount);
    const over90 = rows.filter((r) => r.days > 90);
    return {
      titleEn: "Customers owing over 60 days", titleAr: "العملاء المتأخرون أكثر من 60 يوماً",
      value: aed(total),
      delta: { dir: "down", en: `${rows.length} customers · ${over90.length} over 90 days`, ar: `${rows.length} عملاء · ${over90.length} أكثر من 90 يوماً` },
      explainEn: `${rows.length} customers have bills unpaid for more than 60 days. ${over90.length} of them (${aed(sum(over90, (r) => r.amount))}) are past 90 days. Full list in the download.`,
      explainAr: `لدى ${rows.length} عملاء فواتير غير مدفوعة لأكثر من 60 يوماً. القائمة الكاملة في ملف التنزيل.`,
      chart: miniTable(["Customer", "Days", "AED"], rows.slice(0, 5).map((r) => [r.customer, r.days, r.amount.toLocaleString("en-US")]), [1, 2]) +
        (rows.length > 5 ? `<div class="muted" style="font-size:12px">+ ${rows.length - 5} more in the download</div>` : ""),
      source: DATA.sources.acc.name,
      calc: [
        "Source: open sales invoices from Tally receivables, synced at " + DATA.sources.acc.synced + ".",
        "Days overdue = today minus invoice date.",
        "Kept invoices more than 60 days old with an unpaid balance.",
        "Sorted by amount owed, highest first."
      ],
      table: { cols: ["Customer", "Branch", "Invoice", "Days overdue", "Amount owed (AED)"], rows: rows.map((r) => [r.customer, r.branch, r.invoice, r.days, r.amount.toLocaleString("en-US")]), total: ["Total", "", "", "", total.toLocaleString("en-US")] },
      file: "customers-owing-over-60-days",
      summaryEn: `${rows.length} customers owe ${aed(total)} for more than 60 days.`
    };
  };

  A.chain_sales = () => {
    const c = DATA.chainsMonth, rows = c.salesByBranch, total = sum(rows, (r) => r.amount);
    return {
      titleEn: "Sales of gold chains this month", titleAr: "مبيعات السلاسل الذهبية هذا الشهر",
      value: aed(total),
      delta: { dir: "neutral", en: `${c.pieces} pieces sold, month to date`, ar: `${c.pieces} قطعة مباعة حتى الآن هذا الشهر` },
      explainEn: `Gold chain sales (all karats) from the 1st of the month to today. Deira sold the most.`,
      explainAr: `مبيعات السلاسل الذهبية (كل العيارات) من بداية الشهر حتى اليوم. فرع ديرة هو الأعلى.`,
      chart: barChart(rows, (r) => r.branch, (r) => r.amount, k, true),
      source: DATA.sources.erp.name,
      calc: [
        "Source: sales invoice lines from ERP / Tally, synced " + DATA.sources.erp.synced + ".",
        "Filtered category = Chain, metal = Gold, date from 1st of month to today.",
        "Added up net line amount (gold value + making charges, before VAT) by branch.",
        "Purchase cost is not connected, so this is sales — not profit."
      ],
      table: { cols: ["Branch", "Chain sales (AED)"], rows: rows.map((r) => [r.branch, r.amount.toLocaleString("en-US")]), total: ["Total", total.toLocaleString("en-US")] },
      file: "gold-chain-sales-this-month",
      summaryEn: `Gold chain sales ${aed(total)}, ${c.pieces} pieces.`
    };
  };

  A.chain_grams = () => {
    const rows = DATA.chainsMonth.gramsByKarat, total = sum(rows, (r) => r.grams);
    return {
      titleEn: "Grams of gold chains sold this month", titleAr: "غرامات السلاسل الذهبية المباعة هذا الشهر",
      value: g(total),
      delta: { dir: "neutral", en: `${DATA.chainsMonth.pieces} pieces · net weight`, ar: `${DATA.chainsMonth.pieces} قطعة · الوزن الصافي` },
      explainEn: `22K is ${Math.round((rows[0].grams / total) * 100)}% of the chain weight sold this month.`,
      explainAr: `عيار 22 يمثل ${Math.round((rows[0].grams / total) * 100)}٪ من وزن السلاسل المباعة هذا الشهر.`,
      chart: barChart(rows, (r) => r.karat, (r) => r.grams, (v) => g(v), true),
      source: DATA.sources.erp.name,
      calc: [
        "Source: sales invoice lines from ERP / Tally, synced " + DATA.sources.erp.synced + ".",
        "Filtered category = Chain, metal = Gold, this month.",
        "Added up net weight (not gross) by karat."
      ],
      table: { cols: ["Karat", "Net grams sold"], rows: rows.map((r) => [r.karat, r.grams.toFixed(1)]), total: ["Total", total.toFixed(1)] },
      file: "gold-chain-grams-this-month",
      summaryEn: `${g(total)} of gold chains sold this month.`
    };
  };

  A.chain_making = () => {
    const rows = DATA.chainsMonth.makingByBranch, total = sum(rows, (r) => r.amount);
    return {
      titleEn: "Making charges earned on chains this month", titleAr: "أجور الصياغة على السلاسل هذا الشهر",
      value: aed(total),
      delta: { dir: "neutral", en: `Avg ${aed(total / DATA.chainsMonth.pieces)} per piece`, ar: `المتوسط ${aed(total / DATA.chainsMonth.pieces)} للقطعة` },
      explainEn: `Making charges billed on gold chains, month to date. This is income from making charges, not profit.`,
      explainAr: `أجور الصياغة المفوترة على السلاسل الذهبية هذا الشهر. هذا دخل من أجور الصياغة وليس ربحاً.`,
      chart: barChart(rows, (r) => r.branch, (r) => r.amount, k),
      source: DATA.sources.erp.name,
      calc: [
        "Source: sales invoice lines from ERP / Tally, synced " + DATA.sources.erp.synced + ".",
        "Filtered category = Chain, this month.",
        "Added up the making charge column (MC) by branch, before VAT and discounts."
      ],
      table: { cols: ["Branch", "Making charges (AED)"], rows: rows.map((r) => [r.branch, r.amount.toLocaleString("en-US")]), total: ["Total", total.toLocaleString("en-US")] },
      file: "making-charges-on-chains-this-month",
      summaryEn: `Making charges on chains ${aed(total)} this month.`
    };
  };

  const OPTION_LABELS = {
    chain_sales:  { en: "Sales of gold chains this month", ar: "مبيعات السلاسل الذهبية هذا الشهر" },
    chain_grams:  { en: "Grams of gold chains sold",       ar: "غرامات السلاسل الذهبية المباعة" },
    chain_making: { en: "Making charges earned on chains", ar: "أجور الصياغة على السلاسل" }
  };

  /* ---------------- matching ---------------- */
  // Each rule: all groups must match (a group matches if any word in it appears).
  const RULES = [
    { id: "profit_chains", groups: [["profit", "margin", "ربح", "أرباح", "الربح", "هامش"]] },
    { id: "chain_making",  groups: [["making charge", "making charges", "making", "أجور الصياغة", "مصنعية"]] },
    { id: "chain_grams",   groups: [["gram", "grams", "weight", "غرام", "جرام", "وزن"], ["chain", "chains", "سلاسل", "سلسلة"], ["sold", "sale", "sales", "مباع", "مبيعات"]] },
    { id: "chain_sales",   groups: [["chain", "chains", "سلاسل", "سلسلة"], ["sale", "sales", "sold", "مبيعات"], ["month", "شهر"]] },
    { id: "chain_stock",   groups: [["stock", "inventory", "مخزون", "بضاعة"], ["chain", "chains", "22k", "سلاسل", "سلسلة"]] },
    { id: "instagram",     groups: [["instagram", "انستغرام", "إنستغرام", "انستقرام"]] },
    { id: "receivables",   groups: [["owing", "owe", "owes", "overdue", "outstanding", "receivable", "pending payment", "due", "مستحق", "متأخر", "مديون", "ديون"]] },
    { id: "top_sales",     groups: [["top", "best", "highest", "أفضل", "أعلى"], ["salesperson", "sales person", "salesman", "staff", "seller", "بائع", "موظف"]] },
    { id: "sales_branch",  groups: [["sales", "sale", "مبيعات"], ["branch", "branches", "today", "فرع", "الفروع", "اليوم"]] }
  ];

  function applyDictionary(text) {
    let out = " " + text + " ";
    const hits = [];
    client("jw").dictionary.forEach((d) => {
      const re = new RegExp(`(^|[\\s،,])${d.term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=$|[\\s،,?؟.])`, "i");
      if (re.test(out)) {
        hits.push(d);
        out = out.replace(re, `$1${d.term} ${d.means}`);
      }
    });
    return { text: out.trim(), hits };
  }

  function route(raw) {
    const n = norm(raw);
    // 1. A saved, confirmed (approved) question wins first.
    const learned = client("jw").confirmed.find((c) => c.status === "Approved" && norm(c.q) === n && A[c.intent]);
    if (learned) return { intent: learned.intent, learned, hits: [] };

    // 2. Read client words, then match rules.
    const { text, hits } = applyDictionary(n);
    const t = " " + norm(text) + " ";
    const has = (w) => (isArabic(w) ? t.includes(w) : new RegExp(`[\\s]${w.replace(/\s+/g, "\\s+")}`).test(t));
    for (const r of RULES) {
      if (r.groups.every((grp) => grp.some(has))) return { intent: r.id, hits };
    }
    return { intent: null, hits };
  }

  /* ---------------- chat rendering ---------------- */
  const msgs = $("#msgs");
  const scroll = () => { msgs.scrollTop = msgs.scrollHeight; };

  function addBubble(html, side, extraClass = "") {
    const b = document.createElement("div");
    b.className = `bubble ${side} ${extraClass}`;
    b.innerHTML = html + `<span class="meta">${nowLabel()}${side === "out" ? '<span class="ticks">✓✓</span>' : ""}</span>`;
    msgs.appendChild(b);
    scroll();
    return b;
  }

  function typing() {
    const b = document.createElement("div");
    b.className = "bubble in";
    b.innerHTML = '<span class="typing"><i></i><i></i><i></i></span>';
    msgs.appendChild(b);
    scroll();
    return b;
  }

  function replyLang(question) {
    if (state.lang === "en") return "en";
    if (state.lang === "ar") return "ar";
    return isArabic(question) ? "ar" : "en";
  }

  function renderCard(ans, lang, extras = {}) {
    const ar = lang === "ar";
    let notes = "";
    if (extras.hits && extras.hits.length) {
      notes += `<div class="dict-note" dir="ltr">Read using your dictionary: ${extras.hits.map((h) => `<b>${esc(h.term)}</b> = ${esc(h.means)}`).join(", ")}</div>`;
    }
    if (extras.learned) {
      notes += `<div class="learned-note" dir="ltr">Answered using a saved, confirmed question → <b>${esc(extras.learned.as)}</b></div>`;
    }
    const html = `
      <div class="card-title" dir="auto">${esc(ar ? ans.titleAr : ans.titleEn)}</div>
      ${notes}
      <div class="big" dir="ltr">${esc(ans.value)}</div>
      <div class="delta ${ans.delta.dir}" dir="auto">${ans.delta.dir === "up" ? "▲ " : ans.delta.dir === "down" ? "▼ " : ""}${esc(ar ? ans.delta.ar : ans.delta.en)}</div>
      <p class="explain" dir="auto">${esc(ar ? ans.explainAr : ans.explainEn)}</p>
      ${ans.chart}
      <div class="asof"><span class="dot"></span>${ar ? "البيانات حتى" : "Data as of"} ${DATA.asOf} · ${esc(ans.source)}</div>
      <button class="how" type="button">${ar ? "كيف تم الحساب" : "How this was calculated"}</button>
      <ol class="calc hidden" dir="ltr">${ans.calc.map((c) => `<li>${esc(c)}</li>`).join("")}</ol>
      <div class="dl">
        <button type="button" data-dl="xls">⬇ ${ar ? "تنزيل Excel" : "Download Excel"}</button>
        <button type="button" data-dl="pdf">⬇ ${ar ? "تنزيل PDF" : "Download PDF"}</button>
      </div>`;
    const b = addBubble(html, "in", "wide");
    $(".how", b).addEventListener("click", () => { $(".calc", b).classList.toggle("hidden"); });
    $('[data-dl="xls"]', b).addEventListener("click", () => downloadExcel(ans));
    $('[data-dl="pdf"]', b).addEventListener("click", () => downloadPDF(ans));
    return b;
  }

  function renderClarify(question, lang) {
    const ar = lang === "ar";
    const html = `
      <div dir="auto">${ar
        ? "لا أستطيع رؤية تكلفة الشراء في بياناتك المتصلة (أرى المبيعات والمخزون فقط)، لذلك لا يمكنني حساب الربح. لن أخمّن رقماً."
        : "I can't see purchase costs in your connected data (only sales and stock), so I can't work out profit. I won't guess a number."}</div>
      <div class="q-prompt" dir="auto">${ar ? "هل تقصد أحد هذه؟" : "Is this what you meant?"}</div>
      <div class="options">${Object.keys(OPTION_LABELS).map((id) => `<button type="button" data-opt="${id}" dir="auto">${esc(OPTION_LABELS[id][lang])}</button>`).join("")}</div>`;
    const b = addBubble(html, "in");
    b.querySelectorAll("[data-opt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        b.querySelectorAll("[data-opt]").forEach((x) => { x.disabled = true; });
        btn.classList.add("chosen");
        const id = btn.dataset.opt;
        tick();
        addBubble(`<div dir="auto">${esc(OPTION_LABELS[id][lang])}</div>`, "out");
        // The tap is saved as a confirmed meaning, waiting for admin review.
        const cl = client("jw");
        if (!cl.confirmed.some((c) => norm(c.q) === norm(question) && c.intent === id)) {
          cl.confirmed.unshift({ q: question, as: OPTION_LABELS[id].en, by: chatUser.name, when: "Today", status: "Pending", intent: id, fresh: true });
        }
        const tEl = typing();
        setTimeout(() => {
          tEl.remove();
          renderCard(A[id](), lang);
          toast("Saved to Admin → confirmed questions (pending review)");
        }, 650);
      });
    });
  }

  function renderUnknown(lang) {
    const ar = lang === "ar";
    const ids = ["sales_branch", "chain_stock", "receivables"];
    const html = `
      <div dir="auto">${ar
        ? "لم أجد هذا في بياناتك المتصلة، لذلك لن أعطي رقماً. يمكنني الإجابة عن المبيعات والمخزون والعملاء المحتملين والموظفين والذمم المدينة."
        : "I couldn't find this in your connected data, so I won't give a number. I can answer about sales, stock, leads, staff and money owed."}</div>
      <div class="q-prompt" dir="auto">${ar ? "جرّب:" : "Try:"}</div>
      <div class="options">${ids.map((id) => `<button type="button" data-q="${esc(SAMPLES.find((s) => s.intent === id).text)}">${esc(SAMPLES.find((s) => s.intent === id).text)}</button>`).join("")}</div>`;
    const b = addBubble(html, "in");
    b.querySelectorAll("[data-q]").forEach((btn) => btn.addEventListener("click", () => ask(btn.dataset.q)));
  }

  function logRecent(q, channel, result) {
    state.recent.unshift({ time: nowLabel(), user: chatUser.name, q, channel, result, fresh: true });
    state.newRecent++;
  }

  function updateStatus() {
    const left = FAIR_USE_LIMIT - chatUser.today;
    $("#waStatus").textContent = `online · ${chatUser.name} · ${chatUser.today}/${FAIR_USE_LIMIT} questions today` + (left <= 3 && left > 0 ? ` (${left} left)` : "");
  }

  /* ---------------- ask ---------------- */
  function ask(text, opts = {}) {
    text = (text || "").trim();
    if (!text) return;
    $("#voiceSheet").classList.add("hidden");
    tick();
    const lang = replyLang(text);
    const channel = `${opts.voice ? "Voice" : "Text"} · ${isArabic(text) ? "AR" : "EN"}`;

    if (opts.voice) {
      const bars = Array.from({ length: 34 }, (_, i) => `<span style="height:${6 + Math.round(Math.abs(Math.sin(i * 1.7 + text.length)) * 18)}px"></span>`).join("");
      addBubble(`<div class="voice" dir="ltr"><span class="voice-av">RK</span><button class="play" type="button" aria-label="Play">
        <svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M8 5v14l11-7z"/></svg></button>
        <div class="wave">${bars}</div><span class="dur">0:0${opts.dur || 4}</span></div>
        <div class="heard" dir="auto"><b>${isArabic(text) ? "سمعت:" : "Heard:"}</b> “${esc(text)}”</div>`, "out");
    } else {
      addBubble(`<div dir="auto">${esc(text)}</div>`, "out");
    }

    if (chatUser.today >= FAIR_USE_LIMIT) {
      const tEl = typing();
      setTimeout(() => {
        tEl.remove();
        addBubble(`<div dir="auto">${lang === "ar"
          ? `وصلت إلى حد الاستخدام العادل اليوم (${FAIR_USE_LIMIT} سؤالاً). يتجدد الحد عند منتصف الليل. يمكن للمالك رفعه من لوحة التحكم.`
          : `You've reached today's fair-use limit of ${FAIR_USE_LIMIT} questions. It resets at midnight. Your owner can raise it from the dashboard.`}</div>`, "in");
      }, 500);
      logRecent(text, channel, "Limit reached");
      return;
    }

    chatUser.today++;
    updateStatus();
    const r = route(text);
    const tEl = typing();
    setTimeout(() => {
      tEl.remove();
      if (r.intent === "profit_chains") {
        state.stats.clarified++;
        logRecent(text, channel, "Clarified");
        renderClarify(text, lang);
      } else if (r.intent && A[r.intent]) {
        state.stats.answered++;
        logRecent(text, channel, "Answered");
        renderCard(A[r.intent](), lang, { hits: r.hits, learned: r.learned });
      } else {
        state.stats.notInData++;
        logRecent(text, channel, "Not in data");
        renderUnknown(lang);
      }
    }, opts.voice ? 1100 : 750);
  }

  /* ---------------- samples ---------------- */
  const SAMPLES = [
    { text: "Today's sales by branch?",                         intent: "sales_branch", tag: "EN" },
    { text: "22K chain stock by location",                      intent: "chain_stock",  tag: "EN" },
    { text: "Who is the top salesperson this month, and how many leave days?", intent: "top_sales", tag: "EN" },
    { text: "How many Instagram leads became bills?",           intent: "instagram",    tag: "EN" },
    { text: "Customers owing money for more than 60 days",      intent: "receivables",  tag: "EN" },
    { text: "How much 22kt chain stock is in the godown?",      intent: "chain_stock",  tag: "Dictionary" },
    { text: "كم مبيعات اليوم حسب الفرع؟",                       intent: "sales_branch", tag: "AR" },
    { text: "What will the gold rate be next week?",            intent: null,           tag: "Not in data" }
  ];
  const VOICE_SAMPLES = [
    { text: "What is our profit on gold chains this month?", dur: 4, tag: "EN" },
    { text: "ما هو ربحنا من السلاسل الذهبية هذا الشهر؟",       dur: 5, tag: "AR" },
    { text: "Show customers owing more than 60 days",         dur: 3, tag: "EN" }
  ];

  function renderSamples() {
    $("#sampleList").innerHTML = SAMPLES.map((s, i) => `<button class="sample" data-i="${i}" dir="auto"><span>${esc(s.text)}</span><span class="tag">${esc(s.tag)}</span></button>`).join("");
    $("#sampleList").querySelectorAll(".sample").forEach((b) => b.addEventListener("click", () => ask(SAMPLES[+b.dataset.i].text)));
    const vItem = (v, i, cls) => `<button class="${cls}" data-v="${i}" dir="auto"><span>🎤</span><span>${esc(v.text)}</span><span class="tag">${v.tag} · 0:0${v.dur}</span></button>`;
    $("#voiceList").innerHTML = VOICE_SAMPLES.map((v, i) => vItem(v, i, "sample")).join("");
    $("#vsList").innerHTML = VOICE_SAMPLES.map((v, i) => vItem(v, i, "vs-item")).join("");
    document.querySelectorAll("[data-v]").forEach((b) => b.addEventListener("click", () => {
      const v = VOICE_SAMPLES[+b.dataset.v];
      ask(v.text, { voice: true, dur: v.dur });
    }));
  }

  function initChat() {
    msgs.innerHTML = '<div class="day-chip">Today</div>';
    addBubble(`<div>Hi ${esc(chatUser.name.split(" ")[0])} 👋 Ask me about sales, stock, leads, staff or money owed — type or send a voice note, in English or Arabic.<br><span class="muted" style="font-size:12.5px">I only answer from your connected data. Sample data in this demo.</span></div>`, "in");
    updateStatus();
    renderSamples();

    $("#composer").addEventListener("submit", (e) => {
      e.preventDefault();
      const v = $("#q").value;
      $("#q").value = "";
      ask(v);
    });
    $("#micBtn").addEventListener("click", () => $("#voiceSheet").classList.toggle("hidden"));
    $("#vsClose").addEventListener("click", () => $("#voiceSheet").classList.add("hidden"));
    $("#langBtn").addEventListener("click", () => {
      state.lang = state.lang === "auto" ? "en" : state.lang === "en" ? "ar" : "auto";
      const label = { auto: "EN | ع", en: "EN", ar: "ع" }[state.lang];
      $("#langBtn").textContent = label;
      toast({ auto: "Replies follow the question's language", en: "Replies in English", ar: "الردود باللغة العربية" }[state.lang]);
    });
  }

  /* ---------------- owner dashboard ---------------- */
  function usageCell(n) {
    const pct = Math.min(100, (n / FAIR_USE_LIMIT) * 100);
    const cls = n >= FAIR_USE_LIMIT ? "bad" : n >= FAIR_USE_LIMIT * 0.8 ? "warn" : "";
    return `<div class="usage"><div class="bar"><i class="${cls}" style="width:${pct}%"></i></div><span class="n">${n} / ${FAIR_USE_LIMIT}</span></div>`;
  }
  function usageBadge(n) {
    if (n >= FAIR_USE_LIMIT) return '<span class="badge bad">Limit reached</span>';
    if (n >= FAIR_USE_LIMIT * 0.8) return '<span class="badge warn">Near limit</span>';
    return '<span class="badge ok">OK</span>';
  }
  function resultBadge(r) {
    const m = { "Answered": "ok", "Clarified": "info", "Not in data": "grey", "Limit reached": "bad" };
    return `<span class="badge ${m[r] || "grey"}">${esc(r)}</span>`;
  }

  function renderDashboard() {
    const s = A.sales_branch();
    const qToday = sum(USERS, (u) => u.today);
    const active = USERS.filter((u) => u.today > 0).length;
    const totalQ = state.stats.answered + state.stats.clarified + state.stats.notInData;
    const answeredPct = Math.round((state.stats.answered / totalQ) * 100);
    const week = DATA.weekQuestions.map((d) => (d.day === "Tue" ? { ...d, n: qToday } : d));
    const wmax = Math.max(...week.map((d) => d.n));
    const rec = A.receivables();

    $("#view-dash").innerHTML = `
      <div class="page">
        <div class="page-head">
          <div><h1>Owner dashboard</h1><p>${esc(client("jw").name)} · ${DATA.todayLabel} · Data as of ${DATA.asOf}</p></div>
          <span class="sample-pill">Sample data only</span>
        </div>

        <div class="kpis">
          <div class="kpi"><div class="label">Today's sales</div><div class="value">${s.value}</div><div class="sub up">▲ ${esc(s.delta.en)}</div></div>
          <div class="kpi"><div class="label">Owed over 60 days</div><div class="value">${rec.value}</div><div class="sub">${esc(rec.delta.en)}</div></div>
          <div class="kpi"><div class="label">Questions asked today</div><div class="value">${qToday}</div><div class="sub">${active} of ${USERS.length} staff active</div></div>
          <div class="kpi"><div class="label">Answered from data</div><div class="value">${answeredPct}%</div><div class="sub">${state.stats.clarified} clarified · ${state.stats.notInData} not in data (this month)</div></div>
          <div class="kpi"><div class="label">Fair-use limit</div><div class="value">${FAIR_USE_LIMIT}</div><div class="sub">questions per user per day</div></div>
        </div>

        <div class="grid2">
          <div class="panel">
            <h2>Recent questions</h2>
            <p class="panel-sub">Live — questions asked in the phone chat appear here.</p>
            <div class="tbl-wrap"><table class="tbl">
              <thead><tr><th>Time</th><th>User</th><th>Question</th><th>Channel</th><th>Result</th></tr></thead>
              <tbody>${state.recent.slice(0, 10).map((r) => `<tr class="${r.fresh ? "new" : ""}"><td>${esc(r.time)}</td><td>${esc(r.user)}</td><td dir="auto">${esc(r.q)}</td><td>${esc(r.channel)}</td><td>${resultBadge(r.result)}</td></tr>`).join("")}</tbody>
            </table></div>
          </div>
          <div class="panel">
            <h2>Questions this week</h2>
            <p class="panel-sub">All staff, per day.</p>
            <div class="vbars">${week.map((d) => `<div class="col ${d.day === "Tue" ? "today" : ""}"><span class="v">${d.n}</span><div class="b" style="height:${Math.max(4, (d.n / wmax) * 100)}px"></div><span class="d">${d.day === "Tue" ? "Today" : d.day}</span></div>`).join("")}</div>
            <h2 style="margin-top:18px">Connected data</h2>
            <p class="panel-sub">Read-only. The assistant answers only from these.</p>
            <ul class="src-list">${Object.values(DATA.sources).map((x) => `<li><span>${esc(x.name)}</span><span class="muted">Synced ${esc(x.synced)}</span></li>`).join("")}
              <li><span>Purchase costs</span><span class="badge grey">Not connected</span></li></ul>
          </div>
        </div>

        <div class="panel">
          <h2>Users and fair use</h2>
          <p class="panel-sub">Each user can ask up to ${FAIR_USE_LIMIT} questions per day. Counts reset at midnight.</p>
          <div class="tbl-wrap"><table class="tbl">
            <thead><tr><th>Name</th><th>Role</th><th>Branch</th><th>Language</th><th>Today</th><th>Status</th><th></th></tr></thead>
            <tbody>${USERS.slice().sort((a, b) => b.today - a.today).map((u) => `<tr>
              <td><b>${esc(u.name)}</b>${u.id === CHAT_USER_ID ? ' <span class="badge info">in phone demo</span>' : ""}</td>
              <td>${esc(u.role)}</td><td>${esc(u.branch)}</td><td>${esc(u.lang)}</td>
              <td>${usageCell(u.today)}</td><td>${usageBadge(u.today)}</td>
              <td>${u.today >= FAIR_USE_LIMIT ? `<button class="btn small ghost" data-reset="${u.id}">Allow 10 more</button>` : ""}</td></tr>`).join("")}</tbody>
          </table></div>
        </div>
      </div>`;
    state.recent.forEach((r) => { delete r.fresh; });
    $("#view-dash").querySelectorAll("[data-reset]").forEach((b) => b.addEventListener("click", () => {
      const u = USERS.find((x) => x.id === b.dataset.reset);
      u.today = FAIR_USE_LIMIT - 10;
      if (u.id === CHAT_USER_ID) updateStatus();
      toast(`${u.name} can ask 10 more questions today`);
      renderDashboard();
    }));
  }

  /* ---------------- admin ---------------- */
  function renderAdmin() {
    const c = client();
    $("#view-admin").innerHTML = `
      <div class="page">
        <div class="page-head">
          <div><h1>Admin</h1><p>Word dictionary and confirmed questions, per client.</p></div>
          <div class="client-select">${CLIENTS.map((x) => `<button class="client-btn ${x.id === c.id ? "active" : ""}" data-client="${x.id}">${esc(x.name)}<small>${esc(x.type)}</small></button>`).join("")}</div>
        </div>

        <div class="callout">The assistant learns <b>meanings</b> (which word means which column, which question means which report). It never learns or stores numbers — every number is read fresh from the client's data.${c.id === "jw" ? " The phone demo uses <b>Sample Jewellers LLC</b>." : ""}</div>

        <div class="panel" style="margin-bottom:16px">
          <h2>Word dictionary</h2>
          <p class="panel-sub">How this client's staff talk, mapped to their data.</p>
          <div class="tbl-wrap"><table class="tbl">
            <thead><tr><th>Word staff use</th><th>Means</th><th>Points to</th><th>Added by</th><th></th></tr></thead>
            <tbody>${c.dictionary.map((d, i) => `<tr><td dir="auto"><b>${esc(d.term)}</b></td><td>${esc(d.means)}</td><td><code class="col">${esc(d.maps)}</code></td><td>${esc(d.by)}</td>
              <td><button class="btn small danger" data-del="${i}">Remove</button></td></tr>`).join("")}</tbody>
          </table></div>
          <form class="add-form" id="dictForm">
            <input name="term" placeholder="Word (e.g. pcs)" required dir="auto">
            <input name="means" placeholder="Means (e.g. pieces)" required>
            <input name="maps" placeholder="Points to (e.g. stock.qty)">
            <button class="btn" type="submit">Add word</button>
          </form>
        </div>

        <div class="panel">
          <h2>Saved, confirmed questions</h2>
          <p class="panel-sub">When a user taps "Is this what you meant?", the pair is saved here. Once approved, the same question is answered straight away next time.</p>
          <div class="tbl-wrap"><table class="tbl">
            <thead><tr><th>Question as asked</th><th>Confirmed meaning</th><th>Confirmed by</th><th>When</th><th>Status</th><th></th></tr></thead>
            <tbody>${c.confirmed.map((q, i) => `<tr class="${q.fresh ? "new" : ""}"><td dir="auto">${esc(q.q)}</td><td>${esc(q.as)}</td><td>${esc(q.by)}</td><td>${esc(q.when)}</td>
              <td>${q.status === "Approved" ? '<span class="badge ok">Approved</span>' : '<span class="badge warn">Pending review</span>'}</td>
              <td><div class="row-actions">${q.status === "Pending" ? `<button class="btn small" data-approve="${i}">Approve</button>` : ""}<button class="btn small danger" data-reject="${i}">${q.status === "Pending" ? "Reject" : "Remove"}</button></div></td></tr>`).join("") ||
              '<tr><td colspan="6" class="muted">No confirmed questions yet.</td></tr>'}</tbody>
          </table></div>
        </div>
      </div>`;
    c.confirmed.forEach((q) => { delete q.fresh; });

    const v = $("#view-admin");
    v.querySelectorAll("[data-client]").forEach((b) => b.addEventListener("click", () => { state.clientId = b.dataset.client; renderAdmin(); }));
    v.querySelectorAll("[data-del]").forEach((b) => b.addEventListener("click", () => {
      const d = c.dictionary.splice(+b.dataset.del, 1)[0];
      toast(`Removed "${d.term}"`);
      renderAdmin();
    }));
    $("#dictForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      c.dictionary.push({ term: f.get("term").trim(), means: f.get("means").trim(), maps: (f.get("maps") || "—").trim() || "—", by: "Admin" });
      toast(`Added "${f.get("term").trim()}" to ${c.name}`);
      renderAdmin();
    });
    v.querySelectorAll("[data-approve]").forEach((b) => b.addEventListener("click", () => {
      const q = c.confirmed[+b.dataset.approve];
      q.status = "Approved";
      toast("Approved — the assistant will now answer this question directly");
      renderAdmin();
    }));
    v.querySelectorAll("[data-reject]").forEach((b) => b.addEventListener("click", () => {
      c.confirmed.splice(+b.dataset.reject, 1);
      toast("Removed");
      renderAdmin();
    }));
  }

  /* ---------------- tabs ---------------- */
  function show(view) {
    document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.view === view));
    document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === "view-" + view));
    if (view === "dash") renderDashboard();
    if (view === "admin") renderAdmin();
    if (location.hash !== "#" + view) history.replaceState(null, "", "#" + view);
  }
  document.querySelectorAll(".tab").forEach((t) => t.addEventListener("click", () => show(t.dataset.view)));

  initChat();
  show(["chat", "dash", "admin"].includes(location.hash.slice(1)) ? location.hash.slice(1) : "chat");
})();
