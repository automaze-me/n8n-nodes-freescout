import type {
	IExecuteSingleFunctions,
	IHttpRequestOptions,
	IN8nHttpFullResponse,
	INodeExecutionData,
	INodeProperties,
} from 'n8n-workflow';
import {
	getResourceId,
	presendConversationUpdateBody,
	tagChangePostReceive,
	writeResponsePostReceive,
} from '../GenericFunctions';
import { Freescout } from '../Freescout.node';

const ctx = {} as unknown as IExecuteSingleFunctions;

describe('getResourceId', () => {
	it('reads a numeric Resource-ID header', () => {
		expect(getResourceId({ 'resource-id': '35' })).toBe(35);
	});
	it('returns undefined when the header is missing', () => {
		expect(getResourceId({})).toBeUndefined();
		expect(getResourceId(undefined)).toBeUndefined();
	});
});

describe('writeResponsePostReceive', () => {
	it('turns an empty 201 response into { success, statusCode, id }', async () => {
		const response = {
			statusCode: 201,
			headers: { 'resource-id': '35' },
			body: '',
		} as unknown as IN8nHttpFullResponse;
		const result = await writeResponsePostReceive.call(ctx, [{ json: {} }], response);
		expect(result).toEqual([{ json: { success: true, statusCode: 201, id: 35 } }]);
	});

	it('turns an empty 204 response into { success, statusCode }', async () => {
		const response = { statusCode: 204, headers: {}, body: '' } as unknown as IN8nHttpFullResponse;
		const result = await writeResponsePostReceive.call(ctx, [{ json: {} }], response);
		expect(result).toEqual([{ json: { success: true, statusCode: 204 } }]);
	});

	it('passes responses with a JSON body through unchanged', async () => {
		const items: INodeExecutionData[] = [{ json: { id: 7, name: 'Acme' } }];
		const response = {
			statusCode: 200,
			headers: {},
			body: { id: 7, name: 'Acme' },
		} as unknown as IN8nHttpFullResponse;
		expect(await writeResponsePostReceive.call(ctx, items, response)).toBe(items);
	});
});

describe('presendConversationUpdateBody', () => {
	it('omits byUser when left at 0', async () => {
		const options = { body: { byUser: 0, subject: 'New' } } as unknown as IHttpRequestOptions;
		const result = await presendConversationUpdateBody.call(ctx, options);
		expect(result.body).toEqual({ subject: 'New' });
	});
	it('keeps a set byUser', async () => {
		const options = { body: { byUser: 3, status: 'closed' } } as unknown as IHttpRequestOptions;
		const result = await presendConversationUpdateBody.call(ctx, options);
		expect(result.body).toEqual({ byUser: 3, status: 'closed' });
	});
});

describe('node description', () => {
	const properties = new Freescout().description.properties as INodeProperties[];

	it('maps the response of every POST/PUT/DELETE operation', () => {
		const writes = properties.filter((p) =>
			['POST', 'PUT', 'DELETE'].includes(String(p.routing?.request?.method)),
		);
		expect(writes.length).toBeGreaterThan(0);
		for (const property of writes) {
			const postReceive = property.routing?.output?.postReceive ?? [];
			expect(postReceive.length).toBeGreaterThan(0);
			// Add/Remove Tags use their own postReceive that reports the change
			if (!postReceive.includes(tagChangePostReceive)) {
				expect(postReceive).toContain(writeResponsePostReceive);
			}
		}
	});

	it('offers an optional customer email when creating a customer thread', () => {
		const field = properties.find(
			(p) => p.name === 'customerEmail' && p.displayOptions?.show?.resource?.includes('thread'),
		);
		expect(field?.displayOptions?.show?.type).toEqual(['customer']);
		expect(field?.required).toBeFalsy();
		expect(field?.routing?.send?.property).toBe('customer.email');
	});
});
