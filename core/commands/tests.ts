import { getClient, getOpsClient } from '../lib/client.js'
import { C } from '../lib/constants.js'
import { die, out } from '../lib/output.js'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const TEST_CASE_TYPE: Record<string, string> = {
  functional: 'qms:testCaseType:Functional',
  performance: 'qms:testCaseType:Performance',
  regression: 'qms:testCaseType:Regression',
  security: 'qms:testCaseType:Security',
  smoke: 'qms:testCaseType:Smoke',
  usability: 'qms:testCaseType:Usability',
}
const TEST_CASE_PRIORITY: Record<string, number> = {
  low: 4, medium: 3, high: 2, urgent: 1,
}
const TEST_CASE_STATUS: Record<string, string> = {
  draft: 'qms:testCaseStatus:Draft',
  'ready-for-review': 'qms:testCaseStatus:ReadyForReview',
  'fix-review-comments': 'qms:testCaseStatus:FixReviewComments',
  approved: 'qms:testCaseStatus:Approved',
  rejected: 'qms:testCaseStatus:Rejected',
}
const TEST_RESULT_STATUS: Record<string, string> = {
  untested: 'qms:testResultStatus:Untested',
  blocked: 'qms:testResultStatus:Blocked',
  passed: 'qms:testResultStatus:Passed',
  failed: 'qms:testResultStatus:Failed',
}

async function resolveTestProject(client: any, id: string): Promise<any> {
  const projects = await client.findAll(C.TestProject, {}, { limit: 200 })
  const proj = projects.find((p: any) => p._id === id || p.identifier === id || p.name === id)
  if (!proj) die(`Test project not found: ${id}`)
  return proj
}

async function resolveTestSuite(client: any, projectId: string, idOrName: string): Promise<any> {
  const suites = await client.findAll(C.TestSuite, { space: projectId } as any, { limit: 200 })
  const s = suites.find((x: any) => x._id === idOrName || x.name === idOrName)
  if (!s) die(`Test suite not found: ${idOrName}`)
  return s
}

async function resolveTestCase(client: any, projectId: string, idOrName: string): Promise<any> {
  const cases = await client.findAll(C.TestCase, { space: projectId } as any, { limit: 500 })
  const tc = cases.find((x: any) => x._id === idOrName || x.name === idOrName)
  if (!tc) die(`Test case not found: ${idOrName}`)
  return tc
}

async function resolveTestPlan(client: any, projectId: string, idOrName: string): Promise<any> {
  const plans = await client.findAll(C.TestPlan, { space: projectId } as any, { limit: 200 })
  const p = plans.find((x: any) => x._id === idOrName || x.name === idOrName)
  if (!p) die(`Test plan not found: ${idOrName}`)
  return p
}

async function resolveTestRun(client: any, projectId: string, idOrName: string): Promise<any> {
  const runs = await client.findAll(C.TestRun, { space: projectId } as any, { limit: 200 })
  const r = runs.find((x: any) => x._id === idOrName || x.name === idOrName)
  if (!r) die(`Test run not found: ${idOrName}`)
  return r
}

async function resolveTestResult(client: any, projectId: string, idOrName: string): Promise<any> {
  const results = await client.findAll(C.TestResult, { space: projectId } as any, { limit: 1000 })
  const r = results.find((x: any) => x._id === idOrName || x.name === idOrName)
  if (!r) die(`Test result not found: ${idOrName}`)
  return r
}

// ---------------------------------------------------------------------------
// Test Projects
// ---------------------------------------------------------------------------

export async function cmdTestProjects(_flags: Record<string, string | boolean>): Promise<void> {
  const client = await getClient()
  const projects = await client.findAll(C.TestProject, {}, { limit: 100 })
  out(projects)
}

// ---------------------------------------------------------------------------
// Test Suites
// ---------------------------------------------------------------------------

