/* =====================================================================
   Business Assistant — SAMPLE DATA ONLY
   Every name and number in this file is made up. Nothing here comes
   from, or connects to, a real business, ERP, Tally, CRM, HRMS or AI
   service. The assistant may only answer with numbers in this file.

   The numbers are kept consistent with each other on purpose:
   - today's branch sales add up to the total (AED 184,300)
   - month-to-date = the sum of the daily sales below
   - salesperson sales today add up to each branch's sales
   - gold grams and AED values give a believable price per gram
   ===================================================================== */

const DATA = {
  client: "Sample Jewellers LLC",
  today: "Tuesday 15 December",
  asOf: "6:40 pm",

  sources: {
    erp:   { name: "ERP (sales & stock)",  synced: "6:40 pm", how: "Sync agent" },
    tally: { name: "Tally (accounts)",     synced: "6:40 pm", how: "Tally XML via agent" },
    crm:   { name: "CRM (leads)",          synced: "6:35 pm", how: "API" },
    hrms:  { name: "HRMS (staff & leave)", synced: "6:00 am", how: "Daily export" }
  },
  notConnected: ["Purchase costs"],

  // Today up to 6:40 pm, posted invoices, net of returns, before VAT (AED)
  salesToday:       { Deira: 62100, Karama: 48200, Sharjah: 41000, "Al Ain": 33000 },
  billsToday:       { Deira: 47,    Karama: 39,    Sharjah: 31,    "Al Ain": 26 },
  // Same day last week (Tue 8 Dec) up to 6:40 pm
  salesLastTuesday: { Deira: 55300, Karama: 43100, Sharjah: 36950, "Al Ain": 29200 },
  // Yesterday (Mon 14 Dec), full day
  salesYesterday:   { Deira: 58400, Karama: 44900, Sharjah: 38200, "Al Ain": 30400 },

  // Today by salesperson. Adds up to each branch's total above.
  salesTodayByPerson: [
    { name: "Fatima A.", code: "S007", branch: "Karama",  amount: 31200 },
    { name: "Rashid K.", code: "S014", branch: "Deira",   amount: 24800 },
    { name: "Omar S.",   code: "S021", branch: "Sharjah", amount: 22500 },
    { name: "Yousef H.", code: "S016", branch: "Deira",   amount: 19600 },
    { name: "Meera P.",  code: "S030", branch: "Al Ain",  amount: 18900 },
    { name: "Sana K.",   code: "S009", branch: "Karama",  amount: 17000 },
    { name: "Other Sharjah staff", code: "-", branch: "Sharjah", amount: 18500 },
    { name: "Other Deira staff",   code: "-", branch: "Deira",   amount: 17700 },
    { name: "Other Al Ain staff",  code: "-", branch: "Al Ain",  amount: 14100 }
  ],

  // Daily sales, 1 to 15 December (AED thousands). 15 Dec = today so far.
  daily: [152.0, 141.2, 149.8, 138.5, 160.4, 171.3, 150.2, 168.2, 163.7, 158.1, 176.4, 181.0, 166.2, 171.9, 184.3],
  // Month to date by branch. Adds up to the sum of `daily` (AED 2,433,200).
  salesMonthByBranch: { Deira: 818400, Karama: 637900, Sharjah: 540300, "Al Ain": 436600 },

  // Gold sold today (net grams)
  goldToday: { total: 352.0, k22: 268.0 },
  // Exchange (old) gold received today, net grams, ERP column EXCH_WT
  exchangeToday: { Deira: 82.4, Karama: 61.0, Sharjah: 44.7, "Al Ain": 26.5 },

  // 22K chain stock by location (pieces, net grams)
  chainStock22k: [
    { location: "Deira showroom",    branch: "Deira",   code: "SR01", pcs: 96,  grams: 1246.2 },
    { location: "Karama showroom",   branch: "Karama",  code: "SR02", pcs: 71,  grams: 903.5 },
    { location: "Sharjah showroom",  branch: "Sharjah", code: "SR03", pcs: 52,  grams: 658.0 },
    { location: "Al Ain showroom",   branch: "Al Ain",  code: "SR04", pcs: 38,  grams: 481.4 },
    { location: "Al Quoz warehouse", branch: null,      code: "WH01", pcs: 165, grams: 2120.8 }
  ],
  goldStockKg: 38.6,

  // Month to date, by salesperson (ERP) with leave days (HRMS)
  salespeople: [
    { name: "Fatima A.", code: "S007", branch: "Karama",  sales: 318400, bills: 92,  leave: 1 },
    { name: "Rashid K.", code: "S014", branch: "Deira",   sales: 284900, bills: 101, leave: 0 },
    { name: "Omar S.",   code: "S021", branch: "Sharjah", sales: 251300, bills: 77,  leave: 3 },
    { name: "Meera P.",  code: "S030", branch: "Al Ain",  sales: 210700, bills: 64,  leave: 2 },
    { name: "Yousef H.", code: "S016", branch: "Deira",   sales: 196200, bills: 58,  leave: 5 }
  ],

  // Last week's Instagram campaign (7 to 13 Dec), CRM leads matched to ERP bills
  instagram: {
    campaign: "Wedding season chains",
    funnel: [
      { stage: "Leads",         count: 186 },
      { stage: "Contacted",     count: 142 },
      { stage: "Visited store", count: 58 },
      { stage: "Billed",        count: 23 }
    ],
    billedValue: 141600
  },

  // Open invoices older than 60 days (Tally). Adds up to AED 238,400.
  receivables: [
    { customer: "Golden Gate Events",        branch: "Deira",   invoice: "DE-2291", amount: 32600, days: 66 },
    { customer: "Pearl Bridal Studio",       branch: "Karama",  invoice: "KA-1187", amount: 28900, days: 105 },
    { customer: "Sameer Jewel Works",        branch: "Deira",   invoice: "DE-2214", amount: 24150, days: 74 },
    { customer: "H. Al Suwaidi",             branch: "Karama",  invoice: "KA-1102", amount: 19800, days: 91 },
    { customer: "Bright Star Gifts",         branch: "Sharjah", invoice: "SH-0876", amount: 17350, days: 63 },
    { customer: "Crescent Wedding Planners", branch: "Sharjah", invoice: "SH-0851", amount: 16200, days: 88 },
    { customer: "R. Menon",                  branch: "Al Ain",  invoice: "AA-0451", amount: 14700, days: 118 },
    { customer: "Oasis Trading Co.",         branch: "Deira",   invoice: "DE-2247", amount: 13450, days: 71 },
    { customer: "N. Haddad",                 branch: "Sharjah", invoice: "SH-0833", amount: 11900, days: 82 },
    { customer: "Silver Line Boutique",      branch: "Karama",  invoice: "KA-1140", amount: 10650, days: 97 },
    { customer: "M. Rahman",                 branch: "Al Ain",  invoice: "AA-0469", amount: 9800,  days: 64 },
    { customer: "Desert Rose Events",        branch: "Deira",   invoice: "DE-2105", amount: 8700,  days: 133 },
    { customer: "S. Pillai",                 branch: "Karama",  invoice: "KA-1176", amount: 7250,  days: 69 },
    { customer: "A. Farouk",                 branch: "Deira",   invoice: "DE-2302", amount: 6900,  days: 61 },
    { customer: "Blue Lagoon Gifts",         branch: "Sharjah", invoice: "SH-0862", amount: 6300,  days: 77 },
    { customer: "K. Mathew",                 branch: "Al Ain",  invoice: "AA-0433", amount: 5600,  days: 109 },
    { customer: "Y. Qasim",                  branch: "Deira",   invoice: "DE-2310", amount: 4150,  days: 62 }
  ],

  // Gold chains, 1 to 15 December. 868 g for AED 412,750 = about AED 475 a gram
  // including making charges.
  chainsMonth: {
    pieces: 214,
    salesByBranch:  { Deira: 139100, Karama: 108300, Sharjah: 92050, "Al Ain": 73300 },
    gramsByKarat:   [{ karat: "22K", grams: 702.4 }, { karat: "21K", grams: 96.3 }, { karat: "18K", grams: 69.3 }],
    makingByBranch: { Deira: 16700, Karama: 13000, Sharjah: 11050, "Al Ain": 8800 }
  }
};

