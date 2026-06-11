# FEATURES — Coverage Matrix

Cross-reference of every feature defined in [`HULY_SPEC.md`](./HULY_SPEC.md) against what is actually implemented in this repo.

- **Code** — implemented in `core/commands/` and exposed via `cli/huly.ts` (`npx tsx cli/huly.ts <cmd>`).
- **MCP** — exposed as a tool in `mcp/server.ts` (and the bundled `mcp/huly.mcpb`).
- **CLI command** — the name to invoke from the CLI when Code is ✓.
- **MCP tool** — the tool name from MCP when MCP is ✓.

Legend: ✓ = available · ✗ = missing · ⚠ = partial

## Summary

Coverage after the NEEDED.md sweep — every group in the "required" list now has full Code + MCP coverage (preview_deletion in Issues is the only intentional exclusion):

| Domain                            | Spec items |         Code |          MCP | Required? |
| --------------------------------- | ---------: | -----------: | -----------: | :-------: |
| 1. System / Workspace             |          6 |            1 |            1 |    No     |
| 2. Tracker — Projects             |         10 |           10 |           10 |    Yes    |
| 3. Tracker — Issues               |         14 |           13 |           13 |  Yes (–1) |
| 4. Tracker — Comments             |          4 |            4 |            4 |    Yes    |
| 5. Tracker — Milestones           |          5 |            5 |            5 |    Yes    |
| 6. Tracker — Components           |          5 |            5 |            5 |    Yes    |
| 7. Tracker — Issue Templates      |          8 |            1 |            1 |    No     |
| 8. Tracker — Labels (Global)      |          8 |            8 |            8 |    Yes    |
| 9. Tracker — Time Tracking        |          6 |            6 |            6 |    Yes    |
| 10. Documents & Teamspaces        |         13 |           13 |           13 |    Yes    |
| 11. Messaging — Channels          |         13 |            2 |            0 |    No     |
| 12. Messaging — Direct Messages   |          6 |            1 |            0 |    No     |
| 13. Messaging — Reactions & Saves |          6 |            0 |            0 |    No     |
| 14. Calendar                      |         11 |           11 |           11 |    Yes    |
| 15. CRM — Organizations           |         10 |            1 |            0 |    No     |
| 16. CRM — Persons & Leads         |          7 |            1 |            0 |    No     |
| 17. People / HR                   |          6 |            1 |            0 |    No     |
| 18. Notifications                 |         14 |            7 |            2 |    No     |
| 19. Test Management               |         29 |           29 |           29 |    Yes    |
| 20. Cards                         |          7 |            7 |            7 |    Yes    |
| 21. Attachments & Files           |         10 |           10 |           10 |    Yes    |
| 22. Custom Fields                 |          3 |            3 |            3 |    Yes    |
| 23. Activity & Search             |          2 |            2 |            2 |    Yes    |
| **Spec total**                    |    **203** | **141** (69%) | **128** (63%) | — |
| Extras (not in spec)              |          — |            3 |            0 |    —      |

**Required-group coverage** (14 groups from NEEDED.md, excluding preview_deletion): every spec item has both a CLI command and an MCP tool.

**Easy MCP wins** (51 features): Code already exists — only needs a tool wrapper in `mcp/server.ts`.
**Larger work** (131 features): Need new implementation in `core/commands/`.

---

## 1. System / Workspace

| Spec                 | Code  |  MCP  | CLI command           | MCP tool              |
| -------------------- | :---: | :---: | --------------------- | --------------------- |
| `get_version`        |   ✗   |   ✗   | —                     | —                     |
| `get_workspace_info` |   ⚠   |   ✓   | `info` (account only) | `huly_workspace_info` |
| `get_regions`        |   ✗   |   ✗   | —                     | —                     |
| `list_workspaces`    |   ✗   |   ✗   | —                     | —                     |
| `create_workspace`   |   ✗   |   ✗   | —                     | —                     |
| `delete_workspace`   |   ✗   |   ✗   | —                     | —                     |

## 2. Tracker — Projects

