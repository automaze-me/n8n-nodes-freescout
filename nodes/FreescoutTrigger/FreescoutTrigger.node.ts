import {
	NodeConnectionTypes,
	NodeApiError,
	type IHookFunctions,
	type IWebhookFunctions,
	type INodeType,
	type INodeTypeDescription,
	type IWebhookResponseData,
	type IHttpRequestMethods,
	type IDataObject,
	type JsonObject,
} from 'n8n-workflow';
import { verifySignature } from './GenericFunctions';
import { WEBHOOK_EVENTS } from '../Freescout/resources/webhook/create';
import { getResourceId } from '../Freescout/GenericFunctions';

async function freescoutApiRequest(
	this: IHookFunctions,
	method: IHttpRequestMethods,
	resource: string,
	body: IDataObject = {},
	qs: IDataObject = {},
): Promise<{ body: IDataObject; headers: IDataObject }> {
	const credentials = await this.getCredentials('freescoutApi');
	const baseUrl = (credentials.baseUrl as string).replace(/\/+$/, '');
	const options = {
		method,
		body,
		qs,
		url: `${baseUrl}/api${resource}`,
		headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
		json: true,
		// Needed to read the Resource-ID header: FreeScout answers POST /webhooks
		// with 201 and an empty body.
		returnFullResponse: true,
	};
	if (method === 'GET' || Object.keys(body).length === 0) delete (options as IDataObject).body;
	if (Object.keys(qs).length === 0) delete (options as IDataObject).qs;
	try {
		const response = (await this.helpers.httpRequestWithAuthentication.call(
			this,
			'freescoutApi',
			options,
		)) as { body?: unknown; headers?: IDataObject };
		const responseBody =
			response.body !== null && typeof response.body === 'object' ? (response.body as IDataObject) : {};
		return { body: responseBody, headers: response.headers ?? {} };
	} catch (error) {
		throw new NodeApiError(this.getNode(), error as JsonObject);
	}
}

/** Fetch all registered webhooks, following FreeScout's page/pageSize pagination. */
async function listWebhooks(this: IHookFunctions): Promise<IDataObject[]> {
	const webhooks: IDataObject[] = [];
	for (let page = 1; ; page++) {
		const { body } = await freescoutApiRequest.call(this, 'GET', '/webhooks', {}, { page });
		const list = ((body._embedded as IDataObject)?.webhooks as IDataObject[]) ?? [];
		webhooks.push(...list);
		const pageInfo = (body.page as IDataObject) ?? {};
		if (list.length === 0 || Number(pageInfo.number ?? page) >= Number(pageInfo.totalPages ?? 0)) {
			return webhooks;
		}
	}
}

/** Whether a registered webhook subscribes to exactly the selected events. */
export function hasSameEvents(registered: unknown, selected: string[]): boolean {
	const events = Array.isArray(registered) ? registered.map(String) : [];
	return events.length === selected.length && selected.every((event) => events.includes(event));
}

export class FreescoutTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'FreeScout Trigger',
		name: 'freescoutTrigger',
		icon: { light: 'file:freescout.svg', dark: 'file:freescout.dark.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["events"].join(", ")}}',
		description: 'Starts the workflow on FreeScout webhook events',
		defaults: { name: 'FreeScout Trigger' },
		usableAsTool: true,
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'freescoutApi', required: true }],
		webhooks: [
			{
				name: 'default',
				httpMethod: 'POST',
				responseMode: 'onReceived',
				path: 'webhook',
			},
		],
		properties: [
			{
				displayName: 'Events',
				name: 'events',
				type: 'multiOptions',
				required: true,
				options: WEBHOOK_EVENTS,
				default: [],
				description: 'FreeScout events that trigger the workflow',
			},
			{
				displayName:
					'Signature verification runs only if the "Webhook Secret Key" is set on the credential. Without it, deliveries are accepted unverified.',
				name: 'signatureNotice',
				type: 'notice',
				default: '',
			},
		],
	};

	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				const webhookUrl = this.getNodeWebhookUrl('default');
				const events = this.getNodeParameter('events') as string[];
				const webhookData = this.getWorkflowStaticData('node');
				for (const hook of await listWebhooks.call(this)) {
					if (hook.url !== webhookUrl) continue;
					if (!hasSameEvents(hook.events, events)) {
						// The selected events changed since the webhook was registered:
						// remove it so create() registers one with the current events.
						await freescoutApiRequest.call(this, 'DELETE', `/webhooks/${hook.id}`);
						delete webhookData.webhookId;
						return false;
					}
					webhookData.webhookId = hook.id;
					return true;
				}
				return false;
			},

			async create(this: IHookFunctions): Promise<boolean> {
				const webhookUrl = this.getNodeWebhookUrl('default');
				const events = this.getNodeParameter('events') as string[];
				const webhookData = this.getWorkflowStaticData('node');
				const { body, headers } = await freescoutApiRequest.call(this, 'POST', '/webhooks', {
					url: webhookUrl,
					events,
				});
				const id =
					getResourceId(headers) ?? body.id ?? (body._embedded as IDataObject | undefined)?.id;
				if (!id) return false;
				webhookData.webhookId = id;
				return true;
			},

			async delete(this: IHookFunctions): Promise<boolean> {
				const webhookData = this.getWorkflowStaticData('node');
				if (!webhookData.webhookId) return true;
				try {
					await freescoutApiRequest.call(this, 'DELETE', `/webhooks/${webhookData.webhookId}`);
				} catch (error) {
					this.logger.warn(
						`FreeScout Trigger: could not delete webhook ${String(webhookData.webhookId)}: ${(error as Error).message}`,
					);
					return false;
				}
				delete webhookData.webhookId;
				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const req = this.getRequestObject();
		const credentials = await this.getCredentials('freescoutApi');
		const webhookSecret = (credentials.webhookSecret as string) ?? '';
		const signature = req.headers['x-freescout-signature'] as string | undefined;
		const rawBody = (req.rawBody ?? Buffer.from(JSON.stringify(req.body ?? {}))).toString('utf8');

		if (!verifySignature(rawBody, signature, webhookSecret)) {
			const res = this.getResponseObject();
			res.status(403).send('Invalid signature');
			return { noWebhookResponse: true };
		}

		// FreeScout sends the triggering event in the X-FreeScout-Event header
		// (e.g. "convo.note.created"), not in the body. Surface it as a top-level
		// `event` field alongside the entity payload so workflows can branch on it.
		const event = (req.headers['x-freescout-event'] as string) ?? '';
		const body = this.getBodyData() as IDataObject;
		return { workflowData: [this.helpers.returnJsonArray({ event, ...body })] };
	}
}
