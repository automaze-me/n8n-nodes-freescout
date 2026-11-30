import type {
	IDataObject,
	IExecuteSingleFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
	IN8nHttpFullResponse,
	INodeExecutionData,
	INodePropertyOptions,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeOperationError } from 'n8n-workflow';

export function normalizeBaseUrl(url: string): string {
	return (url ?? '').replace(/\/+$/, '');
}

/** Remove empty-string/null/undefined values from a flat object. */
function pruneEmpty(obj: IDataObject): IDataObject {
	const out: IDataObject = {};
	for (const [k, v] of Object.entries(obj)) {
		if (v !== '' && v !== null && v !== undefined) out[k] = v;
	}
	return out;
}

export function buildCustomerObject(fields: IDataObject): IDataObject {
	return pruneEmpty(fields);
}

/**
 * Declarative postReceive: unwrap FreeScout's HAL envelope.
 * List responses look like { _embedded: { conversations: [...] }, page: {...} }.
 * Single-object responses are returned as-is.
 */
export function embeddedPostReceive(key: string) {
	return async function (
		this: IExecuteSingleFunctions,
		_items: INodeExecutionData[],
		response: IN8nHttpFullResponse,
	): Promise<INodeExecutionData[]> {
		const body = response.body as IDataObject;
		const embedded = (body?._embedded as IDataObject) ?? {};
		const list = embedded[key];
		if (Array.isArray(list)) {
			return (list as IDataObject[]).map((json) => ({ json }));
		}
		// Single-resource GETs (possibly carrying _embedded sub-resources) pass through as the whole object.
		return [{ json: body ?? {} }];
	};
}

/**
 * Read the ID FreeScout returns in the `Resource-ID` response header.
 * Create endpoints answer `201 Created` with this header and an empty body.
 */
export function getResourceId(headers: IDataObject | undefined): number | string | undefined {
	const raw = headers?.['resource-id'] ?? headers?.['Resource-ID'];
	const value = Array.isArray(raw) ? raw[0] : raw;
	if (value === undefined || value === null || value === '') return undefined;
	const id = Number(value);
	return Number.isNaN(id) ? String(value) : id;
}

/**
 * Declarative postReceive for create/update/delete operations.
 * FreeScout returns `201` (with `Resource-ID` header) or `204` without a body, which
 * would otherwise yield an empty item. Emit `{ success, statusCode, id? }` instead.
 * Responses that do carry a JSON body are passed through unchanged.
 */
export async function writeResponsePostReceive(
	this: IExecuteSingleFunctions,
	items: INodeExecutionData[],
	response: IN8nHttpFullResponse,
): Promise<INodeExecutionData[]> {
	const body = response.body;
	if (body !== null && typeof body === 'object') return items;
	const json: IDataObject = { success: true, statusCode: response.statusCode };
	const id = getResourceId(response.headers as IDataObject);
	if (id !== undefined) json.id = id;
	return [{ json }];
}

/**
 * Build a single FreeScout thread object from a "Threads" fixedCollection entry.
 * Only meaningful fields are emitted; empties are dropped so the API gets a clean
 * payload (`user` is only sent for message/note when > 0; `customer` only when an
 * email is given; `cc`/`bcc` only when non-empty).
 */
export function buildThread(entry: IDataObject): IDataObject {
	// Customer Email / State / CC / BCC / Imported live in a per-thread "Options"
	// collection (the "Add option" button), so they are only present when added.
	const opts = (entry.options as IDataObject) ?? {};
	const thread: IDataObject = { type: entry.type, text: entry.text };
	if (entry.type === 'customer') {
		const email = ((opts.customerEmail as string) ?? '').trim();
		if (email) thread.customer = { email };
	} else if (Number(entry.user) > 0) {
		thread.user = Number(entry.user);
	}
	if (opts.state) thread.state = opts.state;
	if (opts.imported === true) thread.imported = true;
	for (const key of ['cc', 'bcc'] as const) {
		const value = opts[key];
		if (Array.isArray(value) && value.length) thread[key] = value;
	}
	return thread;
}

/** Build the FreeScout `threads` array from the "Threads" fixedCollection value. */
export function buildThreadsFromUi(threadsUi: IDataObject): IDataObject[] {
	const entries = (threadsUi?.thread as IDataObject[]) ?? [];
	return entries.map(buildThread);
}

/** Assemble the create-conversation body: nested customer + the threads array. */
export async function presendConversationBody(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const body = (requestOptions.body as IDataObject) ?? {};
	const customer = buildCustomerObject((body.customer as IDataObject) ?? {});
	if (Object.keys(customer).length) body.customer = customer;

	const mode = (this.getNodeParameter('threadInputMode', 'fields') as string) || 'fields';
	if (mode === 'json') {
		const raw = this.getNodeParameter('threadsJson', []) as string | IDataObject[];
		try {
			body.threads = typeof raw === 'string' ? JSON.parse(raw) : raw;
		} catch (error) {
			throw new NodeOperationError(
				this.getNode(),
				`Invalid JSON in "Threads (JSON)": ${(error as Error).message}`,
			);
		}
	} else {
		body.threads = buildThreadsFromUi(this.getNodeParameter('threadsUi', {}) as IDataObject);
	}

	if (!Array.isArray(body.threads) || body.threads.length === 0) {
		throw new NodeOperationError(
			this.getNode(),
			'A conversation requires at least one thread. Add a thread before running.',
		);
	}

	requestOptions.body = pruneEmpty(body);
	return requestOptions;
}