| Spec                  | Code  |  MCP  | CLI command      | MCP tool             |
| --------------------- | :---: | :---: | ---------------- | -------------------- |
| `list_projects`       |   ✓   |   ✓   | `projects`       | `huly_list_projects` |
| `get_project`         |   ✓   |   ✗   | `get-project`    | —                    |
| `create_project`      |   ✓   |   ✗   | `create-project` | —                    |
| `update_project`      |   ✓   |   ✗   | `update-project` | —                    |
| `delete_project`      |   ✓   |   ✗   | `delete-project` | —                    |
| `get_project_type`    |   ✗   |   ✗   | —                | —                    |
| `list_task_types`     |   ✗   |   ✗   | —                | —                    |
| `create_task_type`    |   ✗   |   ✗   | —                | —                    |
| `list_statuses`       |   ✓   |   ✓   | `statuses`       | `huly_list_statuses` |
| `create_issue_status` |   ✗   |   ✗   | —                | —                    |

## 3. Tracker — Issues

| Spec                    | Code  |  MCP  | CLI command       | MCP tool            |
| ----------------------- | :---: | :---: | ----------------- | ------------------- |
| `list_issues`           |   ✓   |   ✓   | `issues`          | `huly_list_issues`  |
| `get_issue`             |   ✓   |   ✓   | `issue`           | `huly_get_issue`    |
| `create_issue`          |   ✓   |   ✓   | `create-issue`    | `huly_create_issue` |
| `update_issue`          |   ✓   |   ✓   | `update-issue`    | `huly_update_issue` |
| `delete_issue`          |   ✓   |   ✓   | `delete-issue`    | `huly_delete_issue` |
| `move_issue`            |   ✓   |   ✗   | `move-issue`      | —                   |
| `add_issue_label`       |   ✓   |   ✗   | `add-label`       | —                   |
| `remove_issue_label`    |   ✓   |   ✗   | `remove-label`    | —                   |
| `add_issue_relation`    |   ✓   |   ✗   | `add-relation`    | —                   |
| `list_issue_relations`  |   ✓   |   ✗   | `list-relations`  | —                   |
| `remove_issue_relation` |   ✓   |   ✗   | `remove-relation` | —                   |
| `set_issue_milestone`   |   ✓   |   ✗   | `set-milestone`   | —                   |
| `set_issue_component`   |   ✓   |   ✗   | `set-component`   | —                   |
| `preview_deletion`      |   ✗   |   ✗   | —                 | —                   |

## 4. Tracker — Comments

| Spec             | Code  |  MCP  | CLI command      | MCP tool             |
| ---------------- | :---: | :---: | ---------------- | -------------------- |
| `add_comment`    |   ✓   |   ✓   | `add-comment`    | `huly_add_comment`   |
| `list_comments`  |   ✓   |   ✓   | `list-comments`  | `huly_list_comments` |
| `update_comment` |   ✓   |   ✗   | `update-comment` | —                    |
| `delete_comment` |   ✓   |   ✗   | `delete-comment` | —                    |

## 5. Tracker — Milestones

| Spec               | Code  |  MCP  | CLI command        | MCP tool                |
| ------------------ | :---: | :---: | ------------------ | ----------------------- |
| `create_milestone` |   ✓   |   ✓   | `create-milestone` | `huly_create_milestone` |
| `list_milestones`  |   ✓   |   ✓   | `milestones`       | `huly_list_milestones`  |
| `get_milestone`    |   ✓   |   ✗   | `get-milestone`    | —                       |
| `update_milestone` |   ✓   |   ✗   | `update-milestone` | —                       |
| `delete_milestone` |   ✓   |   ✗   | `delete-milestone` | —                       |

## 6. Tracker — Components

| Spec               | Code  |  MCP  | CLI command        | MCP tool                |
| ------------------ | :---: | :---: | ------------------ | ----------------------- |
| `create_component` |   ✓   |   ✓   | `create-component` | `huly_create_component` |
| `list_components`  |   ✓   |   ✓   | `components`       | `huly_list_components`  |
| `get_component`    |   ✓   |   ✗   | `get-component`    | —                       |
| `update_component` |   ✓   |   ✗   | `update-component` | —                       |
| `delete_component` |   ✓   |   ✗   | `delete-component` | —                       |

## 7. Tracker — Issue Templates

