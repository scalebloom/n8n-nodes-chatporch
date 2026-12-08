import { createHmac, timingSafeEqual } from 'crypto';
import type {
	IDataObject,
	IHookFunctions,
	INodeParameterResourceLocator,
	INodeType,
	INodeTypeDescription,
	IWebhookFunctions,
	IWebhookResponseData,
} from 'n8n-workflow';
import { NodeConnectionTypes, requestPath } from 'n8n-workflow';
import { agentLocator } from '../Chatporch/shared/descriptions';
import { getAgents } from '../Chatporch/shared/listSearch';
import { apiError, chatporchApiRequest, chatporchApiResponse } from '../Chatporch/shared/transport';

// Standard Webhooks (https://www.standardwebhooks.com) allows 5 minutes of
// clock skew; Chatporch re-signs each retry, so older timestamps are replays.
const TIMESTAMP_TOLERANCE_S = 5 * 60;

type Hook = { id: string; url: string; agentKey: string | null; status: string };

function selectedAgent(this: IHookFunctions): string | null {
	const raw = this.getNodeParameter('options.agentKey', '') as string | INodeParameterResourceLocator;
	const value = typeof raw === 'string' ? raw : String(raw?.value ?? '');
	return value.trim().toLowerCase() || null;
}

function verifySignature(
	secret: string,
	headers: Record<string, string | string[] | undefined>,
	rawBody: string | Buffer,
	nowS: number,
): boolean {
	const id = headers['webhook-id'];
	const timestamp = headers['webhook-timestamp'];
	const signatures = headers['webhook-signature'];
	if (typeof id !== 'string' || typeof timestamp !== 'string' || typeof signatures !== 'string') {
		return false;
	}
	const ts = Number(timestamp);
	if (!Number.isInteger(ts) || Math.abs(nowS - ts) > TIMESTAMP_TOLERANCE_S) return false;

	// The HMAC key is the base64-decoded part after `whsec_`, not the string itself.
	const key = Buffer.from(secret.replace(/^whsec_/, ''), 'base64');
	const expected = createHmac('sha256', key).update(`${id}.${timestamp}.`).update(rawBody).digest();
	return signatures.split(' ').some((entry) => {
		const [version, value] = entry.split(',');
		if (version !== 'v1' || !value) return false;
		const given = Buffer.from(value, 'base64');
		return given.length === expected.length && timingSafeEqual(given, expected);
	});
}

export class ChatporchTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Chatporch Trigger',
		name: 'chatporchTrigger',
		icon: { light: 'file:../../icons/chatporch.svg', dark: 'file:../../icons/chatporch.dark.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: 'New lead',
		description: 'Starts the workflow when a Chatporch chatbot captures a lead',
		defaults: {
			name: 'Chatporch Trigger',
		},
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'chatporchApi',
				required: true,
			},
		],
		webhooks: [
			{
				name: 'default',
				httpMethod: 'POST',
				responseMode: 'onReceived',
				path: 'webhook',
			},
		],
		properties: [
			{
				displayName: 'Options',
				name: 'options',
				type: 'collection',
				placeholder: 'Add Option',
				default: {},
				options: [agentLocator],
			},
		],
	};

	methods = {
		listSearch: {
			getAgents,
		},
	};

	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				const staticData = this.getWorkflowStaticData('node');
				if (!staticData.hookId || !staticData.secret) return false;

				const { items } = (await chatporchApiRequest.call(this, 'GET', requestPath`/hooks`)) as {
					items: Hook[];
				};
				const hook = items.find((h) => h.id === staticData.hookId);
				const url = this.getNodeWebhookUrl('default') as string;
				if (
					hook &&
					hook.status === 'active' &&
					hook.url === new URL(url).toString() &&
					hook.agentKey === selectedAgent.call(this)
				) {
					return true;
				}
				// Gone, disabled after repeated failures, or the URL or chatbot changed:
				// drop it so create() subscribes afresh.
				if (hook) {
					const res = await chatporchApiResponse.call(
						this,
						'DELETE',
						requestPath`/hooks/${hook.id}`,
					);
					if (res.statusCode >= 400 && res.statusCode !== 404) throw apiError(this.getNode(), res);
				}
				delete staticData.hookId;
				delete staticData.secret;
				return false;
			},

			async create(this: IHookFunctions): Promise<boolean> {
				const url = this.getNodeWebhookUrl('default') as string;
				const body: IDataObject = { url, event: 'lead.created' };
				const agentKey = selectedAgent.call(this);
				if (agentKey) body.agentKey = agentKey;

				const res = await chatporchApiResponse.call(this, 'POST', requestPath`/hooks`, body);
				if (res.body.code === 'invalid_url') {
					throw apiError(this.getNode(), res, {
						message: `Chatporch can't send leads to ${url}`,
						description:
							"Chatporch only delivers to https URLs on a public hostname, not localhost or an IP address. Set n8n's WEBHOOK_URL environment variable to your public https address, or use a tunnel.",
					});
				}
				if (res.statusCode >= 400) throw apiError(this.getNode(), res);
				const hook = res.body;
				const staticData = this.getWorkflowStaticData('node');
				staticData.hookId = hook.id;
				staticData.secret = hook.secret;
				return true;
			},

			async delete(this: IHookFunctions): Promise<boolean> {
				const staticData = this.getWorkflowStaticData('node');
				if (staticData.hookId) {
					const res = await chatporchApiResponse.call(
						this,
						'DELETE',
						requestPath`/hooks/${staticData.hookId as string}`,
					);
					// Already gone (404) is the state we want.
					if (res.statusCode >= 400 && res.statusCode !== 404) throw apiError(this.getNode(), res);
				}
				delete staticData.hookId;
				delete staticData.secret;
				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const req = this.getRequestObject();
		const res = this.getResponseObject();
		const secret = this.getWorkflowStaticData('node').secret as string | undefined;
		const body = this.getBodyData();
		const rawBody = req.rawBody ?? JSON.stringify(body);

		if (
			!secret ||
			!verifySignature(secret, this.getHeaderData(), rawBody, Math.floor(Date.now() / 1000))
		) {
			res.status(401).json({ error: 'Invalid webhook signature' });
			return { noWebhookResponse: true };
		}
		if (body.type !== 'lead.created' || typeof body.data !== 'object' || body.data === null) {
			res.status(200).json({ ignored: true });
			return { noWebhookResponse: true };
		}

		const lead = { ...(body.data as IDataObject) };
		if (body.test === true) lead.test = true;
		return {
			workflowData: [this.helpers.returnJsonArray([lead])],
		};
	}
}