export async function cmdTestSuites(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0] ?? (flags['project'] as string)
  if (!projectId) die('test-suites PROJECT_ID')
  const client = await getClient()
  const proj = await resolveTestProject(client, projectId)
  const query: any = { space: proj._id }
  if (flags['parent']) query.parent = flags['parent']
  const suites = await client.findAll(C.TestSuite, query, { limit: 200 })
  out(suites)
}

export async function cmdGetTestSuite(positional: string[], _flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0]
  const suiteId = positional[1]
  if (!projectId || !suiteId) die('get-test-suite PROJECT SUITE')
  const client = await getClient()
  const proj = await resolveTestProject(client, projectId)
  const suite = await resolveTestSuite(client, proj._id, suiteId)
  const cases = await client.findAll(C.TestCase, { attachedTo: suite._id } as any, { limit: 1 })
  out({ ...suite, testCaseCount: cases.length })
}

export async function cmdCreateTestSuite(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0]
  const name = positional[1] ?? (flags['name'] as string)
  if (!projectId || !name) die('create-test-suite PROJECT NAME [--description D] [--parent PARENT]')
  const client = await getClient()
  const proj = await resolveTestProject(client, projectId)
  const existing = await client.findAll(C.TestSuite, { space: proj._id, name } as any, { limit: 1 })
  if (existing.length > 0) {
    out({ created: false, _id: existing[0]._id, name, message: 'Suite already exists' })
    return
  }
  const ops = await getOpsClient()
  const attrs: any = {
    name,
    description: (flags['description'] as string) ?? '',
    parent: flags['parent'] ? flags['parent'] : C.DefaultTestSuite,
  }
  const id = await ops.createDoc(C.TestSuite, proj._id, attrs)
  out({ created: true, name, _id: id })
}

export async function cmdUpdateTestSuite(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0]
  const suiteId = positional[1]
  if (!projectId || !suiteId) die('update-test-suite PROJECT SUITE [--name N] [--description D]')
  const client = await getClient()
  const proj = await resolveTestProject(client, projectId)
  const suite = await resolveTestSuite(client, proj._id, suiteId)
  const ops = await getOpsClient()
  const changes: any = {}
  if (flags['name']) changes.name = flags['name']
  if (flags['description'] !== undefined) changes.description = flags['description'] === 'null' ? null : flags['description']
  if (Object.keys(changes).length === 0) die('update-test-suite: no fields specified')
  await ops.updateDoc(C.TestSuite, proj._id, suite._id, changes)
  out({ updated: true, name: suite.name })
}

export async function cmdDeleteTestSuite(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0]
  const suiteId = positional[1]
  if (!projectId || !suiteId) die('delete-test-suite PROJECT SUITE --yes')
  if (!flags['yes']) die('delete-test-suite: pass --yes to confirm.')
  const client = await getClient()
  const proj = await resolveTestProject(client, projectId)
  const suite = await resolveTestSuite(client, proj._id, suiteId)
  const ops = await getOpsClient()
  await ops.removeDoc(C.TestSuite, proj._id, suite._id)
  out({ deleted: true, name: suite.name })
}

// ---------------------------------------------------------------------------
// Test Cases
// ---------------------------------------------------------------------------

export async function cmdTestCases(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const projectOrSuite = positional[0] ?? (flags['project'] as string) ?? (flags['suite'] as string)
  if (!projectOrSuite) die('test-cases PROJECT_OR_SUITE_ID [--suite SUITE] [--assignee A] [--limit N]')
  const client = await getClient()
  const limit = flags['limit'] ? parseInt(flags['limit'] as string) : 200
  // Try as project first
  let cases: any[] = []
  try {
    const proj = await resolveTestProject(client, projectOrSuite)
    const query: any = { space: proj._id }
    if (flags['suite']) {
      const s = await resolveTestSuite(client, proj._id, flags['suite'] as string)
      query.attachedTo = s._id
    }
    if (flags['assignee']) query.assignee = flags['assignee']
    cases = await client.findAll(C.TestCase, query, { limit })
  } catch {
    // Fallback: treat positional as suite _id
    cases = await client.findAll(C.TestCase, { attachedTo: projectOrSuite } as any, { limit })
  }
  out(cases)
}