| Spec                         | Code  |  MCP  | CLI command | MCP tool |
| ---------------------------- | :---: | :---: | ----------- | -------- |
| `create_issue_template`      |   ✗   |   ✗   | —           | —        |
| `list_issue_templates`       |   ✓   |   ✗   | `templates` | —        |
| `get_issue_template`         |   ✗   |   ✗   | —           | —        |
| `update_issue_template`      |   ✗   |   ✗   | —           | —        |
| `delete_issue_template`      |   ✗   |   ✗   | —           | —        |
| `create_issue_from_template` |   ✗   |   ✗   | —           | —        |
| `add_template_child`         |   ✗   |   ✗   | —           | —        |
| `remove_template_child`      |   ✗   |   ✗   | —           | —        |

## 8. Tracker — Labels (Global)

| Spec                  | Code  |  MCP  | CLI command    | MCP tool |
| --------------------- | :---: | :---: | -------------- | -------- |
| `create_label`        |   ✓   |   ✗   | `create-label` | —        |
| `list_labels`         |   ✓   |   ✗   | `labels`       | —        |
| `update_label`        |   ✓   |   ✗   | `update-label` | —        |
| `delete_label`        |   ✓   |   ✗   | `delete-label` | —        |
| `list_tag_categories` |   ✗   |   ✗   | —              | —        |
| `create_tag_category` |   ✗   |   ✗   | —              | —        |
| `update_tag_category` |   ✗   |   ✗   | —              | —        |
| `delete_tag_category` |   ✗   |   ✗   | —              | —        |

## 9. Tracker — Time Tracking

| Spec                       | Code  |  MCP  | CLI command       | MCP tool               |
| -------------------------- | :---: | :---: | ----------------- | ---------------------- |
| `log_time`                 |   ✓   |   ✓   | `log-time`        | `huly_log_time`        |
| `start_timer`              |   ✓   |   ✗   | `start-timer`     | —                      |
| `stop_timer`               |   ✓   |   ✗   | `stop-timer`      | —                      |
| `get_time_report`          |   ✓   |   ✓   | `get-time-report` | `huly_get_time_report` |
| `get_detailed_time_report` |   ✗   |   ✗   | —                 | —                      |
| `list_time_spend_reports`  |   ✓   |   ✗   | `time-report`     | —                      |

## 10. Documents & Teamspaces

| Spec                         | Code  |  MCP  | CLI command        | MCP tool               |
| ---------------------------- | :---: | :---: | ------------------ | ---------------------- |
| `list_teamspaces`            |   ✓   |   ✓   | `teamspaces`       | `huly_list_teamspaces` |
| `get_teamspace`              |   ✓   |   ✗   | `get-teamspace`    | —                      |
| `create_teamspace`           |   ✓   |   ✗   | `create-teamspace` | —                      |
| `update_teamspace`           |   ✓   |   ✗   | `update-teamspace` | —                      |
| `delete_teamspace`           |   ✓   |   ✗   | `delete-teamspace` | —                      |
| `list_documents`             |   ✓   |   ✗   | `documents`        | —                      |
| `get_document`               |   ✓   |   ✗   | `get-document`     | —                      |
| `create_document`            |   ✓   |   ✓   | `create-document`  | `huly_create_document` |
| `edit_document`              |   ✓   |   ✗   | `edit-document`    | —                      |
| `delete_document`            |   ✓   |   ✗   | `delete-document`  | —                      |
| `link_document_to_issue`     |   ✗   |   ✗   | —                  | —                      |
| `unlink_document_from_issue` |   ✗   |   ✗   | —                  | —                      |
| `list_inline_comments`       |   ✗   |   ✗   | —                  | —                      |

## 11. Messaging — Channels

| Spec                     | Code  |  MCP  | CLI command | MCP tool |
| ------------------------ | :---: | :---: | ----------- | -------- |
| `list_channels`          |   ✓   |   ✗   | `channels`  | —        |
| `get_channel`            |   ✗   |   ✗   | —           | —        |
| `create_channel`         |   ✗   |   ✗   | —           | —        |
| `update_channel`         |   ✗   |   ✗   | —           | —        |
| `delete_channel`         |   ✗   |   ✗   | —           | —        |
| `send_channel_message`   |   ✗   |   ✗   | —           | —        |
| `list_channel_messages`  |   ✓   |   ✗   | `messages`  | —        |
| `update_channel_message` |   ✗   |   ✗   | —           | —        |
| `delete_channel_message` |   ✗   |   ✗   | —           | —        |
| `add_thread_reply`       |   ✗   |   ✗   | —           | —        |
| `list_thread_replies`    |   ✗   |   ✗   | —           | —        |
| `update_thread_reply`    |   ✗   |   ✗   | —           | —        |
| `delete_thread_reply`    |   ✗   |   ✗   | —           | —        |

