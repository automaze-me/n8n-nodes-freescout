import type { INodeProperties } from 'n8n-workflow';
import { presendThreadBody, writeResponsePostReceive } from '../../GenericFunctions';

const show = { resource: ['thread'], operation: ['create'] };

export const threadCreateDescription: INodeProperties[] = [
	{
		displayName: 'Conversation ID',
		name: 'conversationId',
		type: 'string',
		default: '',
		required: true,
		displayOptions: { show },
		routing: {
			request: { method: 'POST', url: '=/conversations/{{$value}}/threads' },
			output: { postReceive: [writeResponsePostReceive] },
			send: { preSend: [presendThreadBody] },
		},
	},
	{
		displayName: 'Type',
		name: 'type',
		type: 'options',
		options: [
			{ name: 'Message (User Reply)', value: 'message' },
			{ name: 'Note (User Note)', value: 'note' },
			{ name: 'Customer (Customer Reply)', value: 'customer' },
		],
		default: 'message',
		required: true,
		displayOptions: { show },
		routing: { send: { type: 'body', property: 'type' } },
	},
	{
		displayName: 'Text',
		name: 'text',
		type: 'string',
		typeOptions: { rows: 4 },
		default: '',
		required: true,
		displayOptions: { show },
		routing: { send: { type: 'body', property: 'text' } },
	},
	{
		displayName: 'User Name or ID',
		name: 'user',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getUsers' },
		default: '',
		displayOptions: { show: { ...show, type: ['message', 'note'] } },
		description: 'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
		hint: 'The user adding the thread (required for message/note)',
		routing: { send: { type: 'body', property: 'user' } },
	},
	{
		displayName: 'Customer Email',
		name: 'customerEmail',
		type: 'string',
		placeholder: 'name@email.com',
		default: '',
		required: true,
		displayOptions: { show: { ...show, type: ['customer'] } },
		description: 'Email of the customer adding the thread (required by FreeScout for customer threads)',
		routing: { send: { type: 'body', property: 'customer.email' } },
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show },
		options: [
			{ displayName: 'Attachments (Binary Properties)', name: 'binaryAttachments', type: 'string', default: '', placeholder: 'data, attachment_1', description: 'Comma-separated names of binary properties of the input item to attach. Combined with Attachments (JSON).' },
			{ displayName: 'Attachments (JSON)', name: 'attachments', type: 'json', default: '[]', description: 'Array of { fileName, mimeType, data (base64) or fileUrl }', routing: { send: { type: 'body', property: 'attachments' } } },
			{ displayName: 'BCC', name: 'bcc', type: 'string', typeOptions: { multipleValues: true }, default: [], routing: { send: { type: 'body', property: 'bcc' } } },
			{ displayName: 'CC', name: 'cc', type: 'string', typeOptions: { multipleValues: true }, default: [], routing: { send: { type: 'body', property: 'cc' } } },
			{ displayName: 'Imported', name: 'imported', type: 'boolean', default: false, routing: { send: { type: 'body', property: 'imported' } } },
			{ displayName: 'State', name: 'state', type: 'options', options: [{ name: 'Published', value: 'published' }, { name: 'Draft', value: 'draft' }], default: 'published', routing: { send: { type: 'body', property: 'state' } } },
			{ displayName: 'Status', name: 'status', type: 'options', options: [{ name: 'Active', value: 'active' }, { name: 'Pending', value: 'pending' }, { name: 'Closed', value: 'closed' }], default: 'active', routing: { send: { type: 'body', property: 'status' } } },
		],
	},
];