export async function cmdGetTestCase(positional: string[], _flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0]
  const caseId = positional[1]
  if (!projectId || !caseId) die('get-test-case PROJECT TEST_CASE')
  const client = await getClient()
  const proj = await resolveTestProject(client, projectId)
  const tc = await resolveTestCase(client, proj._id, caseId)
  out(tc)
}

export async function cmdCreateTestCase(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0]
  const suiteId = positional[1]
  const name = positional[2] ?? (flags['name'] as string)
  if (!projectId || !suiteId || !name) die('create-test-case PROJECT SUITE NAME [--description D] [--type T] [--priority P] [--status S] [--assignee A]')
  const client = await getClient()
  const proj = await resolveTestProject(client, projectId)
  const suite = await resolveTestSuite(client, proj._id, suiteId)
  const ops = await getOpsClient()
  const type = flags['type'] ? TEST_CASE_TYPE[(flags['type'] as string).toLowerCase()] : TEST_CASE_TYPE['functional']
  const priority = flags['priority'] ? TEST_CASE_PRIORITY[(flags['priority'] as string).toLowerCase()] ?? 3 : 3
  const status = flags['status'] ? TEST_CASE_STATUS[(flags['status'] as string).toLowerCase()] : TEST_CASE_STATUS['draft']
  const attrs: any = {
    name,
    description: (flags['description'] as string) ?? '',
    type,
    priority,
    status,
    assignee: flags['assignee'] ?? null,
  }
  const id = await ops.addCollection(C.TestCase, proj._id, suite._id, C.TestSuite, 'testCases', attrs)
  out({ created: true, name, _id: id })
}

export async function cmdUpdateTestCase(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0]
  const caseId = positional[1]
  if (!projectId || !caseId) die('update-test-case PROJECT TEST_CASE [--name N] [--description D] [--type T] [--priority P] [--status S] [--assignee A]')
  const client = await getClient()
  const proj = await resolveTestProject(client, projectId)
  const tc = await resolveTestCase(client, proj._id, caseId)
  const ops = await getOpsClient()
  const changes: any = {}
  if (flags['name']) changes.name = flags['name']
  if (flags['description'] !== undefined) changes.description = flags['description'] === 'null' ? null : flags['description']
  if (flags['type']) changes.type = TEST_CASE_TYPE[(flags['type'] as string).toLowerCase()]
  if (flags['priority']) changes.priority = TEST_CASE_PRIORITY[(flags['priority'] as string).toLowerCase()] ?? 3
  if (flags['status']) changes.status = TEST_CASE_STATUS[(flags['status'] as string).toLowerCase()]
  if (flags['assignee'] !== undefined) changes.assignee = flags['assignee'] === 'null' ? null : flags['assignee']
  if (Object.keys(changes).length === 0) die('update-test-case: no fields specified')
  await ops.updateDoc(C.TestCase, proj._id, tc._id, changes)
  out({ updated: true, name: tc.name })
}

export async function cmdDeleteTestCase(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0]
  const caseId = positional[1]
  if (!projectId || !caseId) die('delete-test-case PROJECT TEST_CASE --yes')
  if (!flags['yes']) die('delete-test-case: pass --yes to confirm.')
  const client = await getClient()
  const proj = await resolveTestProject(client, projectId)
  const tc = await resolveTestCase(client, proj._id, caseId)
  const ops = await getOpsClient()
  await ops.removeDoc(C.TestCase, proj._id, tc._id)
  out({ deleted: true, name: tc.name })
}

// ---------------------------------------------------------------------------
// Test Plans
// ---------------------------------------------------------------------------

export async function cmdTestPlans(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0]
  if (!projectId) die('test-plans PROJECT')
  const client = await getClient()
  const proj = await resolveTestProject(client, projectId)
  const limit = flags['limit'] ? parseInt(flags['limit'] as string) : 200
  const plans = await client.findAll(C.TestPlan, { space: proj._id } as any, { limit })
  out(plans)
}

