/* Business Assistant — question engine (simulated, runs in the browser).
   Follows the plan's pipeline:
     question in → who is asking → map the client's words → saved answer?
     → can the data answer? → (AI writes a read-only query) → safety checks
     → run on the data copy → build the answer → reply and log.
   No AI service is called. Queries are shown as the SQL the engine would
   run; the numbers come only from data.js and are put into sentences by
   code, so a number can never appear that is not in the data. */
const Engine = (function () {
  "use strict";

  /* ---------- helpers ---------- */
  const BR = ["Deira", "Karama", "Sharjah", "Al Ain"];
  const BCODE = { Deira: "SR01", Karama: "SR02", Sharjah: "SR03", "Al Ain": "SR04" };
  const sum = (a, f) => a.reduce((s, x) => s + f(x), 0);
  const aed = (n) => "AED " + Math.round(n).toLocaleString("en-US");
  const kfmt = (n) => (n >= 1e6 ? (n / 1e6).toFixed(2) + "M" : (n / 1000).toFixed(1) + "k");
  const gfmt = (n) => n.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + " g";
  const num = (n) => Math.round(n).toLocaleString("en-US");
  const pct = (a, b) => Math.round(((a - b) / b) * 100);
  const isArabic = (s) => /[؀-ۿ]/.test(s);
  const norm = (s) => " " + s.toLowerCase().replace(/[؟?!.,'"’()،]/g, " ").replace(/\s+/g, " ").trim() + " ";
  const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  /* ---------- shared state (lives until reload) ---------- */
  const S = {
    clientId: "jw",
    activity: Object.assign({}, ACTIVITY_SEED),
    audit: AUDIT_SEED.map((x) => Object.assign({}, x)),
    downloads: DOWNLOAD_SEED.map((x) => Object.assign({}, x)),
    reports: REPORTS_SEED.map((x) => Object.assign({}, x)),
    clock: { h: 18, m: 41 },
    gaps: 0
  };
  const client = (id) => CLIENTS.find((c) => c.id === (id || S.clientId));
  const jw = () => client("jw");
  const now = () => {
    const h = ((S.clock.h + 11) % 12) + 1;
    return `${h}:${String(S.clock.m).padStart(2, "0")} ${S.clock.h >= 12 ? "pm" : "am"}`;
  };
  const tick = () => { if (++S.clock.m > 59) { S.clock.m = 0; S.clock.h++; } };

  /* ---------- roles: applied by the engine, never by the AI ---------- */
  const isAll = (u) => u.role === "owner" || u.role === "accounts" || u.role === "hr";
  const scopeBranches = (u) => (isAll(u) || !u.branch ? BR : [u.branch]);
  const scopeLabel = (u) => (isAll(u) || !u.branch ? `${u.roleLabel} · all branches` :
    u.role === "sales" ? `${u.roleLabel} · own numbers, ${u.branch}` : `${u.roleLabel} · ${u.branch} only`);
  function branchFilter(u, col) {
    if (isAll(u) || !u.branch) return "";
    return `\n  AND ${col} = '${BCODE[u.branch]}'   -- added by engine: ${u.roleLabel}, ${u.branch}`;
  }
  function personFilter(u, col) {
    return u.role === "sales" ? `\n  AND ${col} = '${u.code}'   -- added by engine: own numbers only` : "";
  }

  /* ---------- the client's word dictionary ---------- */
  function mapWords(text) {
    const hits = [];
    let waiting = null;
    let t = norm(text);
    jw().dictionary.forEach((d) => {
      [d.term].concat(d.alt || []).some((w) => {
        const re = isArabic(w) ? new RegExp(reEsc(w)) : new RegExp(`\\s${reEsc(w.toLowerCase())}(?=\\s)`);
        if (!re.test(t)) return false;
        if (d.status === "waiting") { waiting = waiting || d; return true; }
        hits.push({ word: w, means: d.means, code: d.code });
        t += ` ${d.means.toLowerCase()} ${d.code.toLowerCase()} `;
        return true;
      });
    });
    return { t, hits, waiting };
  }

  /* ---------- routing: which question is this? ---------- */
  // Every group must match; a group matches if any of its words appears.
  const RULES = [
    ["schedule",          [["every night", "every day", "every evening", "daily at", "schedule", "كل ليلة", "كل يوم"], ["report", "تقرير"]]],
    ["profit",            [["profit", "margin", "ربح", "أرباح", "الربح", "هامش"]]],
    ["exchange_gold",     [["exchange gold", "exch_wt"]]],
    ["compare_yesterday", [["yesterday", "أمس", "امس"]]],
    ["by_salesperson",    [["by salesperson", "by staff", "each salesperson", "per salesperson", "حسب الموظف", "حسب البائع"]]],
    ["chain_making",      [["making", "mk_amt", "أجور الصياغة", "مصنعية"]]],
    ["chain_grams",       [["gram", "weight", "غرام", "جرام", "وزن"], ["chain", "سلاسل", "سلسلة"], ["sold", "sale", "مباع", "مبيعات"]]],
    ["chain_sales",       [["chain", "سلاسل", "سلسلة"], ["sale", "sold", "مبيعات"]]],
    ["chain_stock",       [["stock", "inventory", "مخزون"], ["chain", "22k", "916", "سلاسل", "سلسلة"]]],
    ["gold_today",        [["gold", "ذهب"], ["sold", "sale", "مباع", "مبيعات"]]],
    ["instagram",         [["instagram", "insta", "انستغرام", "إنستغرام", "انستقرام"]]],
    ["receivables_90",    [["owe", "owing", "overdue", "outstanding", "receivable", "مستحق", "متأخر"], ["90"]]],
    ["receivables",       [["owe", "owing", "overdue", "outstanding", "receivable", "pending payment", "مستحق", "متأخر", "ديون"]]],
    ["top_sales",         [["top", "best", "highest", "most", "أفضل", "أعلى", "أكثر"], ["salesperson", "sales person", "salesman", "staff", "seller", "sold", "بائع", "موظف", "باع"]]],
    ["month_sales",       [["sales", "sale", "مبيعات"], ["month", "شهر"]]],
    ["sales_branch",      [["sales", "sale", "مبيعات"], ["branch", "today", "فرع", "الفرع", "اليوم"]]]
  ];
  function route(t) {
    const has = (w) => (isArabic(w) ? t.includes(w) : new RegExp(`\\s${reEsc(w).replace(/\s+/g, "\\s+")}`).test(t));
    for (const [id, groups] of RULES) if (groups.every((g) => g.some(has))) return id;
    return null;
  }

  /* ---------- small builders ---------- */
  const tr = (ctx, en, ar) => (ctx.lang === "ar" ? ar : en);
  const rowsOf = (obj, branches) => branches.map((b) => ({ branch: b, v: obj[b] }));
  function bars(rows, label, value, fmt, tone) {
    return { kind: "bars", rows: rows.map((r) => ({ label: label(r), value: value(r), text: fmt(value(r)), hi: !!r.hi })), tone: tone || "navy" };
  }
  function blocked(ctx, en, ar, why) {
    S.activity.blocked++;
    return { type: "blocked", text: tr(ctx, en, ar), why };
  }

  /* ---------- answers ---------- */
  const A = {};

  A.sales_branch = (ctx) => {
    const u = ctx.user;
    if (u.role === "sales") {
      const me = DATA.salesTodayByPerson.find((p) => p.code === u.code);
      return {
        title: tr(ctx, "Your sales today", "مبيعاتك اليوم"),
        value: aed(me.amount),
        delta: { dir: "neutral", text: tr(ctx, `${u.branch} branch · up to ${DATA.asOf}`, `فرع ${u.branch} · حتى ${DATA.asOf}`) },
        explain: tr(ctx, `This counts bills where you are the salesperson. Branch and company totals are shown to managers and the owner.`,
          `يشمل الفواتير التي أنت البائع فيها. إجماليات الفرع والشركة تظهر للمدراء والمالك فقط.`),
        source: "ERP", rows: 1,
        sql: `SELECT SUM(i.net_amount) AS net_sales\nFROM v_sales_invoices i\nWHERE i.invoice_date = CURRENT_DATE\n  AND i.status = 'POSTED'${personFilter(u, "i.salesperson_code")}\nLIMIT 5000;`,
        steps: ["Took posted sales invoices dated today from the ERP copy.", "Kept only bills where you are the salesperson (added by the engine for your role).", "Added up the net amount before VAT."],
        table: { cols: ["Salesperson", "Branch", "Net sales today (AED)"], rows: [[u.name, u.branch, num(me.amount)]] },
        file: "my-sales-today",
        follow: [{ en: "My rank this month", ar: "ترتيبي هذا الشهر", q: "Who is the top salesperson this month?" }]
      };
    }
    const br = scopeBranches(u);
    const rows = rowsOf(DATA.salesToday, br).sort((a, b) => b.v - a.v);
    const total = sum(rows, (r) => r.v);
    const last = sum(br, (b) => DATA.salesLastTuesday[b]);
    const p = pct(total, last);
    const bills = sum(br, (b) => DATA.billsToday[b]);
    rows[0].hi = true;
    const one = br.length === 1;
    return {
      title: one ? tr(ctx, `Today's sales, ${br[0]}`, `مبيعات اليوم، ${br[0]}`) : tr(ctx, "Today's sales, all branches", "مبيعات اليوم، كل الفروع"),
      value: aed(total),
      delta: { dir: p >= 0 ? "up" : "down", text: tr(ctx, `${p >= 0 ? "Up" : "Down"} ${Math.abs(p)}% on last Tuesday`, `${p >= 0 ? "ارتفاع" : "انخفاض"} ${Math.abs(p)}٪ عن الثلاثاء الماضي`) },
      explain: one ? tr(ctx, `${bills} bills so far today in ${br[0]}, against ${aed(last)} by this time last Tuesday.`, `${bills} فاتورة حتى الآن اليوم في ${br[0]}، مقابل ${aed(last)} في نفس الوقت الثلاثاء الماضي.`)
        : tr(ctx, `${rows[0].branch} is the top branch with ${aed(rows[0].v)}. ${bills} bills across ${br.length} branches so far today.`, `فرع ${rows[0].branch} هو الأعلى بمبلغ ${aed(rows[0].v)}. ${bills} فاتورة في ${br.length} فروع حتى الآن اليوم.`),
      chart: one ? null : bars(rows, (r) => r.branch, (r) => r.v, kfmt),
      source: "ERP", rows: rows.length,
      sql: `SELECT b.branch_name, SUM(i.net_amount) AS net_sales, COUNT(*) AS bills\nFROM v_sales_invoices i\nJOIN v_branches b ON b.code = i.branch_code\nWHERE i.invoice_date = CURRENT_DATE\n  AND i.status = 'POSTED'${branchFilter(u, "i.branch_code")}\nGROUP BY b.branch_name\nORDER BY net_sales DESC\nLIMIT 5000;`,
      steps: ["Took sales invoices dated today with status Posted from the ERP copy; returns and cancelled bills removed.",
        "Added up the net amount (before VAT) for each branch.",
        `Total = ${rows.map((r) => kfmt(r.v)).join(" + ")} = ${aed(total)}.`,
        `Compared with last Tuesday up to the same time (${DATA.asOf}): ${aed(last)} → ${p >= 0 ? "+" : ""}${p}%.`],
      table: { cols: ["Branch", "Bills", "Net sales (AED)"], rows: rows.map((r) => [r.branch, DATA.billsToday[r.branch], num(r.v)]), total: ["Total", bills, num(total)] },
      file: "todays-sales-by-branch",
      follow: [{ en: "Compare with yesterday", ar: "قارن مع أمس", q: "Compare with yesterday" }, { en: "By salesperson", ar: "حسب الموظف", q: "Today's sales by salesperson" }]
    };
  };

  A.compare_yesterday = (ctx) => {
    const u = ctx.user;
    if (u.role === "sales") return blocked(ctx, "Comparisons by branch are shown to managers and the owner. I can show your own sales today.", "المقارنات حسب الفرع متاحة للمدراء والمالك. يمكنني عرض مبيعاتك اليوم.", "Role: salesperson");
    const br = scopeBranches(u);
    const t = sum(br, (b) => DATA.salesToday[b]), y = sum(br, (b) => DATA.salesYesterday[b]);
    const p = pct(t, y);
    const rows = br.map((b) => ({ branch: b, v: DATA.salesToday[b], y: DATA.salesYesterday[b] }));
    return {
      title: tr(ctx, "Today so far vs all of yesterday", "اليوم حتى الآن مقابل أمس كاملاً"),
      value: aed(t),
      delta: { dir: p >= 0 ? "up" : "down", text: tr(ctx, `${p >= 0 ? "Already" : "Still"} ${Math.abs(p)}% ${p >= 0 ? "above" : "below"} yesterday's full day (${aed(y)})`, `${Math.abs(p)}٪ ${p >= 0 ? "أعلى" : "أقل"} من يوم أمس كاملاً (${aed(y)})`) },
      explain: tr(ctx, "Today is counted up to 6:40 pm and yesterday is the full day, so the gap may grow by closing time.", "اليوم محسوب حتى 6:40 مساءً وأمس يوم كامل، لذا قد يزيد الفرق عند الإغلاق."),
      chart: bars(rows, (r) => r.branch, (r) => r.v - r.y, (v) => (v >= 0 ? "+" : "") + kfmt(v), "teal"),
      chartNote: "Change from yesterday, AED",
      source: "ERP", rows: rows.length * 2,
      sql: `SELECT b.branch_name,\n  SUM(CASE WHEN i.invoice_date = CURRENT_DATE THEN i.net_amount END) AS today,\n  SUM(CASE WHEN i.invoice_date = CURRENT_DATE - 1 THEN i.net_amount END) AS yesterday\nFROM v_sales_invoices i\nJOIN v_branches b ON b.code = i.branch_code\nWHERE i.invoice_date >= CURRENT_DATE - 1\n  AND i.status = 'POSTED'${branchFilter(u, "i.branch_code")}\nGROUP BY b.branch_name\nLIMIT 5000;`,
      steps: ["Took posted invoices for today and yesterday from the ERP copy.", "Added up net sales per branch for each day.", `Today ${aed(t)} vs yesterday ${aed(y)} = ${p >= 0 ? "+" : ""}${p}%.`],
      table: { cols: ["Branch", "Today so far (AED)", "Yesterday (AED)", "Change (AED)"], rows: rows.map((r) => [r.branch, num(r.v), num(r.y), num(r.v - r.y)]), total: ["Total", num(t), num(y), num(t - y)] },
      file: "today-vs-yesterday"
    };
  };

  A.by_salesperson = (ctx) => {
    const u = ctx.user;
    if (u.role === "sales") return A.sales_branch(ctx);
    const br = scopeBranches(u);
    const rows = DATA.salesTodayByPerson.filter((p) => br.includes(p.branch)).sort((a, b) => b.amount - a.amount);
    const total = sum(rows, (r) => r.amount);
    const named = rows.filter((r) => r.code !== "-");
    named[0].hi = true;
    return {
      title: tr(ctx, "Today's sales by salesperson", "مبيعات اليوم حسب الموظف"),
      value: named[0].name,
      delta: { dir: "up", text: tr(ctx, `Top today with ${aed(named[0].amount)}`, `الأعلى اليوم بمبلغ ${aed(named[0].amount)}`) },
      explain: tr(ctx, `Staff shown add up to ${aed(total)}, the same as today's branch total. Staff not linked to a salesperson code are grouped as "Other".`,
        `مجموع الموظفين ${aed(total)} وهو نفس إجمالي الفروع اليوم.`),
      chart: bars(rows, (r) => r.name, (r) => r.amount, kfmt),
      source: "ERP + HRMS", rows: rows.length,
      sql: `SELECT COALESCE(p.display_name, 'Other ' || b.branch_name || ' staff') AS salesperson,\n  SUM(i.net_amount) AS net_sales\nFROM v_sales_invoices i\nJOIN v_branches b ON b.code = i.branch_code\nLEFT JOIN v_people p ON p.erp_salesperson_code = i.salesperson_code\nWHERE i.invoice_date = CURRENT_DATE\n  AND i.status = 'POSTED'${branchFilter(u, "i.branch_code")}\nGROUP BY 1\nORDER BY net_sales DESC\nLIMIT 5000;`,
      steps: ["Took today's posted invoices from the ERP copy.", "Matched each salesperson code to a person using the people-matching table set up at onboarding.", "Added up net sales per person, highest first."],
      table: { cols: ["Salesperson", "Branch", "Net sales today (AED)"], rows: rows.map((r) => [r.name, r.branch, num(r.amount)]), total: ["Total", "", num(total)] },
      file: "todays-sales-by-salesperson"
    };
  };

  A.month_sales = (ctx) => {
    const u = ctx.user;
    if (u.role === "sales") return blocked(ctx, "Monthly branch sales are shown to managers and the owner. I can show your own sales today.", "مبيعات الفروع الشهرية متاحة للمدراء والمالك.", "Role: salesperson");
    const br = scopeBranches(u);
    const rows = rowsOf(DATA.salesMonthByBranch, br).sort((a, b) => b.v - a.v);
    const total = sum(rows, (r) => r.v);
    rows[0].hi = true;
    return {
      title: tr(ctx, "Sales this month, 1 to 15 December", "مبيعات هذا الشهر، 1 إلى 15 ديسمبر"),
      value: aed(total),
      delta: { dir: "neutral", text: tr(ctx, `About ${aed(total / 15)} a day`, `حوالي ${aed(total / 15)} يومياً`) },
      explain: tr(ctx, "Month to date, including today up to 6:40 pm.", "من بداية الشهر حتى اليوم، بما في ذلك اليوم حتى 6:40 مساءً."),
      chart: br.length === 1 ? { kind: "line", values: DATA.daily, labels: ["1 Dec", "15 Dec"] } : bars(rows, (r) => r.branch, (r) => r.v, kfmt),
      source: "ERP", rows: rows.length,
      sql: `SELECT b.branch_name, SUM(i.net_amount) AS net_sales\nFROM v_sales_invoices i\nJOIN v_branches b ON b.code = i.branch_code\nWHERE i.invoice_date >= DATE_TRUNC('month', CURRENT_DATE)\n  AND i.status = 'POSTED'${branchFilter(u, "i.branch_code")}\nGROUP BY b.branch_name\nORDER BY net_sales DESC\nLIMIT 5000;`,
      steps: ["Took posted invoices from 1 December to now.", "Added up net sales before VAT per branch."],
      table: { cols: ["Branch", "Net sales MTD (AED)"], rows: rows.map((r) => [r.branch, num(r.v)]), total: ["Total", num(total)] },
      file: "sales-this-month"
    };
  };

  A.gold_today = (ctx) => {
    if (ctx.user.role === "sales") return blocked(ctx, "Company gold totals are shown to managers and the owner.", "إجماليات الذهب للشركة متاحة للمدراء والمالك.", "Role: salesperson");
    const g = DATA.goldToday;
    return {
      title: tr(ctx, "Gold sold today", "الذهب المباع اليوم"), value: gfmt(g.total),
      delta: { dir: "neutral", text: tr(ctx, `22K: ${gfmt(g.k22)} · net weight`, `عيار 22: ${gfmt(g.k22)} · الوزن الصافي`) },
      explain: tr(ctx, `22K is ${Math.round((g.k22 / g.total) * 100)}% of the gold weight sold today, all branches.`, `عيار 22 يمثل ${Math.round((g.k22 / g.total) * 100)}٪ من وزن الذهب المباع اليوم.`),
      chart: bars([{ k: "22K", v: g.k22 }, { k: "Other karats", v: g.total - g.k22 }], (r) => r.k, (r) => r.v, gfmt, "gold"),
      source: "ERP", rows: 2,
      sql: `SELECT CASE WHEN s.purity_code = '916' THEN '22K' ELSE 'Other' END AS karat,\n  SUM(l.net_wt) AS grams\nFROM v_sales_lines l\nJOIN v_stock_items s ON s.item_code = l.item_code\nWHERE l.invoice_date = CURRENT_DATE AND s.metal = 'GOLD'\nGROUP BY 1\nLIMIT 5000;`,
      steps: ["Took today's sales lines for gold items.", "Used net weight, not gross weight.", "Split 22K (purity code 916) from the other karats."],
      table: { cols: ["Karat", "Net grams sold"], rows: [["22K", g.k22.toFixed(1)], ["Other karats", (g.total - g.k22).toFixed(1)]], total: ["Total", g.total.toFixed(1)] },
      file: "gold-sold-today"
    };
  };

  A.exchange_gold = (ctx) => {
    const br = scopeBranches(ctx.user);
    const rows = rowsOf(DATA.exchangeToday, br).sort((a, b) => b.v - a.v);
    const total = sum(rows, (r) => r.v);
    return {
      title: tr(ctx, "Exchange (old) gold received today", "الذهب القديم المستلم اليوم"), value: gfmt(total),
      delta: { dir: "neutral", text: tr(ctx, `${br.length === 1 ? br[0] : "All branches"} · column EXCH_WT`, `${br.length === 1 ? br[0] : "كل الفروع"} · عمود EXCH_WT`) },
      explain: tr(ctx, "Old gold taken in from customers against new purchases, by net weight.", "الذهب القديم المستلم من العملاء مقابل مشتريات جديدة، بالوزن الصافي."),
      chart: br.length === 1 ? null : bars(rows, (r) => r.branch, (r) => r.v, gfmt, "gold"),
      source: "ERP", rows: rows.length,
      sql: `SELECT b.branch_name, SUM(x.exch_wt) AS grams\nFROM v_exchange_receipts x\nJOIN v_branches b ON b.code = x.branch_code\nWHERE x.receipt_date = CURRENT_DATE${branchFilter(ctx.user, "x.branch_code")}\nGROUP BY b.branch_name\nLIMIT 5000;`,
      steps: ["\"Old gold\" read as exchange gold received (column EXCH_WT), as confirmed in the word dictionary.", "Took today's exchange receipts and added up net weight by branch."],
      table: { cols: ["Branch", "Exchange gold (g)"], rows: rows.map((r) => [r.branch, r.v.toFixed(1)]), total: ["Total", total.toFixed(1)] },
      file: "exchange-gold-today"
    };
  };

  A.chain_stock = (ctx) => {
    const rows = DATA.chainStock22k.map((r) => Object.assign({}, r));
    const pcs = sum(rows, (r) => r.pcs), grams = sum(rows, (r) => r.grams);
    const wh = rows.find((r) => r.code === "WH01");
    const onlyWh = ctx.onlyWarehouse;
    (onlyWh ? [wh] : rows.filter((r) => r.code !== "WH01").slice(0, 1)).forEach((r) => { r.hi = true; });
    return {
      title: onlyWh ? tr(ctx, "22K chain stock in the warehouse (WH01)", "مخزون سلاسل 22 قيراط في المستودع") : tr(ctx, "22K chain stock by location", "مخزون سلاسل 22 قيراط حسب الموقع"),
      value: onlyWh ? gfmt(wh.grams) : gfmt(grams),
      delta: { dir: "neutral", text: onlyWh ? tr(ctx, `${wh.pcs} pieces · ${Math.round((wh.grams / grams) * 100)}% of all 22K chain stock`, `${wh.pcs} قطعة · ${Math.round((wh.grams / grams) * 100)}٪ من الإجمالي`) : tr(ctx, `${pcs} pieces in 5 locations`, `${pcs} قطعة في 5 مواقع`) },
      explain: tr(ctx, `The warehouse holds ${gfmt(wh.grams)} (${wh.pcs} pcs). Deira has the most on display.`, `المستودع فيه ${gfmt(wh.grams)} (${wh.pcs} قطعة). ديرة لديها أكبر كمية معروضة.`),
      chart: bars(rows, (r) => r.location.replace(" showroom", "").replace("Al Quoz ", ""), (r) => r.grams, gfmt, "gold"),
      source: "ERP", rows: rows.length,
      sql: `SELECT l.location_name, COUNT(*) AS pieces, SUM(s.net_wt) AS grams\nFROM v_stock_items s\nJOIN v_locations l ON l.code = s.location_code\nWHERE s.category = 'CHN'\n  AND s.purity_code = '916'\n  AND s.status = 'IN_STOCK'${onlyWh ? "\n  AND s.location_code = 'WH01'" : ""}\nGROUP BY l.location_name\nLIMIT 5000;`,
      steps: ["Took items in stock from the ERP copy.", "Kept category Chain (CHN) and purity code 916 (22K).", "Used net weight (gold only), not gross weight.", `Total = ${gfmt(grams)} across ${pcs} pieces.`],
      table: { cols: ["Location", "Code", "Pieces", "Net grams"], rows: rows.map((r) => [r.location, r.code, r.pcs, r.grams.toFixed(1)]), total: ["Total", "", pcs, grams.toFixed(1)] },
      file: "22k-chain-stock-by-location",
      follow: onlyWh ? [] : [{ en: "Only the godown", ar: "المستودع فقط", q: "22K chain stock in the godown" }]
    };
  };

  A.top_sales = (ctx) => {
    const u = ctx.user;
    const rows = DATA.salespeople.slice().sort((a, b) => b.sales - a.sales);
    if (u.role === "sales") {
      const i = rows.findIndex((r) => r.code === u.code);
      const me = rows[i];
      return {
        title: tr(ctx, "Your sales this month", "مبيعاتك هذا الشهر"), value: aed(me.sales),
        delta: { dir: "up", text: tr(ctx, `You are #${i + 1} of ${rows.length} · ${me.bills} bills · ${me.leave} leave days`, `ترتيبك ${i + 1} من ${rows.length} · ${me.bills} فاتورة · ${me.leave} أيام إجازة`) },
        explain: tr(ctx, "Other people's sales are not shown for your role; you see your rank only.", "لا تظهر مبيعات الآخرين لدورك؛ ترى ترتيبك فقط."),
        source: "ERP + HRMS", rows: rows.length,
        sql: `SELECT salesperson_code, net_sales, bills, leave_days,\n  RANK() OVER (ORDER BY net_sales DESC) AS rank\nFROM v_salesperson_month m\nJOIN v_people p ON p.erp_salesperson_code = m.salesperson_code\nWHERE m.month = DATE_TRUNC('month', CURRENT_DATE)\n-- engine returns only the row where salesperson_code = '${u.code}'\nLIMIT 5000;`,
        steps: ["Ranked everyone by net sales this month.", "Returned only your own row and rank (role rule)."],
        table: { cols: ["Salesperson", "Rank", "Net sales (AED)", "Bills", "Leave days"], rows: [[me.name, i + 1, num(me.sales), me.bills, me.leave]] },
        file: "my-sales-this-month"
      };
    }
    const br = scopeBranches(u);
    const shown = rows.filter((r) => br.includes(r.branch));
    const t = shown[0];
    t.hi = true;
    return {
      title: tr(ctx, "Top salesperson this month", "أفضل موظف مبيعات هذا الشهر"), value: t.name,
      delta: { dir: "up", text: tr(ctx, `${aed(t.sales)} · ${t.bills} bills · ${t.leave} leave day${t.leave === 1 ? "" : "s"}`, `${aed(t.sales)} · ${t.bills} فاتورة · ${t.leave} يوم إجازة`) },
      explain: shown.length > 1 ? tr(ctx, `${t.name} (${t.branch}) leads ${shown[1].name} by ${aed(t.sales - shown[1].sales)}, with ${t.leave} day of leave this month.`, `${t.name} (${t.branch}) يتقدم على ${shown[1].name} بفارق ${aed(t.sales - shown[1].sales)}.`)
        : tr(ctx, `Only staff in ${br[0]} are shown for your role.`, `يظهر فقط موظفو ${br[0]} لدورك.`),
      chart: bars(shown, (r) => `${r.name} · ${r.leave}d leave`, (r) => r.sales, kfmt),
      source: "ERP + HRMS", rows: shown.length,
      sql: `SELECT p.display_name, m.branch_name, m.net_sales, m.bills, h.leave_days\nFROM v_salesperson_month m\nJOIN v_people p ON p.erp_salesperson_code = m.salesperson_code\nLEFT JOIN v_hrms_leave_month h ON h.employee_id = p.hrms_employee_id\nWHERE m.month = DATE_TRUNC('month', CURRENT_DATE)${branchFilter(u, "m.branch_code")}\nORDER BY m.net_sales DESC\nLIMIT 5000;`,
      steps: ["Sales: posted invoices from 1 December to today, by salesperson (ERP).", "Leave: approved leave days this month (HRMS, synced 6:00 am).", "Matched the ERP salesperson code to the HRMS employee using the people-matching table.", "Sorted by net sales, highest first."],
      table: { cols: ["Salesperson", "Branch", "Net sales (AED)", "Bills", "Leave days"], rows: shown.map((r) => [r.name, r.branch, num(r.sales), r.bills, r.leave]) },
      file: "top-salespeople-this-month"
    };
  };

  A.instagram = (ctx) => {
    const f = DATA.instagram.funnel, leads = f[0].count, billed = f[f.length - 1].count;
    const conv = ((billed / leads) * 100).toFixed(1);
    return {
      title: tr(ctx, `Instagram campaign: "${DATA.instagram.campaign}", 7 to 13 Dec`, `حملة انستغرام: 7 إلى 13 ديسمبر`),
      value: tr(ctx, `${billed} of ${leads} leads billed`, `${billed} من ${leads} اشتروا`),
      delta: { dir: "up", text: tr(ctx, `${conv}% became bills · ${aed(DATA.instagram.billedValue)}`, `${conv}٪ تحولوا إلى فواتير · ${aed(DATA.instagram.billedValue)}`) },
      explain: tr(ctx, `About ${aed(DATA.instagram.billedValue / billed)} per bill. The biggest drop is between contacted (${f[1].count}) and visiting the store (${f[2].count}).`,
        `حوالي ${aed(DATA.instagram.billedValue / billed)} للفاتورة. أكبر انخفاض بين التواصل (${f[1].count}) وزيارة المتجر (${f[2].count}).`),
      chart: bars(f, (r) => r.stage, (r) => r.count, (v) => String(v), "teal"),
      source: "CRM + ERP", rows: f.length,
      sql: `SELECT 'Leads' AS stage, COUNT(*) FROM v_crm_leads\n  WHERE campaign = 'Wedding season chains' AND source = 'Instagram'\nUNION ALL ...\nSELECT 'Billed', COUNT(DISTINCT l.lead_id)\nFROM v_crm_leads l\nJOIN v_sales_invoices i ON i.customer_phone = l.phone\n  AND i.invoice_date >= l.created_date\nWHERE l.campaign = 'Wedding season chains'\nLIMIT 5000;`,
      steps: ["Leads: CRM records from the Instagram campaign, 7 to 13 December (synced 6:35 pm).", "Billed: a lead counts if its phone number matches a posted ERP bill after the lead date.", `Conversion = ${billed} ÷ ${leads} = ${conv}%.`, "Bill value = those bills added up, before VAT."],
      table: { cols: ["Stage", "Count"], rows: f.map((r) => [r.stage, r.count]), total: ["Billed value (AED)", num(DATA.instagram.billedValue)] },
      file: "instagram-campaign-funnel"
    };
  };

  function receivables(ctx, minDays) {
    const u = ctx.user;
    if (u.role === "sales" || u.role === "hr") return blocked(ctx, "Money owed by customers is shown to the owner, accounts and branch managers. Your role can't see it.", "الذمم المدينة متاحة للمالك والحسابات ومدراء الفروع فقط.", `Role: ${u.roleLabel}`);
    const br = scopeBranches(u);
    const rows = DATA.receivables.filter((r) => r.days > minDays && br.includes(r.branch)).sort((a, b) => b.amount - a.amount);
    const total = sum(rows, (r) => r.amount);
    const over90 = rows.filter((r) => r.days > 90);
    return {
      title: tr(ctx, `Customers owing over ${minDays} days${br.length === 1 ? ", " + br[0] : ""}`, `عملاء متأخرون أكثر من ${minDays} يوماً`),
      value: aed(total),
      delta: { dir: "down", text: minDays < 90 ? tr(ctx, `${rows.length} customers · ${over90.length} over 90 days`, `${rows.length} عملاء · ${over90.length} أكثر من 90 يوماً`) : tr(ctx, `${rows.length} customers`, `${rows.length} عملاء`) },
      explain: tr(ctx, `The largest is ${rows[0].customer} at ${aed(rows[0].amount)} (${rows[0].days} days). The full list is in the download.`,
        `الأكبر ${rows[0].customer} بمبلغ ${aed(rows[0].amount)} (${rows[0].days} يوماً). القائمة الكاملة في ملف التنزيل.`),
      chart: { kind: "table", cols: ["Customer", "Days", "AED"], rows: rows.slice(0, 5).map((r) => [r.customer, r.days, num(r.amount)]), more: rows.length - 5 },
      source: "Tally", rows: rows.length,
      sql: `SELECT c.customer_name, b.branch_name, o.invoice_no,\n  CURRENT_DATE - o.invoice_date AS days_overdue, o.balance\nFROM v_tally_outstanding o\nJOIN v_customers c ON c.id = o.customer_id\nJOIN v_branches b ON b.code = o.branch_code\nWHERE CURRENT_DATE - o.invoice_date > ${minDays}\n  AND o.balance > 0${branchFilter(u, "o.branch_code")}\nORDER BY o.balance DESC\nLIMIT 5000;`,
      steps: ["Took open sales invoices from the Tally copy (synced 6:40 pm).", "Days overdue = today minus invoice date.", `Kept invoices more than ${minDays} days old with an unpaid balance.`, "Customer phone numbers are not copied; they are not needed for this question."],
      table: { cols: ["Customer", "Branch", "Invoice", "Days overdue", "Amount owed (AED)"], rows: rows.map((r) => [r.customer, r.branch, r.invoice, r.days, num(r.amount)]), total: ["Total", "", "", "", num(total)] },
      file: `customers-owing-over-${minDays}-days`,
      follow: minDays < 90 ? [{ en: "Only over 90 days", ar: "أكثر من 90 يوماً فقط", q: "Customers owing more than 90 days" }] : []
    };
  }
  A.receivables = (ctx) => receivables(ctx, 60);
  A.receivables_90 = (ctx) => receivables(ctx, 90);

  function chainBranchAnswer(ctx, obj, o) {
    const br = scopeBranches(ctx.user);
    const rows = rowsOf(obj, br).sort((a, b) => b.v - a.v);
    const total = sum(rows, (r) => r.v);
    rows[0].hi = true;
    return Object.assign({
      value: aed(total), rows: rows.length, source: "ERP",
      chart: br.length === 1 ? null : bars(rows, (r) => r.branch, (r) => r.v, kfmt, "gold"),
      table: { cols: ["Branch", o.col], rows: rows.map((r) => [r.branch, num(r.v)]), total: ["Total", num(total)] }
    }, o.make(total, br));
  }
  A.chain_sales = (ctx) => chainBranchAnswer(ctx, DATA.chainsMonth.salesByBranch, {
    col: "Chain sales (AED)",
    make: (total, br) => ({
      title: tr(ctx, `Gold chains, 1 to 15 December${br.length === 1 ? ", " + br[0] : ""}`, "السلاسل الذهبية، 1 إلى 15 ديسمبر"),
      delta: { dir: "neutral", text: br.length === 4 ? tr(ctx, `${gfmt(sum(DATA.chainsMonth.gramsByKarat, (k) => k.grams))} sold, ${DATA.chainsMonth.pieces} pieces`, `${gfmt(sum(DATA.chainsMonth.gramsByKarat, (k) => k.grams))} مباعة، ${DATA.chainsMonth.pieces} قطعة`) : tr(ctx, "Your branch only", "فرعك فقط") },
      explain: tr(ctx, "This is sales (gold value plus making charges, before VAT), not profit: purchase costs are not connected.", "هذه مبيعات (قيمة الذهب مع أجور الصياغة، قبل الضريبة) وليست ربحاً: تكلفة الشراء غير متصلة."),
      sql: `SELECT b.branch_name, SUM(l.net_amount) AS chain_sales\nFROM v_sales_lines l\nJOIN v_stock_items s ON s.item_code = l.item_code\nJOIN v_branches b ON b.code = l.branch_code\nWHERE s.category = 'CHN' AND s.metal = 'GOLD'\n  AND l.invoice_date >= DATE_TRUNC('month', CURRENT_DATE)${branchFilter(ctx.user, "l.branch_code")}\nGROUP BY b.branch_name\nLIMIT 5000;`,
      steps: ["Took sales lines from 1 December to now.", "Kept gold items in category Chain.", "Added up the net line amount (gold value + making charges, before VAT) by branch.", "Purchase cost is not connected, so this cannot show profit."],
      file: "gold-chain-sales-this-month"
    })
  });
  A.chain_making = (ctx) => chainBranchAnswer(ctx, DATA.chainsMonth.makingByBranch, {
    col: "Making charges (AED)",
    make: (total, br) => ({
      title: tr(ctx, "Making charges earned on chains, this month", "أجور الصياغة على السلاسل هذا الشهر"),
      delta: { dir: "neutral", text: br.length === 4 ? tr(ctx, `About ${aed(total / DATA.chainsMonth.pieces)} per piece`, `حوالي ${aed(total / DATA.chainsMonth.pieces)} للقطعة`) : tr(ctx, "Your branch only", "فرعك فقط") },
      explain: tr(ctx, "Income from making charges billed on gold chains. It is part of sales, not profit.", "دخل من أجور الصياغة على السلاسل الذهبية. جزء من المبيعات وليس ربحاً."),
      sql: `SELECT b.branch_name, SUM(l.mk_amt) AS making_charges\nFROM v_sales_lines l\nJOIN v_stock_items s ON s.item_code = l.item_code\nJOIN v_branches b ON b.code = l.branch_code\nWHERE s.category = 'CHN'\n  AND l.invoice_date >= DATE_TRUNC('month', CURRENT_DATE)${branchFilter(ctx.user, "l.branch_code")}\nGROUP BY b.branch_name\nLIMIT 5000;`,
      steps: ["Took chain sales lines from 1 December to now.", "Added up the making charge column (MK_AMT) by branch, before VAT."],
      file: "making-charges-on-chains"
    })
  });
  A.chain_grams = (ctx) => {
    const rows = DATA.chainsMonth.gramsByKarat, total = sum(rows, (r) => r.grams);
    return {
      title: tr(ctx, "Grams of gold chains sold, 1 to 15 December", "غرامات السلاسل الذهبية المباعة هذا الشهر"), value: gfmt(total),
      delta: { dir: "neutral", text: tr(ctx, `${DATA.chainsMonth.pieces} pieces · net weight · all branches`, `${DATA.chainsMonth.pieces} قطعة · الوزن الصافي`) },
      explain: tr(ctx, `22K is ${Math.round((rows[0].grams / total) * 100)}% of the chain weight sold.`, `عيار 22 يمثل ${Math.round((rows[0].grams / total) * 100)}٪ من الوزن المباع.`),
      chart: bars(rows, (r) => r.karat, (r) => r.grams, gfmt, "gold"),
      source: "ERP", rows: rows.length,
      sql: `SELECT s.purity_code, SUM(l.net_wt) AS grams\nFROM v_sales_lines l\nJOIN v_stock_items s ON s.item_code = l.item_code\nWHERE s.category = 'CHN' AND s.metal = 'GOLD'\n  AND l.invoice_date >= DATE_TRUNC('month', CURRENT_DATE)\nGROUP BY s.purity_code\nLIMIT 5000;`,
      steps: ["Took chain sales lines from 1 December to now.", "Added up net weight (not gross) by purity: 916 = 22K, 875 = 21K, 750 = 18K."],
      table: { cols: ["Karat", "Net grams sold"], rows: rows.map((r) => [r.karat, r.grams.toFixed(1)]), total: ["Total", total.toFixed(1)] },
      file: "gold-chain-grams-this-month"
    };
  };

  /* ---------- the closing report ---------- */
  A.closing_report = (ctx) => {
    const u = Object.assign({}, ctx.user);
    const s = A.sales_branch(ctx);
    const top = DATA.salesTodayByPerson.filter((p) => p.code !== "-").slice(0, 3);
    return Object.assign({}, s, {
      title: tr(ctx, "Closing report — preview", "تقرير الإغلاق — معاينة"),
      explain: tr(ctx, `Sales by branch, gold sold (${gfmt(DATA.goldToday.total)}), and today's top 3 staff (${top.map((t) => t.name).join(", ")}). Tonight's report will use the 9 pm data.`,
        `المبيعات حسب الفرع، الذهب المباع (${gfmt(DATA.goldToday.total)})، وأفضل 3 موظفين اليوم.`),
      file: "closing-report-preview", follow: [], previewOf: u.name
    });
  };

  /* ---------- clarification options when the data can't answer ---------- */
  const OPTIONS = {
    chain_sales:  { en: "Sales of gold chains this month", ar: "مبيعات السلاسل الذهبية هذا الشهر" },
    chain_grams:  { en: "Grams of gold chains sold",       ar: "غرامات السلاسل الذهبية المباعة" },
    chain_making: { en: "Making charges earned on chains", ar: "أجور الصياغة على السلاسل" },
    month_sales:  { en: "Sales this month by branch",      ar: "مبيعات هذا الشهر حسب الفرع" },
    sales_branch: { en: "Today's sales by branch",         ar: "مبيعات اليوم حسب الفرع" },
    gold_today:   { en: "Gold sold today (grams)",         ar: "الذهب المباع اليوم (غرام)" }
  };

  /* ---------- saved questions (no AI call) ---------- */
  const savedFor = (intent) => jw().saved.find((s) => s.intent === intent);

  /* ---------- main entry ---------- */
  function ask(text, opts) {
    const user = opts.user;
    const lang = opts.lang === "auto" || !opts.lang ? (isArabic(text) ? "ar" : "en") : opts.lang;
    const ctx = { user, lang, text };
    tick();
    const channel = `${opts.web ? "Web" : "WhatsApp"}${opts.voice ? " voice" : ""} · ${isArabic(text) ? "AR" : "EN"}`;
    const log = (from, rows) => S.audit.unshift({ time: now(), user: user.name, q: text, channel, from, rows: rows || 0, fresh: true });

    if (!user.active) { log("Blocked: no access", 0); return { type: "blocked", text: "This number no longer has access." }; }
    if (user.today >= FAIR_USE_LIMIT && !opts.free) {
      log("Fair-use limit", 0);
      return { type: "limit", text: tr(ctx, `You've reached today's fair-use limit of ${FAIR_USE_LIMIT} questions. It resets at midnight, or your owner can add an extra question pack.`, `وصلت إلى حد الاستخدام العادل اليوم (${FAIR_USE_LIMIT} سؤالاً). يتجدد عند منتصف الليل أو يمكن للمالك إضافة باقة أسئلة.`) };
    }
    if (!opts.free) user.today++;

    const m = mapWords(text);
    if (m.waiting && !opts.skipWord) {
      log("Asked about a new word", 0);
      return { type: "word", word: m.waiting, q: text, lang,
        text: tr(ctx, `I don't know "${m.waiting.term}" yet for ${DATA.client}.`, `لا أعرف "${m.waiting.term}" بعد.`),
        ask: tr(ctx, `Did you mean ${m.waiting.means} (${m.waiting.code})?`, `هل تقصد ${m.waiting.means} (${m.waiting.code})؟`) };
    }
    const intent = route(m.t);
    const trace = { channel: opts.voice ? "Voice note → turned into text first" : (opts.web ? "Typed in the web app" : "Typed on WhatsApp"), who: scopeLabel(user), hits: m.hits };

    if (intent === "schedule") {
      const rep = { name: "Closing report", when: "Every day, 9:00 pm", channel: "WhatsApp · PDF", to: user.name, on: true, fresh: true };
      S.reports.unshift(rep);
      log("Scheduled a report", 0);
      return { type: "schedule", report: rep, lang,
        text: tr(ctx, "Done. I'll send the closing report every night at 9:00 pm on WhatsApp as a PDF.", "تم. سأرسل تقرير الإغلاق كل ليلة الساعة 9:00 مساءً على واتساب بصيغة PDF."),
        note: tr(ctx, "It includes sales by branch, gold sold and the top 3 staff, filtered to what your role can see.", "يشمل المبيعات حسب الفرع والذهب المباع وأفضل 3 موظفين، حسب صلاحيات دورك.") };
    }
    if (intent === "profit") {
      S.activity.clarified++;
      S.gaps++;
      log("Asked to clarify", 0);
      const chains = /chain|سلاسل|سلسلة/.test(m.t);
      const ids = chains ? ["chain_sales", "chain_grams", "chain_making"] : ["month_sales", "sales_branch", "gold_today"];
      return { type: "clarify", q: text, lang,
        text: tr(ctx, "I can't see purchase costs in your ERP, so I can't work out profit. I won't guess a number.", "لا أستطيع رؤية تكلفة الشراء في نظامك، لذلك لا يمكنني حساب الربح. لن أخمّن رقماً."),
        ask: tr(ctx, "Is this what you meant?", "هل تقصد أحد هذه؟"),
        options: ids.map((id) => ({ intent: id, label: OPTIONS[id][lang] })),
        gap: "Logged as a data gap: purchase costs" };
    }
    if (!intent || !A[intent]) {
      S.gaps++;
      log("Not in data", 0);
      return { type: "unknown", lang,
        text: tr(ctx, "I couldn't find this in your connected data, so I won't give a number. I can answer about sales, stock, gold, leads, staff and money owed.", "لم أجد هذا في بياناتك المتصلة، لذلك لن أعطي رقماً. يمكنني الإجابة عن المبيعات والمخزون والذهب والعملاء والموظفين والذمم."),
        options: [{ label: tr(ctx, "Today's sales by branch", "مبيعات اليوم حسب الفرع"), q: "Today's sales by branch?" }, { label: tr(ctx, "22K chain stock by location", "مخزون سلاسل 22 قيراط"), q: "22K chain stock by location" }] };
    }
    ctx.onlyWarehouse = /\swh01\s/.test(m.t) && !/\s(each|all|every|showroom|showrooms)\s/.test(norm(text));
    return answerIntent(intent, ctx, trace, log, opts);
  }

  function answerIntent(intent, ctx, trace, log, opts) {
    const a = A[intent](ctx);
    if (a.type === "blocked") { log("Blocked by role", 0); return a; }
    const saved = savedFor(intent);
    if (saved) { saved.uses++; S.activity.savedAnswers++; } else { S.activity.aiCalls++; }
    log(saved ? "Saved question" : "AI query", a.rows);
    const canDownload = !!ctx.user.downloads;
    return Object.assign({ type: "answer", intent, lang: ctx.lang, canDownload, saved: saved || null,
      trace: Object.assign({}, trace, {
        savedText: saved ? `Yes — matches saved question "${saved.q}" (used ${saved.uses} times). No AI call.` : `No saved question yet — the AI wrote one read-only query (1 call, about AED ${AI_COST_PER_CALL.toFixed(2)}).`,
        filter: /added by engine|own row/.test(a.sql) ? "Role filter added by the engine ✓" : "No role filter needed (all branches) ✓",
        ran: `Hosted data copy · data as of ${DATA.asOf} · ${a.rows} row${a.rows === 1 ? "" : "s"}`
      }) }, a, { from: opts.fromOption ? "option" : undefined });
  }

  /* An option tapped after "Is this what you meant?": the meaning is saved
     for this client, so next time it is answered with no AI call. */
  function answerOption(intent, q, user, lang) {
    const ctx = { user, lang, text: q };
    tick();
    const log = (from, rows) => S.audit.unshift({ time: now(), user: user.name, q: `${q} → ${OPTIONS[intent].en}`, channel: "Tapped option", from, rows, fresh: true });
    const res = answerIntent(intent, ctx, { channel: "Tapped option", who: scopeLabel(user), hits: [] }, log, {});
    if (res.type === "answer" && !savedFor(intent)) {
      jw().saved.unshift({ q: OPTIONS[intent].en, intent, uses: 0, source: "Learned today from a tapped option", fresh: true });
      res.learned = true;
    }
    return res;
  }

  /* Preview of a scheduled report: built from a saved template, no AI call. */
  function preview(user, lang) {
    const ctx = { user, lang, text: "closing report" };
    const a = A.closing_report(ctx);
    return Object.assign({ type: "answer", intent: "closing_report", lang, canDownload: !!user.downloads, saved: { q: "Closing report", uses: 0 },
      trace: { channel: "Scheduled report", who: scopeLabel(user), hits: [], savedText: "Report template — no AI call.",
        filter: /added by engine/.test(a.sql) ? "Role filter added by the engine ✓" : "No role filter needed (all branches) ✓",
        ran: `Hosted data copy · data as of ${DATA.asOf}` } }, a);
  }

  function confirmWord(entry, user) {
    entry.status = "confirmed";
    entry.by = `${user.name}, confirmed in chat`;
    entry.fresh = true;
  }

  function thumbs(res, up, user) {
    if (up && !savedFor(res.intent)) {
      jw().saved.unshift({ q: res.title, intent: res.intent, uses: 0, source: `Thumbs-up from ${user.name}`, fresh: true });
      return "saved";
    }
    if (!up) { S.audit.unshift({ time: now(), user: user.name, q: `👎 on "${res.title}"`, channel: "Feedback", from: "Sent to team as a map fix", rows: 0, fresh: true }); return "down"; }
    return "already";
  }

  function logDownload(user, res, format) {
    S.downloads.unshift({ time: now(), user: user.name, file: `${res.file}.${format === "PDF" ? "pdf" : "csv"}`, rows: res.table.rows.length, format, fresh: true });
  }

  return { ask, answerOption, preview, OPTIONS, confirmWord, thumbs, logDownload, state: S, client, aed, kfmt, gfmt, num, sum, isArabic, A, now };
})();
