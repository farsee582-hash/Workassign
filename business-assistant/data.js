/* =====================================================================
   Business Assistant — SAMPLE DATA ONLY
   Every number in this file is made up. Nothing here comes from, or
   connects to, a real business, ERP, Tally, CRM, HRMS or AI service.
   The assistant may only answer with numbers that exist in this file.
   ===================================================================== */

const DATA = {
  asOf: "6:40 pm",
  todayLabel: "Tuesday",

  sources: {
    erp:  { name: "ERP / Tally (sales & stock)", synced: "6:40 pm" },
    crm:  { name: "CRM (leads)",                 synced: "6:35 pm" },
    hrms: { name: "HRMS (staff & leave)",        synced: "6:00 pm" },
    acc:  { name: "Tally (receivables)",         synced: "6:40 pm" }
  },

  // Today's posted sales, net of returns, excluding VAT (AED)
  salesToday: [
    { branch: "Deira",   amount: 62100, bills: 47 },
    { branch: "Karama",  amount: 48200, bills: 39 },
    { branch: "Sharjah", amount: 41000, bills: 31 },
    { branch: "Al Ain",  amount: 33000, bills: 26 }
  ],
  salesLastTuesday: 164550,

  // 22K chain stock by location (pieces, net grams)
  chainStock22k: [
    { location: "Deira showroom",    pcs: 142, grams: 1846.2 },
    { location: "Karama showroom",   pcs: 98,  grams: 1203.5 },
    { location: "Sharjah showroom",  pcs: 76,  grams: 958.0 },
    { location: "Al Ain showroom",   pcs: 54,  grams: 681.4 },
    { location: "Al Quoz warehouse", pcs: 310, grams: 4120.8 }
  ],

  // Month to date, salesperson performance (ERP) joined with leave (HRMS)
  salespeople: [
    { name: "Fatima A.", branch: "Karama",  sales: 412800, bills: 38, leave: 1 },
    { name: "Rashid K.", branch: "Deira",   sales: 356200, bills: 41, leave: 0 },
    { name: "Omar S.",   branch: "Sharjah", sales: 298500, bills: 29, leave: 3 },
    { name: "Meera P.",  branch: "Al Ain",  sales: 241900, bills: 24, leave: 2 },
    { name: "Yousef H.", branch: "Deira",   sales: 228300, bills: 22, leave: 5 }
  ],

  // Month to date, CRM leads with source = Instagram, matched to ERP bills
  instagram: {
    funnel: [
      { stage: "Leads",         count: 286 },
      { stage: "Contacted",     count: 214 },
      { stage: "Visited store", count: 97 },
      { stage: "Billed",        count: 41 }
    ],
    billedValue: 238600
  },

  // Open invoices older than 60 days (Tally receivables)
  receivables: [
    { customer: "Golden Gate Events",  branch: "Deira",   invoice: "DE-2291", amount: 22100, days: 66 },
    { customer: "Sameer Jewel Works",  branch: "Deira",   invoice: "DE-2214", amount: 18400, days: 74 },
    { customer: "Pearl Bridal Studio", branch: "Karama",  invoice: "KA-1187", amount: 14980, days: 105 },
    { customer: "H. Al Suwaidi",       branch: "Karama",  invoice: "KA-1102", amount: 12750, days: 91 },
    { customer: "Bright Star Gifts",   branch: "Sharjah", invoice: "SH-0876", amount: 9300,  days: 63 },
    { customer: "R. Menon",            branch: "Al Ain",  invoice: "AA-0451", amount: 7860,  days: 118 },
    { customer: "N. Haddad",           branch: "Sharjah", invoice: "SH-0833", amount: 5420,  days: 82 },
    { customer: "A. Farouk",           branch: "Deira",   invoice: "DE-2302", amount: 3950,  days: 61 }
  ],

  // Gold chains, month to date (all karats)
  chainsMonth: {
    salesByBranch: [
      { branch: "Deira",   amount: 386200 },
      { branch: "Karama",  amount: 301500 },
      { branch: "Sharjah", amount: 252900 },
      { branch: "Al Ain",  amount: 185800 }
    ],
    pieces: 412,
    gramsByKarat: [
      { karat: "22K", grams: 3914.2 },
      { karat: "21K", grams: 611.8 },
      { karat: "18K", grams: 456.6 }
    ],
    makingByBranch: [
      { branch: "Deira",   amount: 51200 },
      { branch: "Karama",  amount: 39800 },
      { branch: "Sharjah", amount: 33400 },
      { branch: "Al Ain",  amount: 24500 }
    ]
  },

  weekQuestions: [
    { day: "Wed", n: 118 }, { day: "Thu", n: 131 }, { day: "Fri", n: 96 },
    { day: "Sat", n: 142 }, { day: "Sun", n: 137 }, { day: "Mon", n: 149 },
    { day: "Tue", n: 0 } // today: filled in live from user counts
  ]
};

