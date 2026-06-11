import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js'
import { captureStart, captureEnd, CliError } from '../core/lib/output.js'

process.on('uncaughtException', (err) => { console.error('[huly-mcp] uncaughtException:', err) })
process.on('unhandledRejection', (reason) => { console.error('[huly-mcp] unhandledRejection:', reason) })
console.error('[huly-mcp] starting, node', process.version, 'pid', process.pid)

if (process.env.HULY_INSECURE_TLS === '1' || process.env.HULY_INSECURE_TLS === 'true') {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'
  console.error('[huly-mcp] WARNING: HULY_INSECURE_TLS=1 — disabling TLS certificate verification')
}

{
  const url = process.env.HULY_URL ?? '(missing)'
  const ws = process.env.HULY_WORKSPACE ?? '(missing)'
  const email = process.env.HULY_EMAIL ?? '(missing)'
  const tok = process.env.HULY_TOKEN
  const tokInfo = tok ? `${tok.slice(0, 8)}…(${tok.length} chars)` : '(missing)'
  console.error('[huly-mcp] env: HULY_URL=' + url + ' HULY_WORKSPACE=' + ws + ' HULY_EMAIL=' + email + ' HULY_TOKEN=' + tokInfo)
}

function describeError(e: any): string {
  const parts: string[] = []
  let cur: any = e
  let depth = 0
  while (cur && depth < 5) {
    const name = cur?.name ?? 'Error'
    const msg = cur?.message ?? String(cur)
    const code = cur?.code ? ` [code=${cur.code}]` : ''
    parts.push(`${name}: ${msg}${code}`)
    cur = cur?.cause
    depth++
  }
  return parts.join('\n  caused by → ')
}

// Command imports
import {
  cmdProjects, cmdGetProject, cmdCreateProject, cmdUpdateProject, cmdDeleteProject,
  cmdGetProjectType, cmdListTaskTypes, cmdCreateTaskType, cmdCreateIssueStatus,
  cmdIssues, cmdIssue, cmdStatuses, cmdCreateIssue, cmdUpdateIssue, cmdDeleteIssue,
  cmdMoveIssue, cmdSetMilestone, cmdSetComponent,
  cmdAddRelation, cmdListRelations, cmdRemoveRelation, cmdTemplates,
  batchUpdateIssues, batchCreateIssues, batchDeleteIssues,
} from '../core/commands/tracker.js'
import { cmdAddComment, cmdListComments, cmdUpdateComment, cmdDeleteComment } from '../core/commands/comments.js'
import { cmdMilestones, cmdGetMilestone, cmdCreateMilestone, cmdUpdateMilestone, cmdDeleteMilestone } from '../core/commands/milestones.js'
import { cmdComponents, cmdGetComponent, cmdCreateComponent, cmdUpdateComponent, cmdDeleteComponent } from '../core/commands/components.js'
import { cmdLabels, cmdCreateLabel, cmdUpdateLabel, cmdDeleteLabel, cmdAddLabel, cmdRemoveLabel, cmdListTagCategories, cmdCreateTagCategory, cmdUpdateTagCategory, cmdDeleteTagCategory } from '../core/commands/labels.js'
import { cmdTimeReport, cmdLogTime, cmdGetTimeReport, cmdGetDetailedTimeReport, cmdStartTimer, cmdStopTimer } from '../core/commands/time.js'
import { cmdNotifications, cmdMarkAllRead } from '../core/commands/notifications.js'
import {
  cmdTeamspaces, cmdGetTeamspace, cmdCreateTeamspace, cmdUpdateTeamspace, cmdDeleteTeamspace,
  cmdDocuments, cmdGetDocument, cmdCreateDocument, cmdEditDocument, cmdDeleteDocument,
  cmdLinkDocumentToIssue, cmdUnlinkDocumentFromIssue, cmdListInlineComments,
} from '../core/commands/documents.js'
import { cmdInfo, cmdSearch, cmdActivity } from '../core/commands/raw.js'
import {
  cmdTestProjects,
  cmdTestSuites, cmdGetTestSuite, cmdCreateTestSuite, cmdUpdateTestSuite, cmdDeleteTestSuite,
  cmdTestCases, cmdGetTestCase, cmdCreateTestCase, cmdUpdateTestCase, cmdDeleteTestCase,
  cmdTestPlans, cmdGetTestPlan, cmdCreateTestPlan, cmdUpdateTestPlan, cmdDeleteTestPlan, cmdAddTestPlanItem, cmdRemoveTestPlanItem, cmdRunTestPlan,
  cmdTestRuns, cmdGetTestRun, cmdCreateTestRun, cmdUpdateTestRun, cmdDeleteTestRun,
  cmdTestResults, cmdGetTestResult, cmdCreateTestResult, cmdUpdateTestResult, cmdDeleteTestResult,
} from '../core/commands/tests.js'
import {
  cmdListCalendars, cmdCreateEvent, cmdListEvents, cmdGetEvent, cmdUpdateEvent, cmdDeleteEvent,
  cmdCreateRecurringEvent, cmdListRecurringEvents, cmdListEventInstances,
  cmdCreateWorkSlot, cmdListWorkSlots,
} from '../core/commands/calendar.js'
import { cmdListCardSpaces, cmdListMasterTags, cmdCreateCard, cmdListCards, cmdGetCard, cmdUpdateCard, cmdDeleteCard } from '../core/commands/cards.js'
import { cmdUploadFile, cmdAddAttachment, cmdAddIssueAttachment, cmdAddDocumentAttachment, cmdListAttachments, cmdGetAttachment, cmdDownloadAttachment, cmdUpdateAttachment, cmdDeleteAttachment, cmdPinAttachment } from '../core/commands/attachments.js'
import { cmdListCustomFields, cmdGetCustomFieldValues, cmdSetCustomField } from '../core/commands/customfields.js'
import { getClient } from '../core/lib/client.js'
import { resolveIssue } from '../core/lib/resolvers.js'

async function run(fn: () => Promise<void>): Promise<unknown> {
  captureStart()
  try {
    await fn()
    return captureEnd()
  } catch (e) {
    captureEnd()
    throw e
  }
}

function text(v: unknown): string {
  return typeof v === 'string' ? v : JSON.stringify(v, null, 2)
}

function ok(data: unknown) {
  return { content: [{ type: 'text' as const, text: text(data) }] }
}

