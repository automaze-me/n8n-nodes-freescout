import type { INodeProperties } from 'n8n-workflow';
import { presendConversationUpdateBody, writeResponsePostReceive } from '../../GenericFunctions';

const show = { resource: ['conversation'], operation: ['update'] };

export const conversationUpdateDescription: INodeProperties[] = [
	{
		displayName: 'Conversation ID',
		name: 'conversationId',
		type: 'string',
		default: '',
		required: true,
		displayOptions: { show },
		routing: {
			request: { method: 'PUT', url: '=/conversations/{{$value}}' },
			send: { preSend: [presendConversationUpdateBody] },
			output: { postReceive: [writeResponsePostReceive] },
		},
	},
	{
		displayName: 'By User Name or ID',
		name: 'byUser',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getUsers' },
		default: '',
		displayOptions: { show },
		description: 'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
		hint: 'Required when changing status, assignee or mailbox',
		routing: { send: { type: 'body', property: 'byUser' } },
	},
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show },
		options: [
			{ displayName: 'Assign To Name or ID', name: 'assignTo', type: 'options', typeOptions: { loadOptionsMethod: 'getUsers' }, default: '', description: 'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>', routing: { send: { type: 'body', property: 'assignTo' } } },
			{ displayName: 'Customer ID', name: 'customerId', type: 'number', default: 0, routing: { send: { type: 'body', property: 'customerId' } } },
			{ displayName: 'Mailbox Name or ID', name: 'mailboxId', type: 'options', typeOptions: { loadOptionsMethod: 'getMailboxes' }, default: '', description: 'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>', routing: { send: { type: 'body', property: 'mailboxId' } } },
			{ displayName: 'Status', name: 'status', type: 'options', options: [{ name: 'Active', value: 'active' }, { name: 'Pending', value: 'pending' }, { name: 'Closed', value: 'closed' }, { name: 'Spam', value: 'spam' }], default: 'active', routing: { send: { type: 'body', property: 'status' } } },
			{ displayName: 'Subject', name: 'subject', type: 'string', default: '', routing: { send: { type: 'body', property: 'subject' } } },
		],
	},
];
