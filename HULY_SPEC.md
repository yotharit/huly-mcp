# Huly MCP — Full API Specification

**Total tools: ~180** across 20 functional domains.  
All timestamps are Unix milliseconds. All `limit` params: 1–200, default 50.

---

## 1. System / Workspace

### `get_version`
Returns the current Huly MCP server version and latest npm version.
```json
{ "type": "object", "properties": {} }
```

### `get_workspace_info`
Returns current workspace name, URL, region, and settings.
```json
{ "type": "object", "properties": {} }
```

### `get_regions`
Lists available deployment regions for workspace creation.
```json
{ "type": "object", "properties": {} }
```

### `list_workspaces`
Lists all workspaces accessible to the current user, sorted by last visit.
```json
{
  "type": "object",
  "properties": {
    "limit": { "type": "integer", "minimum": 1, "maximum": 200, "description": "Max results (default: 50)" }
  }
}
```

### `create_workspace`
Creates a new Huly workspace. Returns UUID and URL.
```json
{
  "type": "object",
  "required": ["name"],
  "properties": {
    "name": { "type": "string" },
    "region": { "type": "string", "description": "Optional deployment region" }
  }
}
```

### `delete_workspace`
**IRREVERSIBLE.** Permanently deletes the current workspace.
```json
{ "type": "object", "properties": {} }
```

---

## 2. Tracker — Projects

### `list_projects`
Lists all tracker projects, sorted by name.
```json
{
  "type": "object",
  "properties": {
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 },
    "includeArchived": { "type": "boolean", "description": "Include archived projects (default: false)" }
  }
}
```

### `get_project`
Returns full project details including statuses and default status.
```json
{
  "type": "object",
  "required": ["project"],
  "properties": {
    "project": { "type": "string" }
  }
}
```

### `create_project`
Creates a tracker project. Idempotent by identifier.
```json
{
  "type": "object",
  "required": ["name", "identifier"],
  "properties": {
    "name": { "type": "string" },
    "identifier": { "type": "string", "pattern": "^[A-Z][A-Z0-9_]{0,4}$", "description": "1–5 uppercase alphanumeric chars starting with a letter (e.g. HULY)" },
    "description": { "type": "string" },
    "private": { "type": "boolean", "description": "Default: false" }
  }
}
```

### `update_project`
Updates project name or description. Partial update — only provided fields change.
```json
{
  "type": "object",
  "required": ["project"],
  "properties": {
    "project": { "type": "string" },
    "name": { "type": "string" },
    "description": { "type": ["string", "null"], "description": "null to clear" }
  }
}
```

### `delete_project`
**IRREVERSIBLE.** Deletes project; orphans all issues, milestones, components.
```json
{
  "type": "object",
  "required": ["project"],
  "properties": {
    "project": { "type": "string" }
  }
}
```

### `get_project_type`
Returns project type metadata, task types, statuses, and category mappings.
```json
{
  "type": "object",
  "properties": {
    "projectType": { "type": "string", "description": "ID or display name; defaults to Classic tracker type" }
  }
}
```

### `list_task_types`
Lists issue/task types, optionally filtered by project type.
```json
{
  "type": "object",
  "properties": {
    "projectType": { "type": "string" }
  }
}
```

### `create_task_type`
Adds a task type to a project type idempotently.
```json
{
  "type": "object",
  "required": ["name"],
  "properties": {
    "name": { "type": "string" },
    "projectType": { "type": "string" },
    "templateTaskType": { "type": "string", "description": "Source template for workflow config" }
  }
}
```

### `list_statuses`
Returns all workflow statuses for a project with `isDone`, `isCanceled`, `isDefault` flags.
```json
{
  "type": "object",
  "required": ["project"],
  "properties": {
    "project": { "type": "string" }
  }
}
```

### `create_issue_status`
Adds a workflow status to a project type idempotently.
```json
{
  "type": "object",
  "required": ["name", "category"],
  "properties": {
    "name": { "type": "string" },
    "category": { "type": "string", "enum": ["backlog", "todo", "active", "done", "canceled"] },
    "projectType": { "type": "string" },
    "taskType": { "type": "string" }
  }
}
```

---

## 3. Tracker — Issues

