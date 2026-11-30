import type { INodeProperties } from 'n8n-workflow';
import { embeddedPostReceive } from '../../GenericFunctions';

const show = { resource: ['mailbox'], operation: ['getFolders'] };

export const mailboxFoldersDescription: INodeProperties[] = [
	{
		displayName: 'Mailbox Name or ID',
		name: 'mailboxId',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getMailboxes' },
		default: '',
		description: 'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
		required: true,
		displayOptions: { show },
		routing: {
			request: { method: 'GET', url: '=/mailboxes/{{$value}}/folders' },
			output: { postReceive: [embeddedPostReceive('folders')] },
		},
	},
	{
		displayName: 'User ID',
		name: 'userId',
		type: 'string',
		default: '',
		displayOptions: { show },
		description: 'Get folders belonging to the specified user',
		routing: { send: { type: 'query', property: 'userId' } },
	},
];
