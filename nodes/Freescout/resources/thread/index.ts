import type { INodeProperties } from 'n8n-workflow';
import { threadCreateDescription } from './create';
import { threadGetAllDescription } from './getAll';

const show = { resource: ['thread'] };

export const threadDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show },
		options: [
			{ name: 'Create', value: 'create', action: 'Create a thread' },
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get the threads of a conversation, one item per thread',
				action: 'Get many threads',
			},
		],
		default: 'create',
	},
	...threadCreateDescription,
	...threadGetAllDescription,
];
