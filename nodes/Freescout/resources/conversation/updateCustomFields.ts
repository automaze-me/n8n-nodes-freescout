import type { INodeProperties } from 'n8n-workflow';
import { writeResponsePostReceive } from '../../GenericFunctions';

const show = { resource: ['conversation'], operation: ['updateCustomFields'] };

export const conversationUpdateCustomFieldsDescription: INodeProperties[] = [
	{
		displayName: 'Conversation ID',
		name: 'conversationId',
		type: 'string',
		default: '',
		required: true,
		displayOptions: { show },
		routing: { request: { method: 'PUT', url: '=/conversations/{{$value}}/custom_fields' }, output: { postReceive: [writeResponsePostReceive] } },
	},
	{
		displayName: 'Custom Fields',
		name: 'customFields',
		type: 'json',
		default: '=[{ "id": 1, "value": "Some text" }]',
		displayOptions: { show },
		description: 'Array of { ID, value }. Requires the CustomFields FreeScout module.',
		routing: { send: { type: 'body', property: 'customFields' } },
	},
];
