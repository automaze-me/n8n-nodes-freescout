import type { INodeProperties } from 'n8n-workflow';
import { writeResponsePostReceive } from '../../GenericFunctions';

const show = { resource: ['webhook'], operation: ['delete'] };

export const webhookDeleteDescription: INodeProperties[] = [
	{
		displayName: 'Webhook ID',
		name: 'webhookId',
		type: 'string',
		default: '',
		required: true,
		displayOptions: { show },
		routing: { request: { method: 'DELETE', url: '=/webhooks/{{$value}}' }, output: { postReceive: [writeResponsePostReceive] } },
	},
];