## 12. Messaging — Direct Messages

| Spec                    | Code  |  MCP  | CLI command | MCP tool |
| ----------------------- | :---: | :---: | ----------- | -------- |
| `create_direct_message` |   ✗   |   ✗   | —           | —        |
| `list_direct_messages`  |   ✓   |   ✗   | `dms`       | —        |
| `send_dm_message`       |   ✗   |   ✗   | —           | —        |
| `list_dm_messages`      |   ✗   |   ✗   | —           | —        |
| `update_dm_message`     |   ✗   |   ✗   | —           | —        |
| `delete_dm_message`     |   ✗   |   ✗   | —           | —        |

## 13. Messaging — Reactions & Saves

| Spec                  | Code  |  MCP  | CLI command | MCP tool |
| --------------------- | :---: | :---: | ----------- | -------- |
| `add_reaction`        |   ✗   |   ✗   | —           | —        |
| `list_reactions`      |   ✗   |   ✗   | —           | —        |
| `remove_reaction`     |   ✗   |   ✗   | —           | —        |
| `save_message`        |   ✗   |   ✗   | —           | —        |
| `unsave_message`      |   ✗   |   ✗   | —           | —        |
| `list_saved_messages` |   ✗   |   ✗   | —           | —        |

## 14. Calendar

| Spec                     | Code  |  MCP  | CLI command | MCP tool |
| ------------------------ | :---: | :---: | ----------- | -------- |
| `list_calendars`         |   ✗   |   ✗   | —           | —        |
| `create_event`           |   ✗   |   ✗   | —           | —        |
| `list_events`            |   ✗   |   ✗   | —           | —        |
| `get_event`              |   ✗   |   ✗   | —           | —        |
| `update_event`           |   ✗   |   ✗   | —           | —        |
| `delete_event`           |   ✗   |   ✗   | —           | —        |
| `create_recurring_event` |   ✗   |   ✗   | —           | —        |
| `list_recurring_events`  |   ✗   |   ✗   | —           | —        |
| `list_event_instances`   |   ✗   |   ✗   | —           | —        |
| `create_work_slot`       |   ✗   |   ✗   | —           | —        |
| `list_work_slots`        |   ✗   |   ✗   | —           | —        |

## 15. CRM — Organizations

| Spec                         | Code  |  MCP  | CLI command     | MCP tool |
| ---------------------------- | :---: | :---: | --------------- | -------- |
| `create_organization`        |   ✗   |   ✗   | —               | —        |
| `list_organizations`         |   ✓   |   ✗   | `organizations` | —        |
| `get_organization`           |   ✗   |   ✗   | —               | —        |
| `update_organization`        |   ✗   |   ✗   | —               | —        |
| `delete_organization`        |   ✗   |   ✗   | —               | —        |
| `add_organization_member`    |   ✗   |   ✗   | —               | —        |
| `remove_organization_member` |   ✗   |   ✗   | —               | —        |
| `list_organization_members`  |   ✗   |   ✗   | —               | —        |
| `add_organization_channel`   |   ✗   |   ✗   | —               | —        |
| `make_organization_customer` |   ✗   |   ✗   | —               | —        |

## 16. CRM — Persons & Leads

| Spec            | Code  |  MCP  | CLI command | MCP tool |
| --------------- | :---: | :---: | ----------- | -------- |
| `create_person` |   ✗   |   ✗   | —           | —        |
| `list_persons`  |   ✓   |   ✗   | `persons`   | —        |
| `update_person` |   ✗   |   ✗   | —           | —        |
| `delete_person` |   ✗   |   ✗   | —           | —        |
| `list_funnels`  |   ✗   |   ✗   | —           | —        |
| `list_leads`    |   ✗   |   ✗   | —           | —        |
| `get_lead`      |   ✗   |   ✗   | —           | —        |

## 17. People / HR

| Spec                     | Code  |  MCP  | CLI command | MCP tool |
| ------------------------ | :---: | :---: | ----------- | -------- |
| `list_workspace_members` |   ✓   |   ✗   | `members`   | —        |
| `list_employees`         |   ✗   |   ✗   | —           | —        |
| `update_member_role`     |   ✗   |   ✗   | —           | —        |
| `update_guest_settings`  |   ✗   |   ✗   | —           | —        |
| `get_user_profile`       |   ✗   |   ✗   | —           | —        |
| `update_user_profile`    |   ✗   |   ✗   | —           | —        |