/* ---------------------------------------------------------------------
   People. role: owner | accounts | manager | sales | hr
   The engine (not the AI) applies what each role may see.
   --------------------------------------------------------------------- */
const USERS = [
  { id: "owner",  name: "Mr. Hamdan", role: "owner",    roleLabel: "Owner",          branch: null,      code: null,   today: 9,  lang: "AR",      downloads: true,  active: true },
  { id: "priya",  name: "Priya N.",   role: "accounts", roleLabel: "Accounts",       branch: null,      code: null,   today: 17, lang: "EN",      downloads: true,  active: true },
  { id: "omar",   name: "Omar S.",    role: "manager",  roleLabel: "Branch manager", branch: "Sharjah", code: "S021", today: 26, lang: "AR",      downloads: true,  active: true },
  { id: "rashid", name: "Rashid K.",  role: "sales",    roleLabel: "Salesperson",    branch: "Deira",   code: "S014", today: 12, lang: "EN",      downloads: false, active: true },
  { id: "fatima", name: "Fatima A.",  role: "sales",    roleLabel: "Salesperson",    branch: "Karama",  code: "S007", today: 30, lang: "EN / AR", downloads: false, active: true },
  { id: "aisha",  name: "Aisha R.",   role: "hr",       roleLabel: "HR",             branch: null,      code: null,   today: 6,  lang: "EN",      downloads: false, active: true },
  { id: "joseph", name: "Joseph M.",  role: "sales",    roleLabel: "Purchase",       branch: null,      code: null,   today: 0,  lang: "EN",      downloads: false, active: false,
    exited: "Marked as left in HRMS on 12 Dec — access removed automatically" }
];
const FAIR_USE_LIMIT = 30;
const AI_COST_PER_CALL = 0.04; // AED, the plan's estimate per AI-answered question