### `list_issues`
Queries issues with filters. Sorted by modification date (newest first).
```json
{
  "type": "object",
  "required": ["project"],
  "properties": {
    "project": { "type": "string" },
    "status": { "type": "string" },
    "assignee": { "type": "string", "description": "Email or display name" },
    "component": { "type": "string" },
    "parentIssue": { "type": "string" },
    "isTopLevel": { "type": "boolean", "description": "Only top-level issues when true" },
    "hasAssignee": { "type": "boolean" },
    "hasComponent": { "type": "boolean" },
    "hasDueDate": { "type": "boolean" },
    "titleSearch": { "type": "string", "description": "Case-insensitive substring; mutually exclusive with titleRegex" },
    "titleRegex": { "type": "string", "description": "Regex pattern; mutually exclusive with titleSearch" },
    "descriptionSearch": { "type": "string", "description": "Fulltext search on description" },
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

### `get_issue`
Returns full issue details including markdown description.
```json
{
  "type": "object",
  "required": ["project", "identifier"],
  "properties": {
    "project": { "type": "string" },
    "identifier": { "type": "string" }
  }
}
```

### `create_issue`
Creates a new issue. Optionally a sub-issue via `parentIssue`.
```json
{
  "type": "object",
  "required": ["project", "title"],
  "properties": {
    "project": { "type": "string" },
    "title": { "type": "string" },
    "description": { "type": "string", "description": "Markdown supported" },
    "status": { "type": "string" },
    "assignee": { "type": "string", "description": "Email or display name" },
    "priority": { "type": "string", "enum": ["urgent", "high", "medium", "low", "no-priority"] },
    "parentIssue": { "type": "string" },
    "dueDate": { "type": "integer", "description": "Unix ms timestamp" },
    "estimation": { "type": "number", "description": "Minutes (positive)" }
  }
}
```

### `update_issue`
Updates issue fields. Only provided fields are modified.
```json
{
  "type": "object",
  "required": ["project", "identifier"],
  "properties": {
    "project": { "type": "string" },
    "identifier": { "type": "string" },
    "title": { "type": "string" },
    "description": { "type": "string" },
    "status": { "type": "string" },
    "assignee": { "type": ["string", "null"], "description": "null to unassign" },
    "priority": { "type": "string", "enum": ["urgent", "high", "medium", "low", "no-priority"] },
    "dueDate": { "type": ["integer", "null"], "description": "Unix ms or null to clear" },
    "estimation": { "type": ["number", "null"], "description": "Minutes or null to clear" }
  }
}
```

### `delete_issue`
**IRREVERSIBLE.** Permanently deletes an issue.
```json
{
  "type": "object",
  "required": ["project", "identifier"],
  "properties": {
    "project": { "type": "string" },
    "identifier": { "type": "string" }
  }
}
```

### `move_issue`
Moves an issue to a new parent, or promotes to top-level with `newParent: null`.
```json
{
  "type": "object",
  "required": ["project", "identifier", "newParent"],
  "properties": {
    "project": { "type": "string" },
    "identifier": { "type": "string" },
    "newParent": { "type": ["string", "null"], "description": "Parent issue identifier or null for top-level" }
  }
}
```

### `add_issue_label`
Attaches a label to an issue. Creates label if it doesn't exist.
```json
{
  "type": "object",
  "required": ["project", "identifier", "label"],
  "properties": {
    "project": { "type": "string" },
    "identifier": { "type": "string" },
    "label": { "type": "string" },
    "color": { "type": "integer", "minimum": 0, "maximum": 9 }
  }
}
```

### `remove_issue_label`
Detaches a label from an issue. Does not delete the label definition.
```json
{
  "type": "object",
  "required": ["project", "identifier", "label"],
  "properties": {
    "project": { "type": "string" },
    "identifier": { "type": "string" },
    "label": { "type": "string" }
  }
}
```

### `add_issue_relation`
Adds a relation between two issues. No-op if already exists.
```json
{
  "type": "object",
  "required": ["project", "issueIdentifier", "targetIssue", "relationType"],
  "properties": {
    "project": { "type": "string" },
    "issueIdentifier": { "type": "string" },
    "targetIssue": { "type": "string", "description": "Supports cross-project: OTHER-42" },
    "relationType": { "type": "string", "enum": ["blocks", "is-blocked-by", "relates-to"] }
  }
}
```

### `list_issue_relations`
Lists all relations of an issue: `blockedBy`, `relations` (bidirectional), `documents`.
```json
{
  "type": "object",
  "required": ["project", "issueIdentifier"],
  "properties": {
    "project": { "type": "string" },
    "issueIdentifier": { "type": "string" }
  }
}
```

### `remove_issue_relation`
Removes a relation between two issues. No-op if not found.
```json
{
  "type": "object",
  "required": ["project", "issueIdentifier", "targetIssue", "relationType"],
  "properties": {
    "project": { "type": "string" },
    "issueIdentifier": { "type": "string" },
    "targetIssue": { "type": "string" },
    "relationType": { "type": "string", "enum": ["blocks", "is-blocked-by", "relates-to"] }
  }
}
```

### `set_issue_milestone`
Sets or clears the milestone on an issue.
```json
{
  "type": "object",
  "required": ["project", "identifier", "milestone"],
  "properties": {
    "project": { "type": "string" },
    "identifier": { "type": "string" },
    "milestone": { "type": ["string", "null"], "description": "Milestone ID or label, or null to clear" }
  }
}
```

### `set_issue_component`
Sets or clears the component on an issue.
```json
{
  "type": "object",
  "required": ["project", "identifier", "component"],
  "properties": {
    "project": { "type": "string" },
    "identifier": { "type": "string" },
    "component": { "type": ["string", "null"], "description": "Component ID or label, or null to clear" }
  }
}
```

### `preview_deletion`
Previews cascade effects before deleting a project entity.
```json
{
  "type": "object",
  "required": ["entityType", "project"],
  "properties": {
    "entityType": { "type": "string", "enum": ["issue", "project", "component", "milestone"] },
    "project": { "type": "string" },
    "identifier": { "type": "string", "description": "Required for issue/component/milestone; ignored for project" }
  }
}
```

---

## 4. Tracker — Comments

### `add_comment`
Adds a markdown comment to an issue.
```json
{
  "type": "object",
  "required": ["project", "issueIdentifier", "body"],
  "properties": {
    "project": { "type": "string" },
    "issueIdentifier": { "type": "string" },
    "body": { "type": "string", "description": "Markdown supported" }
  }
}
```

### `list_comments`
Lists comments on an issue, sorted oldest-first.
```json
{
  "type": "object",
  "required": ["project", "issueIdentifier"],
  "properties": {
    "project": { "type": "string" },
    "issueIdentifier": { "type": "string" },
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

### `update_comment`
Replaces the body of an existing comment.
```json
{
  "type": "object",
  "required": ["project", "issueIdentifier", "commentId", "body"],
  "properties": {
    "project": { "type": "string" },
    "issueIdentifier": { "type": "string" },
    "commentId": { "type": "string" },
    "body": { "type": "string" }
  }
}
```

### `delete_comment`
**IRREVERSIBLE.** Deletes a comment from an issue.
```json
{
  "type": "object",
  "required": ["project", "issueIdentifier", "commentId"],
  "properties": {
    "project": { "type": "string" },
    "issueIdentifier": { "type": "string" },
    "commentId": { "type": "string" }
  }
}
```

---

## 5. Tracker — Milestones

### `create_milestone`
Creates a milestone with a target date.
```json
{
  "type": "object",
  "required": ["project", "label", "targetDate"],
  "properties": {
    "project": { "type": "string" },
    "label": { "type": "string" },
    "targetDate": { "type": "integer", "description": "Unix ms timestamp" },
    "description": { "type": "string", "description": "Markdown supported" }
  }
}
```

### `list_milestones`
Lists milestones in a project, sorted by modification date.
```json
{
  "type": "object",
  "required": ["project"],
  "properties": {
    "project": { "type": "string" },
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

### `get_milestone`
Returns full milestone details.
```json
{
  "type": "object",
  "required": ["project", "milestone"],
  "properties": {
    "project": { "type": "string" },
    "milestone": { "type": "string" }
  }
}
```

### `update_milestone`
Updates milestone fields. Only provided fields are modified.
```json
{
  "type": "object",
  "required": ["project", "milestone"],
  "properties": {
    "project": { "type": "string" },
    "milestone": { "type": "string" },
    "label": { "type": "string" },
    "description": { "type": "string" },
    "targetDate": { "type": "integer", "description": "Unix ms timestamp" },
    "status": { "type": "string", "enum": ["planned", "in-progress", "completed", "canceled"] }
  }
}
```

### `delete_milestone`
**IRREVERSIBLE.**
```json
{
  "type": "object",
  "required": ["project", "milestone"],
  "properties": {
    "project": { "type": "string" },
    "milestone": { "type": "string" }
  }
}
```

---

## 6. Tracker — Components

### `create_component`
Creates a component for organizing issues by area/feature.
```json
{
  "type": "object",
  "required": ["project", "label"],
  "properties": {
    "project": { "type": "string" },
    "label": { "type": "string" },
    "description": { "type": "string", "description": "Markdown supported" },
    "lead": { "type": "string", "description": "Email or display name" }
  }
}
```

### `list_components`
Lists components in a project, sorted by modification date.
```json
{
  "type": "object",
  "required": ["project"],
  "properties": {
    "project": { "type": "string" },
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

### `get_component`
Returns full component details.
```json
{
  "type": "object",
  "required": ["project", "component"],
  "properties": {
    "project": { "type": "string" },
    "component": { "type": "string" }
  }
}
```

### `update_component`
Updates component fields. Only provided fields are modified.
```json
{
  "type": "object",
  "required": ["project", "component"],
  "properties": {
    "project": { "type": "string" },
    "component": { "type": "string" },
    "label": { "type": "string" },
    "description": { "type": "string" },
    "lead": { "type": ["string", "null"], "description": "null to unassign" }
  }
}
```

### `delete_component`
**IRREVERSIBLE.**
```json
{
  "type": "object",
  "required": ["project", "component"],
  "properties": {
    "project": { "type": "string" },
    "component": { "type": "string" }
  }
}
```

---

## 7. Tracker — Issue Templates

### `create_issue_template`
Creates a reusable issue template with optional child (sub-task) templates.
```json
{
  "type": "object",
  "required": ["project", "title"],
  "properties": {
    "project": { "type": "string" },
    "title": { "type": "string" },
    "description": { "type": "string" },
    "assignee": { "type": "string" },
    "priority": { "type": "string", "enum": ["urgent", "high", "medium", "low", "no-priority"] },
    "estimation": { "type": "number", "description": "Minutes" },
    "component": { "type": "string" },
    "children": {
      "type": "array",
      "items": {
        "type": "object",
        "required": ["title"],
        "properties": {
          "title": { "type": "string" },
          "description": { "type": "string" },
          "assignee": { "type": "string" },
          "priority": { "type": "string", "enum": ["urgent", "high", "medium", "low", "no-priority"] },
          "estimation": { "type": "number" },
          "component": { "type": "string" }
        }
      }
    }
  }
}
```

### `list_issue_templates`
Lists templates in a project, sorted by modification date.
```json
{
  "type": "object",
  "required": ["project"],
  "properties": {
    "project": { "type": "string" },
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

### `get_issue_template`
Returns full template details including children (sub-task templates).
```json
{
  "type": "object",
  "required": ["project", "template"],
  "properties": {
    "project": { "type": "string" },
    "template": { "type": "string" }
  }
}
```

### `update_issue_template`
Updates template fields. Only provided fields are modified.
```json
{
  "type": "object",
  "required": ["project", "template"],
  "properties": {
    "project": { "type": "string" },
    "template": { "type": "string" },
    "title": { "type": "string" },
    "description": { "type": "string" },
    "assignee": { "type": ["string", "null"] },
    "priority": { "type": "string", "enum": ["urgent", "high", "medium", "low", "no-priority"] },
    "estimation": { "type": "number" },
    "component": { "type": ["string", "null"] }
  }
}
```

### `delete_issue_template`
**IRREVERSIBLE.**
```json
{
  "type": "object",
  "required": ["project", "template"],
  "properties": {
    "project": { "type": "string" },
    "template": { "type": "string" }
  }
}
```

### `create_issue_from_template`
Creates an issue from a template, auto-creating sub-issues from children unless disabled.
```json
{
  "type": "object",
  "required": ["project", "template"],
  "properties": {
    "project": { "type": "string" },
    "template": { "type": "string" },
    "title": { "type": "string", "description": "Override template title" },
    "description": { "type": "string" },
    "assignee": { "type": "string" },
    "priority": { "type": "string", "enum": ["urgent", "high", "medium", "low", "no-priority"] },
    "status": { "type": "string" },
    "includeChildren": { "type": "boolean", "description": "Default: true" }
  }
}
```

### `add_template_child`
Adds a sub-task template to an existing issue template.
```json
{
  "type": "object",
  "required": ["title", "project", "template"],
  "properties": {
    "project": { "type": "string" },
    "template": { "type": "string" },
    "title": { "type": "string" },
    "description": { "type": "string" },
    "assignee": { "type": "string" },
    "priority": { "type": "string", "enum": ["urgent", "high", "medium", "low", "no-priority"] },
    "estimation": { "type": "number" },
    "component": { "type": "string" }
  }
}
```

### `remove_template_child`
Removes a sub-task template by child ID (from `get_issue_template`).
```json
{
  "type": "object",
  "required": ["project", "template", "childId"],
  "properties": {
    "project": { "type": "string" },
    "template": { "type": "string" },
    "childId": { "type": "string" }
  }
}
```

---

## 8. Tracker — Labels (Global)

### `create_label`
Creates a global label definition. Idempotent by title.
```json
{
  "type": "object",
  "required": ["title"],
  "properties": {
    "title": { "type": "string" },
    "description": { "type": "string" },
    "color": { "type": "integer", "minimum": 0, "maximum": 9 },
    "category": { "type": "string" }
  }
}
```

### `list_labels`
Lists global label definitions, sorted by modification date.
```json
{
  "type": "object",
  "properties": {
    "category": { "type": "string" },
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

### `update_label`
Updates a label definition. `label` accepts ID or title.
```json
{
  "type": "object",
  "required": ["label"],
  "properties": {
    "label": { "type": "string" },
    "title": { "type": "string" },
    "description": { "type": "string" },
    "color": { "type": "integer", "minimum": 0, "maximum": 9 }
  }
}
```

### `delete_label`
**IRREVERSIBLE.** Deletes label definition; does not remove issue attachments.
```json
{
  "type": "object",
  "required": ["label"],
  "properties": {
    "label": { "type": "string" }
  }
}
```

### `list_tag_categories`
Lists label/tag categories, optionally filtered by target class.
```json
{
  "type": "object",
  "properties": {
    "targetClass": { "type": "string" },
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

### `create_tag_category`
Creates a tag category. Idempotent by label + targetClass.
```json
{
  "type": "object",
  "required": ["label"],
  "properties": {
    "label": { "type": "string" },
    "targetClass": { "type": "string" },
    "default": { "type": "boolean", "description": "Default: false" }
  }
}
```

### `update_tag_category`
Updates a tag category. `category` accepts ID or label.
```json
{
  "type": "object",
  "required": ["category"],
  "properties": {
    "category": { "type": "string" },
    "label": { "type": "string" },
    "default": { "type": "boolean" }
  }
}
```

### `delete_tag_category`
**IRREVERSIBLE.** Labels in the category are orphaned, not deleted.
```json
{
  "type": "object",
  "required": ["category"],
  "properties": {
    "category": { "type": "string" }
  }
}
```

---

## 9. Tracker — Time Tracking

### `log_time`
Logs time spent on an issue in minutes.
```json
{
  "type": "object",
  "required": ["project", "identifier", "value"],
  "properties": {
    "project": { "type": "string" },
    "identifier": { "type": "string" },
    "value": { "type": "number", "description": "Minutes (positive)" },
    "description": { "type": "string" }
  }
}
```

### `start_timer`
Starts a client-side timer. Returns start timestamp. Use `log_time` when done.
```json
{
  "type": "object",
  "required": ["project", "identifier"],
  "properties": {
    "project": { "type": "string" },
    "identifier": { "type": "string" }
  }
}
```

### `stop_timer`
Stops a client-side timer. Returns stop timestamp.
```json
{
  "type": "object",
  "required": ["project", "identifier"],
  "properties": {
    "project": { "type": "string" },
    "identifier": { "type": "string" }
  }
}
```

### `get_time_report`
Returns total time, estimation, remaining, and all entries for an issue.
```json
{
  "type": "object",
  "required": ["project", "identifier"],
  "properties": {
    "project": { "type": "string" },
    "identifier": { "type": "string" }
  }
}
```

### `get_detailed_time_report`
Returns time breakdown for a project, grouped by issue and employee.
```json
{
  "type": "object",
  "required": ["project"],
  "properties": {
    "project": { "type": "string" },
    "from": { "type": "integer", "description": "Unix ms timestamp" },
    "to": { "type": "integer", "description": "Unix ms timestamp" }
  }
}
```

### `list_time_spend_reports`
Lists all time entries across workspace, sorted newest-first.
```json
{
  "type": "object",
  "properties": {
    "project": { "type": "string" },
    "from": { "type": "integer" },
    "to": { "type": "integer" },
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

---

## 10. Documents & Teamspaces

### `list_teamspaces`
Lists document teamspaces, sorted by name.
```json
{
  "type": "object",
  "properties": {
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 },
    "includeArchived": { "type": "boolean", "description": "Default: false" }
  }
}
```

### `get_teamspace`
Returns teamspace details including document count.
```json
{
  "type": "object",
  "required": ["teamspace"],
  "properties": {
    "teamspace": { "type": "string" }
  }
}
```

### `create_teamspace`
Creates a teamspace. Idempotent by name.
```json
{
  "type": "object",
  "required": ["name"],
  "properties": {
    "name": { "type": "string" },
    "description": { "type": "string" },
    "private": { "type": "boolean", "description": "Default: false" }
  }
}
```

### `update_teamspace`
Updates teamspace fields. Only provided fields are modified.
```json
{
  "type": "object",
  "required": ["teamspace"],
  "properties": {
    "teamspace": { "type": "string" },
    "name": { "type": "string" },
    "description": { "type": ["string", "null"], "description": "null to clear" },
    "archived": { "type": "boolean" }
  }
}
```

### `delete_teamspace`
**IRREVERSIBLE.**
```json
{
  "type": "object",
  "required": ["teamspace"],
  "properties": {
    "teamspace": { "type": "string" }
  }
}
```

### `list_documents`
Lists documents in a teamspace, sorted by modification date. Returns `url` per doc.
```json
{
  "type": "object",
  "required": ["teamspace"],
  "properties": {
    "teamspace": { "type": "string" },
    "titleSearch": { "type": "string", "description": "Case-insensitive; mutually exclusive with titleRegex" },
    "titleRegex": { "type": "string" },
    "contentSearch": { "type": "string", "description": "Fulltext search" },
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

### `get_document`
Returns full markdown content and `url` for a document.
```json
{
  "type": "object",
  "required": ["teamspace", "document"],
  "properties": {
    "teamspace": { "type": "string" },
    "document": { "type": "string" }
  }
}
```

### `create_document`
Creates a document. Markdown + native Mermaid diagrams. Invalid `parent` fails explicitly.
```json
{
  "type": "object",
  "required": ["teamspace", "title"],
  "properties": {
    "teamspace": { "type": "string" },
    "title": { "type": "string" },
    "content": { "type": "string", "description": "Markdown supported; Mermaid renders natively" },
    "parent": { "type": "string", "description": "Parent document title or ID for nesting" }
  }
}
```

### `edit_document`
Edits a document. Two mutually exclusive modes: full replace (`content`) or search-replace (`old_text` + `new_text`).
```json
{
  "type": "object",
  "required": ["teamspace", "document"],
  "properties": {
    "teamspace": { "type": "string" },
    "document": { "type": "string" },
    "title": { "type": "string" },
    "content": { "type": "string", "description": "Full replacement (mutually exclusive with old_text/new_text)" },
    "old_text": { "type": "string", "description": "Exact text to find (mutually exclusive with content)" },
    "new_text": { "type": "string", "description": "Replacement text; empty string to delete match" },
    "replace_all": { "type": "boolean", "description": "Replace all occurrences (default: false)" }
  }
}
```

### `delete_document`
**IRREVERSIBLE.**
```json
{
  "type": "object",
  "required": ["teamspace", "document"],
  "properties": {
    "teamspace": { "type": "string" },
    "document": { "type": "string" }
  }
}
```

### `link_document_to_issue`
Links a document to an issue. Appears in the issue's Relations panel. Idempotent.
```json
{
  "type": "object",
  "required": ["project", "issueIdentifier", "teamspace", "document"],
  "properties": {
    "project": { "type": "string" },
    "issueIdentifier": { "type": "string" },
    "teamspace": { "type": "string" },
    "document": { "type": "string" }
  }
}
```

### `unlink_document_from_issue`
Removes a document link from an issue. Idempotent.
```json
{
  "type": "object",
  "required": ["project", "issueIdentifier", "teamspace", "document"],
  "properties": {
    "project": { "type": "string" },
    "issueIdentifier": { "type": "string" },
    "teamspace": { "type": "string" },
    "document": { "type": "string" }
  }
}
```

### `list_inline_comments`
Lists inline comment threads embedded in a document.
```json
{
  "type": "object",
  "required": ["teamspace", "document"],
  "properties": {
    "teamspace": { "type": "string" },
    "document": { "type": "string" },
    "includeReplies": { "type": "boolean", "description": "Include thread reply messages (default: false)" }
  }
}
```

---

## 11. Messaging — Channels

### `list_channels`
Lists channels, sorted by name.
```json
{
  "type": "object",
  "properties": {
    "nameSearch": { "type": "string", "description": "Mutually exclusive with nameRegex" },
    "nameRegex": { "type": "string" },
    "topicSearch": { "type": "string" },
    "includeArchived": { "type": "boolean" },
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

### `get_channel`
Returns full channel details including topic and member list.
```json
{
  "type": "object",
  "required": ["channel"],
  "properties": {
    "channel": { "type": "string" }
  }
}
```

### `create_channel`
Creates a new channel.
```json
{
  "type": "object",
  "required": ["name"],
  "properties": {
    "name": { "type": "string" },
    "topic": { "type": "string" },
    "private": { "type": "boolean", "description": "Default: false" }
  }
}
```

### `update_channel`
Updates channel name or topic.
```json
{
  "type": "object",
  "required": ["channel"],
  "properties": {
    "channel": { "type": "string" },
    "name": { "type": "string" },
    "topic": { "type": "string" }
  }
}
```

### `delete_channel`
**IRREVERSIBLE.**
```json
{
  "type": "object",
  "required": ["channel"],
  "properties": {
    "channel": { "type": "string" }
  }
}
```

### `send_channel_message`
Sends a markdown message to a channel.
```json
{
  "type": "object",
  "required": ["channel", "body"],
  "properties": {
    "channel": { "type": "string" },
    "body": { "type": "string", "description": "Markdown supported" }
  }
}
```

### `list_channel_messages`
Lists channel messages, sorted newest-first.
```json
{
  "type": "object",
  "required": ["channel"],
  "properties": {
    "channel": { "type": "string" },
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

### `update_channel_message`
Replaces a channel message body.
```json
{
  "type": "object",
  "required": ["channel", "messageId", "body"],
  "properties": {
    "channel": { "type": "string" },
    "messageId": { "type": "string" },
    "body": { "type": "string" }
  }
}
```

### `delete_channel_message`
**IRREVERSIBLE.**
```json
{
  "type": "object",
  "required": ["channel", "messageId"],
  "properties": {
    "channel": { "type": "string" },
    "messageId": { "type": "string" }
  }
}
```

### `add_thread_reply`
Replies to a message thread. Markdown supported.
```json
{
  "type": "object",
  "required": ["channel", "messageId", "body"],
  "properties": {
    "channel": { "type": "string" },
    "messageId": { "type": "string" },
    "body": { "type": "string" }
  }
}
```

### `list_thread_replies`
Lists replies in a thread, sorted oldest-first.
```json
{
  "type": "object",
  "required": ["channel", "messageId"],
  "properties": {
    "channel": { "type": "string" },
    "messageId": { "type": "string" },
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

### `update_thread_reply`
Updates a thread reply body.
```json
{
  "type": "object",
  "required": ["channel", "messageId", "replyId", "body"],
  "properties": {
    "channel": { "type": "string" },
    "messageId": { "type": "string" },
    "replyId": { "type": "string" },
    "body": { "type": "string" }
  }
}
```

### `delete_thread_reply`
**IRREVERSIBLE.**
```json
{
  "type": "object",
  "required": ["channel", "messageId", "replyId"],
  "properties": {
    "channel": { "type": "string" },
    "messageId": { "type": "string" },
    "replyId": { "type": "string" }
  }
}
```

---

## 12. Messaging — Direct Messages

### `create_direct_message`
Opens a one-to-one DM conversation. Idempotent — returns existing DM if found.
```json
{
  "type": "object",
  "required": ["person"],
  "properties": {
    "person": { "type": "string", "description": "Email address or exact display name (e.g. Smith,Bill)" }
  }
}
```

### `list_direct_messages`
Lists all DM conversations, sorted newest-first.
```json
{
  "type": "object",
  "properties": {
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

### `send_dm_message`
Sends a message to a DM conversation. Markdown supported.
```json
{
  "type": "object",
  "required": ["dm", "body"],
  "properties": {
    "dm": { "type": "string", "description": "DM id or participant display name" },
    "body": { "type": "string" }
  }
}
```

### `list_dm_messages`
Lists messages in a DM conversation, newest-first.
```json
{
  "type": "object",
  "required": ["dm"],
  "properties": {
    "dm": { "type": "string" },
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

### `update_dm_message`
Updates a DM message body.
```json
{
  "type": "object",
  "required": ["dm", "messageId", "body"],
  "properties": {
    "dm": { "type": "string" },
    "messageId": { "type": "string" },
    "body": { "type": "string" }
  }
}
```

### `delete_dm_message`
**IRREVERSIBLE.**
```json
{
  "type": "object",
  "required": ["dm", "messageId"],
  "properties": {
    "dm": { "type": "string" },
    "messageId": { "type": "string" }
  }
}
```

---

## 13. Messaging — Reactions & Saves

### `add_reaction`
Adds an emoji reaction to an activity message.
```json
{
  "type": "object",
  "required": ["messageId", "emoji"],
  "properties": {
    "messageId": { "type": "string" },
    "emoji": { "type": "string" }
  }
}
```

### `list_reactions`
Lists reactions on an activity message.
```json
{
  "type": "object",
  "required": ["messageId"],
  "properties": {
    "messageId": { "type": "string" },
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

### `remove_reaction`
Removes an emoji reaction from a message.
```json
{
  "type": "object",
  "required": ["messageId", "emoji"],
  "properties": {
    "messageId": { "type": "string" },
    "emoji": { "type": "string" }
  }
}
```

### `save_message`
Bookmarks an activity message.
```json
{
  "type": "object",
  "required": ["messageId"],
  "properties": {
    "messageId": { "type": "string" }
  }
}
```

### `unsave_message`
Removes a message from bookmarks.
```json
{
  "type": "object",
  "required": ["messageId"],
  "properties": {
    "messageId": { "type": "string" }
  }
}
```

### `list_saved_messages`
Lists bookmarked messages.
```json
{
  "type": "object",
  "properties": {
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

---

## 14. Calendar

### `list_calendars`
Lists writable, non-hidden calendars.
```json
{ "type": "object", "properties": {} }
```

### `create_event`
Creates a calendar event. Defaults to primary personal calendar.
```json
{
  "type": "object",
  "required": ["title", "date"],
  "properties": {
    "title": { "type": "string" },
    "date": { "type": "integer", "description": "Start Unix ms timestamp" },
    "dueDate": { "type": "integer", "description": "End Unix ms (default: date + 1 hour)" },
    "description": { "type": "string", "description": "Markdown supported" },
    "location": { "type": "string" },
    "allDay": { "type": "boolean", "description": "Default: false" },
    "participants": { "type": "array", "items": { "type": "string", "description": "Email address" } },
    "visibility": { "type": "string", "enum": ["public", "freeBusy", "private"] },
    "calendarId": { "type": "string" }
  }
}
```

### `list_events`
Lists calendar events, sorted by date.
```json
{
  "type": "object",
  "properties": {
    "from": { "type": "integer", "description": "Start filter Unix ms" },
    "to": { "type": "integer", "description": "End filter Unix ms" },
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

### `get_event`
Returns full event details including description.
```json
{
  "type": "object",
  "required": ["eventId"],
  "properties": {
    "eventId": { "type": "string" }
  }
}
```

### `update_event`
Updates event fields. Only provided fields are modified.
```json
{
  "type": "object",
  "required": ["eventId"],
  "properties": {
    "eventId": { "type": "string" },
    "title": { "type": "string" },
    "date": { "type": "integer" },
    "dueDate": { "type": "integer" },
    "description": { "type": "string" },
    "location": { "type": "string" },
    "allDay": { "type": "boolean" },
    "visibility": { "type": "string", "enum": ["public", "freeBusy", "private"] }
  }
}
```

### `delete_event`
**IRREVERSIBLE.**
```json
{
  "type": "object",
  "required": ["eventId"],
  "properties": {
    "eventId": { "type": "string" }
  }
}
```

### `create_recurring_event`
Creates a recurring event using RFC5545 RRULE rules.
```json
{
  "type": "object",
  "required": ["title", "startDate", "rules"],
  "properties": {
    "title": { "type": "string" },
    "startDate": { "type": "integer", "description": "First occurrence start Unix ms" },
    "dueDate": { "type": "integer", "description": "First occurrence end Unix ms (default: startDate + 1 hour)" },
    "description": { "type": "string" },
    "location": { "type": "string" },
    "allDay": { "type": "boolean" },
    "participants": { "type": "array", "items": { "type": "string" } },
    "visibility": { "type": "string", "enum": ["public", "freeBusy", "private"] },
    "timeZone": { "type": "string", "description": "e.g. America/New_York" },
    "calendarId": { "type": "string" },
    "rules": {
      "type": "array",
      "minItems": 1,
      "items": {
        "type": "object",
        "required": ["freq"],
        "properties": {
          "freq": { "type": "string", "enum": ["SECONDLY", "MINUTELY", "HOURLY", "DAILY", "WEEKLY", "MONTHLY", "YEARLY"] },
          "interval": { "type": "integer", "description": "Interval between occurrences" },
          "count": { "type": "integer", "description": "Number of occurrences" },
          "endDate": { "type": "integer", "description": "End Unix ms" },
          "byDay": { "type": "array", "items": { "type": "string" }, "description": "e.g. [MO, WE, FR] or [1MO, -1FR]" },
          "byMonth": { "type": "array", "items": { "type": "integer", "minimum": 1, "maximum": 12 } },
          "byMonthDay": { "type": "array", "items": { "type": "integer" } },
          "bySetPos": { "type": "array", "items": { "type": "integer" } },
          "wkst": { "type": "string", "enum": ["SU", "MO", "TU", "WE", "TH", "FR", "SA"] }
        }
      }
    }
  }
}
```

### `list_recurring_events`
Lists recurring event definitions, sorted by modification date.
```json
{
  "type": "object",
  "properties": {
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

### `list_event_instances`
Expands a recurring event into individual instances with optional date range filter.
```json
{
  "type": "object",
  "required": ["recurringEventId"],
  "properties": {
    "recurringEventId": { "type": "string" },
    "from": { "type": "integer" },
    "to": { "type": "integer" },
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 },
    "includeParticipants": { "type": "boolean", "description": "Fetch full participant info (extra lookups; default: false)" }
  }
}
```

### `create_work_slot`
Creates a scheduled work slot (time block) attached to a ToDo.
```json
{
  "type": "object",
  "required": ["todoId", "date", "dueDate"],
  "properties": {
    "todoId": { "type": "string" },
    "date": { "type": "integer", "description": "Start Unix ms" },
    "dueDate": { "type": "integer", "description": "End Unix ms" }
  }
}
```

### `list_work_slots`
Lists scheduled work slots with optional employee and date range filters.
```json
{
  "type": "object",
  "properties": {
    "employeeId": { "type": "string" },
    "from": { "type": "integer" },
    "to": { "type": "integer" },
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

---

## 15. CRM — Organizations

### `create_organization`
Creates an organization. Fails if any member in `members[]` is unresolvable.
```json
{
  "type": "object",
  "required": ["name"],
  "properties": {
    "name": { "type": "string" },
    "members": { "type": "array", "items": { "type": "string", "description": "Person ID or email" } }
  }
}
```

### `list_organizations`
Lists organizations, sorted by modification date.
```json
{
  "type": "object",
  "properties": {
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

### `get_organization`
Returns full organization details by ID or exact unique name.
```json
{
  "type": "object",
  "required": ["identifier"],
  "properties": {
    "identifier": { "type": "string", "description": "ID or exact name (must be unique)" }
  }
}
```

### `update_organization`
Updates organization fields. Only provided fields are modified.
```json
{
  "type": "object",
  "required": ["identifier"],
  "properties": {
    "identifier": { "type": "string" },
    "name": { "type": "string" },
    "city": { "type": ["string", "null"] },
    "description": { "type": ["string", "null"], "description": "CRM notes; multi-line plain text; null to clear" }
  }
}
```

### `delete_organization`
**IRREVERSIBLE.**
```json
{
  "type": "object",
  "required": ["identifier"],
  "properties": {
    "identifier": { "type": "string" }
  }
}
```

### `add_organization_member`
Links a person as a member of an organization. Idempotent.
```json
{
  "type": "object",
  "required": ["organizationId", "personIdentifier"],
  "properties": {
    "organizationId": { "type": "string" },
    "personIdentifier": { "type": "string", "description": "Person ID or email" }
  }
}
```

### `remove_organization_member`
Unlinks a person from an organization.
```json
{
  "type": "object",
  "required": ["organizationId", "personIdentifier"],
  "properties": {
    "organizationId": { "type": "string" },
    "personIdentifier": { "type": "string" }
  }
}
```

### `list_organization_members`
Lists all persons who are members of an organization.
```json
{
  "type": "object",
  "required": ["organizationId"],
  "properties": {
    "organizationId": { "type": "string" }
  }
}
```

### `add_organization_channel`
Adds a contact channel (email, phone, LinkedIn, etc.) to an organization.
```json
{
  "type": "object",
  "required": ["organizationId", "provider", "value"],
  "properties": {
    "organizationId": { "type": "string" },
    "provider": { "type": "string", "description": "One of: email, phone, linkedin, twitter, github, facebook, telegram, homepage" },
    "value": { "type": "string" }
  }
}
```

### `make_organization_customer`
Marks an organization as a customer (appears in Leads > Customers). Idempotent.
```json
{
  "type": "object",
  "required": ["identifier"],
  "properties": {
    "identifier": { "type": "string" }
  }
}
```

---

## 16. CRM — Persons & Leads

### `create_person`
Creates a person record.
```json
{
  "type": "object",
  "required": ["firstName", "lastName"],
  "properties": {
    "firstName": { "type": "string" },
    "lastName": { "type": "string" },
    "email": { "type": "string", "pattern": "^[^@]+@[^@]+$" },
    "city": { "type": "string" }
  }
}
```

### `list_persons`
Lists persons, sorted by modification date.
```json
{
  "type": "object",
  "properties": {
    "nameSearch": { "type": "string", "description": "Mutually exclusive with nameRegex" },
    "nameRegex": { "type": "string" },
    "emailSearch": { "type": "string" },
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

### `update_person`
Updates person fields. Only provided fields are modified.
```json
{
  "type": "object",
  "required": ["personId"],
  "properties": {
    "personId": { "type": "string" },
    "firstName": { "type": "string" },
    "lastName": { "type": "string" },
    "city": { "type": ["string", "null"] }
  }
}
```

### `delete_person`
**IRREVERSIBLE.**
```json
{
  "type": "object",
  "required": ["personId"],
  "properties": {
    "personId": { "type": "string" }
  }
}
```

### `list_funnels`
Lists sales funnels (lead pipelines).
```json
{
  "type": "object",
  "properties": {
    "includeArchived": { "type": "boolean" },
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

### `list_leads`
Lists leads in a funnel, sorted by modification date.
```json
{
  "type": "object",
  "required": ["funnel"],
  "properties": {
    "funnel": { "type": "string" },
    "status": { "type": "string" },
    "assignee": { "type": "string", "description": "Email or display name" },
    "titleSearch": { "type": "string" },
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

### `get_lead`
Returns full lead details including description, customer, funnel, and status.
```json
{
  "type": "object",
  "required": ["funnel", "identifier"],
  "properties": {
    "funnel": { "type": "string" },
    "identifier": { "type": "string", "pattern": "^LEAD-[0-9]+$" }
  }
}
```

---

## 17. People / HR

### `list_workspace_members`
Lists workspace members with account IDs and roles.
```json
{
  "type": "object",
  "properties": {
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

### `list_employees`
Lists HR-side employee records, sorted by modification date.
```json
{
  "type": "object",
  "properties": {
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

### `update_member_role`
Updates a workspace member's role. Requires appropriate permissions.
```json
{
  "type": "object",
  "required": ["accountId", "role"],
  "properties": {
    "accountId": { "type": "string" },
    "role": { "type": "string", "enum": ["READONLYGUEST", "DocGuest", "GUEST", "USER", "MAINTAINER", "OWNER", "ADMIN"] }
  }
}
```

### `update_guest_settings`
Controls read-only guest access and guest sign-up permissions.
```json
{
  "type": "object",
  "properties": {
    "allowReadOnly": { "type": "boolean" },
    "allowSignUp": { "type": "boolean" }
  }
}
```

### `get_user_profile`
Returns the current user's profile (bio, location, social links).
```json
{ "type": "object", "properties": {} }
```

### `update_user_profile`
Updates the current user's profile. Any field can be set to null to clear.
```json
{
  "type": "object",
  "properties": {
    "bio": { "type": ["string", "null"] },
    "city": { "type": ["string", "null"] },
    "country": { "type": ["string", "null"] },
    "website": { "type": ["string", "null"] },
    "socialLinks": { "type": ["object", "null"], "description": "Key-value pairs; null to clear all" },
    "isPublic": { "type": "boolean" }
  }
}
```

---

## 18. Notifications

### `get_unread_notification_count`
Returns count of unread notifications.
```json
{ "type": "object", "properties": {} }
```

### `list_notifications`
Lists inbox notifications, sorted by modification date.
```json
{
  "type": "object",
  "properties": {
    "unreadOnly": { "type": "boolean", "description": "Default: false" },
    "includeArchived": { "type": "boolean", "description": "Default: false" },
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

### `get_notification`
Returns full notification details.
```json
{
  "type": "object",
  "required": ["notificationId"],
  "properties": {
    "notificationId": { "type": "string" }
  }
}
```

### `get_notification_context`
Returns tracking context for a specific object.
```json
{
  "type": "object",
  "required": ["objectId", "objectClass"],
  "properties": {
    "objectId": { "type": "string" },
    "objectClass": { "type": "string" }
  }
}
```

### `list_notification_contexts`
Lists notification contexts, sorted by last update.
```json
{
  "type": "object",
  "properties": {
    "pinnedOnly": { "type": "boolean", "description": "Default: false" },
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

### `mark_notification_read`
Marks a single notification as read.
```json
{
  "type": "object",
  "required": ["notificationId"],
  "properties": {
    "notificationId": { "type": "string" }
  }
}
```

### `mark_all_notifications_read`
Marks all unread notifications as read. Returns count marked.
```json
{ "type": "object", "properties": {} }
```

### `archive_notification`
Archives a notification (hides from main inbox).
```json
{
  "type": "object",
  "required": ["notificationId"],
  "properties": {
    "notificationId": { "type": "string" }
  }
}
```

### `archive_all_notifications`
Archives all notifications. Returns count archived.
```json
{ "type": "object", "properties": {} }
```

### `delete_notification`
**IRREVERSIBLE.**
```json
{
  "type": "object",
  "required": ["notificationId"],
  "properties": {
    "notificationId": { "type": "string" }
  }
}
```

### `list_mentions`
Lists @mentions of the current user in activity messages.
```json
{
  "type": "object",
  "properties": {
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

### `pin_notification_context`
Pins or unpins a notification context.
```json
{
  "type": "object",
  "required": ["contextId", "pinned"],
  "properties": {
    "contextId": { "type": "string" },
    "pinned": { "type": "boolean" }
  }
}
```

### `list_notification_settings`
Returns current notification provider preferences.
```json
{
  "type": "object",
  "properties": {
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

### `update_notification_provider_setting`
Enables or disables notifications for a specific provider.
```json
{
  "type": "object",
  "required": ["providerId", "enabled"],
  "properties": {
    "providerId": { "type": "string" },
    "enabled": { "type": "boolean" }
  }
}
```

---

## 19. Test Management

### `list_test_projects`
Lists test management projects (separate from tracker projects).
```json
{
  "type": "object",
  "properties": {
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

### `create_test_suite`
Creates a test suite. Idempotent by name. Optional `parent` for nesting.
```json
{
  "type": "object",
  "required": ["project", "name"],
  "properties": {
    "project": { "type": "string" },
    "name": { "type": "string" },
    "description": { "type": "string" },
    "parent": { "type": "string" }
  }
}
```

### `list_test_suites`
Lists test suites in a project, with optional parent filter.
```json
{
  "type": "object",
  "required": ["project"],
  "properties": {
    "project": { "type": "string" },
    "parent": { "type": "string" },
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

### `get_test_suite`
Returns test suite details and test case count.
```json
{
  "type": "object",
  "required": ["project", "suite"],
  "properties": {
    "project": { "type": "string" },
    "suite": { "type": "string" }
  }
}
```

### `update_test_suite`
Updates test suite fields. Only provided fields are modified.
```json
{
  "type": "object",
  "required": ["project", "suite"],
  "properties": {
    "project": { "type": "string" },
    "suite": { "type": "string" },
    "name": { "type": "string" },
    "description": { "type": ["string", "null"] }
  }
}
```

### `delete_test_suite`
**IRREVERSIBLE.**
```json
{
  "type": "object",
  "required": ["project", "suite"],
  "properties": {
    "project": { "type": "string" },
    "suite": { "type": "string" }
  }
}
```

### `create_test_case`
Creates a test case in a suite. Defaults: type=functional, priority=medium, status=draft.
```json
{
  "type": "object",
  "required": ["project", "suite", "name"],
  "properties": {
    "project": { "type": "string" },
    "suite": { "type": "string" },
    "name": { "type": "string" },
    "description": { "type": "string" },
    "type": { "type": "string", "enum": ["functional", "performance", "regression", "security", "smoke", "usability"] },
    "priority": { "type": "string", "enum": ["low", "medium", "high", "urgent"] },
    "status": { "type": "string", "enum": ["draft", "ready-for-review", "fix-review-comments", "approved", "rejected"] },
    "assignee": { "type": "string" }
  }
}
```

### `list_test_cases`
Lists test cases in a project, optionally filtered by suite or assignee.
```json
{
  "type": "object",
  "required": ["project"],
  "properties": {
    "project": { "type": "string" },
    "suite": { "type": "string" },
    "assignee": { "type": "string" },
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

### `get_test_case`
Returns full test case details.
```json
{
  "type": "object",
  "required": ["project", "testCase"],
  "properties": {
    "project": { "type": "string" },
    "testCase": { "type": "string" }
  }
}
```

### `update_test_case`
Updates test case fields. Only provided fields are modified.
```json
{
  "type": "object",
  "required": ["project", "testCase"],
  "properties": {
    "project": { "type": "string" },
    "testCase": { "type": "string" },
    "name": { "type": "string" },
    "description": { "type": ["string", "null"] },
    "type": { "type": "string", "enum": ["functional", "performance", "regression", "security", "smoke", "usability"] },
    "priority": { "type": "string", "enum": ["low", "medium", "high", "urgent"] },
    "status": { "type": "string", "enum": ["draft", "ready-for-review", "fix-review-comments", "approved", "rejected"] },
    "assignee": { "type": ["string", "null"] }
  }
}
```

### `delete_test_case`
**IRREVERSIBLE.**
```json
{
  "type": "object",
  "required": ["project", "testCase"],
  "properties": {
    "project": { "type": "string" },
    "testCase": { "type": "string" }
  }
}
```

### `create_test_plan`
Creates a test plan. Idempotent by name.
```json
{
  "type": "object",
  "required": ["project", "name"],
  "properties": {
    "project": { "type": "string" },
    "name": { "type": "string" },
    "description": { "type": "string" }
  }
}
```

### `list_test_plans`
Lists test plans in a project.
```json
{
  "type": "object",
  "required": ["project"],
  "properties": {
    "project": { "type": "string" },
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

### `get_test_plan`
Returns test plan details including its items (test cases).
```json
{
  "type": "object",
  "required": ["project", "plan"],
  "properties": {
    "project": { "type": "string" },
    "plan": { "type": "string" }
  }
}
```

### `update_test_plan`
Updates test plan name or description.
```json
{
  "type": "object",
  "required": ["project", "plan"],
  "properties": {
    "project": { "type": "string" },
    "plan": { "type": "string" },
    "name": { "type": "string" },
    "description": { "type": ["string", "null"] }
  }
}
```

### `delete_test_plan`
**IRREVERSIBLE.** Does not delete associated test runs.
```json
{
  "type": "object",
  "required": ["project", "plan"],
  "properties": {
    "project": { "type": "string" },
    "plan": { "type": "string" }
  }
}
```

### `add_test_plan_item`
Adds a test case to a test plan. Optionally assigns a person.
```json
{
  "type": "object",
  "required": ["project", "plan", "testCase"],
  "properties": {
    "project": { "type": "string" },
    "plan": { "type": "string" },
    "testCase": { "type": "string" },
    "assignee": { "type": "string" }
  }
}
```

### `remove_test_plan_item`
Removes a test case from a plan by item ID (from `get_test_plan`).
```json
{
  "type": "object",
  "required": ["project", "plan", "item"],
  "properties": {
    "project": { "type": "string" },
    "plan": { "type": "string" },
    "item": { "type": "string" }
  }
}
```

### `run_test_plan`
Executes a test plan: creates a run and one result per plan item.
```json
{
  "type": "object",
  "required": ["project", "plan"],
  "properties": {
    "project": { "type": "string" },
    "plan": { "type": "string" },
    "runName": { "type": "string" },
    "dueDate": { "type": "integer", "description": "Unix ms" }
  }
}
```

### `create_test_run`
Creates a test run manually.
```json
{
  "type": "object",
  "required": ["project", "name"],
  "properties": {
    "project": { "type": "string" },
    "name": { "type": "string" },
    "description": { "type": "string" },
    "dueDate": { "type": "integer", "description": "Unix ms" }
  }
}
```

### `list_test_runs`
Lists test runs in a project.
```json
{
  "type": "object",
  "required": ["project"],
  "properties": {
    "project": { "type": "string" },
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

### `get_test_run`
Returns test run details including all results.
```json
{
  "type": "object",
  "required": ["project", "run"],
  "properties": {
    "project": { "type": "string" },
    "run": { "type": "string" }
  }
}
```

### `update_test_run`
Updates test run fields. Only provided fields are modified.
```json
{
  "type": "object",
  "required": ["project", "run"],
  "properties": {
    "project": { "type": "string" },
    "run": { "type": "string" },
    "name": { "type": "string" },
    "description": { "type": ["string", "null"] },
    "dueDate": { "type": ["integer", "null"] }
  }
}
```

### `delete_test_run`
**IRREVERSIBLE.** Does not delete associated test results.
```json
{
  "type": "object",
  "required": ["project", "run"],
  "properties": {
    "project": { "type": "string" },
    "run": { "type": "string" }
  }
}
```

### `create_test_result`
Records a pass/fail result for a test case in a run. Default status: untested.
```json
{
  "type": "object",
  "required": ["project", "run", "testCase"],
  "properties": {
    "project": { "type": "string" },
    "run": { "type": "string" },
    "testCase": { "type": "string" },
    "name": { "type": "string" },
    "status": { "type": "string", "enum": ["untested", "blocked", "passed", "failed"] },
    "assignee": { "type": "string" }
  }
}
```

### `list_test_results`
Lists test results in a run.
```json
{
  "type": "object",
  "required": ["project", "run"],
  "properties": {
    "project": { "type": "string" },
    "run": { "type": "string" },
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

### `get_test_result`
Returns full test result details.
```json
{
  "type": "object",
  "required": ["project", "result"],
  "properties": {
    "project": { "type": "string" },
    "result": { "type": "string" }
  }
}
```

### `update_test_result`
Updates a test result status, assignee, or description.
```json
{
  "type": "object",
  "required": ["project", "result"],
  "properties": {
    "project": { "type": "string" },
    "result": { "type": "string" },
    "status": { "type": "string", "enum": ["untested", "blocked", "passed", "failed"] },
    "assignee": { "type": ["string", "null"] },
    "description": { "type": ["string", "null"] }
  }
}
```

### `delete_test_result`
**IRREVERSIBLE.**
```json
{
  "type": "object",
  "required": ["project", "result"],
  "properties": {
    "project": { "type": "string" },
    "result": { "type": "string" }
  }
}
```

---

## 20. Cards

### `list_card_spaces`
Lists card spaces (containers for cards).
```json
{
  "type": "object",
  "properties": {
    "includeArchived": { "type": "boolean", "description": "Default: false" },
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

### `list_master_tags`
Lists master tags (card types/schemas) available in a card space.
```json
{
  "type": "object",
  "required": ["cardSpace"],
  "properties": {
    "cardSpace": { "type": "string" }
  }
}
```

### `create_card`
Creates a card. `type` must be a master tag name from `list_master_tags`.
```json
{
  "type": "object",
  "required": ["cardSpace", "type", "title"],
  "properties": {
    "cardSpace": { "type": "string" },
    "type": { "type": "string", "description": "Master tag name" },
    "title": { "type": "string" },
    "content": { "type": "string", "description": "Markdown supported" },
    "parent": { "type": "string" }
  }
}
```

### `list_cards`
Lists cards in a space, sorted by modification date.
```json
{
  "type": "object",
  "required": ["cardSpace"],
  "properties": {
    "cardSpace": { "type": "string" },
    "type": { "type": "string" },
    "titleSearch": { "type": "string", "description": "Mutually exclusive with titleRegex" },
    "titleRegex": { "type": "string" },
    "contentSearch": { "type": "string" },
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

### `get_card`
Returns full card details including markdown content.
```json
{
  "type": "object",
  "required": ["cardSpace", "card"],
  "properties": {
    "cardSpace": { "type": "string" },
    "card": { "type": "string" }
  }
}
```

### `update_card`
Updates card title or content. Only provided fields are modified.
```json
{
  "type": "object",
  "required": ["cardSpace", "card"],
  "properties": {
    "cardSpace": { "type": "string" },
    "card": { "type": "string" },
    "title": { "type": "string" },
    "content": { "type": "string" }
  }
}
```

### `delete_card`
**IRREVERSIBLE.**
```json
{
  "type": "object",
  "required": ["cardSpace", "card"],
  "properties": {
    "cardSpace": { "type": "string" },
    "card": { "type": "string" }
  }
}
```

---

## 21. Attachments & Files

### `upload_file`
Uploads a file to Huly storage. Provide exactly one source. Returns blob ID + URL.
```json
{
  "type": "object",
  "required": ["filename", "contentType"],
  "properties": {
    "filename": { "type": "string" },
    "contentType": { "type": "string" },
    "filePath": { "type": "string", "description": "Local file path (preferred)" },
    "fileUrl": { "type": "string", "description": "URL to fetch from" },
    "data": { "type": "string", "description": "Base64-encoded (fallback; <10KB only)" }
  }
}
```

### `add_attachment`
Attaches a file to any Huly object. Provide exactly one source.
```json
{
  "type": "object",
  "required": ["objectId", "objectClass", "space", "filename", "contentType"],
  "properties": {
    "objectId": { "type": "string" },
    "objectClass": { "type": "string" },
    "space": { "type": "string" },
    "filename": { "type": "string" },
    "contentType": { "type": "string" },
    "filePath": { "type": "string", "description": "Local file path (preferred — avoids context flooding)" },
    "fileUrl": { "type": "string" },
    "data": { "type": "string", "description": "Base64 (<10KB only)" },
    "description": { "type": "string" },
    "pinned": { "type": "boolean", "description": "Default: false" }
  }
}
```

### `add_issue_attachment`
Convenience shorthand for attaching a file to an issue.
```json
{
  "type": "object",
  "required": ["project", "identifier", "filename", "contentType"],
  "properties": {
    "project": { "type": "string" },
    "identifier": { "type": "string" },
    "filename": { "type": "string" },
    "contentType": { "type": "string" },
    "filePath": { "type": "string" },
    "fileUrl": { "type": "string" },
    "data": { "type": "string" },
    "description": { "type": "string" },
    "pinned": { "type": "boolean" }
  }
}
```

### `add_document_attachment`
Convenience shorthand for attaching a file to a document.
```json
{
  "type": "object",
  "required": ["teamspace", "document", "filename", "contentType"],
  "properties": {
    "teamspace": { "type": "string" },
    "document": { "type": "string" },
    "filename": { "type": "string" },
    "contentType": { "type": "string" },
    "filePath": { "type": "string" },
    "fileUrl": { "type": "string" },
    "data": { "type": "string" },
    "description": { "type": "string" },
    "pinned": { "type": "boolean" }
  }
}
```

### `list_attachments`
Lists attachments on any Huly object, sorted by modification date.
```json
{
  "type": "object",
  "required": ["objectId", "objectClass"],
  "properties": {
    "objectId": { "type": "string" },
    "objectClass": { "type": "string" },
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

### `get_attachment`
Returns full attachment details including download URL.
```json
{
  "type": "object",
  "required": ["attachmentId"],
  "properties": {
    "attachmentId": { "type": "string" }
  }
}
```

### `download_attachment`
Returns download URL and file metadata (name, type, size).
```json
{
  "type": "object",
  "required": ["attachmentId"],
  "properties": {
    "attachmentId": { "type": "string" }
  }
}
```

### `update_attachment`
Updates attachment description or pinned status.
```json
{
  "type": "object",
  "required": ["attachmentId"],
  "properties": {
    "attachmentId": { "type": "string" },
    "description": { "type": ["string", "null"] },
    "pinned": { "type": "boolean" }
  }
}
```

### `delete_attachment`
**IRREVERSIBLE.**
```json
{
  "type": "object",
  "required": ["attachmentId"],
  "properties": {
    "attachmentId": { "type": "string" }
  }
}
```

### `pin_attachment`
Pins or unpins an attachment.
```json
{
  "type": "object",
  "required": ["attachmentId", "pinned"],
  "properties": {
    "attachmentId": { "type": "string" },
    "pinned": { "type": "boolean" }
  }
}
```

---

## 22. Custom Fields

### `list_custom_fields`
Lists custom field definitions. Filter by `targetClass` to scope by object type.
```json
{
  "type": "object",
  "properties": {
    "targetClass": { "type": "string" },
    "limit": { "type": "integer", "minimum": 1, "maximum": 200, "description": "Default: 200" }
  }
}
```

### `get_custom_field_values`
Reads all custom field values from a document.
```json
{
  "type": "object",
  "required": ["objectId", "objectClass"],
  "properties": {
    "objectId": { "type": "string" },
    "objectClass": { "type": "string" }
  }
}
```

### `set_custom_field`
Sets a custom field value on a document. Value is always a string; auto-parsed to number/bool/enum.
```json
{
  "type": "object",
  "required": ["objectId", "objectClass", "fieldId", "value"],
  "properties": {
    "objectId": { "type": "string" },
    "objectClass": { "type": "string" },
    "fieldId": { "type": "string", "description": "From list_custom_fields" },
    "value": { "type": "string", "description": "Auto-parsed: '42' → number, 'true'/'false' → boolean, else string" }
  }
}
```

---

## 23. Activity & Search

### `list_activity`
Returns audit trail for any Huly object, sorted newest-first.
```json
{
  "type": "object",
  "required": ["objectId", "objectClass"],
  "properties": {
    "objectId": { "type": "string" },
    "objectClass": { "type": "string" },
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

### `fulltext_search`
Global fulltext search across issues, documents, messages, and all indexed content.
```json
{
  "type": "object",
  "required": ["query"],
  "properties": {
    "query": { "type": "string" },
    "limit": { "type": "integer", "minimum": 1, "maximum": 200 }
  }
}
```

---

## Common Conventions

| Convention | Details |
|-----------|---------|
| **Timestamps** | All date/time values are Unix milliseconds (e.g. `1719792000000` = 2024-07-01) |
| **Assignee / Person** | Accepts email `user@domain.com` OR display name string |
| **Pagination** | All list tools: `limit` 1–200, default 50 |
| **Partial update** | `update_*` tools only modify provided fields; omitted fields unchanged |
| **Idempotency** | `create_project`, `create_teamspace`, `create_label`, `create_test_plan`, `create_test_suite`, `create_issue_status`, `create_direct_message`, `add_organization_member`, `make_organization_customer`, `link_document_to_issue` return `created: false` if already exists |
| **Markdown** | Supported in: issue/comment body, document content, card content, event/milestone/component description. Mermaid diagrams render natively in documents |
| **Cross-project refs** | `targetIssue` in relations accepts `PROJECT-42` format |
| **Irreversible ops** | All `delete_*` tools are permanent with no confirmation step |
| **File upload** | Provide exactly one of: `filePath` (preferred), `fileUrl`, or `data` (base64, <10KB only) |
