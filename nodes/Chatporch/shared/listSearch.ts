import type { ILoadOptionsFunctions, INodeListSearchResult } from 'n8n-workflow';
import { requestPath } from 'n8n-workflow';
import { chatporchApiRequest } from './transport';

type Agent = { agentKey: string; name: string | null };

export async function getAgents(
	this: ILoadOptionsFunctions,
	filter?: string,
): Promise<INodeListSearchResult> {
	const me = await chatporchApiRequest.call(this, 'GET', requestPath`/me`);
	const agents = (me.agents ?? []) as Agent[];
	const needle = filter?.trim().toLowerCase();
	const results = agents
		.map((agent) => ({
			name: agent.name ? `${agent.name} (${agent.agentKey})` : agent.agentKey,
			value: agent.agentKey,
		}))
		.filter((item) => !needle || item.name.toLowerCase().includes(needle));
	return { results };
}
