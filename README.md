# Phone MCP Server

MCP server for SMS and voice calls via Vonage.

## Tools

- `send_sms` — send SMS to any number
- `make_call` — place a call with a voice message
- `check_balance` — check account balance

## Deploy

```bash
npm install
wrangler secret put VONAGE_API_KEY
wrangler secret put VONAGE_API_SECRET
npm run deploy
```