export async function cmdGetTestPlan(positional: string[], _flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0]
  const planId = positional[1]
  if (!projectId || !planId) die('get-test-plan PROJECT PLAN')
  const client = await getClient()
  const proj = await resolveTestProject(client, projectId)
  const plan = await resolveTestPlan(client, proj._id, planId)
  const items = await client.findAll(C.TestPlanItem, { attachedTo: plan._id } as any, { limit: 500 })
  out({ ...plan, items })
}

export async function cmdCreateTestPlan(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0]
  const name = positional[1] ?? (flags['name'] as string)
  if (!projectId || !name) die('create-test-plan PROJECT NAME [--description D]')
  const client = await getClient()
  const proj = await resolveTestProject(client, projectId)
  const existing = await client.findAll(C.TestPlan, { space: proj._id, name } as any, { limit: 1 })
  if (existing.length > 0) {
    out({ created: false, _id: existing[0]._id, name, message: 'Plan already exists' })
    return
  }
  const ops = await getOpsClient()
  const attrs: any = { name, description: (flags['description'] as string) ?? '' }
  const id = await ops.createDoc(C.TestPlan, proj._id, attrs)
  out({ created: true, name, _id: id })
}

export async function cmdUpdateTestPlan(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0]
  const planId = positional[1]
  if (!projectId || !planId) die('update-test-plan PROJECT PLAN [--name N] [--description D]')
  const client = await getClient()
  const proj = await resolveTestProject(client, projectId)
  const plan = await resolveTestPlan(client, proj._id, planId)
  const ops = await getOpsClient()
  const changes: any = {}
  if (flags['name']) changes.name = flags['name']
  if (flags['description'] !== undefined) changes.description = flags['description'] === 'null' ? null : flags['description']
  if (Object.keys(changes).length === 0) die('update-test-plan: no fields specified')
  await ops.updateDoc(C.TestPlan, proj._id, plan._id, changes)
  out({ updated: true, name: plan.name })
}

export async function cmdDeleteTestPlan(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0]
  const planId = positional[1]
  if (!projectId || !planId) die('delete-test-plan PROJECT PLAN --yes')
  if (!flags['yes']) die('delete-test-plan: pass --yes to confirm.')
  const client = await getClient()
  const proj = await resolveTestProject(client, projectId)
  const plan = await resolveTestPlan(client, proj._id, planId)
  const ops = await getOpsClient()
  await ops.removeDoc(C.TestPlan, proj._id, plan._id)
  out({ deleted: true, name: plan.name })
}

export async function cmdAddTestPlanItem(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0]
  const planId = positional[1]
  const testCaseId = positional[2] ?? (flags['test-case'] as string)
  if (!projectId || !planId || !testCaseId) die('add-test-plan-item PROJECT PLAN TEST_CASE [--assignee A]')
  const client = await getClient()
  const proj = await resolveTestProject(client, projectId)
  const plan = await resolveTestPlan(client, proj._id, planId)
  const tc = await resolveTestCase(client, proj._id, testCaseId)
  const ops = await getOpsClient()
  const attrs: any = { testCase: tc._id, assignee: flags['assignee'] ?? null }
  const id = await ops.addCollection(C.TestPlanItem, proj._id, plan._id, C.TestPlan, 'items', attrs)
  out({ added: true, _id: id, testCase: tc.name })
}

export async function cmdRemoveTestPlanItem(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0]
  const planId = positional[1]
  const itemId = positional[2] ?? (flags['item'] as string)
  if (!projectId || !planId || !itemId) die('remove-test-plan-item PROJECT PLAN ITEM_ID')
  const client = await getClient()
  const proj = await resolveTestProject(client, projectId)
  const plan = await resolveTestPlan(client, proj._id, planId)
  void plan
  const ops = await getOpsClient()
  await ops.removeDoc(C.TestPlanItem, proj._id, itemId)
  out({ removed: true, _id: itemId })
}