/* Staff who use the assistant. `today` = questions asked today. */
const USERS = [
  { id: "rashid", name: "Rashid K.",  role: "Sales staff",     branch: "Deira",   today: 12, lang: "EN" },
  { id: "fatima", name: "Fatima A.",  role: "Senior sales",    branch: "Karama",  today: 30, lang: "EN / AR" },
  { id: "omar",   name: "Omar S.",    role: "Store manager",   branch: "Sharjah", today: 26, lang: "AR" },
  { id: "priya",  name: "Priya N.",   role: "Accounts",        branch: "Head office", today: 17, lang: "EN" },
  { id: "owner",  name: "Mr. Hamdan", role: "Owner",           branch: "All",     today: 9,  lang: "AR" },
  { id: "aisha",  name: "Aisha R.",   role: "HR",              branch: "Head office", today: 6,  lang: "EN" },
  { id: "joseph", name: "Joseph M.",  role: "Purchase",        branch: "Head office", today: 4,  lang: "EN" }
];
const FAIR_USE_LIMIT = 30;
const CHAT_USER_ID = "rashid";

/* Questions asked earlier today (shown on the owner dashboard). */
const RECENT_SEED = [
  { time: "6:31 pm", user: "Omar S.",    q: "كم مبيعات فرع الشارقة اليوم؟",            channel: "Voice · AR", result: "Answered" },
  { time: "6:22 pm", user: "Priya N.",   q: "Customers owing more than 60 days",       channel: "Text · EN",  result: "Answered" },
  { time: "6:05 pm", user: "Mr. Hamdan", q: "ما هو الربح هذا الشهر؟",                  channel: "Voice · AR", result: "Clarified" },
  { time: "5:48 pm", user: "Fatima A.",  q: "22K chain stock in godown",               channel: "Text · EN",  result: "Answered" },
  { time: "5:30 pm", user: "Aisha R.",   q: "Who is on leave tomorrow in Karama?",     channel: "Text · EN",  result: "Answered" },
  { time: "5:12 pm", user: "Joseph M.",  q: "What will gold price be next week?",      channel: "Text · EN",  result: "Not in data" }
];

/* Per-client word dictionary. `maps` = the column/table it points to. */
const CLIENTS = [
  {
    id: "jw", name: "Sample Jewellers LLC", type: "Jewellery · 4 branches",
    dictionary: [
      { term: "gross",    means: "gross weight",           maps: "stock_items.gross_wt",    by: "Admin" },
      { term: "net",      means: "net weight (gold only)", maps: "stock_items.net_wt",      by: "Admin" },
      { term: "godown",   means: "warehouse",              maps: "locations: Al Quoz warehouse", by: "Admin" },
      { term: "MC",       means: "making charges",         maps: "sales_lines.making_amt",  by: "Priya N." },
      { term: "22kt",     means: "22K",                    maps: "stock_items.karat = 22",  by: "Admin" },
      { term: "bill",     means: "sales invoice",          maps: "sales_invoices",          by: "Admin" },
      { term: "showroom", means: "branch",                 maps: "branches",                by: "Admin" },
      { term: "insta",    means: "Instagram",              maps: "crm_leads.source = 'Instagram'", by: "Fatima A." },
      { term: "سلاسل",    means: "chains",                 maps: "stock_items.category = 'Chain'", by: "Admin" },
      { term: "مخزن",     means: "warehouse",              maps: "locations: Al Quoz warehouse", by: "Omar S." }
    ],
    confirmed: [
      { q: "sales today branch wise",                  as: "Today's sales by branch",          by: "Rashid K.",  when: "12 Dec", status: "Approved", intent: "sales_branch" },
      { q: "how much MC this month on chains",         as: "Making charges earned on chains",  by: "Priya N.",   when: "10 Dec", status: "Approved", intent: "chain_making" },
      { q: "ما هو الربح هذا الشهر؟",                    as: "Sales of gold chains this month",  by: "Mr. Hamdan", when: "Today",  status: "Pending",  intent: "chain_sales" },
      { q: "pending payments old",                     as: "Customers owing over 60 days",     by: "Priya N.",   when: "8 Dec",  status: "Approved", intent: "receivables" }
    ]
  },
  {
    id: "rt", name: "Demo Retail Trading", type: "Retail · 2 stores",
    dictionary: [
      { term: "godown",  means: "warehouse",            maps: "locations: Jebel Ali store room", by: "Admin" },
      { term: "SKU",     means: "item code",            maps: "items.item_code",   by: "Admin" },
      { term: "pcs",     means: "quantity in pieces",   maps: "stock.qty",         by: "Admin" },
      { term: "MRP",     means: "shelf price",          maps: "items.retail_price", by: "Admin" },
      { term: "بضاعة",   means: "stock",                maps: "stock",             by: "Admin" }
    ],
    confirmed: [
      { q: "fast moving items this week", as: "Top 10 items by quantity sold, last 7 days", by: "Store manager", when: "11 Dec", status: "Approved", intent: "-" },
      { q: "dead stock",                  as: "Items with no sale in 90 days",              by: "Owner",         when: "9 Dec",  status: "Approved", intent: "-" }
    ]
  }
];