/** Assemble the create-thread body from flat node parameters. */
export async function presendThreadBody(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const body = pruneEmpty((requestOptions.body as IDataObject) ?? {});
	// Customer Email is optional: without a customer, FreeScout uses the conversation's
	// customer. An empty email would make FreeScout try to create an empty customer.
	const customer = buildCustomerObject((body.customer as IDataObject) ?? {});
	if (Object.keys(customer).length) body.customer = customer;
	else delete body.customer;
	const binaryAttachments = await buildBinaryAttachments.call(
		this,
		this.getNodeParameter('additionalFields.binaryAttachments', '') as string,
	);
	if (binaryAttachments.length) {
		const fromJson = typeof body.attachments === 'string' ? safeJsonArray(body.attachments) : body.attachments;
		body.attachments = [...(Array.isArray(fromJson) ? fromJson : []), ...binaryAttachments];
	}
	requestOptions.body = body;
	return requestOptions;
}

function safeJsonArray(value: string): unknown[] {
	try {
		const parsed = JSON.parse(value);
		return Array.isArray(parsed) ? parsed : [];
	} catch {
		return [];
	}
}

/** Split a comma-separated string into trimmed, non-empty parts. */
export function splitList(value: unknown): string[] {
	if (Array.isArray(value)) return value.map((v) => String(v).trim()).filter(Boolean);
	return String(value ?? '')
		.split(',')
		.map((v) => v.trim())
		.filter(Boolean);
}

/**
 * Build FreeScout attachment objects ({ fileName, mimeType, data: base64 }) from
 * binary properties of the current input item.
 */
export async function buildBinaryAttachments(
	this: IExecuteSingleFunctions,
	propertyNames: string,
): Promise<IDataObject[]> {
	const attachments: IDataObject[] = [];
	for (const name of splitList(propertyNames)) {
		const binary = this.helpers.assertBinaryData(name);
		const buffer = await this.helpers.getBinaryDataBuffer(name);
		attachments.push({
			fileName: binary.fileName ?? name,
			mimeType: binary.mimeType ?? 'application/octet-stream',
			data: buffer.toString('base64'),
		});
	}
	return attachments;
}

/** Programmatic request against the FreeScout API (used by preSend hooks and load options). */
export async function freescoutApiRequest(
	this: IExecuteSingleFunctions | ILoadOptionsFunctions,
	method: IHttpRequestMethods,
	resource: string,
	qs: IDataObject = {},
	body?: IDataObject,
): Promise<IDataObject> {
	const credentials = await this.getCredentials('freescoutApi');
	const options: IHttpRequestOptions = {
		method,
		url: `${normalizeBaseUrl(credentials.baseUrl as string)}/api${resource}`,
		qs,
		headers: { Accept: 'application/json' },
		json: true,
	};
	if (body) options.body = body;
	try {
		const response = await this.helpers.httpRequestWithAuthentication.call(this, 'freescoutApi', options);
		return (response !== null && typeof response === 'object' ? response : {}) as IDataObject;
	} catch (error) {
		throw new NodeApiError(this.getNode(), error as JsonObject);
	}
}

/** Fetch every entry of a paginated list endpoint (`_embedded[key]` + `page`). */
export async function freescoutApiRequestAll(
	this: IExecuteSingleFunctions | ILoadOptionsFunctions,
	resource: string,
	key: string,
	qs: IDataObject = {},
): Promise<IDataObject[]> {
	const results: IDataObject[] = [];
	for (let page = 1; ; page++) {
		const body = await freescoutApiRequest.call(this, 'GET', resource, { ...qs, page, pageSize: 100 });
		const list = ((body._embedded as IDataObject)?.[key] as IDataObject[]) ?? [];
		results.push(...list);
		const pageInfo = (body.page as IDataObject) ?? {};
		if (list.length === 0 || Number(pageInfo.number ?? page) >= Number(pageInfo.totalPages ?? 0)) {
			return results;
		}
	}
}

// ---------------------------------------------------------------------------
// Load options (dropdowns)
// ---------------------------------------------------------------------------

const byName = (a: INodePropertyOptions, b: INodePropertyOptions) => a.name.localeCompare(b.name);

export async function getMailboxes(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
	const mailboxes = await freescoutApiRequestAll.call(this, '/mailboxes', 'mailboxes');
	return mailboxes
		.map((m) => ({ name: String(m.name ?? m.id), value: m.id as number, description: m.email as string }))
		.sort(byName);
}

export async function getUsers(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
	const users = await freescoutApiRequestAll.call(this, '/users', 'users');
	return users
		.map((u) => ({
			name: [u.firstName, u.lastName].filter(Boolean).join(' ') || String(u.email ?? u.id),
			value: u.id as number,
			description: u.email as string,
		}))
		.sort(byName);
}