/* Today's activity before the demo starts */
const ACTIVITY_SEED = { aiCalls: 58, savedAnswers: 39, clarified: 6, blocked: 2 };

const AUDIT_SEED = [
  { time: "6:31 pm", user: "Omar S.",    q: "كم مبيعات فرع الشارقة اليوم؟",        channel: "WhatsApp voice · AR", from: "Saved question",   rows: 1 },
  { time: "6:22 pm", user: "Priya N.",   q: "Customers owing more than 60 days",   channel: "Web · EN",            from: "Saved question",   rows: 17 },
  { time: "6:05 pm", user: "Mr. Hamdan", q: "ما هو الربح هذا الشهر؟",              channel: "WhatsApp voice · AR", from: "Asked to clarify", rows: 0 },
  { time: "5:48 pm", user: "Fatima A.",  q: "22K chain stock in godown",           channel: "WhatsApp · EN",       from: "Saved question",   rows: 5 },
  { time: "5:30 pm", user: "Aisha R.",   q: "Who is on leave tomorrow in Karama?", channel: "Web · EN",            from: "AI query",         rows: 2 },
  { time: "5:12 pm", user: "Rashid K.",  q: "Owed over 60 days",                   channel: "WhatsApp · EN",       from: "Blocked by role",  rows: 0 }
];

const DOWNLOAD_SEED = [
  { time: "6:23 pm", user: "Priya N.",   file: "customers-owing-over-60-days.csv", rows: 17, format: "Excel" },
  { time: "1:10 pm", user: "Mr. Hamdan", file: "todays-sales-by-branch.pdf",       rows: 4,  format: "PDF" },
  { time: "9:02 am", user: "Omar S.",    file: "22k-chain-stock-by-location.csv",  rows: 5,  format: "Excel" }
];

const REPORTS_SEED = [
  { name: "Owed over 60 days",    when: "Every Monday, 9:00 am", channel: "Email · Excel",    to: "Priya N.",               on: true },
  { name: "Branch sales summary", when: "Every day, 8:00 am",    channel: "WhatsApp · image", to: "Omar S. (Sharjah only)", on: true }
];

/* ---------------------------------------------------------------------
   Per-client word dictionary and saved questions.
   status: onboarding | confirmed | waiting
   --------------------------------------------------------------------- */
const CLIENTS = [
  {
    id: "jw", name: "Sample Jewellers LLC", type: "Jewellery · 4 branches + warehouse",
    dictionary: [
      { term: "gross",    alt: [],                   means: "gross weight",           code: "GRS_WT",                 status: "onboarding", by: "Onboarding" },
      { term: "godown",   alt: ["warehouse"],        means: "warehouse",              code: "Location WH01",          status: "onboarding", by: "Onboarding" },
      { term: "showroom", alt: [],                   means: "branch",                 code: "Locations SR01 to SR04", status: "onboarding", by: "Onboarding" },
      { term: "22K",      alt: ["22kt", "22 karat"], means: "22 karat",               code: "Purity code 916",        status: "onboarding", by: "Onboarding" },
      { term: "making",   alt: ["MC"],               means: "making charge",          code: "MK_AMT",                 status: "confirmed",  by: "Priya N." },
      { term: "سلاسل",    alt: ["سلسلة"],            means: "chains",                 code: "Category CHN",           status: "onboarding", by: "Onboarding" },
      { term: "old gold", alt: [],                   means: "exchange gold received", code: "EXCH_WT",                status: "waiting",    by: "Omar S. asked: \"old gold received today\"" }
    ],
    saved: [
      { q: "Today's sales by branch",     intent: "sales_branch", uses: 214, source: "Onboarding" },
      { q: "22K chain stock by location", intent: "chain_stock",  uses: 96,  source: "Onboarding" },
      { q: "Owed over 60 days",           intent: "receivables",  uses: 41,  source: "Onboarding" },
      { q: "Top salesperson this month",  intent: "top_sales",    uses: 37,  source: "Thumbs-up from Mr. Hamdan" }
    ]
  },
  {
    id: "rt", name: "Demo Retail Trading", type: "Retail · 2 stores",
    dictionary: [
      { term: "godown",     alt: [], means: "store room",          code: "Location JA-STORE", status: "onboarding", by: "Onboarding" },
      { term: "SKU",        alt: [], means: "item code",           code: "ITEM_CODE",         status: "onboarding", by: "Onboarding" },
      { term: "pcs",        alt: [], means: "quantity in pieces",  code: "QTY",               status: "onboarding", by: "Onboarding" },
      { term: "MRP",        alt: [], means: "shelf price",         code: "RETAIL_PRICE",      status: "confirmed",  by: "Store manager" },
      { term: "dead stock", alt: [], means: "no sale in 90 days",  code: "View v_dead_stock", status: "waiting",    by: "Owner asked: \"dead stock list\"" }
    ],
    saved: [
      { q: "Fast-moving items this week",   intent: "-", uses: 58, source: "Onboarding" },
      { q: "Items with no sale in 90 days", intent: "-", uses: 12, source: "Thumbs-up from Owner" }
    ]
  }
];
