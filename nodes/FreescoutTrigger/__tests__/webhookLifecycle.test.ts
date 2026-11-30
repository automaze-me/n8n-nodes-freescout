// No `vitest` import — globals are enabled via vitest.config.mjs (strict mode bans the import).
import type { IDataObject, IHookFunctions } from 'n8n-workflow';
import { FreescoutTrigger, hasSameEvents } from '../FreescoutTrigger.node';

const WEBHOOK_URL = 'https://n8n.example.com/webhook/abc/webhook';

type Responder = (options: IDataObject) => { statusCode?: number; headers?: IDataObject; body?: unknown };

function hookContext(events: string[], responder: Responder, staticData: IDataObject = {}) {
	const requests: IDataObject[] = [];
	const context = {
		getNodeWebhookUrl: () => WEBHOOK_URL,
		getNodeParameter: (name: string) => (name === 'events' ? events : undefined),
		getWorkflowStaticData: () => staticData,
		getCredentials: async () => ({ baseUrl: 'https://help.example.com/', apiKey: 'k' }),
		getNode: () => ({ name: 'FreeScout Trigger' }),
		logger: { warn: () => {} },
		helpers: {
			httpRequestWithAuthentication: async (_cred: string, options: IDataObject) => {
				requests.push(options);
				return { statusCode: 200, headers: {}, ...responder(options) };
			},
		},
	};
	return { context: context as unknown as IHookFunctions, requests, staticData };
}

const hooks = new FreescoutTrigger().webhookMethods.default;

describe('hasSameEvents', () => {
	it('ignores order', () => {
		expect(hasSameEvents(['b', 'a'], ['a', 'b'])).toBe(true);
	});
	it('detects added or removed events', () => {
		expect(hasSameEvents(['a'], ['a', 'b'])).toBe(false);
		expect(hasSameEvents(['a', 'b'], ['a'])).toBe(false);
		expect(hasSameEvents(undefined, ['a'])).toBe(false);
	});
});

describe('webhook lifecycle', () => {
	it('create() stores the ID from the Resource-ID header (201, empty body)', async () => {
		const { context, requests, staticData } = hookContext(['convo.created'], () => ({
			statusCode: 201,
			headers: { 'resource-id': '17' },
			body: '',
		}));
		expect(await hooks.create.call(context)).toBe(true);
		expect(staticData.webhookId).toBe(17);
		expect(requests[0].body).toEqual({ url: WEBHOOK_URL, events: ['convo.created'] });
	});

	it('checkExists() reuses a webhook with the same URL and events', async () => {
		const { context, staticData } = hookContext(['convo.created', 'convo.status'], () => ({
			body: {
				_embedded: { webhooks: [{ id: 4, url: WEBHOOK_URL, events: ['convo.status', 'convo.created'] }] },
				page: { number: 1, totalPages: 1 },
			},
		}));
		expect(await hooks.checkExists.call(context)).toBe(true);
		expect(staticData.webhookId).toBe(4);
	});

	it('checkExists() deletes the webhook and returns false when the events changed', async () => {
		const { context, requests } = hookContext(['convo.created', 'convo.note.created'], (options) =>
			options.method === 'GET'
				? {
						body: {
							_embedded: { webhooks: [{ id: 4, url: WEBHOOK_URL, events: ['convo.created'] }] },
							page: { number: 1, totalPages: 1 },
						},
					}
				: { statusCode: 204, body: '' },
		);
		expect(await hooks.checkExists.call(context)).toBe(false);
		expect(requests[1]).toMatchObject({ method: 'DELETE', url: 'https://help.example.com/api/webhooks/4' });
	});

	it('checkExists() looks beyond the first page of webhooks', async () => {
		const { context, requests } = hookContext(['convo.created'], (options) => {
			const page = (options.qs as IDataObject).page as number;
			return {
				body: {
					_embedded: {
						webhooks:
							page === 1
								? [{ id: 1, url: 'https://other.example.com', events: ['convo.created'] }]
								: [{ id: 2, url: WEBHOOK_URL, events: ['convo.created'] }],
					},
					page: { number: page, totalPages: 2 },
				},
			};
		});
		expect(await hooks.checkExists.call(context)).toBe(true);
		expect(requests).toHaveLength(2);
	});

	it('delete() removes the stored webhook', async () => {
		const { context, requests, staticData } = hookContext(
			['convo.created'],
			() => ({ statusCode: 204, body: '' }),
			{ webhookId: 17 },
		);
		expect(await hooks.delete.call(context)).toBe(true);
		expect(requests[0]).toMatchObject({ method: 'DELETE', url: 'https://help.example.com/api/webhooks/17' });
		expect(staticData.webhookId).toBeUndefined();
	});
});