/** Folders of the mailbox selected in `mailboxId` or `filters.mailboxId`. */
export async function getFolders(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
	let mailboxId: unknown;
	for (const path of ['filters.mailboxId', 'mailboxId']) {
		try {
			mailboxId = this.getCurrentNodeParameter(path);
		} catch {
			mailboxId = undefined;
		}
		if (mailboxId) break;
	}
	if (!mailboxId) return [];
	const body = await freescoutApiRequest.call(this, 'GET', `/mailboxes/${mailboxId}/folders`, {
		pageSize: 500,
	});
	const folders = ((body._embedded as IDataObject)?.folders as IDataObject[]) ?? [];
	return folders.map((f) => ({ name: String(f.name ?? f.id), value: f.id as number }));
}

// ---------------------------------------------------------------------------
// Conversation tags: add / remove (FreeScout only supports replacing the list)
// ---------------------------------------------------------------------------

/** Merge `changes` into `current` (add) or remove them (remove), case-insensitively. */
export function mergeTags(current: string[], changes: string[], mode: 'add' | 'remove'): string[] {
	const lower = (v: string) => v.toLowerCase();
	if (mode === 'remove') {
		const remove = new Set(changes.map(lower));
		return current.filter((tag) => !remove.has(lower(tag)));
	}
	const result = [...current];
	for (const tag of changes) {
		if (!result.some((existing) => lower(existing) === lower(tag))) result.push(tag);
	}
	return result;
}

async function presendTagChange(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
	mode: 'add' | 'remove',
): Promise<IHttpRequestOptions> {
	const conversationId = this.getNodeParameter('conversationId') as string;
	const conversation = await freescoutApiRequest.call(this, 'GET', `/conversations/${conversationId}`, {
		embed: 'tags',
	});
	const current = (((conversation._embedded as IDataObject)?.tags as IDataObject[]) ?? [])
		.map((tag) => String(tag.name ?? ''))
		.filter(Boolean);
	const changes = splitList(this.getNodeParameter('tags', []));
	requestOptions.body = { tags: mergeTags(current, changes, mode) };
	return requestOptions;
}

export async function presendAddTags(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	return await presendTagChange.call(this, requestOptions, 'add');
}

export async function presendRemoveTags(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	return await presendTagChange.call(this, requestOptions, 'remove');
}

/** Output of Add/Remove Tags: what was changed, instead of an empty 204 item. */
export async function tagChangePostReceive(
	this: IExecuteSingleFunctions,
	_items: INodeExecutionData[],
	response: IN8nHttpFullResponse,
): Promise<INodeExecutionData[]> {
	const operation = this.getNodeParameter('operation') as string;
	const tags = splitList(this.getNodeParameter('tags', []));
	return [
		{
			json: {
				success: true,
				statusCode: response.statusCode,
				conversationId: this.getNodeParameter('conversationId') as string,
				[operation === 'removeTags' ? 'removedTags' : 'addedTags']: tags,
			},
		},
	];
}

// ---------------------------------------------------------------------------
// User delete: reassign conversations (assignTo[MAILBOX_ID]=USER_ID)
// ---------------------------------------------------------------------------

export async function presendUserDelete(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const reassign = this.getNodeParameter('reassign', {}) as IDataObject;
	const qs = (requestOptions.qs as IDataObject) ?? {};
	for (const entry of (reassign.entries as IDataObject[]) ?? []) {
		if (entry.mailboxId && entry.assigneeId) qs[`assignTo[${entry.mailboxId}]`] = entry.assigneeId;
	}
	requestOptions.qs = qs;
	return requestOptions;
}

// ---------------------------------------------------------------------------
// Reports: filters[...] / chart[...] query keys
// ---------------------------------------------------------------------------

/** Take the calendar day as entered (Y-m-d) without converting to UTC. */
export function toYmd(value: unknown): string | undefined {
	if (value === undefined || value === null || value === '') return undefined;
	const match = /^(\d{4}-\d{2}-\d{2})/.exec(String(value));
	return match ? match[1] : String(value);
}

export async function presendReport(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const f = this.getNodeParameter('reportFilters', {}) as IDataObject;
	requestOptions.qs = pruneEmpty({
		...((requestOptions.qs as IDataObject) ?? {}),
		'filters[from]': toYmd(f.from),
		'filters[to]': toYmd(f.to),
		'filters[mailbox]': f.mailbox,
		'filters[type]': f.type,
		'filters[user]': f.user,
		'filters[tag]': f.tag,
		'chart[type]': f.chartType,
		'chart[group_by]': f.groupBy,
	});
	return requestOptions;
}

/**
 * Update-conversation body: `byUser` defaults to 0 in the UI, which means "not set".
 * Omit it then instead of sending `byUser: 0` to FreeScout.
 */
export async function presendConversationUpdateBody(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const body = (requestOptions.body as IDataObject) ?? {};
	if (!body.byUser) delete body.byUser;
	requestOptions.body = body;
	return requestOptions;
}