const TOOLS = [
  // ----- 1. Workspace -----
  { name: 'huly_workspace_info', description: 'Current account info.', inputSchema: { type: 'object', properties: {}, required: [] } },

  // ----- 2. Projects -----
  { name: 'huly_list_projects', description: 'List tracker projects.', inputSchema: { type: 'object', properties: { limit: { type: 'number' } } } },
  { name: 'huly_get_project', description: 'Get project details + statuses.', inputSchema: { type: 'object', properties: { project: { type: 'string' } }, required: ['project'] } },
  { name: 'huly_create_project', description: 'Create a tracker project.', inputSchema: { type: 'object', properties: { name: { type: 'string' }, identifier: { type: 'string' }, description: { type: 'string' }, private: { type: 'boolean' } }, required: ['name', 'identifier'] } },
  { name: 'huly_update_project', description: 'Update project name/description.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, name: { type: 'string' }, description: { type: 'string' } }, required: ['project'] } },
  { name: 'huly_delete_project', description: 'Delete a project. IRREVERSIBLE.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, confirmed: { type: 'boolean' } }, required: ['project', 'confirmed'] } },
  { name: 'huly_get_project_type', description: 'Get the project type config.', inputSchema: { type: 'object', properties: { project: { type: 'string' } }, required: ['project'] } },
  { name: 'huly_list_task_types', description: 'List task types in a project.', inputSchema: { type: 'object', properties: { project: { type: 'string' } }, required: ['project'] } },
  { name: 'huly_create_task_type', description: 'Create a task type in a project.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, name: { type: 'string' }, description: { type: 'string' }, icon: { type: 'string' }, color: { type: 'number' } }, required: ['project', 'name'] } },
  { name: 'huly_list_statuses', description: 'List issue statuses for a project.', inputSchema: { type: 'object', properties: { project: { type: 'string' } }, required: ['project'] } },
  { name: 'huly_create_issue_status', description: 'Create an issue status in a project.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, name: { type: 'string' }, category: { type: 'string', description: 'backlog|unstarted|started|completed|cancelled' }, description: { type: 'string' }, color: { type: 'number' } }, required: ['project', 'name'] } },

  // ----- 3. Issues -----
  { name: 'huly_list_issues', description: 'List issues with filters.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, status: { type: 'string' }, assignee: { type: 'string' }, priority: { type: 'string' }, title_search: { type: 'string' }, parent: { type: 'string' }, top_level: { type: 'boolean' }, limit: { type: 'number' } } } },
  { name: 'huly_get_issue', description: 'Get a single issue. For multiple issues, prefer huly_get_issues (one round-trip, fetched in parallel).', inputSchema: { type: 'object', properties: { identifier: { type: 'string' } }, required: ['identifier'] } },
  { name: 'huly_get_issues', description: 'Get multiple issues by identifier in parallel (one round-trip). Use this instead of N huly_get_issue calls.', inputSchema: { type: 'object', properties: { identifiers: { type: 'array', items: { type: 'string' } } }, required: ['identifiers'] } },
  { name: 'huly_create_issue', description: 'Create a new issue. For multiple issues, prefer huly_create_issues (one round-trip; numbers are pre-allocated per project so writes run in parallel).', inputSchema: { type: 'object', properties: { project: { type: 'string' }, title: { type: 'string' }, description: { type: 'string' }, priority: { type: 'string' }, assignee: { type: 'string' }, parent: { type: 'string' }, estimation: { type: 'number' }, milestone: { type: 'string' }, component: { type: 'string' }, status: { type: 'string' }, due_date: { type: 'number' } }, required: ['project', 'title'] } },
  { name: 'huly_create_issues', description: 'Create multiple issues in one round-trip. Processed strictly in queue order on the server (no number-allocation race). Use this instead of calling huly_create_issue N times.', inputSchema: { type: 'object', properties: { creates: { type: 'array', items: { type: 'object', properties: { project: { type: 'string' }, title: { type: 'string' }, description: { type: 'string' }, priority: { type: 'string' }, status: { type: 'string' }, assignee: { type: 'string' }, parent: { type: 'string' }, estimation: { type: 'number' }, milestone: { type: 'string' }, component: { type: 'string' }, due_date: { type: 'number' } }, required: ['project', 'title'] } } }, required: ['creates'] } },
  { name: 'huly_update_issue', description: 'Update issue fields. For multiple issues, prefer huly_update_issues (parallel).', inputSchema: { type: 'object', properties: { identifier: { type: 'string' }, title: { type: 'string' }, description: { type: 'string' }, priority: { type: 'string' }, status: { type: 'string' }, assignee: { type: 'string' }, estimation: { type: 'number' }, milestone: { type: 'string' }, component: { type: 'string' }, due_date: { type: 'number' } }, required: ['identifier'] } },
  { name: 'huly_update_issues', description: 'Update multiple issues in parallel (one round-trip). Use instead of N huly_update_issue calls.', inputSchema: { type: 'object', properties: { updates: { type: 'array', items: { type: 'object', properties: { identifier: { type: 'string' }, title: { type: 'string' }, description: { type: 'string' }, priority: { type: 'string' }, status: { type: 'string' }, assignee: { type: 'string' }, estimation: { type: 'number' }, milestone: { type: 'string' }, component: { type: 'string' }, due_date: { type: 'number' } }, required: ['identifier'] } } }, required: ['updates'] } },
  { name: 'huly_delete_issue', description: 'Delete an issue. For multiple issues, prefer huly_delete_issues (parallel).', inputSchema: { type: 'object', properties: { identifier: { type: 'string' }, confirmed: { type: 'boolean' } }, required: ['identifier', 'confirmed'] } },
  { name: 'huly_delete_issues', description: 'Delete multiple issues in parallel (one round-trip). IRREVERSIBLE — must pass confirmed:true.', inputSchema: { type: 'object', properties: { identifiers: { type: 'array', items: { type: 'string' } }, confirmed: { type: 'boolean' } }, required: ['identifiers', 'confirmed'] } },
  { name: 'huly_move_issue', description: 'Move issue parent (or to top-level).', inputSchema: { type: 'object', properties: { identifier: { type: 'string' }, parent: { type: 'string' }, top_level: { type: 'boolean' } }, required: ['identifier'] } },
  { name: 'huly_set_milestone', description: 'Set/clear issue milestone.', inputSchema: { type: 'object', properties: { identifier: { type: 'string' }, milestone: { type: 'string', description: '"null" to clear' } }, required: ['identifier'] } },
  { name: 'huly_set_component', description: 'Set/clear issue component.', inputSchema: { type: 'object', properties: { identifier: { type: 'string' }, component: { type: 'string', description: '"null" to clear' } }, required: ['identifier'] } },
  { name: 'huly_add_issue_label', description: 'Add a label to an issue.', inputSchema: { type: 'object', properties: { identifier: { type: 'string' }, label: { type: 'string' }, color: { type: 'number' } }, required: ['identifier', 'label'] } },
  { name: 'huly_remove_issue_label', description: 'Remove a label from an issue.', inputSchema: { type: 'object', properties: { identifier: { type: 'string' }, label: { type: 'string' } }, required: ['identifier', 'label'] } },
  { name: 'huly_add_issue_relation', description: 'Add a relation between issues.', inputSchema: { type: 'object', properties: { identifier: { type: 'string' }, target: { type: 'string' }, type: { type: 'string', description: 'blocks|is-blocked-by|relates-to' } }, required: ['identifier', 'target', 'type'] } },
  { name: 'huly_list_issue_relations', description: 'List relations on an issue.', inputSchema: { type: 'object', properties: { identifier: { type: 'string' } }, required: ['identifier'] } },
  { name: 'huly_remove_issue_relation', description: 'Remove a relation between issues.', inputSchema: { type: 'object', properties: { identifier: { type: 'string' }, target: { type: 'string' }, type: { type: 'string' } }, required: ['identifier', 'target', 'type'] } },

  // ----- 4. Comments -----
  { name: 'huly_add_comment', description: 'Add a comment to an issue.', inputSchema: { type: 'object', properties: { identifier: { type: 'string' }, body: { type: 'string' } }, required: ['identifier', 'body'] } },
  { name: 'huly_list_comments', description: 'List comments on an issue.', inputSchema: { type: 'object', properties: { identifier: { type: 'string' }, limit: { type: 'number' } }, required: ['identifier'] } },
  { name: 'huly_update_comment', description: 'Update a comment body.', inputSchema: { type: 'object', properties: { identifier: { type: 'string' }, comment_id: { type: 'string' }, body: { type: 'string' } }, required: ['identifier', 'comment_id', 'body'] } },
  { name: 'huly_delete_comment', description: 'Delete a comment.', inputSchema: { type: 'object', properties: { identifier: { type: 'string' }, comment_id: { type: 'string' }, confirmed: { type: 'boolean' } }, required: ['identifier', 'comment_id', 'confirmed'] } },

  // ----- 5. Milestones -----
  { name: 'huly_list_milestones', description: 'List milestones in a project.', inputSchema: { type: 'object', properties: { project: { type: 'string' } }, required: ['project'] } },
  { name: 'huly_get_milestone', description: 'Get a milestone.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, milestone: { type: 'string' } }, required: ['project', 'milestone'] } },
  { name: 'huly_create_milestone', description: 'Create a milestone.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, label: { type: 'string' }, target_date: { type: 'string' }, description: { type: 'string' } }, required: ['project', 'label', 'target_date'] } },
  { name: 'huly_update_milestone', description: 'Update a milestone.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, milestone: { type: 'string' }, label: { type: 'string' }, target_date: { type: 'string' }, status: { type: 'string' }, description: { type: 'string' } }, required: ['project', 'milestone'] } },
  { name: 'huly_delete_milestone', description: 'Delete a milestone.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, milestone: { type: 'string' }, confirmed: { type: 'boolean' } }, required: ['project', 'milestone', 'confirmed'] } },

  // ----- 6. Components -----
  { name: 'huly_list_components', description: 'List components in a project.', inputSchema: { type: 'object', properties: { project: { type: 'string' } }, required: ['project'] } },
  { name: 'huly_get_component', description: 'Get a component.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, component: { type: 'string' } }, required: ['project', 'component'] } },
  { name: 'huly_create_component', description: 'Create a component.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, label: { type: 'string' }, description: { type: 'string' } }, required: ['project', 'label'] } },
  { name: 'huly_update_component', description: 'Update a component.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, component: { type: 'string' }, label: { type: 'string' }, description: { type: 'string' } }, required: ['project', 'component'] } },
  { name: 'huly_delete_component', description: 'Delete a component.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, component: { type: 'string' }, confirmed: { type: 'boolean' } }, required: ['project', 'component', 'confirmed'] } },

  // ----- 7. Issue Templates -----
  { name: 'huly_list_issue_templates', description: 'List issue templates in a project.', inputSchema: { type: 'object', properties: { project: { type: 'string' } }, required: ['project'] } },

  // ----- 8. Labels -----
  { name: 'huly_list_labels', description: 'List global labels.', inputSchema: { type: 'object', properties: { category: { type: 'string' }, limit: { type: 'number' } } } },
  { name: 'huly_create_label', description: 'Create a global label.', inputSchema: { type: 'object', properties: { title: { type: 'string' }, color: { type: 'number' }, category: { type: 'string' } }, required: ['title'] } },
  { name: 'huly_update_label', description: 'Update a label.', inputSchema: { type: 'object', properties: { label: { type: 'string' }, title: { type: 'string' }, color: { type: 'number' } }, required: ['label'] } },
  { name: 'huly_delete_label', description: 'Delete a label.', inputSchema: { type: 'object', properties: { label: { type: 'string' }, confirmed: { type: 'boolean' } }, required: ['label', 'confirmed'] } },
  { name: 'huly_list_tag_categories', description: 'List tag categories.', inputSchema: { type: 'object', properties: { limit: { type: 'number' } } } },
  { name: 'huly_create_tag_category', description: 'Create a tag category.', inputSchema: { type: 'object', properties: { label: { type: 'string' }, target_class: { type: 'string' }, description: { type: 'string' }, default: { type: 'boolean' } }, required: ['label'] } },
  { name: 'huly_update_tag_category', description: 'Update a tag category.', inputSchema: { type: 'object', properties: { category_id: { type: 'string' }, label: { type: 'string' }, description: { type: 'string' } }, required: ['category_id'] } },
  { name: 'huly_delete_tag_category', description: 'Delete a tag category.', inputSchema: { type: 'object', properties: { category_id: { type: 'string' }, confirmed: { type: 'boolean' } }, required: ['category_id', 'confirmed'] } },

  // ----- 9. Time Tracking -----
  { name: 'huly_log_time', description: 'Log time on an issue.', inputSchema: { type: 'object', properties: { identifier: { type: 'string' }, minutes: { type: 'number' }, description: { type: 'string' } }, required: ['identifier', 'minutes'] } },
  { name: 'huly_start_timer', description: 'Start a timer on an issue.', inputSchema: { type: 'object', properties: { identifier: { type: 'string' } }, required: ['identifier'] } },
  { name: 'huly_stop_timer', description: 'Stop the current timer.', inputSchema: { type: 'object', properties: { identifier: { type: 'string' }, description: { type: 'string' } } } },
  { name: 'huly_get_time_report', description: 'Time report for one issue.', inputSchema: { type: 'object', properties: { identifier: { type: 'string' } }, required: ['identifier'] } },
  { name: 'huly_get_detailed_time_report', description: 'Detailed time report grouped by issue + assignee.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, from: { type: 'number' }, to: { type: 'number' }, assignee: { type: 'string' } } } },
  { name: 'huly_list_time_spend_reports', description: 'List time spend reports.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, from: { type: 'number' }, to: { type: 'number' } } } },

  // ----- 10. Documents & Teamspaces -----
  { name: 'huly_list_teamspaces', description: 'List teamspaces.', inputSchema: { type: 'object', properties: { limit: { type: 'number' } } } },
  { name: 'huly_get_teamspace', description: 'Get a teamspace.', inputSchema: { type: 'object', properties: { teamspace: { type: 'string' } }, required: ['teamspace'] } },
  { name: 'huly_create_teamspace', description: 'Create a teamspace.', inputSchema: { type: 'object', properties: { name: { type: 'string' }, description: { type: 'string' }, private: { type: 'boolean' } }, required: ['name'] } },
  { name: 'huly_update_teamspace', description: 'Update a teamspace.', inputSchema: { type: 'object', properties: { teamspace: { type: 'string' }, name: { type: 'string' }, description: { type: 'string' }, archived: { type: 'boolean' } }, required: ['teamspace'] } },
  { name: 'huly_delete_teamspace', description: 'Delete a teamspace.', inputSchema: { type: 'object', properties: { teamspace: { type: 'string' }, confirmed: { type: 'boolean' } }, required: ['teamspace', 'confirmed'] } },
  { name: 'huly_list_documents', description: 'List documents in a teamspace.', inputSchema: { type: 'object', properties: { teamspace: { type: 'string' }, limit: { type: 'number' } }, required: ['teamspace'] } },
  { name: 'huly_get_document', description: 'Get document content.', inputSchema: { type: 'object', properties: { teamspace: { type: 'string' }, document: { type: 'string' } }, required: ['teamspace', 'document'] } },
  { name: 'huly_create_document', description: 'Create a document.', inputSchema: { type: 'object', properties: { teamspace: { type: 'string' }, title: { type: 'string' }, content: { type: 'string' }, parent: { type: 'string' } }, required: ['teamspace', 'title'] } },
  { name: 'huly_edit_document', description: 'Edit a document.', inputSchema: { type: 'object', properties: { teamspace: { type: 'string' }, document: { type: 'string' }, title: { type: 'string' }, content: { type: 'string' }, old_text: { type: 'string' }, new_text: { type: 'string' }, replace_all: { type: 'boolean' } }, required: ['teamspace', 'document'] } },
  { name: 'huly_delete_document', description: 'Delete a document.', inputSchema: { type: 'object', properties: { teamspace: { type: 'string' }, document: { type: 'string' }, confirmed: { type: 'boolean' } }, required: ['teamspace', 'document', 'confirmed'] } },
  { name: 'huly_link_document_to_issue', description: 'Link a document to an issue.', inputSchema: { type: 'object', properties: { teamspace: { type: 'string' }, document: { type: 'string' }, identifier: { type: 'string' } }, required: ['teamspace', 'document', 'identifier'] } },
  { name: 'huly_unlink_document_from_issue', description: 'Unlink a document from an issue.', inputSchema: { type: 'object', properties: { teamspace: { type: 'string' }, document: { type: 'string' }, identifier: { type: 'string' } }, required: ['teamspace', 'document', 'identifier'] } },
  { name: 'huly_list_inline_comments', description: 'List inline comments on a document.', inputSchema: { type: 'object', properties: { teamspace: { type: 'string' }, document: { type: 'string' }, limit: { type: 'number' } }, required: ['teamspace', 'document'] } },

  // ----- 14. Calendar -----
  { name: 'huly_list_calendars', description: 'List calendars.', inputSchema: { type: 'object', properties: {} } },
  { name: 'huly_create_event', description: 'Create a calendar event.', inputSchema: { type: 'object', properties: { title: { type: 'string' }, date: { type: 'number' }, due_date: { type: 'number' }, description: { type: 'string' }, location: { type: 'string' }, all_day: { type: 'boolean' }, participants: { type: 'array', items: { type: 'string' } }, visibility: { type: 'string' }, calendar: { type: 'string' } }, required: ['title', 'date'] } },
  { name: 'huly_list_events', description: 'List events.', inputSchema: { type: 'object', properties: { from: { type: 'number' }, to: { type: 'number' }, limit: { type: 'number' } } } },
  { name: 'huly_get_event', description: 'Get an event.', inputSchema: { type: 'object', properties: { event_id: { type: 'string' } }, required: ['event_id'] } },
  { name: 'huly_update_event', description: 'Update an event.', inputSchema: { type: 'object', properties: { event_id: { type: 'string' }, title: { type: 'string' }, date: { type: 'number' }, due_date: { type: 'number' }, description: { type: 'string' }, location: { type: 'string' }, all_day: { type: 'boolean' }, visibility: { type: 'string' } }, required: ['event_id'] } },
  { name: 'huly_delete_event', description: 'Delete an event.', inputSchema: { type: 'object', properties: { event_id: { type: 'string' }, confirmed: { type: 'boolean' } }, required: ['event_id', 'confirmed'] } },
  { name: 'huly_create_recurring_event', description: 'Create a recurring event (RRULE).', inputSchema: { type: 'object', properties: { title: { type: 'string' }, start_date: { type: 'number' }, due_date: { type: 'number' }, description: { type: 'string' }, location: { type: 'string' }, all_day: { type: 'boolean' }, participants: { type: 'array', items: { type: 'string' } }, visibility: { type: 'string' }, time_zone: { type: 'string' }, calendar: { type: 'string' }, rules: { type: 'array', items: { type: 'object' } } }, required: ['title', 'start_date', 'rules'] } },
  { name: 'huly_list_recurring_events', description: 'List recurring events.', inputSchema: { type: 'object', properties: { limit: { type: 'number' } } } },
  { name: 'huly_list_event_instances', description: 'List instances of a recurring event.', inputSchema: { type: 'object', properties: { recurring_event_id: { type: 'string' }, from: { type: 'number' }, to: { type: 'number' }, limit: { type: 'number' } }, required: ['recurring_event_id'] } },
  { name: 'huly_create_work_slot', description: 'Create a scheduled work slot for a Todo.', inputSchema: { type: 'object', properties: { todo_id: { type: 'string' }, date: { type: 'number' }, due_date: { type: 'number' } }, required: ['todo_id', 'date', 'due_date'] } },
  { name: 'huly_list_work_slots', description: 'List scheduled work slots.', inputSchema: { type: 'object', properties: { employee: { type: 'string' }, from: { type: 'number' }, to: { type: 'number' }, limit: { type: 'number' } } } },

  // ----- 18. Notifications (subset already wired) -----
  { name: 'huly_list_notifications', description: 'List inbox notifications.', inputSchema: { type: 'object', properties: { unread_only: { type: 'boolean' }, limit: { type: 'number' } } } },
  { name: 'huly_mark_all_read', description: 'Mark all notifications read.', inputSchema: { type: 'object', properties: {} } },

  // ----- 19. Test Management -----
  { name: 'huly_list_test_projects', description: 'List QMS test projects.', inputSchema: { type: 'object', properties: { limit: { type: 'number' } } } },
  { name: 'huly_create_test_suite', description: 'Create a test suite.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, name: { type: 'string' }, description: { type: 'string' }, parent: { type: 'string' } }, required: ['project', 'name'] } },
  { name: 'huly_list_test_suites', description: 'List test suites in a project.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, parent: { type: 'string' }, limit: { type: 'number' } }, required: ['project'] } },
  { name: 'huly_get_test_suite', description: 'Get a test suite.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, suite: { type: 'string' } }, required: ['project', 'suite'] } },
  { name: 'huly_update_test_suite', description: 'Update a test suite.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, suite: { type: 'string' }, name: { type: 'string' }, description: { type: 'string' } }, required: ['project', 'suite'] } },
  { name: 'huly_delete_test_suite', description: 'Delete a test suite.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, suite: { type: 'string' }, confirmed: { type: 'boolean' } }, required: ['project', 'suite', 'confirmed'] } },
  { name: 'huly_create_test_case', description: 'Create a test case.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, suite: { type: 'string' }, name: { type: 'string' }, description: { type: 'string' }, type: { type: 'string' }, priority: { type: 'string' }, status: { type: 'string' }, assignee: { type: 'string' } }, required: ['project', 'suite', 'name'] } },
  { name: 'huly_list_test_cases', description: 'List test cases in a project.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, suite: { type: 'string' }, assignee: { type: 'string' }, limit: { type: 'number' } }, required: ['project'] } },
  { name: 'huly_get_test_case', description: 'Get a test case.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, test_case: { type: 'string' } }, required: ['project', 'test_case'] } },
  { name: 'huly_update_test_case', description: 'Update a test case.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, test_case: { type: 'string' }, name: { type: 'string' }, description: { type: 'string' }, type: { type: 'string' }, priority: { type: 'string' }, status: { type: 'string' }, assignee: { type: 'string' } }, required: ['project', 'test_case'] } },
  { name: 'huly_delete_test_case', description: 'Delete a test case.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, test_case: { type: 'string' }, confirmed: { type: 'boolean' } }, required: ['project', 'test_case', 'confirmed'] } },
  { name: 'huly_create_test_plan', description: 'Create a test plan.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, name: { type: 'string' }, description: { type: 'string' } }, required: ['project', 'name'] } },
  { name: 'huly_list_test_plans', description: 'List test plans.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, limit: { type: 'number' } }, required: ['project'] } },
  { name: 'huly_get_test_plan', description: 'Get a test plan with items.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, plan: { type: 'string' } }, required: ['project', 'plan'] } },
  { name: 'huly_update_test_plan', description: 'Update a test plan.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, plan: { type: 'string' }, name: { type: 'string' }, description: { type: 'string' } }, required: ['project', 'plan'] } },
  { name: 'huly_delete_test_plan', description: 'Delete a test plan.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, plan: { type: 'string' }, confirmed: { type: 'boolean' } }, required: ['project', 'plan', 'confirmed'] } },
  { name: 'huly_add_test_plan_item', description: 'Add a test case to a plan.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, plan: { type: 'string' }, test_case: { type: 'string' }, assignee: { type: 'string' } }, required: ['project', 'plan', 'test_case'] } },
  { name: 'huly_remove_test_plan_item', description: 'Remove an item from a plan.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, plan: { type: 'string' }, item: { type: 'string' } }, required: ['project', 'plan', 'item'] } },
  { name: 'huly_run_test_plan', description: 'Execute a test plan (create run + results).', inputSchema: { type: 'object', properties: { project: { type: 'string' }, plan: { type: 'string' }, run_name: { type: 'string' }, due_date: { type: 'number' } }, required: ['project', 'plan'] } },
  { name: 'huly_create_test_run', description: 'Create a test run manually.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, name: { type: 'string' }, description: { type: 'string' }, due_date: { type: 'number' } }, required: ['project', 'name'] } },
  { name: 'huly_list_test_runs', description: 'List test runs.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, limit: { type: 'number' } }, required: ['project'] } },
  { name: 'huly_get_test_run', description: 'Get a test run with results.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, run: { type: 'string' } }, required: ['project', 'run'] } },
  { name: 'huly_update_test_run', description: 'Update a test run.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, run: { type: 'string' }, name: { type: 'string' }, description: { type: 'string' }, due_date: { type: 'number' } }, required: ['project', 'run'] } },
  { name: 'huly_delete_test_run', description: 'Delete a test run.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, run: { type: 'string' }, confirmed: { type: 'boolean' } }, required: ['project', 'run', 'confirmed'] } },
  { name: 'huly_create_test_result', description: 'Record a test result.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, run: { type: 'string' }, test_case: { type: 'string' }, name: { type: 'string' }, status: { type: 'string' }, assignee: { type: 'string' } }, required: ['project', 'run', 'test_case'] } },
  { name: 'huly_list_test_results', description: 'List test results in a run.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, run: { type: 'string' }, limit: { type: 'number' } }, required: ['project', 'run'] } },
  { name: 'huly_get_test_result', description: 'Get a test result.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, result: { type: 'string' } }, required: ['project', 'result'] } },
  { name: 'huly_update_test_result', description: 'Update a test result.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, result: { type: 'string' }, status: { type: 'string' }, assignee: { type: 'string' }, description: { type: 'string' } }, required: ['project', 'result'] } },
  { name: 'huly_delete_test_result', description: 'Delete a test result.', inputSchema: { type: 'object', properties: { project: { type: 'string' }, result: { type: 'string' }, confirmed: { type: 'boolean' } }, required: ['project', 'result', 'confirmed'] } },

  // ----- 20. Cards -----
  { name: 'huly_list_card_spaces', description: 'List card spaces.', inputSchema: { type: 'object', properties: { include_archived: { type: 'boolean' }, limit: { type: 'number' } } } },
  { name: 'huly_list_master_tags', description: 'List master tags for a card space.', inputSchema: { type: 'object', properties: { card_space: { type: 'string' } }, required: ['card_space'] } },
  { name: 'huly_create_card', description: 'Create a card.', inputSchema: { type: 'object', properties: { card_space: { type: 'string' }, type: { type: 'string' }, title: { type: 'string' }, content: { type: 'string' }, parent: { type: 'string' } }, required: ['card_space', 'type', 'title'] } },
  { name: 'huly_list_cards', description: 'List cards in a space.', inputSchema: { type: 'object', properties: { card_space: { type: 'string' }, type: { type: 'string' }, title_search: { type: 'string' }, title_regex: { type: 'string' }, content_search: { type: 'string' }, limit: { type: 'number' } }, required: ['card_space'] } },
  { name: 'huly_get_card', description: 'Get card details + content.', inputSchema: { type: 'object', properties: { card_space: { type: 'string' }, card: { type: 'string' } }, required: ['card_space', 'card'] } },
  { name: 'huly_update_card', description: 'Update card title/content.', inputSchema: { type: 'object', properties: { card_space: { type: 'string' }, card: { type: 'string' }, title: { type: 'string' }, content: { type: 'string' } }, required: ['card_space', 'card'] } },
  { name: 'huly_delete_card', description: 'Delete a card.', inputSchema: { type: 'object', properties: { card_space: { type: 'string' }, card: { type: 'string' }, confirmed: { type: 'boolean' } }, required: ['card_space', 'card', 'confirmed'] } },

  // ----- 21. Attachments & Files -----
  { name: 'huly_upload_file', description: 'Upload a file blob. One source: file_path | file_url | data(base64).', inputSchema: { type: 'object', properties: { filename: { type: 'string' }, content_type: { type: 'string' }, file_path: { type: 'string' }, file_url: { type: 'string' }, data: { type: 'string' } }, required: ['filename', 'content_type'] } },
  { name: 'huly_add_attachment', description: 'Attach a file to any object.', inputSchema: { type: 'object', properties: { object_id: { type: 'string' }, object_class: { type: 'string' }, space: { type: 'string' }, filename: { type: 'string' }, content_type: { type: 'string' }, file_path: { type: 'string' }, file_url: { type: 'string' }, data: { type: 'string' }, description: { type: 'string' }, pinned: { type: 'boolean' } }, required: ['object_id', 'object_class', 'space', 'filename', 'content_type'] } },
  { name: 'huly_add_issue_attachment', description: 'Attach a file to an issue.', inputSchema: { type: 'object', properties: { identifier: { type: 'string' }, filename: { type: 'string' }, content_type: { type: 'string' }, file_path: { type: 'string' }, file_url: { type: 'string' }, data: { type: 'string' }, description: { type: 'string' }, pinned: { type: 'boolean' } }, required: ['identifier', 'content_type'] } },
  { name: 'huly_add_document_attachment', description: 'Attach a file to a document.', inputSchema: { type: 'object', properties: { teamspace: { type: 'string' }, document: { type: 'string' }, filename: { type: 'string' }, content_type: { type: 'string' }, file_path: { type: 'string' }, file_url: { type: 'string' }, data: { type: 'string' }, description: { type: 'string' }, pinned: { type: 'boolean' } }, required: ['teamspace', 'document', 'content_type'] } },
  { name: 'huly_list_attachments', description: 'List attachments on an object.', inputSchema: { type: 'object', properties: { object_id: { type: 'string' }, object_class: { type: 'string' }, limit: { type: 'number' } }, required: ['object_id'] } },
  { name: 'huly_get_attachment', description: 'Get attachment details.', inputSchema: { type: 'object', properties: { attachment_id: { type: 'string' } }, required: ['attachment_id'] } },
  { name: 'huly_download_attachment', description: 'Get download URL for an attachment.', inputSchema: { type: 'object', properties: { attachment_id: { type: 'string' } }, required: ['attachment_id'] } },
  { name: 'huly_update_attachment', description: 'Update attachment description/pin.', inputSchema: { type: 'object', properties: { attachment_id: { type: 'string' }, description: { type: 'string' }, pinned: { type: 'boolean' } }, required: ['attachment_id'] } },
  { name: 'huly_delete_attachment', description: 'Delete an attachment.', inputSchema: { type: 'object', properties: { attachment_id: { type: 'string' }, confirmed: { type: 'boolean' } }, required: ['attachment_id', 'confirmed'] } },
  { name: 'huly_pin_attachment', description: 'Pin or unpin an attachment.', inputSchema: { type: 'object', properties: { attachment_id: { type: 'string' }, pinned: { type: 'boolean' } }, required: ['attachment_id', 'pinned'] } },

  // ----- 22. Custom Fields -----
  { name: 'huly_list_custom_fields', description: 'List custom field definitions.', inputSchema: { type: 'object', properties: { target_class: { type: 'string' }, limit: { type: 'number' } } } },
  { name: 'huly_get_custom_field_values', description: 'Read all field values from an object.', inputSchema: { type: 'object', properties: { object_id: { type: 'string' }, object_class: { type: 'string' } }, required: ['object_id', 'object_class'] } },
  { name: 'huly_set_custom_field', description: 'Set a custom field value.', inputSchema: { type: 'object', properties: { object_id: { type: 'string' }, object_class: { type: 'string' }, field_id: { type: 'string' }, value: { type: 'string' } }, required: ['object_id', 'object_class', 'field_id', 'value'] } },

  // ----- 23. Activity & Search -----
  { name: 'huly_list_activity', description: 'Audit trail for an object.', inputSchema: { type: 'object', properties: { object_id: { type: 'string' }, object_class: { type: 'string' }, limit: { type: 'number' } }, required: ['object_id'] } },
  { name: 'huly_search', description: 'Full-text search across the workspace.', inputSchema: { type: 'object', properties: { query: { type: 'string' }, limit: { type: 'number' } }, required: ['query'] } },
]

type I = Record<string, any>

async function handleTool(name: string, i: I) {
  switch (name) {
    // 1. Workspace
    case 'huly_workspace_info':
      return ok(await run(() => cmdInfo()))

    // 2. Projects
    case 'huly_list_projects': {
      const f: I = {}; if (i.limit) f.limit = String(i.limit)
      return ok(await run(() => cmdProjects(f)))
    }
    case 'huly_get_project':
      return ok(await run(() => cmdGetProject([i.project], {})))
    case 'huly_create_project': {
      const f: I = { identifier: i.identifier }
      if (i.description) f.description = i.description
      if (i.private) f.private = true
      return ok(await run(() => cmdCreateProject([i.name], f)))
    }
    case 'huly_update_project': {
      const f: I = {}
      if (i.name) f.name = i.name
      if (i.description !== undefined) f.description = i.description ?? 'null'
      return ok(await run(() => cmdUpdateProject([i.project], f)))
    }
    case 'huly_delete_project':
      if (!i.confirmed) throw new CliError('Set confirmed: true to delete.')
      return ok(await run(() => cmdDeleteProject([i.project], { yes: true })))
    case 'huly_get_project_type':
      return ok(await run(() => cmdGetProjectType([i.project], {})))
    case 'huly_list_task_types':
      return ok(await run(() => cmdListTaskTypes([i.project], {})))
    case 'huly_create_task_type': {
      const f: I = {}
      if (i.description) f.description = i.description
      if (i.icon) f.icon = i.icon
      if (i.color !== undefined) f.color = String(i.color)
      return ok(await run(() => cmdCreateTaskType([i.project, i.name], f)))
    }
    case 'huly_list_statuses':
      return ok(await run(() => cmdStatuses([i.project], {})))
    case 'huly_create_issue_status': {
      const f: I = {}
      if (i.category) f.category = i.category
      if (i.description) f.description = i.description
      if (i.color !== undefined) f.color = String(i.color)
      return ok(await run(() => cmdCreateIssueStatus([i.project, i.name], f)))
    }

    // 3. Issues
    case 'huly_list_issues': {
      const pos = i.project ? [i.project] : []
      const f: I = {}
      if (i.status) f.status = i.status
      if (i.assignee) f.assignee = i.assignee
      if (i.priority) f.priority = i.priority
      if (i.title_search) f['title-search'] = i.title_search
      if (i.parent) f.parent = i.parent
      if (i.top_level) f['top-level'] = true
      if (i.limit) f.limit = String(i.limit)
      return ok(await run(() => cmdIssues(pos, f)))
    }
    case 'huly_get_issue':
      return ok(await run(() => cmdIssue([i.identifier], {})))
    case 'huly_get_issues': {
      const ids: string[] = Array.isArray(i.identifiers) ? i.identifiers : []
      if (ids.length === 0) return ok([])
      const client = await getClient()
      const results = await Promise.all(ids.map(async (id) => {
        try {
          return { identifier: id, issue: await resolveIssue(client, id) }
        } catch (e: any) {
          return { identifier: id, error: e?.message ?? String(e) }
        }
      }))
      return ok(results)
    }
    case 'huly_create_issue': {
      const f: I = {}
      if (i.description) f.description = i.description
      if (i.priority) f.priority = i.priority
      if (i.assignee) f.assignee = i.assignee
      if (i.parent) f.parent = i.parent
      if (i.estimation) f.estimation = String(i.estimation)
      if (i.milestone) f.milestone = i.milestone
      if (i.component) f.component = i.component
      if (i.status) f.status = i.status
      if (i.due_date) f['due-date'] = String(i.due_date)
      return ok(await run(() => cmdCreateIssue([i.project, i.title], f)))
    }
    case 'huly_update_issue': {
      const f: I = {}
      if (i.title) f.title = i.title
      if (i.description !== undefined) f.description = i.description
      if (i.priority) f.priority = i.priority
      if (i.status) f.status = i.status
      if (i.assignee !== undefined) f.assignee = String(i.assignee ?? 'null')
      if (i.estimation !== undefined) f.estimation = String(i.estimation ?? 'null')
      if (i.milestone !== undefined) f.milestone = String(i.milestone ?? 'null')
      if (i.component !== undefined) f.component = String(i.component ?? 'null')
      if (i.due_date !== undefined) f['due-date'] = String(i.due_date ?? 'null')
      return ok(await run(() => cmdUpdateIssue([i.identifier], f)))
    }
    case 'huly_delete_issue':
      if (!i.confirmed) throw new CliError('Set confirmed: true to delete.')
      return ok(await run(() => cmdDeleteIssue([i.identifier], { yes: true })))
    case 'huly_create_issues':
      return ok(await batchCreateIssues(Array.isArray(i.creates) ? i.creates : []))
    case 'huly_update_issues':
      return ok(await batchUpdateIssues(Array.isArray(i.updates) ? i.updates : []))
    case 'huly_delete_issues':
      if (!i.confirmed) throw new CliError('Set confirmed: true to delete.')
      return ok(await batchDeleteIssues(Array.isArray(i.identifiers) ? i.identifiers : []))
    case 'huly_move_issue': {
      const f: I = {}
      if (i.top_level) f['top-level'] = true
      if (i.parent) f.parent = i.parent
      return ok(await run(() => cmdMoveIssue([i.identifier], f)))
    }
    case 'huly_set_milestone':
      return ok(await run(() => cmdSetMilestone([i.identifier, i.milestone ?? 'null'], {})))
    case 'huly_set_component':
      return ok(await run(() => cmdSetComponent([i.identifier, i.component ?? 'null'], {})))
    case 'huly_add_issue_label': {
      const f: I = {}
      if (i.color !== undefined) f.color = String(i.color)
      return ok(await run(() => cmdAddLabel([i.identifier, i.label], f)))
    }
    case 'huly_remove_issue_label':
      return ok(await run(() => cmdRemoveLabel([i.identifier, i.label], {})))
    case 'huly_add_issue_relation':
      return ok(await run(() => cmdAddRelation([i.identifier, i.target], { type: i.type })))
    case 'huly_list_issue_relations':
      return ok(await run(() => cmdListRelations([i.identifier], {})))
    case 'huly_remove_issue_relation':
      return ok(await run(() => cmdRemoveRelation([i.identifier, i.target], { type: i.type })))

    // 4. Comments
    case 'huly_add_comment':
      return ok(await run(() => cmdAddComment([i.identifier, i.body], {})))
    case 'huly_list_comments': {
      const f: I = {}; if (i.limit) f.limit = String(i.limit)
      return ok(await run(() => cmdListComments([i.identifier], f)))
    }
    case 'huly_update_comment':
      return ok(await run(() => cmdUpdateComment([i.identifier, i.comment_id, i.body], {})))
    case 'huly_delete_comment':
      if (!i.confirmed) throw new CliError('Set confirmed: true to delete.')
      return ok(await run(() => cmdDeleteComment([i.identifier, i.comment_id], { yes: true })))

    // 5. Milestones
    case 'huly_list_milestones':
      return ok(await run(() => cmdMilestones([i.project], {})))
    case 'huly_get_milestone':
      return ok(await run(() => cmdGetMilestone([i.project, i.milestone], {})))
    case 'huly_create_milestone': {
      const ms = new Date(i.target_date).getTime()
      if (isNaN(ms)) throw new CliError(`Invalid target_date: ${i.target_date}`)
      const f: I = { 'target-date': String(ms) }
      if (i.description) f.description = i.description
      return ok(await run(() => cmdCreateMilestone([i.project, i.label], f)))
    }
    case 'huly_update_milestone': {
      const f: I = {}
      if (i.label) f.label = i.label
      if (i.target_date) {
        const ms = new Date(i.target_date).getTime()
        if (!isNaN(ms)) f['target-date'] = String(ms)
      }
      if (i.status) f.status = i.status
      if (i.description !== undefined) f.description = i.description
      return ok(await run(() => cmdUpdateMilestone([i.project, i.milestone], f)))
    }
    case 'huly_delete_milestone':
      if (!i.confirmed) throw new CliError('Set confirmed: true to delete.')
      return ok(await run(() => cmdDeleteMilestone([i.project, i.milestone], { yes: true })))

    // 6. Components
    case 'huly_list_components':
      return ok(await run(() => cmdComponents([i.project], {})))
    case 'huly_get_component':
      return ok(await run(() => cmdGetComponent([i.project, i.component], {})))
    case 'huly_create_component': {
      const f: I = {}; if (i.description) f.description = i.description
      return ok(await run(() => cmdCreateComponent([i.project, i.label], f)))
    }
    case 'huly_update_component': {
      const f: I = {}
      if (i.label) f.label = i.label
      if (i.description !== undefined) f.description = i.description
      return ok(await run(() => cmdUpdateComponent([i.project, i.component], f)))
    }
    case 'huly_delete_component':
      if (!i.confirmed) throw new CliError('Set confirmed: true to delete.')
      return ok(await run(() => cmdDeleteComponent([i.project, i.component], { yes: true })))

    // 7. Issue Templates
    case 'huly_list_issue_templates':
      return ok(await run(() => cmdTemplates([i.project], {})))

    // 8. Labels
    case 'huly_list_labels': {
      const f: I = {}
      if (i.category) f.category = i.category
      if (i.limit) f.limit = String(i.limit)
      return ok(await run(() => cmdLabels(f)))
    }
    case 'huly_create_label': {
      const f: I = {}
      if (i.color !== undefined) f.color = String(i.color)
      if (i.category) f.category = i.category
      return ok(await run(() => cmdCreateLabel([i.title], f)))
    }
    case 'huly_update_label': {
      const f: I = {}
      if (i.title) f.title = i.title
      if (i.color !== undefined) f.color = String(i.color)
      return ok(await run(() => cmdUpdateLabel([i.label], f)))
    }
    case 'huly_delete_label':
      if (!i.confirmed) throw new CliError('Set confirmed: true to delete.')
      return ok(await run(() => cmdDeleteLabel([i.label], { yes: true })))
    case 'huly_list_tag_categories': {
      const f: I = {}; if (i.limit) f.limit = String(i.limit)
      return ok(await run(() => cmdListTagCategories(f)))
    }
    case 'huly_create_tag_category': {
      const f: I = {}
      if (i.target_class) f['target-class'] = i.target_class
      if (i.description) f.description = i.description
      if (i.default) f.default = true
      return ok(await run(() => cmdCreateTagCategory([i.label], f)))
    }
    case 'huly_update_tag_category': {
      const f: I = {}
      if (i.label) f.label = i.label
      if (i.description !== undefined) f.description = i.description
      return ok(await run(() => cmdUpdateTagCategory([i.category_id], f)))
    }
    case 'huly_delete_tag_category':
      if (!i.confirmed) throw new CliError('Set confirmed: true to delete.')
      return ok(await run(() => cmdDeleteTagCategory([i.category_id], { yes: true })))

    // 9. Time
    case 'huly_log_time': {
      const f: I = {}; if (i.description) f.description = i.description
      return ok(await run(() => cmdLogTime([i.identifier, String(i.minutes)], f)))
    }
    case 'huly_start_timer':
      return ok(await run(() => cmdStartTimer([i.identifier], {})))
    case 'huly_stop_timer': {
      const f: I = {}; if (i.description) f.description = i.description
      return ok(await run(() => cmdStopTimer(i.identifier ? [i.identifier] : [], f)))
    }
    case 'huly_get_time_report':
      return ok(await run(() => cmdGetTimeReport([i.identifier], {})))
    case 'huly_get_detailed_time_report': {
      const f: I = {}
      if (i.from) f.from = String(i.from)
      if (i.to) f.to = String(i.to)
      if (i.assignee) f.assignee = i.assignee
      return ok(await run(() => cmdGetDetailedTimeReport(i.project ? [i.project] : [], f)))
    }
    case 'huly_list_time_spend_reports': {
      const f: I = {}
      if (i.from) f.from = String(i.from)
      if (i.to) f.to = String(i.to)
      return ok(await run(() => cmdTimeReport(i.project ? [i.project] : [], f)))
    }

    // 10. Documents & Teamspaces
    case 'huly_list_teamspaces': {
      const f: I = {}; if (i.limit) f.limit = String(i.limit)
      return ok(await run(() => cmdTeamspaces(f)))
    }
    case 'huly_get_teamspace':
      return ok(await run(() => cmdGetTeamspace([i.teamspace], {})))
    case 'huly_create_teamspace': {
      const f: I = {}
      if (i.description) f.description = i.description
      if (i.private) f.private = true
      return ok(await run(() => cmdCreateTeamspace([i.name], f)))
    }
    case 'huly_update_teamspace': {
      const f: I = {}
      if (i.name) f.name = i.name
      if (i.description !== undefined) f.description = i.description
      if (i.archived) f.archived = true
      return ok(await run(() => cmdUpdateTeamspace([i.teamspace], f)))
    }
    case 'huly_delete_teamspace':
      if (!i.confirmed) throw new CliError('Set confirmed: true to delete.')
      return ok(await run(() => cmdDeleteTeamspace([i.teamspace], { yes: true })))
    case 'huly_list_documents': {
      const f: I = {}; if (i.limit) f.limit = String(i.limit)
      return ok(await run(() => cmdDocuments([i.teamspace], f)))
    }
    case 'huly_get_document':
      return ok(await run(() => cmdGetDocument([i.teamspace, i.document], {})))
    case 'huly_create_document': {
      const f: I = {}
      if (i.content) f.content = i.content
      if (i.parent) f.parent = i.parent
      return ok(await run(() => cmdCreateDocument([i.teamspace, i.title], f)))
    }
    case 'huly_edit_document': {
      const f: I = {}
      if (i.title) f.title = i.title
      if (i.content) f.content = i.content
      if (i.old_text !== undefined) f.old = i.old_text
      if (i.new_text !== undefined) f.new = i.new_text
      if (i.replace_all) f['replace-all'] = true
      return ok(await run(() => cmdEditDocument([i.teamspace, i.document], f)))
    }
    case 'huly_delete_document':
      if (!i.confirmed) throw new CliError('Set confirmed: true to delete.')
      return ok(await run(() => cmdDeleteDocument([i.teamspace, i.document], { yes: true })))
    case 'huly_link_document_to_issue':
      return ok(await run(() => cmdLinkDocumentToIssue([i.teamspace, i.document, i.identifier], {})))
    case 'huly_unlink_document_from_issue':
      return ok(await run(() => cmdUnlinkDocumentFromIssue([i.teamspace, i.document, i.identifier], {})))
    case 'huly_list_inline_comments': {
      const f: I = {}; if (i.limit) f.limit = String(i.limit)
      return ok(await run(() => cmdListInlineComments([i.teamspace, i.document], f)))
    }

    // 14. Calendar
    case 'huly_list_calendars':
      return ok(await run(() => cmdListCalendars({})))
    case 'huly_create_event': {
      const f: I = { date: String(i.date) }
      if (i.due_date) f['due-date'] = String(i.due_date)
      if (i.description) f.description = i.description
      if (i.location) f.location = i.location
      if (i.all_day) f['all-day'] = true
      if (i.visibility) f.visibility = i.visibility
      if (Array.isArray(i.participants)) f.participants = i.participants.join(',')
      if (i.calendar) f.calendar = i.calendar
      return ok(await run(() => cmdCreateEvent([i.title], f)))
    }
    case 'huly_list_events': {
      const f: I = {}
      if (i.from) f.from = String(i.from)
      if (i.to) f.to = String(i.to)
      if (i.limit) f.limit = String(i.limit)
      return ok(await run(() => cmdListEvents([], f)))
    }
    case 'huly_get_event':
      return ok(await run(() => cmdGetEvent([i.event_id], {})))
    case 'huly_update_event': {
      const f: I = {}
      if (i.title) f.title = i.title
      if (i.date) f.date = String(i.date)
      if (i.due_date) f['due-date'] = String(i.due_date)
      if (i.description !== undefined) f.description = i.description
      if (i.location !== undefined) f.location = i.location
      if (i.all_day !== undefined) f['all-day'] = Boolean(i.all_day)
      if (i.visibility) f.visibility = i.visibility
      return ok(await run(() => cmdUpdateEvent([i.event_id], f)))
    }
    case 'huly_delete_event':
      if (!i.confirmed) throw new CliError('Set confirmed: true to delete.')
      return ok(await run(() => cmdDeleteEvent([i.event_id], { yes: true })))
    case 'huly_create_recurring_event': {
      const f: I = {
        'start-date': String(i.start_date),
        rules: JSON.stringify(i.rules),
      }
      if (i.due_date) f['due-date'] = String(i.due_date)
      if (i.description) f.description = i.description
      if (i.location) f.location = i.location
      if (i.all_day) f['all-day'] = true
      if (Array.isArray(i.participants)) f.participants = i.participants.join(',')
      if (i.visibility) f.visibility = i.visibility
      if (i.time_zone) f.timezone = i.time_zone
      if (i.calendar) f.calendar = i.calendar
      return ok(await run(() => cmdCreateRecurringEvent([i.title], f)))
    }
    case 'huly_list_recurring_events': {
      const f: I = {}; if (i.limit) f.limit = String(i.limit)
      return ok(await run(() => cmdListRecurringEvents(f)))
    }
    case 'huly_list_event_instances': {
      const f: I = {}
      if (i.from) f.from = String(i.from)
      if (i.to) f.to = String(i.to)
      if (i.limit) f.limit = String(i.limit)
      return ok(await run(() => cmdListEventInstances([i.recurring_event_id], f)))
    }
    case 'huly_create_work_slot':
      return ok(await run(() => cmdCreateWorkSlot([i.todo_id], { date: String(i.date), 'due-date': String(i.due_date) })))
    case 'huly_list_work_slots': {
      const f: I = {}
      if (i.employee) f.employee = i.employee
      if (i.from) f.from = String(i.from)
      if (i.to) f.to = String(i.to)
      if (i.limit) f.limit = String(i.limit)
      return ok(await run(() => cmdListWorkSlots([], f)))
    }

    // 18. Notifications
    case 'huly_list_notifications': {
      const f: I = {}
      if (i.unread_only) f['unread-only'] = true
      if (i.limit) f.limit = String(i.limit)
      return ok(await run(() => cmdNotifications(f)))
    }
    case 'huly_mark_all_read':
      return ok(await run(() => cmdMarkAllRead({})))

    // 19. Test Management
    case 'huly_list_test_projects': {
      const f: I = {}; if (i.limit) f.limit = String(i.limit)
      return ok(await run(() => cmdTestProjects(f)))
    }
    case 'huly_list_test_suites': {
      const f: I = {}
      if (i.parent) f.parent = i.parent
      if (i.limit) f.limit = String(i.limit)
      return ok(await run(() => cmdTestSuites([i.project], f)))
    }
    case 'huly_get_test_suite':
      return ok(await run(() => cmdGetTestSuite([i.project, i.suite], {})))
    case 'huly_create_test_suite': {
      const f: I = {}
      if (i.description) f.description = i.description
      if (i.parent) f.parent = i.parent
      return ok(await run(() => cmdCreateTestSuite([i.project, i.name], f)))
    }
    case 'huly_update_test_suite': {
      const f: I = {}
      if (i.name) f.name = i.name
      if (i.description !== undefined) f.description = i.description ?? 'null'
      return ok(await run(() => cmdUpdateTestSuite([i.project, i.suite], f)))
    }
    case 'huly_delete_test_suite':
      if (!i.confirmed) throw new CliError('Set confirmed: true to delete.')
      return ok(await run(() => cmdDeleteTestSuite([i.project, i.suite], { yes: true })))

    case 'huly_list_test_cases': {
      const f: I = {}
      if (i.suite) f.suite = i.suite
      if (i.assignee) f.assignee = i.assignee
      if (i.limit) f.limit = String(i.limit)
      return ok(await run(() => cmdTestCases([i.project], f)))
    }
    case 'huly_get_test_case':
      return ok(await run(() => cmdGetTestCase([i.project, i.test_case], {})))
    case 'huly_create_test_case': {
      const f: I = {}
      if (i.description) f.description = i.description
      if (i.type) f.type = i.type
      if (i.priority) f.priority = i.priority
      if (i.status) f.status = i.status
      if (i.assignee) f.assignee = i.assignee
      return ok(await run(() => cmdCreateTestCase([i.project, i.suite, i.name], f)))
    }
    case 'huly_update_test_case': {
      const f: I = {}
      if (i.name) f.name = i.name
      if (i.description !== undefined) f.description = i.description ?? 'null'
      if (i.type) f.type = i.type
      if (i.priority) f.priority = i.priority
      if (i.status) f.status = i.status
      if (i.assignee !== undefined) f.assignee = i.assignee ?? 'null'
      return ok(await run(() => cmdUpdateTestCase([i.project, i.test_case], f)))
    }
    case 'huly_delete_test_case':
      if (!i.confirmed) throw new CliError('Set confirmed: true to delete.')
      return ok(await run(() => cmdDeleteTestCase([i.project, i.test_case], { yes: true })))

    case 'huly_list_test_plans': {
      const f: I = {}; if (i.limit) f.limit = String(i.limit)
      return ok(await run(() => cmdTestPlans([i.project], f)))
    }
    case 'huly_get_test_plan':
      return ok(await run(() => cmdGetTestPlan([i.project, i.plan], {})))
    case 'huly_create_test_plan': {
      const f: I = {}; if (i.description) f.description = i.description
      return ok(await run(() => cmdCreateTestPlan([i.project, i.name], f)))
    }
    case 'huly_update_test_plan': {
      const f: I = {}
      if (i.name) f.name = i.name
      if (i.description !== undefined) f.description = i.description ?? 'null'
      return ok(await run(() => cmdUpdateTestPlan([i.project, i.plan], f)))
    }
    case 'huly_delete_test_plan':
      if (!i.confirmed) throw new CliError('Set confirmed: true to delete.')
      return ok(await run(() => cmdDeleteTestPlan([i.project, i.plan], { yes: true })))
    case 'huly_add_test_plan_item': {
      const f: I = {}; if (i.assignee) f.assignee = i.assignee
      return ok(await run(() => cmdAddTestPlanItem([i.project, i.plan, i.test_case], f)))
    }
    case 'huly_remove_test_plan_item':
      return ok(await run(() => cmdRemoveTestPlanItem([i.project, i.plan, i.item], {})))
    case 'huly_run_test_plan': {
      const f: I = {}
      if (i.run_name) f['run-name'] = i.run_name
      if (i.due_date) f['due-date'] = String(i.due_date)
      return ok(await run(() => cmdRunTestPlan([i.project, i.plan], f)))
    }

    case 'huly_list_test_runs': {
      const f: I = {}; if (i.limit) f.limit = String(i.limit)
      return ok(await run(() => cmdTestRuns([i.project], f)))
    }
    case 'huly_get_test_run':
      return ok(await run(() => cmdGetTestRun([i.project, i.run], {})))
    case 'huly_create_test_run': {
      const f: I = {}
      if (i.description) f.description = i.description
      if (i.due_date) f['due-date'] = String(i.due_date)
      return ok(await run(() => cmdCreateTestRun([i.project, i.name], f)))
    }
    case 'huly_update_test_run': {
      const f: I = {}
      if (i.name) f.name = i.name
      if (i.description !== undefined) f.description = i.description ?? 'null'
      if (i.due_date !== undefined) f['due-date'] = String(i.due_date ?? 'null')
      return ok(await run(() => cmdUpdateTestRun([i.project, i.run], f)))
    }
    case 'huly_delete_test_run':
      if (!i.confirmed) throw new CliError('Set confirmed: true to delete.')
      return ok(await run(() => cmdDeleteTestRun([i.project, i.run], { yes: true })))

    case 'huly_list_test_results': {
      const f: I = {}; if (i.limit) f.limit = String(i.limit)
      return ok(await run(() => cmdTestResults([i.project, i.run], f)))
    }
    case 'huly_get_test_result':
      return ok(await run(() => cmdGetTestResult([i.project, i.result], {})))
    case 'huly_create_test_result': {
      const f: I = {}
      if (i.name) f.name = i.name
      if (i.status) f.status = i.status
      if (i.assignee) f.assignee = i.assignee
      return ok(await run(() => cmdCreateTestResult([i.project, i.run, i.test_case], f)))
    }
    case 'huly_update_test_result': {
      const f: I = {}
      if (i.status) f.status = i.status
      if (i.assignee !== undefined) f.assignee = i.assignee ?? 'null'
      if (i.description !== undefined) f.description = i.description ?? 'null'
      return ok(await run(() => cmdUpdateTestResult([i.project, i.result], f)))
    }
    case 'huly_delete_test_result':
      if (!i.confirmed) throw new CliError('Set confirmed: true to delete.')
      return ok(await run(() => cmdDeleteTestResult([i.project, i.result], { yes: true })))

    // 20. Cards
    case 'huly_list_card_spaces': {
      const f: I = {}
      if (i.include_archived) f['include-archived'] = true
      if (i.limit) f.limit = String(i.limit)
      return ok(await run(() => cmdListCardSpaces(f)))
    }
    case 'huly_list_master_tags':
      return ok(await run(() => cmdListMasterTags([i.card_space], {})))
    case 'huly_create_card': {
      const f: I = {}
      if (i.content) f.content = i.content
      if (i.parent) f.parent = i.parent
      return ok(await run(() => cmdCreateCard([i.card_space, i.type, i.title], f)))
    }
    case 'huly_list_cards': {
      const f: I = {}
      if (i.type) f.type = i.type
      if (i.title_search) f['title-search'] = i.title_search
      if (i.title_regex) f['title-regex'] = i.title_regex
      if (i.content_search) f['content-search'] = i.content_search
      if (i.limit) f.limit = String(i.limit)
      return ok(await run(() => cmdListCards([i.card_space], f)))
    }
    case 'huly_get_card':
      return ok(await run(() => cmdGetCard([i.card_space, i.card], {})))
    case 'huly_update_card': {
      const f: I = {}
      if (i.title) f.title = i.title
      if (i.content) f.content = i.content
      return ok(await run(() => cmdUpdateCard([i.card_space, i.card], f)))
    }
    case 'huly_delete_card':
      if (!i.confirmed) throw new CliError('Set confirmed: true to delete.')
      return ok(await run(() => cmdDeleteCard([i.card_space, i.card], { yes: true })))

    // 21. Attachments
    case 'huly_upload_file': {
      const f: I = { filename: i.filename, 'content-type': i.content_type }
      if (i.file_path) f['file-path'] = i.file_path
      if (i.file_url) f['file-url'] = i.file_url
      if (i.data) f.data = i.data
      return ok(await run(() => cmdUploadFile([], f)))
    }
    case 'huly_add_attachment': {
      const f: I = { 'object-id': i.object_id, 'object-class': i.object_class, space: i.space, filename: i.filename, 'content-type': i.content_type }
      if (i.file_path) f['file-path'] = i.file_path
      if (i.file_url) f['file-url'] = i.file_url
      if (i.data) f.data = i.data
      if (i.description) f.description = i.description
      if (i.pinned) f.pinned = true
      return ok(await run(() => cmdAddAttachment([], f)))
    }
    case 'huly_add_issue_attachment': {
      const f: I = { 'content-type': i.content_type }
      if (i.filename) f.filename = i.filename
      if (i.file_path) f['file-path'] = i.file_path
      if (i.file_url) f['file-url'] = i.file_url
      if (i.data) f.data = i.data
      if (i.description) f.description = i.description
      if (i.pinned) f.pinned = true
      return ok(await run(() => cmdAddIssueAttachment([i.identifier], f)))
    }
    case 'huly_add_document_attachment': {
      const f: I = { 'content-type': i.content_type }
      if (i.filename) f.filename = i.filename
      if (i.file_path) f['file-path'] = i.file_path
      if (i.file_url) f['file-url'] = i.file_url
      if (i.data) f.data = i.data
      if (i.description) f.description = i.description
      if (i.pinned) f.pinned = true
      return ok(await run(() => cmdAddDocumentAttachment([i.teamspace, i.document], f)))
    }
    case 'huly_list_attachments': {
      const f: I = { 'object-id': i.object_id }
      if (i.object_class) f['object-class'] = i.object_class
      if (i.limit) f.limit = String(i.limit)
      return ok(await run(() => cmdListAttachments([], f)))
    }
    case 'huly_get_attachment':
      return ok(await run(() => cmdGetAttachment([i.attachment_id], {})))
    case 'huly_download_attachment':
      return ok(await run(() => cmdDownloadAttachment([i.attachment_id], {})))
    case 'huly_update_attachment': {
      const f: I = {}
      if (i.description !== undefined) f.description = i.description ?? 'null'
      if (i.pinned !== undefined) f.pinned = i.pinned ? 'true' : 'false'
      return ok(await run(() => cmdUpdateAttachment([i.attachment_id], f)))
    }
    case 'huly_delete_attachment':
      if (!i.confirmed) throw new CliError('Set confirmed: true to delete.')
      return ok(await run(() => cmdDeleteAttachment([i.attachment_id], { yes: true })))
    case 'huly_pin_attachment':
      return ok(await run(() => cmdPinAttachment([i.attachment_id], { pinned: i.pinned ? 'true' : 'false' })))

    // 22. Custom Fields
    case 'huly_list_custom_fields': {
      const f: I = {}
      if (i.target_class) f['target-class'] = i.target_class
      if (i.limit) f.limit = String(i.limit)
      return ok(await run(() => cmdListCustomFields([], f)))
    }
    case 'huly_get_custom_field_values':
      return ok(await run(() => cmdGetCustomFieldValues([], { 'object-id': i.object_id, 'object-class': i.object_class })))
    case 'huly_set_custom_field':
      return ok(await run(() => cmdSetCustomField([], {
        'object-id': i.object_id, 'object-class': i.object_class,
        'field-id': i.field_id, value: i.value,
      })))

    // 23. Activity & Search
    case 'huly_list_activity': {
      const f: I = {}
      if (i.object_class) f['object-class'] = i.object_class
      if (i.limit) f.limit = String(i.limit)
      return ok(await run(() => cmdActivity([i.object_id], f)))
    }
    case 'huly_search': {
      const f: I = {}; if (i.limit) f.limit = String(i.limit)
      return ok(await run(() => cmdSearch([i.query], f)))
    }

    default:
      throw new CliError(`Unknown tool: ${name}`)
  }
}

const server = new Server(
  { name: 'huly', version: '1.0.0' },
  {
    capabilities: { tools: {} },
    instructions:
      'When you need multiple independent huly_* operations (reads OR writes on different issues/projects/etc.), ' +
      'issue them as parallel tool calls in a single response — they do not depend on each other. ' +
      'Prefer the batch tools whenever you have a list to process: ' +
      'huly_get_issues, huly_create_issues, huly_update_issues, huly_delete_issues. ' +
      'For fetching a set, lists/searches beat N single-gets.',
  }
)

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }))

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const { name, arguments: input = {} } = req.params
  const t0 = Date.now()
  console.error(`[huly-mcp] → tool=${name} args=${JSON.stringify(input)}`)
  try {
    const result = await handleTool(name, input as I)
    console.error(`[huly-mcp] ← tool=${name} ok (${Date.now() - t0}ms)`)
    return result
  } catch (e: any) {
    const detail = describeError(e)
    console.error(`[huly-mcp] ← tool=${name} FAILED (${Date.now() - t0}ms)\n  ${detail}`)
    if (e?.stack) console.error('[huly-mcp]  stack:', e.stack)
    return {
      content: [{
        type: 'text' as const,
        text: `Error: ${detail}\n\nHULY_URL=${process.env.HULY_URL ?? '(missing)'} HULY_WORKSPACE=${process.env.HULY_WORKSPACE ?? '(missing)'}\nCheck the MCP server log for the full stack trace.`,
      }],
      isError: true,
    }
  }
})

console.error('[huly-mcp] connecting transport...')
const transport = new StdioServerTransport()
server.connect(transport)
  .then(() => console.error('[huly-mcp] connected OK'))
  .catch((err) => console.error('[huly-mcp] connect error:', err))
