import type { INodeProperties } from 'n8n-workflow';

const show = { resource: ['user'], operation: ['getMe'] };

export const userGetMeDescription: INodeProperties[] = [
	{
		displayName:
			'Only works with a personal API key. FreeScout answers requests made with the global API key with error 501.',
		name: 'getMeNotice',
		type: 'notice',
		default: '',
		displayOptions: { show },
	},
	{
		displayName: 'Operation Routing',
		name: 'getMeRouting',
		type: 'hidden',
		default: '',
		displayOptions: { show },
		routing: { request: { method: 'GET', url: '/users/me' } },
	},
];
