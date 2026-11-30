// No `vitest` import — globals are enabled via vitest.config.mjs (strict mode bans the import).
import type { IDataObject, IExecuteSingleFunctions, IHttpRequestOptions, ILoadOptionsFunctions } from 'n8n-workflow';
import {
	buildThread,
	getFolders,
	mergeTags,
	presendAddTags,
	presendRemoveTags,
	presendReport,
	presendThreadBody,
	presendUserDelete,
	splitList,
	toYmd,
} from '../GenericFunctions';

type Responder = (options: IDataObject) => unknown;

/** Minimal IExecuteSingleFunctions / ILoadOptionsFunctions mock. */
function context(params: IDataObject, responder: Responder = () => ({}), binary: IDataObject = {}) {
	const requests: IDataObject[] = [];
	const get = (path: string, fallback?: unknown) =>
		path.split('.').reduce<unknown>((obj, key) => (obj as IDataObject | undefined)?.[key], params) ??
		fallback;
	const ctx = {
		getNodeParameter: get,
		getCurrentNodeParameter: (path: string) => get(path),
		getCredentials: async () => ({ baseUrl: 'https://help.example.com/', apiKey: 'k' }),
		getNode: () => ({ name: 'FreeScout' }),
		helpers: {
			httpRequestWithAuthentication: async (_cred: string, options: IDataObject) => {
				requests.push(options);
				return responder(options);
			},
			assertBinaryData: (name: string) => {
				if (!binary[name]) throw new Error(`no binary ${name}`);
				return binary[name];
			},
			getBinaryDataBuffer: async (name: string) => Buffer.from((binary[name] as IDataObject).content as string),
		},
	};
	return { ctx, requests };
}

describe('splitList', () => {
	it('splits and trims comma-separated values', () => {
		expect(splitList(' a, b ,,c ')).toEqual(['a', 'b', 'c']);
		expect(splitList(['x', ' y '])).toEqual(['x', 'y']);
		expect(splitList(undefined)).toEqual([]);
	});
});

describe('mergeTags', () => {
	it('adds missing tags case-insensitively', () => {
		expect(mergeTags(['vip', 'billing'], ['VIP', 'new'], 'add')).toEqual(['vip', 'billing', 'new']);
	});
	it('removes tags case-insensitively', () => {
		expect(mergeTags(['vip', 'billing'], ['BILLING'], 'remove')).toEqual(['vip']);
	});
});

describe('Add / Remove Tags', () => {
	const tagsResponse = () => ({ id: 9, _embedded: { tags: [{ name: 'vip' }, { name: 'billing' }] } });

	it('reads the current tags and sends the merged list', async () => {
		const { ctx, requests } = context({ conversationId: '9', tags: ['new', 'VIP'] }, tagsResponse);
		const result = await presendAddTags.call(ctx as unknown as IExecuteSingleFunctions, {} as IHttpRequestOptions);
		expect(requests[0]).toMatchObject({
			method: 'GET',
			url: 'https://help.example.com/api/conversations/9',
			qs: { embed: 'tags' },
		});
		expect(result.body).toEqual({ tags: ['vip', 'billing', 'new'] });
	});

	it('removes only the given tags', async () => {
		const { ctx } = context({ conversationId: '9', tags: ['vip'] }, tagsResponse);
		const result = await presendRemoveTags.call(ctx as unknown as IExecuteSingleFunctions, {} as IHttpRequestOptions);
		expect(result.body).toEqual({ tags: ['billing'] });
	});
});

