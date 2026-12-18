// Adapted from WeddingSite 0eb3346 payment-adapters.js. Query transport injected.
export const DARAJA_FINAL_FAILURE_CODES = new Set(["1", "1001", "1019", "1025", "1032", "1037", "2001", "9999"]);
export function verifyProviderPayment(reference, contributionId, expectedAmountMinor, expectedCurrency, bound, query) {
    if (!reference || !contributionId ||
        !Number.isSafeInteger(Number(expectedAmountMinor)) || Number(expectedAmountMinor) < 100 ||
        Number(expectedAmountMinor) % 100 !== 0 || String(expectedCurrency).toUpperCase() !== "KES") {
      throw new Error("Daraja payment verification is not configured.");
    }
    if(!["simulation","production"].includes(bound.environment) || !bound.merchantRequestId) throw Error("Invalid environment")
    const response=query(reference), result=response.result
    if (!response.ok || String(result.CheckoutRequestID || "") !== String(reference) ||
        (String(result.MerchantRequestID || "") !== String(bound.merchantRequestId))) {
      throw new Error("Daraja could not verify this STK Push request.");
    }
    if (String(result.ResponseCode) !== "0" || result.ResultCode === undefined || result.ResultCode === null) {
      return { verified: false };
    }
    if (String(result.ResultCode) !== "0") {
      const code = String(result.ResultCode);
      // Only documented final failures cancel a request. 4999 ("still under processing")
      // and any unrecognised code mean the customer may still complete it, so keep polling.
      if (!DARAJA_FINAL_FAILURE_CODES.has(code)) return { verified: false };
      return { verified: false, terminal: true, resultCode: code };
    }
    return {
      verified: true,
      provider: "daraja",
      eventId: `stk-query:${reference}`,
      amountMinor: Number(expectedAmountMinor),
      currency: "KES",
      reference: String(reference),
      providerPaymentReference: String(reference),
      providerPaidAt: null,
      providerFeeMinor: null
    };
  }




export const B2C_CONTRACT = "safaricom-b2c-v1";
const HOST = "https://api.safaricom.co.ke";
const COMMANDS = new Set(["BusinessPayment", "SalaryPayment", "PromotionPayment"]);
const shortcode = env => env.DARAJA_B2C_SHORTCODE || env.DARAJA_SHORTCODE || "";
const command = env => env.DARAJA_B2C_COMMAND_ID || "BusinessPayment";
const initiatorName = env => env.DARAJA_B2C_INITIATOR_NAME;

function publicOrigin(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.origin === value &&
      !url.username && !url.password && !/^(localhost|[\d[])/i.test(url.hostname);
  } catch { return false; }
}

export function paymentRequest(dispatch, callbackToken, credential, env = process.env) {
  const amount = Number(dispatch.amount_minor);
  if (!Number.isSafeInteger(amount) || amount < 1000 || amount % 100 !== 0 ||
      !/^254[17]\d{8}$/.test(dispatch.msisdn || "") ||
      !/^[a-f0-9]{64}$/.test(callbackToken) ||
      !/^[0-9a-f-]{36}$/i.test(dispatch.id || "") ||
      !COMMANDS.has(dispatch.command_id) || dispatch.command_id !== command(env) ||
      dispatch.shortcode !== shortcode(env) || !publicOrigin(env.SENDOFF_ORIGIN)) {
    throw new Error("B2C: Invalid immutable dispatch snapshot.");
  }
  const callback = kind => `${env.SENDOFF_ORIGIN}/api/page?kind=${kind}&slug=${dispatch.slug}&ref=${dispatch.id}&token=${callbackToken}`;
  // Safaricom mpesa-node-library 678e3c33, src/endpoints/b2c.js: v1 wire contract.
  return {
    InitiatorName: initiatorName(env),
    SecurityCredential: credential, CommandID: dispatch.command_id, Amount: amount / 100,
    PartyA: dispatch.shortcode, PartyB: dispatch.msisdn,
    Remarks: `Sendoff ${dispatch.id.slice(0, 8)}`,
    QueueTimeOutURL: callback("timeout"), ResultURL: callback("result"), Occasion: dispatch.id
  };
}

async function jsonResponse(fetcher, url, options) {
  const response = await fetcher(url, { ...options, signal: AbortSignal.timeout(15000), cache: "no-store", redirect: "error" });
  if (!response.ok) throw new Error(`B2C: Provider HTTP ${response.status}; reconciliation required if claimed.`);
  const text = await response.text();
  if (text.length > 32000) throw new Error("B2C: Provider response too large.");
  try { return JSON.parse(text); }
  catch { throw new Error("B2C: Provider response was not JSON."); }
}

export async function oauthToken({ env = process.env, fetcher = fetch } = {}) {
  const result = await jsonResponse(fetcher, `${HOST}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${Buffer.from(`${env.DARAJA_CONSUMER_KEY}:${env.DARAJA_CONSUMER_SECRET}`).toString("base64")}` }
  });
  if (typeof result.access_token !== "string" || !result.access_token || result.access_token.length > 8192) {
    throw new Error("B2C: OAuth response did not contain a valid access token.");
  }
  return result.access_token;
}

