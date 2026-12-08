import type { INodeProperties } from 'n8n-workflow';

// Shared by the action node's filter and the trigger. An empty value means
// every chatbot in the account, which the API treats the same as omitting it.
export const agentLocator: INodeProperties = {
	displayName: 'Chatbot',
	name: 'agentKey',
	type: 'resourceLocator',
	default: { mode: 'list', value: '' },
	description: 'Only leads from this chatbot. Without it, leads come from every chatbot in the account.',
	modes: [
		{
			displayName: 'From List',
			name: 'list',
			type: 'list',
			placeholder: 'Select a chatbot...',
			typeOptions: {
				searchListMethod: 'getAgents',
				searchable: true,
			},
		},
		{
			displayName: 'By Key',
			name: 'id',
			type: 'string',
			placeholder: 'e.g. example.com',
			hint: "The chatbot's key, usually its site's domain",
		},
	],
};