export async function cmdRunTestPlan(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0]
  const planId = positional[1]
  if (!projectId || !planId) die('run-test-plan PROJECT PLAN [--run-name N] [--due-date MS]')
  const client = await getClient()
  const proj = await resolveTestProject(client, projectId)
  const plan = await resolveTestPlan(client, proj._id, planId)
  const items = await client.findAll(C.TestPlanItem, { attachedTo: plan._id } as any, { limit: 500 })
  const ops = await getOpsClient()
  const runName = (flags['run-name'] as string) ?? `${plan.name} run ${new Date().toISOString()}`
  const runAttrs: any = {
    name: runName,
    description: '',
    dueDate: flags['due-date'] ? parseInt(flags['due-date'] as string) : null,
    plan: plan._id,
  }
  const runId = await ops.createDoc(C.TestRun, proj._id, runAttrs)
  const resultIds: string[] = []
  for (const item of items as any[]) {
    const tc = await client.findOne(C.TestCase, { _id: item.testCase } as any)
    const rId = await ops.addCollection(C.TestResult, proj._id, runId, C.TestRun, 'results', {
      name: tc?.name ?? 'Test',
      testCase: item.testCase,
      status: TEST_RESULT_STATUS['untested'],
      assignee: item.assignee ?? null,
    })
    resultIds.push(rId)
  }
  out({ started: true, run: runName, _id: runId, resultCount: resultIds.length })
}

// ---------------------------------------------------------------------------
// Test Runs
// ---------------------------------------------------------------------------

export async function cmdTestRuns(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0] ?? (flags['project'] as string)
  if (!projectId) die('test-runs PROJECT_ID')
  const client = await getClient()
  const proj = await resolveTestProject(client, projectId)
  const limit = flags['limit'] ? parseInt(flags['limit'] as string) : 100
  const runs = await client.findAll(C.TestRun, { space: proj._id } as any, { limit })
  out(runs)
}

export async function cmdGetTestRun(positional: string[], _flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0]
  const runId = positional[1]
  if (!projectId || !runId) die('get-test-run PROJECT RUN')
  const client = await getClient()
  const proj = await resolveTestProject(client, projectId)
  const run = await resolveTestRun(client, proj._id, runId)
  const results = await client.findAll(C.TestResult, { attachedTo: run._id } as any, { limit: 1000 })
  out({ ...run, results })
}

export async function cmdCreateTestRun(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0]
  const name = positional[1] ?? (flags['name'] as string)
  if (!projectId || !name) die('create-test-run PROJECT NAME [--description D] [--due-date MS]')
  const client = await getClient()
  const proj = await resolveTestProject(client, projectId)
  const ops = await getOpsClient()
  const attrs: any = {
    name,
    description: (flags['description'] as string) ?? '',
    dueDate: flags['due-date'] ? parseInt(flags['due-date'] as string) : null,
  }
  const id = await ops.createDoc(C.TestRun, proj._id, attrs)
  out({ created: true, name, _id: id })
}

export async function cmdUpdateTestRun(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0]
  const runId = positional[1]
  if (!projectId || !runId) die('update-test-run PROJECT RUN [--name N] [--description D] [--due-date MS|null]')
  const client = await getClient()
  const proj = await resolveTestProject(client, projectId)
  const run = await resolveTestRun(client, proj._id, runId)
  const ops = await getOpsClient()
  const changes: any = {}
  if (flags['name']) changes.name = flags['name']
  if (flags['description'] !== undefined) changes.description = flags['description'] === 'null' ? null : flags['description']
  if (flags['due-date'] !== undefined) changes.dueDate = flags['due-date'] === 'null' ? null : parseInt(flags['due-date'] as string)
  if (Object.keys(changes).length === 0) die('update-test-run: no fields specified')
  await ops.updateDoc(C.TestRun, proj._id, run._id, changes)
  out({ updated: true, name: run.name })
}