export async function submitPayment(request, accessToken, { env = process.env, fetcher = fetch } = {}) {
  if (!Number.isSafeInteger(request.Amount) || request.Amount < 10) throw new Error("Minimum M-Pesa payout is KSh 10.");
  if (!configured(env)) throw new Error("B2C: Provider dispatch is disabled or not configured.");
  const result = await jsonResponse(fetcher, `${HOST}/mpesa/b2c/v1/paymentrequest`, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify(request)
  });
  if (String(result.ResponseCode) !== "0" ||
      !validConversation(result.ConversationID) || !validConversation(result.OriginatorConversationID)) {
    throw new Error("B2C: Payment request not conclusively accepted; do not resend.");
  }
  return { conversation_id: result.ConversationID, originator_id: result.OriginatorConversationID };
}

export const validConversation = value =>
  typeof value === "string" && /^[A-Za-z0-9_-]{1,160}$/.test(value);
export function darajaTimestamp(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
    hourCycle: "h23"
  }).formatToParts(date);
  const value = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${value.year}${value.month}${value.day}${value.hour}${value.minute}${value.second}`;
}

export function darajaPassword(shortcode, passkey, timestamp) {
  return Buffer.from(`${shortcode}${passkey}${timestamp}`).toString("base64");
}


export function configured(e=process.env){
 return e.VERCEL_ENV==='production' && /^\d{5,7}$/.test(e.DARAJA_SHORTCODE) &&
 Boolean(e.DARAJA_CONSUMER_KEY&&e.DARAJA_CONSUMER_SECRET&&e.DARAJA_PASSKEY&&e.DARAJA_B2C_INITIATOR_NAME&&
 /^[A-Za-z0-9+/]{128,}={0,2}$/.test(e.DARAJA_B2C_SECURITY_CREDENTIAL||''))
}
export const origin='https://sendoff-kenya.vercel.app'
// Display only. CheckoutRequestID still identifies each payment.
export function accountReference(slug){
 return slug.replace(/[^a-z0-9]/gi,'').slice(0,12)
}
export async function stk(row,token,callback,slug){
 const code=process.env.DARAJA_SHORTCODE,Timestamp=darajaTimestamp()
 const body={BusinessShortCode:code,Timestamp,Password:darajaPassword(code,process.env.DARAJA_PASSKEY,Timestamp)}
 if(callback) Object.assign(body,{TransactionType:'CustomerPayBillOnline',Amount:row.amount,
 PartyA:row.phone,PartyB:code,PhoneNumber:row.phone,CallBackURL:callback,
 AccountReference:accountReference(slug),TransactionDesc:'Sendoff'})
 else body.CheckoutRequestID=row.checkout
 const path=callback?'stkpush/v1/processrequest':'stkpushquery/v1/query'
 return jsonResponse(fetch,HOST+'/mpesa/'+path,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)})
}

import {randomUUID} from 'node:crypto'
function findMaskedRecipientName(value) {
  const accepted = new Set(["fullname", "customername", "recipientname", "registeredname", "receivername", "subscribername", "accountname", "name"]);
  const parts = { first: "", middle: "", last: "" };
  const visit = (node, depth = 0) => {
    if (!node || typeof node !== "object" || depth > 5) return;
    if (Array.isArray(node)) { for (const item of node) visit(item, depth + 1); return; }
    for (const [key, raw] of Object.entries(node)) {
      const normalized = key.toLowerCase().replace(/[^a-z]/g, "");
      if (typeof raw === "string" && accepted.has(normalized) && raw.trim()) return raw.trim();
      if (typeof raw === "string" && ["firstname", "middlename", "lastname"].includes(normalized)) {
        parts[normalized.replace("name", "")] = raw.trim();
      }
    }
    for (const raw of Object.values(node)) if (raw && typeof raw === "object") {
      const found = visit(raw, depth + 1);
      if (found) return found;
    }
  };
  const direct = visit(value);
  const name = direct || Object.values(parts).filter(Boolean).join(" ");
  if (!name) return "";
  return name;
}

function findHakikishaCode(value, depth = 0) {
  if (!value || typeof value !== "object" || depth > 5) return "";
  if (Array.isArray(value)) {
    for (const item of value) { const code = findHakikishaCode(item, depth + 1); if (code) return code; }
    return "";
  }
  for (const [key, raw] of Object.entries(value)) {
    if (["responsecode", "statuscode", "resultcode"].includes(key.toLowerCase().replace(/[^a-z]/g, "")) &&
        (typeof raw === "string" || typeof raw === "number")) return String(raw);
  }
  for (const raw of Object.values(value)) { const code = findHakikishaCode(raw, depth + 1); if (code) return code; }
  return "";
}

export function maskedNameMatches(expectedName, providerName) {
  const normalize = value => String(value || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().split(/[^a-z0-9*]+/).filter(Boolean);
  const expected = normalize(expectedName), actual = normalize(providerName).filter(part => !/^\d+$/.test(part));
  if (expected.length < 2 || actual.length < 2) return false;
  const matches = (known, shown) => {
    if (!shown.includes("*")) return shown === known;
    const prefix = shown.split("*")[0];
    return Boolean(prefix) && known.startsWith(prefix) && known.length > prefix.length;
  };
  // Accept ordered subsets with a common first name. Never match just one token.
  if (!matches(expected[0],actual[0]) || new Set(expected).size<2) return false;
  const short=expected.length<=actual.length?expected:actual
  const long=short===expected?actual:expected
  let j=1
  for(let i=1;i<long.length&&j<short.length;i++){
    if(short===expected?matches(short[j],long[i]):matches(long[i],short[j])) j++
  }
  return j===short.length
}

class RecipientLookupError extends Error {
  constructor(code, cause) {
    super("Safaricom recipient lookup did not complete.", { cause });
    this.name = "RecipientLookupError";
    this.recipientLookupCode = code;
    // Only the numeric HTTP code is copied; never log phone, name or payload.
    const http = /^B2C: Provider HTTP (\d{3});/.exec(String(cause?.message || ""));
    this.providerStatus = http ? Number(http[1]) : null;
  }
}

export async function lookupB2cRecipient(msisdn, { env = process.env, fetcher = fetch, expectedName = "" } = {}) {
  // Stored payout profiles can use a Kenyan trunk prefix or the international form.
  const normalized = String(msisdn).replace(/^\+/, "").replace(/^0/, "254");
  const code = shortcode(env);
  if (!/^254[17]\d{8}$/.test(normalized)) throw new RecipientLookupError("invalid_number");
  if (!/^\d{5,7}$/.test(code) || env.DARAJA_ENVIRONMENT !== "production" ||
      !env.DARAJA_CONSUMER_KEY || !env.DARAJA_CONSUMER_SECRET) {
    throw new RecipientLookupError("not_configured");
  }
  let token;
  try { token = await oauthToken({ env, fetcher }); }
  catch (error) { throw new RecipientLookupError("provider_auth", error); }
  let result;
  try {
    result = await jsonResponse(fetcher, `${HOST}/mpesa/b2c/hakikisha/v1/hakikisha`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        header: { requestID: randomUUID(), timestamp: String(Math.floor(Date.now() / 1000)) },
        body: { msisdn: normalized, shortcode: code }
      })
    });
  } catch (error) { throw new RecipientLookupError("provider_request", error); }
  const responseCode = findHakikishaCode(result);
  const name = findMaskedRecipientName(result);
  if (!["0", "200"].includes(responseCode) || !name || name.length > 160) {
    throw new RecipientLookupError(!responseCode ? "unrecognized_response" :
      !["0", "200"].includes(responseCode) ? "provider_not_confirmed" : "name_missing");
  }
  // A full recipient number, when supplied, must agree with the request.
  const agrees = (node, depth = 0) => {
    if (!node || typeof node !== "object" || depth > 5) return true;
    return Object.entries(node).every(([key, value]) => {
      if (!["msisdn", "recipientmsisdn", "phonenumber", "mobilenumber"].includes(key.toLowerCase().replace(/[^a-z]/g, ""))) return agrees(value, depth + 1);
      if (value == null || value === "") return true;
      const digits = String(value).replace(/[\s()+-]/g, "").replace(/^0/, "254");
      if (/^\d{9}$/.test(digits)) return "254" + digits === normalized;
      if (/^[\d*xX]{12}$/.test(digits)) return [...digits].every((c,i) => /[*xX]/.test(c) || c === normalized[i]);
      return false;
    });
  };
  if (!agrees(result)) throw new RecipientLookupError("number_mismatch");
  return { verified: true, nameMatches: expectedName ? maskedNameMatches(expectedName, name) : null, network: "safaricom" };
}

// A missing lookup is not the same as a provider-reported mismatch.
export function mayUsePayoutNumberFallback(error) {
  if (error?.name !== "RecipientLookupError") return false;
  const code = error.recipientLookupCode;
  if (code === "provider_auth" || code === "not_configured") return true;
  if (code !== "provider_request") return false;
  const status = error.providerStatus;
  return status == null || [401,403,404,408,429].includes(status) || (Number.isInteger(status) && status >= 500 && status < 600);
}

// Require the same saved number in two distinct formats.
// Old saved 07/01 numbers may still be displayed and compared canonically.
export const KENYAN_E164 = /^\+254[17]\d{8}$/;
export const KENYAN_LOCAL = /^0[17]\d{8}$/;
export const PAYOUT_NUMBER_FORMAT_MESSAGE = "Enter the saved M-Pesa number in +254 format first, then in local format starting with 07 or 01. Both must match.";
export function displayKenyanNumber(value) {
  let digits = String(value || "").replace(/[^\d]/g, "");
  if (/^0[17]\d{8}$/.test(digits)) digits = "254" + digits.slice(1);
  return /^254[17]\d{8}$/.test(digits) ? "+" + digits : "";
}
export function validNumberConfirmation(first, second, saved) {
  return typeof first === "string" && typeof second === "string" &&
    KENYAN_E164.test(first) && KENYAN_LOCAL.test(second) &&
    first === "+254" + second.slice(1) && first === displayKenyanNumber(saved);
}