describe('presendThreadBody', () => {
	it('appends attachments from binary properties', async () => {
		const { ctx } = context({ additionalFields: { binaryAttachments: 'data' } }, undefined, {
			data: { fileName: 'a.txt', mimeType: 'text/plain', content: 'hi' },
		});
		const result = await presendThreadBody.call(ctx as unknown as IExecuteSingleFunctions, {
			body: { type: 'note', text: 'x', user: 1, attachments: '[{"fileName":"b.pdf","fileUrl":"https://x/b.pdf"}]' },
		} as unknown as IHttpRequestOptions);
		expect((result.body as IDataObject).attachments).toEqual([
			{ fileName: 'b.pdf', fileUrl: 'https://x/b.pdf' },
			{ fileName: 'a.txt', mimeType: 'text/plain', data: Buffer.from('hi').toString('base64') },
		]);
	});

	it('leaves the body untouched without binary attachments', async () => {
		const { ctx } = context({ additionalFields: {} });
		const result = await presendThreadBody.call(ctx as unknown as IExecuteSingleFunctions, {
			body: { type: 'note', text: 'x', cc: '' },
		} as unknown as IHttpRequestOptions);
		expect(result.body).toEqual({ type: 'note', text: 'x' });
	});

	it('drops an empty customer so FreeScout uses the conversation customer', async () => {
		const { ctx } = context({ additionalFields: {} });
		const result = await presendThreadBody.call(ctx as unknown as IExecuteSingleFunctions, {
			body: { type: 'customer', text: 'x', customer: { email: '' } },
		} as unknown as IHttpRequestOptions);
		expect(result.body).toEqual({ type: 'customer', text: 'x' });
	});

	it('keeps a given customer email', async () => {
		const { ctx } = context({ additionalFields: {} });
		const result = await presendThreadBody.call(ctx as unknown as IExecuteSingleFunctions, {
			body: { type: 'customer', text: 'x', customer: { email: 'm@x.io' } },
		} as unknown as IHttpRequestOptions);
		expect(result.body).toEqual({ type: 'customer', text: 'x', customer: { email: 'm@x.io' } });
	});
});

describe('buildThread with dropdown values', () => {
	it('accepts user IDs given as strings (expressions)', () => {
		expect(buildThread({ type: 'note', text: 'x', user: '4' })).toEqual({ type: 'note', text: 'x', user: 4 });
	});
});

describe('presendUserDelete', () => {
	it('adds assignTo[MAILBOX_ID] for each reassignment', async () => {
		const { ctx } = context({ reassign: { entries: [{ mailboxId: 2, assigneeId: 7 }, { mailboxId: '', assigneeId: 1 }] } });
		const result = await presendUserDelete.call(ctx as unknown as IExecuteSingleFunctions, {
			qs: { byUserId: 1 },
		} as unknown as IHttpRequestOptions);
		expect(result.qs).toEqual({ byUserId: 1, 'assignTo[2]': 7 });
	});
});

describe('reports', () => {
	it('keeps the entered calendar day', () => {
		expect(toYmd('2026-01-05T00:30:00')).toBe('2026-01-05');
		expect(toYmd('')).toBeUndefined();
	});

	it('builds filters[...] and chart[...] query keys', async () => {
		const { ctx } = context({ reportFilters: { from: '2026-01-01T00:00:00', user: 3, chartType: 'replies', tag: '' } });
		const result = await presendReport.call(ctx as unknown as IExecuteSingleFunctions, {} as IHttpRequestOptions);
		expect(result.qs).toEqual({ 'filters[from]': '2026-01-01', 'filters[user]': 3, 'chart[type]': 'replies' });
	});
});

describe('getFolders', () => {
	it('loads folders of the selected mailbox filter', async () => {
		const { ctx, requests } = context({ filters: { mailboxId: 2 } }, () => ({
			_embedded: { folders: [{ id: 5, name: 'Unassigned' }] },
		}));
		const options = await getFolders.call(ctx as unknown as ILoadOptionsFunctions);
		expect(requests[0].url).toBe('https://help.example.com/api/mailboxes/2/folders');
		expect(options).toEqual([{ name: 'Unassigned', value: 5 }]);
	});

	it('returns nothing without a mailbox', async () => {
		const { ctx, requests } = context({});
		expect(await getFolders.call(ctx as unknown as ILoadOptionsFunctions)).toEqual([]);
		expect(requests).toHaveLength(0);
	});
});
