# Changelog

All notable, user-facing changes to this node are listed here. Entries are written
for the people using the node in n8n — what you can now do or what changed for you —
not for developers. Unreleased changes accumulate under **[Unreleased]** and become a
dated release when a version is cut.

## [Unreleased]

## 0.5.0 - 2026-11-30

### Added

- **Dropdowns** for mailboxes, folders and users (Conversation Create/Update/Get Many filters, Thread Create, Mailbox, User Delete, Timelog, Report). IDs can still be set with an expression.
- **Conversation → Add Tags / Remove Tags**: change single tags without replacing the whole list.
- **Thread → Get Many**: the threads of a conversation, one item per thread.
- **Thread → Create**: attach files from **binary data** of the input item.
- **Timelog** resource (Time Tracking module): log time on a conversation, list timelogs with filters.
- **Report** resource (Reports module): conversations, productivity, satisfaction and time tracking reports.
- **User → Get Current User**, **User → Delete** can reassign the deleted user's conversations per mailbox, **User → Create** has an *Available* option.

### Fixed

- **Return All** no longer ignores the selected **filters**. Previously every page was requested without filters, so e.g. "all conversations of mailbox X" returned all conversations.
- **Create** operations now return the **ID** of the new record (`{ success, statusCode, id }`). FreeScout answers with `201 Created`, an empty body and the ID in the `Resource-ID` header, so the output item used to be empty. **Update** and **Delete** operations now return `{ success, statusCode }` instead of an empty item.
- **Thread → Create** with type *Customer* has a **Customer Email** field. It is optional: when it is empty, FreeScout uses the conversation's customer.
- **Conversation → Update** no longer sends `byUser: 0` when *By User* is left empty.
- **FreeScout Trigger**: activating a workflow no longer fails when FreeScout returns the new webhook's ID only in the `Resource-ID` header.
- **FreeScout Trigger**: changing the selected **events** of an active trigger now re-registers the webhook with the new events (previously the old webhook was kept with the old events). Webhooks beyond the first page of FreeScout's webhook list are found as well.

### Thanks

Thanks to @mokkin for the fixes and new features in #3.

## 0.4.0 - 2026-07-08

### Added

- **Conversation → Create**: the initial thread(s) can now be built with an **Add Thread** fields editor — pick Message / Note / Customer, enter the text and the agent or customer, and add multiple threads — instead of hand-writing JSON. A raw-JSON mode is still available via the **Thread Input** toggle.

## 0.3.0 - 2026-07-08

### Added

- The **FreeScout Trigger** now includes the triggering **event** (e.g. `convo.note.created`) as an `event` field on the output item, so workflows can tell which event fired and branch on it.

## 0.2.2 - 2026-07-08

### Changed

- **The package is now published as `n8n-nodes-freescout`** (it was briefly `@automaze.me/n8n-nodes-freescout`). n8n could not load the scoped version — it showed "Unrecognized node type" — because n8n doesn't support a dot in a package's scope. If you installed the `@automaze.me/…` version, please uninstall it and install **`n8n-nodes-freescout`** instead.

## 0.2.1 - 2026-07-08

### Fixed

- 0.2.0 was published with a broken build — the compiled node files were left out of the package, so n8n showed "The specified package could not be loaded" on install. This release fixes the packaging; install 0.2.1 or later.

## 0.2.0 - 2026-07-08

### Added

- First release. You can now connect n8n to your FreeScout help desk.
- **FreeScout action node** to work with your help desk data:
  - **Conversations** – create, look up, list/search, update, delete, add or change tags, update custom fields, and read time-log entries.
  - **Threads** – add a reply, an internal note, or an agent message to a conversation.
  - **Customers** – create, look up, list/search, update, edit custom fields, and manage which organization a customer belongs to.
  - **Organizations** – create, look up, list, update, and delete (needs the FreeScout CRM module).
  - **Mailboxes** – list mailboxes, their folders, and their custom fields.
  - **Users** – create, look up, list, and delete support agents.
  - **Tags** – list the tags in your help desk.
  - **Webhooks** – create, list, and delete webhooks.
- **FreeScout Trigger node** to start a workflow automatically when something happens in FreeScout (new conversation, customer reply, note added, and more — 12 events in total). It registers and removes the webhook in FreeScout for you when you activate or deactivate the workflow.
- Optional **webhook signature checking**: paste the Secret Key from FreeScout's *API & Webhooks* settings into the credential and the Trigger will reject any webhook call that isn't genuinely from your FreeScout instance.
- **Credential** with your FreeScout URL, API Key, and optional Webhook Secret Key, plus a built-in "test connection" button.

### Requirements

- Requires the FreeScout **API & Webhooks** module (a paid FreeScout module) to be installed and active on your FreeScout server. A few operations also need the **Custom Fields**, **Tags**, or **CRM** modules — see the README.
