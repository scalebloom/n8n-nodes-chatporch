# n8n-nodes-chatporch

n8n nodes for [Chatporch](https://www.chatporch.com), the AI chat widget that answers visitors' questions on your website and captures their contact details as leads.

- **Chatporch Trigger** starts a workflow the moment one of your chatbots captures a lead.
- **Chatporch** reads your leads and account. It can also be used as a tool by n8n AI agents.

[Installation](#installation) · [Credentials](#credentials) · [Operations](#operations) · [Trigger](#trigger) · [Example workflows](#example-workflows) · [Resources](#resources)

## Installation

In n8n, go to **Settings > Community Nodes > Install** and enter `n8n-nodes-chatporch`. See n8n's [community nodes installation guide](https://docs.n8n.io/integrations/community-nodes/installation/).

## Credentials

The nodes use a Chatporch API key.

1. Sign in to [app.chatporch.com](https://app.chatporch.com) as the account owner and open **Integrations**.
2. Create an API key and copy it. It starts with `cpk_` and is shown once.
3. In n8n, create a **Chatporch API** credential and paste the key. n8n tests it against your account.

A key reaches every chatbot in its account. Revoking it also removes the trigger subscriptions it created.

## Operations

| Resource | Operation | What it returns |
| --- | --- | --- |
| Lead | Get Many | Leads, newest first. Turn on **Return All** to page through every lead, or set a **Limit** (up to 100). Filter by **Chatbot**. |
| Account | Get | The account email and its chatbots (`agentKey` and name). |

**Output** for Get Many:

- **Simplified**: `id`, `name`, `email`, `phone`, `message`, `pageUrl`, `agentKey`, `agentName`, `createdAt`.
- **Raw**: all of the above plus `conversationId` and `transcript`, the chat up to the lead as plain text.
- **Selected Fields**: only the fields you pick, plus `id`.

Lead `id`s are stable, so you can dedupe on them.

## Trigger

**Chatporch Trigger** subscribes to the `lead.created` event when you activate the workflow (or listen for a test event) and unsubscribes when you deactivate it. To get only one chatbot's leads, add **Options > Chatbot**; without it you get leads from all of them. Each execution outputs one lead with the same fields as Get Many's **Raw** output.

- Every delivery is signed ([Standard Webhooks](https://www.standardwebhooks.com)). The trigger checks the signature and rejects anything else with `401`.
- Delivery is at least once. If a workflow must not run twice for the same lead, dedupe on `id`.
- Chatporch only delivers to public `https` URLs. On self-hosted n8n, set the `WEBHOOK_URL` environment variable to your public https address. `localhost` won't work.

## Example workflows

- **New lead to CRM or Slack**: Chatporch Trigger → HubSpot / Pipedrive / Slack. Map `name`, `email`, `phone` and `message`; put `transcript` in a note so sales sees what the visitor asked.
- **Daily lead digest**: Schedule Trigger → Chatporch (Lead: Get Many, Return All) → Filter on `createdAt` in the last day → Gmail.
- **AI agent**: add Chatporch as a tool to an AI Agent node so it can answer "who asked about pricing this week?" from your leads.

## Compatibility

Built with `@n8n/node-cli` and tested on n8n 2.50.

## Resources

- [Chatporch API documentation](https://www.chatporch.com/docs/api/)
- [OpenAPI spec](https://app.chatporch.com/api/v1/openapi.json)
- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)

## License

[MIT](LICENSE.md)
