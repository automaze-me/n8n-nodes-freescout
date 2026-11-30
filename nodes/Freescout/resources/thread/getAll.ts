import type { INodeProperties } from 'n8n-workflow';
import { embeddedPostReceive } from '../../GenericFunctions';

const show = { resource: ['thread'], operation: ['getAll'] };

/** FreeScout has no thread list endpoint; threads are embedded in the conversation. */
export const threadGetAllDescription: INodeProperties[] = [
	{
		displayName: 'Conversation ID',
		name: 'conversationId',
		type: 'string',
		default: '',
		required: true,
		displayOptions: { show },
		routing: {
			request: { method: 'GET', url: '=/conversations/{{$value}}', qs: { embed: 'threads' } },
			output: { postReceive: [embeddedPostReceive('threads')] },
		},
	},
];
