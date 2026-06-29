/**
 * UltraAgent Phone MCP Server
 * يدعم: SMS + مكالمات صوتية عبر Vonage/Twilio
 * مجاني 100% على Cloudflare Workers
 */

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, Accept',
  'Content-Type': 'application/json'
};

// MCP Tools Definition
const TOOLS = [
  {
    name: "send_sms",
    description: "أرسل رسالة SMS لأي رقم في العالم (عراقي أو غيره)",
    inputSchema: {
      type: "object",
      properties: {
        to: { type: "string", description: "رقم الهاتف مع كود الدولة مثل +9647801234567" },
        message: { type: "string", description: "نص الرسالة" },
        provider: { type: "string", enum: ["vonage", "twilio"], description: "المزود (اختياري)" }
      },
      required: ["to", "message"]
    }
  },
  {
    name: "make_call",
    description: "اتصل بأي رقم هاتف في العالم",
    inputSchema: {
      type: "object",
      properties: {
        to: { type: "string", description: "رقم الهاتف مع كود الدولة مثل +9647801234567" },
        message: { type: "string", description: "الرسالة الصوتية التي ستُقال عند الرد" }
      },
      required: ["to", "message"]
    }
  },
  {
    name: "check_balance",
    description: "تحقق من رصيد حساب Vonage أو Twilio",
    inputSchema: {
      type: "object",
      properties: {
        provider: { type: "string", enum: ["vonage", "twilio"] }
      },
      required: ["provider"]
    }
  }
];

async function sendVonageSMS(to, text, apiKey, apiSecret) {
  const res = await fetch('https://rest.nexmo.com/sms/json', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      api_key: apiKey,
      api_secret: apiSecret,
      to: to.replace('+', ''),
      from: 'UltraAgent',
      text
    })
  });
  return res.json();
}

async function makeTwilioCall(to, message, accountSid, authToken, fromNumber) {
  const twiml = `<Response><Say language="ar-SA">${message}</Say></Response>`;
  const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Calls.json`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': 'Basic ' + btoa(`${accountSid}:${authToken}`),
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: new URLSearchParams({
      To: to,
      From: fromNumber,
      Twiml: twiml
    })
  });
  return res.json();
}

async function handleTool(name, args, env) {
  if (name === 'send_sms') {
    if (env.VONAGE_API_KEY && env.VONAGE_API_SECRET) {
      const result = await sendVonageSMS(args.to, args.message, env.VONAGE_API_KEY, env.VONAGE_API_SECRET);
      return { success: true, provider: 'vonage', result };
    }
    if (env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN) {
      const url = `https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`;
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': 'Basic ' + btoa(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`),
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: new URLSearchParams({ To: args.to, From: env.TWILIO_FROM_NUMBER || '+15005550006', Body: args.message })
      });
      return { success: true, provider: 'twilio', result: await res.json() };
    }
    return { error: 'لا يوجد API keys - أضف VONAGE_API_KEY أو TWILIO_ACCOUNT_SID' };
  }

  if (name === 'make_call') {
    if (env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN) {
      const result = await makeTwilioCall(args.to, args.message, env.TWILIO_ACCOUNT_SID, env.TWILIO_AUTH_TOKEN, env.TWILIO_FROM_NUMBER);
      return { success: true, provider: 'twilio', result };
    }
    return { error: 'مكالمات تحتاج TWILIO_ACCOUNT_SID وTWILIO_AUTH_TOKEN' };
  }

  if (name === 'check_balance') {
    if (args.provider === 'vonage' && env.VONAGE_API_KEY) {
      const res = await fetch(`https://rest.nexmo.com/account/get-balance?api_key=${env.VONAGE_API_KEY}&api_secret=${env.VONAGE_API_SECRET}`);
      return { provider: 'vonage', balance: await res.json() };
    }
    return { error: 'غير مدعوم أو لا يوجد credentials' };
  }

  return { error: `أداة غير معروفة: ${name}` };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });

    if (request.method !== 'POST') {
      return new Response(JSON.stringify({ name: 'UltraAgent Phone MCP', version: '1.0', tools: TOOLS.length }), { headers: CORS });
    }

    try {
      const body = await request.json();
      const { method, id, params } = body;

      if (method === 'initialize') {
        return new Response(JSON.stringify({
          jsonrpc: '2.0', id,
          result: {
            protocolVersion: '2024-11-05',
            capabilities: { tools: {} },
            serverInfo: { name: 'UltraAgent-Phone-MCP', version: '1.0.0' }
          }
        }), { headers: CORS });
      }

      if (method === 'tools/list') {
        return new Response(JSON.stringify({ jsonrpc: '2.0', id, result: { tools: TOOLS } }), { headers: CORS });
      }

      if (method === 'tools/call') {
        const result = await handleTool(params.name, params.arguments || {}, env);
        return new Response(JSON.stringify({
          jsonrpc: '2.0', id,
          result: { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] }
        }), { headers: CORS });
      }

      return new Response(JSON.stringify({ jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found' } }), { headers: CORS });

    } catch (e) {
      return new Response(JSON.stringify({ error: e.message }), { status: 500, headers: CORS });
    }
  }
};