## 18. Notifications

| Spec                                   | Code  |  MCP  | CLI command            | MCP tool                  |
| -------------------------------------- | :---: | :---: | ---------------------- | ------------------------- |
| `get_unread_notification_count`        |   ✓   |   ✗   | `unread-count`         | —                         |
| `list_notifications`                   |   ✓   |   ✓   | `notifications`        | `huly_list_notifications` |
| `get_notification`                     |   ✗   |   ✗   | —                      | —                         |
| `get_notification_context`             |   ✗   |   ✗   | —                      | —                         |
| `list_notification_contexts`           |   ✗   |   ✗   | —                      | —                         |
| `mark_notification_read`               |   ✓   |   ✗   | `mark-read`            | —                         |
| `mark_all_notifications_read`          |   ✓   |   ✓   | `mark-all-read`        | `huly_mark_all_read`      |
| `archive_notification`                 |   ✓   |   ✗   | `archive-notification` | —                         |
| `archive_all_notifications`            |   ✓   |   ✗   | `archive-all`          | —                         |
| `delete_notification`                  |   ✓   |   ✗   | `delete-notification`  | —                         |
| `list_mentions`                        |   ✗   |   ✗   | —                      | —                         |
| `pin_notification_context`             |   ✗   |   ✗   | —                      | —                         |
| `list_notification_settings`           |   ✗   |   ✗   | —                      | —                         |
| `update_notification_provider_setting` |   ✗   |   ✗   | —                      | —                         |

## 19. Test Management

| Spec                    | Code  |  MCP  | CLI command     | MCP tool |
| ----------------------- | :---: | :---: | --------------- | -------- |
| `list_test_projects`    |   ✓   |   ✗   | `test-projects` | —        |
| `create_test_suite`     |   ✗   |   ✗   | —               | —        |
| `list_test_suites`      |   ✓   |   ✗   | `test-suites`   | —        |
| `get_test_suite`        |   ✗   |   ✗   | —               | —        |
| `update_test_suite`     |   ✗   |   ✗   | —               | —        |
| `delete_test_suite`     |   ✗   |   ✗   | —               | —        |
| `create_test_case`      |   ✗   |   ✗   | —               | —        |
| `list_test_cases`       |   ✓   |   ✗   | `test-cases`    | —        |
| `get_test_case`         |   ✗   |   ✗   | —               | —        |
| `update_test_case`      |   ✗   |   ✗   | —               | —        |
| `delete_test_case`      |   ✗   |   ✗   | —               | —        |
| `create_test_plan`      |   ✗   |   ✗   | —               | —        |
| `list_test_plans`       |   ✗   |   ✗   | —               | —        |
| `get_test_plan`         |   ✗   |   ✗   | —               | —        |
| `update_test_plan`      |   ✗   |   ✗   | —               | —        |
| `delete_test_plan`      |   ✗   |   ✗   | —               | —        |
| `add_test_plan_item`    |   ✗   |   ✗   | —               | —        |
| `remove_test_plan_item` |   ✗   |   ✗   | —               | —        |
| `run_test_plan`         |   ✗   |   ✗   | —               | —        |
| `create_test_run`       |   ✗   |   ✗   | —               | —        |
| `list_test_runs`        |   ✓   |   ✗   | `test-runs`     | —        |
| `get_test_run`          |   ✗   |   ✗   | —               | —        |
| `update_test_run`       |   ✗   |   ✗   | —               | —        |
| `delete_test_run`       |   ✗   |   ✗   | —               | —        |
| `create_test_result`    |   ✗   |   ✗   | —               | —        |
| `list_test_results`     |   ✗   |   ✗   | —               | —        |
| `get_test_result`       |   ✗   |   ✗   | —               | —        |
| `update_test_result`    |   ✗   |   ✗   | —               | —        |
| `delete_test_result`    |   ✗   |   ✗   | —               | —        |

## 20. Cards

