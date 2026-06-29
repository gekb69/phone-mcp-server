# UltraAgent Phone MCP Server

MCP Server للاتصال وإرسال الرسائل لأي رقم في العالم.

## الأدوات المتاحة:
- `send_sms` — إرسال SMS لأي رقم (عراقي أو غيره)
- `make_call` — الاتصال بأي رقم مع رسالة صوتية
- `check_balance` — فحص الرصيد

## النشر:
```bash
npm install
wrangler secret put VONAGE_API_KEY
wrangler secret put VONAGE_API_SECRET
npm run deploy
```
