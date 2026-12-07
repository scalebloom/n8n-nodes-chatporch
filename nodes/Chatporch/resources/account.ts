import type { INodeProperties } from 'n8n-workflow';

export const accountOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['account'] } },
		options: [
			{
				name: 'Get',
				value: 'get',
				description: "Get the API key's account email and its chatbots",
				action: 'Get account',
				routing: {
					request: { method: 'GET', url: '/me' },
				},
			},
		],
		default: 'get',
	},
];