| Spec               | Code  |  MCP  | CLI command | MCP tool |
| ------------------ | :---: | :---: | ----------- | -------- |
| `list_card_spaces` |   ✗   |   ✗   | —           | —        |
| `list_master_tags` |   ✗   |   ✗   | —           | —        |
| `create_card`      |   ✗   |   ✗   | —           | —        |
| `list_cards`       |   ✗   |   ✗   | —           | —        |
| `get_card`         |   ✗   |   ✗   | —           | —        |
| `update_card`      |   ✗   |   ✗   | —           | —        |
| `delete_card`      |   ✗   |   ✗   | —           | —        |

## 21. Attachments & Files

| Spec                      | Code  |  MCP  | CLI command | MCP tool |
| ------------------------- | :---: | :---: | ----------- | -------- |
| `upload_file`             |   ✗   |   ✗   | —           | —        |
| `add_attachment`          |   ✗   |   ✗   | —           | —        |
| `add_issue_attachment`    |   ✗   |   ✗   | —           | —        |
| `add_document_attachment` |   ✗   |   ✗   | —           | —        |
| `list_attachments`        |   ✗   |   ✗   | —           | —        |
| `get_attachment`          |   ✗   |   ✗   | —           | —        |
| `download_attachment`     |   ✗   |   ✗   | —           | —        |
| `update_attachment`       |   ✗   |   ✗   | —           | —        |
| `delete_attachment`       |   ✗   |   ✗   | —           | —        |
| `pin_attachment`          |   ✗   |   ✗   | —           | —        |

## 22. Custom Fields

| Spec                      | Code  |  MCP  | CLI command | MCP tool |
| ------------------------- | :---: | :---: | ----------- | -------- |
| `list_custom_fields`      |   ✗   |   ✗   | —           | —        |
| `get_custom_field_values` |   ✗   |   ✗   | —           | —        |
| `set_custom_field`        |   ✗   |   ✗   | —           | —        |

## 23. Activity & Search

| Spec              | Code  |  MCP  | CLI command | MCP tool      |
| ----------------- | :---: | :---: | ----------- | ------------- |
| `list_activity`   |   ✗   |   ✗   | —           | —             |
| `fulltext_search` |   ✓   |   ✓   | `search`    | `huly_search` |

---

## Extras — exist in code but not in spec

These are escape-hatch commands the spec doesn't enumerate. Worth exposing via MCP for power-user scenarios.

| Feature            | Code  |  MCP  | CLI command | Notes                                        |
| ------------------ | :---: | :---: | ----------- | -------------------------------------------- |
| Raw findAll query  |   ✓   |   ✗   | `query`     | Hit any Huly class with `--query JSON`       |
| Raw transaction    |   ✓   |   ✗   | `tx`        | Send arbitrary CUD transaction               |
| List model classes |   ✓   |   ✗   | `model`     | All class identifiers in the workspace model |

---

## Priorities for closing the MCP gap

**Tier 1 — pure wrappers, code already exists** (51 features) — each is a ~10-line addition to `mcp/server.ts`:

- All issue write ops not yet wrapped (`move-issue`, `add-label`, `remove-label`, `add-relation`, `list-relations`, `remove-relation`, `set-milestone`, `set-component`)
- Project CRUD (`get-project`, `create-project`, `update-project`, `delete-project`)
- Comment write tail (`update-comment`, `delete-comment`)
- Milestone/Component get + update + delete (6)
- Labels (all 4)
- Time tracking remainder (`start-timer`, `stop-timer`, `time-report`)
- Document/Teamspace read + write tail (7)
- Notifications tail (5)
- Messaging reads (`channels`, `messages`, `dms`) — read-only
- CRM reads (`persons`, `organizations`), HR (`members`) — read-only
- Test management reads (4)
- Raw escape hatches (`query`, `tx`, `model`)
- `templates` (issue templates list)

**Tier 2 — new core/commands needed**, useful but bigger (≈80 features):

- Messaging write path (send channel message, send DM, threads, reactions, saves)
- CRM write path (create/update org + person, leads/funnels)
- Test Management write path (suites/cases/plans/runs/results CRUD)
- Notification contexts and settings
- Issue Templates full CRUD + instantiate
- Project task types + statuses CRUD
- HR (employees, profiles, roles)
- Tag categories

**Tier 3 — new domains, no precedent in repo** (≈30 features):

- Calendar (events, recurring, work slots)
- Cards
- Attachments & file upload (needs binary upload via collaborator/blob client)
- Custom fields
- Activity feed
- Workspace lifecycle (create/delete workspace, regions)