export async function cmdDeleteTestRun(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0]
  const runId = positional[1]
  if (!projectId || !runId) die('delete-test-run PROJECT RUN --yes')
  if (!flags['yes']) die('delete-test-run: pass --yes to confirm.')
  const client = await getClient()
  const proj = await resolveTestProject(client, projectId)
  const run = await resolveTestRun(client, proj._id, runId)
  const ops = await getOpsClient()
  await ops.removeDoc(C.TestRun, proj._id, run._id)
  out({ deleted: true, name: run.name })
}

// ---------------------------------------------------------------------------
// Test Results
// ---------------------------------------------------------------------------

export async function cmdTestResults(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0]
  const runId = positional[1]
  if (!projectId || !runId) die('test-results PROJECT RUN [--limit N]')
  const client = await getClient()
  const proj = await resolveTestProject(client, projectId)
  const run = await resolveTestRun(client, proj._id, runId)
  const limit = flags['limit'] ? parseInt(flags['limit'] as string) : 200
  const results = await client.findAll(C.TestResult, { attachedTo: run._id } as any, { limit })
  out(results)
}

export async function cmdGetTestResult(positional: string[], _flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0]
  const resultId = positional[1]
  if (!projectId || !resultId) die('get-test-result PROJECT RESULT')
  const client = await getClient()
  const proj = await resolveTestProject(client, projectId)
  const r = await resolveTestResult(client, proj._id, resultId)
  out(r)
}

export async function cmdCreateTestResult(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0]
  const runId = positional[1]
  const testCaseId = positional[2] ?? (flags['test-case'] as string)
  if (!projectId || !runId || !testCaseId) die('create-test-result PROJECT RUN TEST_CASE [--name N] [--status untested|blocked|passed|failed] [--assignee A]')
  const client = await getClient()
  const proj = await resolveTestProject(client, projectId)
  const run = await resolveTestRun(client, proj._id, runId)
  const tc = await resolveTestCase(client, proj._id, testCaseId)
  const ops = await getOpsClient()
  const status = flags['status'] ? TEST_RESULT_STATUS[(flags['status'] as string).toLowerCase()] : TEST_RESULT_STATUS['untested']
  const attrs: any = {
    name: (flags['name'] as string) ?? tc.name,
    testCase: tc._id,
    status,
    assignee: flags['assignee'] ?? null,
  }
  const id = await ops.addCollection(C.TestResult, proj._id, run._id, C.TestRun, 'results', attrs)
  out({ created: true, _id: id })
}

export async function cmdUpdateTestResult(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0]
  const resultId = positional[1]
  if (!projectId || !resultId) die('update-test-result PROJECT RESULT [--status S] [--assignee A] [--description D]')
  const client = await getClient()
  const proj = await resolveTestProject(client, projectId)
  const r = await resolveTestResult(client, proj._id, resultId)
  const ops = await getOpsClient()
  const changes: any = {}
  if (flags['status']) changes.status = TEST_RESULT_STATUS[(flags['status'] as string).toLowerCase()]
  if (flags['assignee'] !== undefined) changes.assignee = flags['assignee'] === 'null' ? null : flags['assignee']
  if (flags['description'] !== undefined) changes.description = flags['description'] === 'null' ? null : flags['description']
  if (Object.keys(changes).length === 0) die('update-test-result: no fields specified')
  await ops.updateDoc(C.TestResult, proj._id, r._id, changes)
  out({ updated: true, _id: r._id })
}

export async function cmdDeleteTestResult(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0]
  const resultId = positional[1]
  if (!projectId || !resultId) die('delete-test-result PROJECT RESULT --yes')
  if (!flags['yes']) die('delete-test-result: pass --yes to confirm.')
  const client = await getClient()
  const proj = await resolveTestProject(client, projectId)
  const r = await resolveTestResult(client, proj._id, resultId)
  const ops = await getOpsClient()
  await ops.removeDoc(C.TestResult, proj._id, r._id)
  out({ deleted: true, _id: r._id })
}
