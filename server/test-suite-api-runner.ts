const BASE_URL = 'http://localhost:4000/api';

interface TestResult {
  endpoint: string;
  method: string;
  role: string;
  status: number;
  durationMs: number;
  ok: boolean;
  itemCount: number | string;
  summary: string;
}

async function request(url: string, options: RequestInit = {}) {
  const start = performance.now();
  const res = await fetch(url, options);
  const durationMs = Math.round(performance.now() - start);
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { status: res.status, durationMs, json };
}

async function login(email: string, teamId = 'APEX-2026', password = 'ApexFlow@2026') {
  const res = await request(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, teamId, password }),
  });
  if (res.status === 200 && res.json?.data?.token) {
    return { token: res.json.data.token, user: res.json.data.user };
  }
  throw new Error(`Login failed for ${email}: ${JSON.stringify(res.json)}`);
}

async function run() {
  console.log('================================================================');
  console.log('         APEXFLOW ERP LIVE API VERIFICATION TEST SUITE         ');
  console.log('================================================================\n');

  const results: TestResult[] = [];

  // 1. Test Login across all 8 roles
  const roleLogins = [
    { role: 'Admin', email: 'rajesh@apexflow.in' },
    { role: 'Finance', email: 'suresh@apexflow.in' },
    { role: 'Accountant', email: 'meena@apexflow.in' },
    { role: 'Sales Rep', email: 'vikram@apexflow.in' },
    { role: 'Store Keeper', email: 'devendra@apexflow.in' },
    { role: 'Marketing Mgr', email: 'ravi@apexflow.in' },
    { role: 'Service Mgr', email: 'arjun@apexflow.in' },
    { role: 'HR Manager', email: 'neha@apexflow.in' },
  ];

  console.log('--- Step 1: Testing Role Authentication & Tokens ---');
  let adminToken = '';
  for (const r of roleLogins) {
    try {
      const auth = await login(r.email);
      if (r.role === 'Admin') adminToken = auth.token;
      console.log(`[PASS] Login ${r.role} (${r.email}): Token issued, user.id = ${auth.user.id}, org = ${auth.user.orgName}`);
      results.push({
        endpoint: '/auth/login',
        method: 'POST',
        role: r.role,
        status: 200,
        durationMs: 0,
        ok: true,
        itemCount: 1,
        summary: `Authenticated as ${auth.user.roleCode} (${auth.user.name})`,
      });
    } catch (e: any) {
      console.error(`[FAIL] Login ${r.role} (${r.email}): ${e.message}`);
      results.push({
        endpoint: '/auth/login',
        method: 'POST',
        role: r.role,
        status: 401,
        durationMs: 0,
        ok: false,
        itemCount: 0,
        summary: e.message,
      });
    }
  }

  // 2. Test Endpoints using Admin Token
  console.log('\n--- Step 2: Testing Core API Endpoints (Admin Token) ---');
  const endpoints = [
    { path: '/auth/me', method: 'GET', desc: 'Current user session profile' },
    { path: '/admin/users', method: 'GET', desc: 'User directory' },
    { path: '/admin/organizations', method: 'GET', desc: 'Organizations list' },
    { path: '/admin/regions', method: 'GET', desc: 'Regions & territories' },
    { path: '/admin/warehouses', method: 'GET', desc: 'Warehouses & depots' },
    { path: '/admin/products', method: 'GET', desc: 'Product catalog' },
    { path: '/admin/audit-logs', method: 'GET', desc: 'System audit log entries' },
    { path: '/approvals', method: 'GET', desc: 'Cross-role approval queue' },
    { path: '/store/incoming-orders', method: 'GET', desc: 'Incoming purchase orders' },
    { path: '/store/purchase-orders', method: 'GET', desc: 'Purchase orders dual-route' },
    { path: '/store/inventory', method: 'GET', desc: 'Warehouse inventory batches' },
    { path: '/store/dispatches', method: 'GET', desc: 'Store customer dispatches' },
    { path: '/store/returns', method: 'GET', desc: 'Customer & supplier returns' },
    { path: '/store/service-spares', method: 'GET', desc: 'Spare parts issuance desk' },
    { path: '/store/transfers', method: 'GET', desc: 'Inter-depot stock transfers' },
    { path: '/store/tasks', method: 'GET', desc: 'Store tasks & counts' },
    { path: '/marketing/campaigns', method: 'GET', desc: 'Marketing campaigns list' },
    { path: '/marketing/leads', method: 'GET', desc: 'Marketing leads pipeline' },
    { path: '/marketing/budget-requests', method: 'GET', desc: 'Marketing budget requests' },
    { path: '/marketing/field/visits', method: 'GET', desc: 'Field visits tracking' },
    { path: '/marketing/field/surveys', method: 'GET', desc: 'Market intelligence surveys' },
    { path: '/finance/invoices', method: 'GET', desc: 'Finance invoices register' },
    { path: '/finance/claims', method: 'GET', desc: 'Claims & expense settlements' },
    { path: '/finance/accounts', method: 'GET', desc: 'Chart of accounts' },
    { path: '/finance/journal', method: 'GET', desc: 'General ledger journal vouchers' },
    { path: '/service/tickets', method: 'GET', desc: 'Service customer tickets' },
    { path: '/service/spares', method: 'GET', desc: 'Service machinery spare requests' },
    { path: '/hr/employees', method: 'GET', desc: 'HR active employee directory' },
    { path: '/hr/attendance', method: 'GET', desc: 'HR attendance register & POA' },
    { path: '/hr/leaves', method: 'GET', desc: 'HR leave applications' },
    { path: '/hr/payroll', method: 'GET', desc: 'HR monthly payroll batches' },
  ];

  for (const ep of endpoints) {
    const res = await request(`${BASE_URL}${ep.path}`, {
      method: ep.method,
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
    });

    const isOk = res.status >= 200 && res.status < 300;
    const data = res.json?.data;
    let count: number | string = 0;
    let sample = '';

    if (Array.isArray(data)) {
      count = data.length;
      if (data.length > 0) {
        sample = Object.keys(data[0]).slice(0, 4).join(', ');
      }
    } else if (data && typeof data === 'object') {
      count = 1;
      sample = Object.keys(data).slice(0, 4).join(', ');
    } else {
      count = 'N/A';
    }

    results.push({
      endpoint: ep.path,
      method: ep.method,
      role: 'Admin',
      status: res.status,
      durationMs: res.durationMs,
      ok: isOk,
      itemCount: count,
      summary: isOk ? `Returned ${count} items [${sample}]` : (res.json?.error?.message || 'Error'),
    });

    const mark = isOk ? '✅' : '❌';
    console.log(`${mark} [HTTP ${res.status}] ${ep.method} ${ep.path} (${res.durationMs}ms) -> ${count} items`);
  }

  // 3. Print Output Summary Table
  console.log('\n================================================================');
  console.log('                      API TEST SUITE SUMMARY                    ');
  console.log('================================================================');
  console.table(
    results.map((r) => ({
      Method: r.method,
      Endpoint: r.endpoint,
      Role: r.role,
      Status: r.status,
      'Time (ms)': r.durationMs,
      Items: r.itemCount,
      Outcome: r.ok ? 'PASS' : 'FAIL',
      Summary: r.summary.slice(0, 45),
    }))
  );

  const passed = results.filter((r) => r.ok).length;
  const total = results.length;
  console.log(`\nOverall Success Rate: ${passed} / ${total} tests passed (${Math.round((passed / total) * 100)}%)`);
}

run().catch(console.error).finally(() => process.exit(0));
