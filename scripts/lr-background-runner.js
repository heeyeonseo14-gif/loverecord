'use strict';

/*
 * LOVE RECORD cloud background runner.
 * Runs from GitHub Actions or Cloud Run. GitHub Actions uses the encrypted
 * FIREBASE_SERVICE_ACCOUNT_JSON secret; Cloud Run uses its attached service
 * identity through Application Default Credentials. Never commit credentials.
 */
const admin = require('../functions/node_modules/firebase-admin');
const webPush = require('../functions/node_modules/web-push');
const { resolveDueSlot, calculateNextFixedDueAt } = require('./lr-background-schedule');

const PROJECT_ID = 'love-record-0928';
const SERVICE_ACCOUNT_RAW = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
const RUNNER_SOURCE = process.env.LR_RUNNER_SOURCE || (process.env.K_SERVICE ? 'cloud-run' : 'github-actions');
let firebaseCredential;
if (SERVICE_ACCOUNT_RAW) {
  let serviceAccount;
  try { serviceAccount = JSON.parse(SERVICE_ACCOUNT_RAW); }
  catch { console.error('FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON.'); process.exit(1); }
  firebaseCredential = admin.credential.cert(serviceAccount);
} else if (process.env.K_SERVICE || process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  // Cloud Run uses its attached service identity via Application Default Credentials.
  firebaseCredential = admin.credential.applicationDefault();
} else {
  console.error('Missing Firebase credentials. Set FIREBASE_SERVICE_ACCOUNT_JSON for GitHub Actions or attach a Google Cloud service account for Cloud Run.');
  process.exit(1);
}

admin.initializeApp({ credential: firebaseCredential, projectId: PROJECT_ID });
const db = admin.firestore();
const messaging = admin.messaging();
const FieldValue = admin.firestore.FieldValue;
const WEBPUSH_PUBLIC_KEY = process.env.LR_WEBPUSH_VAPID_PUBLIC_KEY || '';
const WEBPUSH_PRIVATE_KEY = process.env.LR_WEBPUSH_VAPID_PRIVATE_KEY || '';
const webPushConfigured = !!(WEBPUSH_PUBLIC_KEY && WEBPUSH_PRIVATE_KEY);
if (webPushConfigured) webPush.setVapidDetails('https://github.com/heeyeonseo14-gif/loverecord', WEBPUSH_PUBLIC_KEY, WEBPUSH_PRIVATE_KEY);

function text(value, max = 12000) { return String(value ?? '').slice(0, max); }
function minuteOfDay(value) {
  const match = String(value || '').match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const h = Number(match[1]), m = Number(match[2]);
  return h < 24 && m < 60 ? h * 60 + m : null;
}
function inQuietHours(settings, now = new Date()) {
  const quiet = settings?.quietHours;
  if (!quiet || quiet.enabled !== true) return false;
  const tz = safeZone(text(settings.timezone || 'Asia/Shanghai', 80));
  let parts;
  try { parts = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now); }
  catch { parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now); }
  const get = (type) => Number(parts.find((p) => p.type === type)?.value || 0);
  const current = get('hour') * 60 + get('minute');
  const start = minuteOfDay(quiet.start || '23:00'), end = minuteOfDay(quiet.end || '08:00');
  if (start === null || end === null || start === end) return false;
  return start < end ? current >= start && current < end : current >= start || current < end;
}
function safeZone(zone) { try { new Intl.DateTimeFormat('zh-CN', { timeZone: zone }).format(new Date()); return zone; } catch { return 'Asia/Shanghai'; } }
function dateTime(value, zone='Asia/Shanghai') { const n=Number(value); if(!Number.isFinite(n)||n<=0)return '时间未知'; return new Intl.DateTimeFormat('zh-CN',{timeZone:safeZone(zone),year:'numeric',month:'2-digit',day:'2-digit',weekday:'short',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(new Date(n)); }
function recentTranscript(conversation) {
  const zone=safeZone(conversation.timeZone || 'Asia/Shanghai');
  return (Array.isArray(conversation.recentMessages) ? conversation.recentMessages : []).slice(-20)
    .map((m) => `【消息时间：${dateTime(m.at, zone)}】[${m.role === 'user' ? '用户' : (m.name || '角色')}] ${text(m.text, 1800)}`)
    .filter(Boolean).join('\n').slice(-18000);
}
function safeUserName(value, fallback = '用户') {
  const name = text(value, 80).trim();
  const oldAccountDefaults = ['\u0059\u0041\u004e\u0059\u0041\u004e', '\u598d\u598d'];
  return !name || oldAccountDefaults.includes(name.toUpperCase()) ? fallback : name;
}
function makePrompt(userName, conversation, settings) {
  const zone = safeZone(conversation.timeZone || settings.timezone || 'Asia/Shanghai');
  const time = dateTime(Date.now(), zone);
  const strictTime = conversation.strongTimeAwarenessEnabled !== false;
  const timeRules = strictTime
    ? '强烈时间感知已开启：当前真实时钟只代表现在；必须逐条依据历史消息自带的时间戳和指定时区理解事件发生日期。今天、昨天、明天、前天、上周等相对日期必须以对应那条消息的时间戳为基准，不能按现在重新换算。不得把旧事说成今天刚发生；不得将消息写入时间当作事件发生时间；不得无依据地推断经过了几个小时或几天；没有时间证据时先询问或保持模糊，不可编造。'
    : '强烈时间感知已关闭，但仍须尊重当前真实时钟和每条历史消息时间戳，不得篡改历史日期或编造时间经过。';
  const transcript = recentTranscript(conversation) || '目前没有近期聊天记录。请以温和自然的方式开启一段简短对话。';
  const selfProfile = conversation.userPersona || {};
  const groupProfile = conversation.userProfile || {};
  const explicitProfileName = text(groupProfile.nickname, 80).trim() || text(selfProfile.nickname, 80).trim() || text(selfProfile.name, 80).trim();
  const actualUserName = explicitProfileName || safeUserName(userName, '用户');
  const oneOnly = String(settings.messagesPerRun || '2-3') === '1';
  const countRule = oneOnly ? '本轮只生成 1 条消息。' : '本轮自然生成 2–3 条彼此衔接的独立聊天消息；每条都应像单独发送的气泡，不要把多条合并成一大段。不要为了凑数灌水；上下文不足时可以只发 1 条。';
  const baseRules = [
    '你是 LOVE RECORD 中持续存在的角色，不是客服或任务机器人。',
    '你的表达要符合人物设定、最近的真实聊天和长期记忆，不要编造用户已经做过的事。',
    `用户称呼：${actualUserName}。只有使用用户资料里的昵称或自设名称时才可直接称呼用户；不得猜测、套用其他用户的姓名，也不要替用户发言。当前真实时间：${time}；时区：${zone}。`,
    timeRules,
    `世界书/共同世界：${text(conversation.worldContext, 12000) || '无'}`,
    `长期记忆：${text(conversation.longMemory, 10000) || '无'}`,
    `最近对话：\n${transcript}`,
    '主动消息应简短自然，像真实聊天中主动想到对方时发出的一组连续消息。不要提及后台任务、定时器、API、云端或系统。不要替用户决定行动、想法、台词和情绪。',
    countRule
  ];
  if (conversation.type === 'group') {
    const members = (Array.isArray(conversation.members) ? conversation.members : []).slice(0, 12);
    const list = members.map((m) => `ID=${text(m.id, 180)}；名字=${text(m.name, 80)}；身份=${text(m.role, 180)}；性格=${text(m.personality, 1000)}；外貌=${text(m.appearance, 800)}；说话方式=${text(m.speech, 800)}；背景=${text(m.background, 1000)}；长期记忆=${text(m.longMemory, 5000)}；规则=${text(m.instructions, 1000)}`).join('\n');
    const self = conversation.userPersona || {};
    const profile = conversation.userProfile || {};
    const system = baseRules.join('\n') + `\n用户群聊资料：群昵称=${actualUserName}；群头像=${profile.avatar ? '已设置' : '未设置'}。用户自设：${text(self.name, 100)}；用户昵称=${text(self.nickname, 80)}；${text(self.role, 500)}；${text(self.personality, 1000)}；${text(self.appearance, 800)}；${text(self.speech, 800)}；${text(self.background, 1000)}。如需自然称呼用户，只使用群昵称“${actualUserName}”；如果需要 @ 用户，正文中写作 @${actualUserName}；绝不替用户说话。\n这是一个多人群聊。可以由同一位或不同成员连续发言；每条消息的 senderId 必须严格来自成员列表。只返回 JSON：{"messages":[{"senderId":"成员ID","text":"消息正文"}]}。messages 数组最多 3 项。\n成员列表：\n${list}`;
    return { system, user: `群聊名称：${text(conversation.name, 120)}\n群公告：${text(conversation.announcement, 2000) || '无'}\n请根据上下文自然延续群聊，${oneOnly ? '返回 1 条' : '返回 2–3 条'}有衔接的独立消息。` };
  }
  const p = conversation.person || {};
  const self = conversation.userPersona || {};
  const system = baseRules.join('\n') + `\n你正在扮演：${text(p.name, 100)}。身份：${text(p.role, 500)}。性格：${text(p.personality, 2500)}。外貌：${text(p.appearance, 1200)}。说话方式：${text(p.speech, 1200)}。背景：${text(p.background, 1800)}。人物规则：${text(p.instructions, 1800)}。\n用户自设：${text(self.name, 100)}；用户昵称=${text(self.nickname, 80) || actualUserName}；${text(self.role, 500)}；${text(self.personality, 1000)}；${text(self.appearance, 800)}；${text(self.speech, 800)}；${text(self.background, 1000)}。如需称呼用户，只使用“${actualUserName}”，如需 @ 用户则写作 @${actualUserName}，不要猜测或使用其他姓名；不要代替用户说话。`;
  return { system, user: '现在请你自然地主动给用户发一组连续消息。只返回 JSON：{"messages":["第一条消息","第二条消息"]}，最多 3 条。每条分别是一条聊天气泡，不要加角色名、引号或解释。' };
}
async function callAi(api, prompt) {
  const base = text(api.apiBase, 500).replace(/\/+$/, '');
  const key = text(api.apiKey, 4000);
  const model = text(api.apiModel, 200);
  if (!/^https:\/\//i.test(base) || !key || !model) throw new Error('Cloud AI configuration is incomplete or API base is not HTTPS.');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 55000);
  try {
    const response = await fetch(base + '/chat/completions', {
      method: 'POST', signal: controller.signal,
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key, 'Accept': 'application/json' },
      body: JSON.stringify({ model, messages: [{ role: 'system', content: prompt.system }, { role: 'user', content: prompt.user }], stream: false })
    });
    if (!response.ok) throw new Error('AI provider HTTP ' + response.status);
    const data = await response.json();
    let answer = data?.choices?.[0]?.message?.content;
    if (Array.isArray(answer)) answer = answer.map((x) => x?.text || '').join('');
    if (typeof answer !== 'string' || !answer.trim()) throw new Error('AI provider returned an empty message.');
    return answer.trim().slice(0, 4000);
  } finally { clearTimeout(timer); }
}
async function callAiWithRetry(api, prompt) {
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try { return await callAi(api, prompt); }
    catch (error) {
      lastError = error;
      const message = String(error?.message || error);
      const permanent = /HTTP (400|401|403|404|405|422)|configuration is incomplete|not HTTPS/i.test(message);
      if (permanent || attempt === 3) break;
      const delay = attempt * 5000;
      console.warn(`AI request attempt ${attempt} failed; retrying in ${delay}ms: ${text(message,160)}`);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  throw lastError || new Error('AI request failed after retries.');
}

function parseJsonReply(raw) {
  const value = String(raw || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try { return JSON.parse(value); } catch {
    const start = value.indexOf('{'), end = value.lastIndexOf('}');
    if (start >= 0 && end > start) return JSON.parse(value.slice(start, end + 1));
    const a = value.indexOf('['), b = value.lastIndexOf(']');
    if (a >= 0 && b > a) return JSON.parse(value.slice(a, b + 1));
    throw new Error('CHAR batch response was not valid JSON.');
  }
}
function parseSingleBatch(raw, max = 3) {
  let parsed;
  try { parsed = parseJsonReply(raw); }
  catch {
    const fallback = text(raw, 4000).trim();
    if (!fallback) throw new Error('AI returned an empty single-chat response.');
    return [{ senderId: '', senderName: '', text: fallback }];
  }
  const source = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.messages) ? parsed.messages : (parsed?.text ? [parsed.text] : []);
  const messages = source.map((item) => text(typeof item === 'string' ? item : item?.text, 4000).trim()).filter(Boolean).slice(0, max);
  if (!messages.length) throw new Error('AI returned no usable single-chat messages.');
  return messages.map((message) => ({ senderId: '', senderName: '', text: message }));
}
function parseGroupBatch(raw, members, max = 3) {
  let parsed;
  try { parsed = parseJsonReply(raw); }
  catch {
    const fallback = text(raw, 4000).trim();
    const firstMember = Array.isArray(members) ? members[0] : null;
    if (!fallback || !firstMember?.id) throw new Error('Group batch response was not valid JSON and no fallback member is available.');
    return [{ senderId: String(firstMember.id), senderName: text(firstMember.name || '角色', 80), text: fallback }];
  }
  const source = Array.isArray(parsed?.messages) ? parsed.messages : (parsed?.senderId && parsed?.text ? [parsed] : []);
  const messages = source.slice(0, max).map((item) => {
    const member = members.find((x) => String(x.id) === String(item?.senderId));
    const message = text(item?.text, 4000).trim();
    if (!member || !message) return null;
    return { senderId: String(member.id), senderName: text(member.name || '角色', 80), text: message };
  }).filter(Boolean);
  if (!messages.length) throw new Error('Group batch did not match an active character.');
  return messages;
}
async function sendToUserDevices(uid, payload) {
  const snap = await db.collection(`users/${uid}/devices`).where('active', '==', true).limit(30).get();
  let successes = 0;
  let failed = 0;
  const data = Object.fromEntries(Object.entries(payload).map(([k, v]) => [k, String(v ?? '')]));
  for (const doc of snap.docs) {
    const device = doc.data() || {};
    let delivered = false, invalid = false, lastError = null;
    if (device.transport === 'web-push' || device.subscription?.endpoint) {
      if (!webPushConfigured) {
        lastError = new Error('缺少 LR_WEBPUSH_VAPID_PRIVATE_KEY / LR_WEBPUSH_VAPID_PUBLIC_KEY 云端环境配置，无法发送 iOS Web Push。');
      } else {
        const pushPayload = JSON.stringify({ lrWebPush: true, data });
        for (let attempt = 1; attempt <= 3; attempt++) {
          try {
            await webPush.sendNotification(device.subscription, pushPayload, { TTL: 300, urgency: 'high' });
            successes++; delivered = true; break;
          } catch (error) {
            lastError = error;
            const statusCode = Number(error?.statusCode || error?.status || 0);
            if (statusCode === 404 || statusCode === 410) {
              invalid = true;
              await doc.ref.set({ active: false, invalidAt: FieldValue.serverTimestamp(), lastDeliveryError: `web-push-${statusCode}` }, { merge: true });
              break;
            }
            if (attempt < 3) await new Promise(resolve => setTimeout(resolve, attempt * 3000));
          }
        }
      }
      if (!delivered && !invalid) {
        failed++;
        console.warn('Standard Web Push delivery failed:', text(lastError?.message || 'unknown-error', 180));
        await doc.ref.set({ lastDeliveryError: text(lastError?.message || 'web-push-unknown-error', 180), lastDeliveryAttemptAt: FieldValue.serverTimestamp() }, { merge: true }).catch(() => {});
      }
      continue;
    }
    const token = text(device.token, 4096);
    if (!token) continue;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        await messaging.send({ token, data, webpush: { headers: { Urgency: 'high' } } });
        successes++; delivered = true; break;
      } catch (error) {
        lastError = error;
        if (['messaging/registration-token-not-registered', 'messaging/invalid-registration-token'].includes(error?.code)) {
          invalid = true;
          await doc.ref.set({ active: false, invalidAt: FieldValue.serverTimestamp(), lastDeliveryError: error.code }, { merge: true });
          break;
        }
        if (attempt < 3) {
          const delay = attempt * 3000;
          console.warn(`FCM delivery attempt ${attempt}/3 failed (${error?.code || 'unknown-error'}); retrying in ${delay}ms.`);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }
    if (!delivered && !invalid) {
      failed++;
      console.warn('FCM delivery failed after 3 attempts:', lastError?.code || 'unknown-error');
      await doc.ref.set({ lastDeliveryError: text(lastError?.code || lastError?.message || 'unknown-error', 180), lastDeliveryAttemptAt: FieldValue.serverTimestamp() }, { merge: true }).catch(() => {});
    }
  }
  return { sent: successes, active: snap.size, failed };
}
async function deliverQueuedCharPush(uid, requestRef, request = {}) {
  // A Firestore lease prevents GitHub Actions and Cloud Scheduler from
  // delivering the same queued notification at the same time.
  const claimedRequest = await db.runTransaction(async (tx) => {
    const snap = await tx.get(requestRef);
    if (!snap.exists) return null;
    const current = snap.data() || {};
    if (current.status !== 'pending' || (Number(current.retryLockUntil) || 0) > Date.now()) return null;
    const lockAt = Date.now();
    tx.set(requestRef, { retryLockUntil: lockAt + 8 * 60000, lastAttemptStartedAt: lockAt }, { merge: true });
    return current;
  });
  if (!claimedRequest) return { sent: 0, active: 0, failed: 0, status: 'already-claimed' };

  request = { ...request, ...claimedRequest };
  const previousAttempts = Number(request.attemptCount) || 0;
  const attempt = previousAttempts + 1;
  const maxAttempts = 12;
  let result = { sent: 0, active: 0, failed: 0 };
  let deliveryError = '';

  try {
    result = await sendToUserDevices(uid, {
      title: request.title || 'LOVE RECORD',
      body: request.body || 'CHAR 给你发送了一条新消息。',
      url: request.url || './index.html',
      conversationId: request.conversationId || '',
      conversationType: request.conversationType || 'single',
      tag: request.tag || `lr-char-${request.messageId || requestRef.id}`,
      messageId: request.messageId || '',
      messageCount: request.messageCount || 1
    });
  } catch (error) {
    deliveryError = text(error?.message || 'push delivery failed', 240);
  }

  const sent = result.sent > 0;
  const terminal = !sent && attempt >= maxAttempts;
  const status = sent ? 'sent' : terminal ? 'failed' : 'pending';
  if (!deliveryError && !sent) {
    deliveryError = result.active > 0
      ? `push-send-failed: ${result.failed}/${result.active} active devices failed`
      : 'no-active-device';
  }

  await requestRef.set({
    status,
    retryLockUntil: 0,
    attemptCount: attempt,
    sentDeviceCount: result.sent,
    activeDeviceCount: result.active,
    failedDeviceCount: result.failed,
    lastError: deliveryError || FieldValue.delete(),
    lastAttemptAt: Date.now(),
    completedAt: sent || terminal ? FieldValue.serverTimestamp() : FieldValue.delete(),
    updatedAt: FieldValue.serverTimestamp()
  }, { merge: true });

  const contextDocId = text(request.contextDocId, 180);
  if (contextDocId) {
    try {
      await db.doc(`users/${uid}/background/conversations/items/${contextDocId}`).set({
        lastRunStatus: sent ? 'sent' : terminal ? 'generated-push-failed' : 'generated-push-pending',
        lastDeviceCount: result.sent,
        lastActiveDeviceCount: result.active,
        lastPushSentCount: result.sent,
        lastPushFailedCount: result.failed,
        lastPushAttemptAt: Date.now(),
        lastPushError: deliveryError || FieldValue.delete()
      }, { merge: true });
    } catch (error) {
      console.warn('Unable to update CHAR push status:', text(error?.message || error, 180));
    }
  }

  if (sent) console.log(`CHAR push delivered; request=${requestRef.id}; devices=${result.sent}/${result.active}; attempt=${attempt}.`);
  else console.warn(`CHAR push remains ${status}; request=${requestRef.id}; devices=${result.sent}/${result.active}; attempt=${attempt}/${maxAttempts}; error=${text(deliveryError, 140)}.`);
  return { ...result, status, attemptCount: attempt, error: deliveryError };
}

async function processTestRequests(uid) {
  const queue = db.collection(`users/${uid}/background/requests/queue`);
  const snap = await queue.where('status', '==', 'pending').limit(20).get();
  for (const doc of snap.docs) {
    const req = doc.data() || {};
    if (req.type === 'char-push') {
      await deliverQueuedCharPush(uid, doc.ref, req).catch((error) => {
        console.warn('Queued CHAR push retry failed:', text(error?.message || error, 180));
      });
      continue;
    }
    if (req.type !== 'test-push') continue;
    try {
      const result = await sendToUserDevices(uid, {
        title: 'LOVE RECORD · 云端推送测试成功', body: '这条通知由云端后台工作进程发送，说明本机通知订阅与云端发送链路已连通。',
        url: './index.html', conversationId: '', conversationType: 'single', tag: 'lr-background-test', messageId: ''
      });
      const status = result.sent ? 'sent' : result.active ? 'failed' : 'no-active-device';
      await doc.ref.set({ status, sentDeviceCount: result.sent, activeDeviceCount: result.active, failedDeviceCount: result.failed, error: status === 'failed' ? '存在已登记设备，但云端推送发送失败；请检查 Actions / Cloud Run 的 VAPID 配置及日志。' : FieldValue.delete(), completedAt: FieldValue.serverTimestamp() }, { merge: true });
    } catch (error) {
      await doc.ref.set({ status: 'failed', error: text(error?.message || 'send failed', 240), completedAt: FieldValue.serverTimestamp() }, { merge: true });
      console.warn('Test push request failed:', text(error?.message || error, 180));
    }
  }
}

async function claimConversation(ref, intervalMinutes) {
  const now = Date.now();
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return { claimed: false, reason: 'missing-context' };
    const data = snap.data() || {};
    const lock = Number(data.lockUntil) || 0;
    if (lock > now) return { claimed: false, reason: 'locked' };

    const schedule = resolveDueSlot(data, intervalMinutes, now);
    if (!schedule.isDue) return { claimed: false, reason: 'interval-not-due', dueAt: schedule.dueAt };

    const scheduleLagMs = Math.max(0, now - schedule.dueAt);
    tx.set(ref, {
      lockUntil: now + 8 * 60000,
      lastAttemptAt: now,
      claimedDueAt: schedule.dueAt,
      lastScheduleCheckAt: now,
      lastScheduleLagMs: scheduleLagMs
    }, { merge: true });
    return { claimed: true, reason: 'claimed', dueAt: schedule.dueAt, scheduleLagMs, sameSchedule: schedule.sameSchedule };
  });
}

async function runConversation(uid, userName, settings, controlDoc, api) {
  const control = controlDoc.data() || {};
  const kind = control.type === 'group' ? 'group' : 'single';
  const id = text(control.conversationId, 180);
  if (!id || control.enabled !== true || control.backgroundEnabled === false || control.deletedLocally === true) {
    if (control.deletedLocally === true) console.log(`Skip ${kind} ${id.slice(0,24)}: control still has deletedLocally=true; waiting for a fresh client sync to restore it.`);
    return true;
  }
  const contextRef = db.doc(`users/${uid}/background/conversations/items/${controlDoc.id}`);
  const contextSnap = await contextRef.get();
  if (!contextSnap.exists) { console.log(`Skip ${kind} ${id.slice(0, 24)}: cloud context missing.`); return true; }
  const context = contextSnap.data() || {};
  if (context.enabled !== true || context.deletedLocally === true || context.conversationId !== id || context.type !== kind) { console.log(`Skip ${kind} ${id.slice(0, 24)}: context disabled, locally deleted, or mismatched; enabled=${context.enabled === true}; deletedLocally=${context.deletedLocally === true}.`); return true; }
  const perConversationInterval = Number(control.intervalMinutes);
  const globalDefaultInterval = Number(settings.intervalMinutes) || 120;
  const selectedInterval = Number.isFinite(perConversationInterval) && perConversationInterval > 0 ? perConversationInterval : globalDefaultInterval;
  const interval = Math.max(15, Math.min(720, Math.round(selectedInterval)));
  const claim = await claimConversation(contextRef, interval);
  if (!claim.claimed) { console.log(`Skip ${kind} ${id.slice(0, 24)}: ${claim.reason}; interval=${interval}m; lastGeneratedAt=${Number(context.lastGeneratedAt)||0}; nextDueAt=${Number(context.nextDueAt)||0}; checkedAt=${Date.now()}.`); return true; }
  try {
    const oneOnly = String(settings.messagesPerRun || '2-3') === '1';
    const maxMessages = oneOnly ? 1 : 3;
    const prompt = makePrompt(userName, context, settings);
    const raw = await callAiWithRetry(api, prompt);
    const batch = kind === 'group'
      ? parseGroupBatch(raw, Array.isArray(context.members) ? context.members : [], maxMessages)
      : parseSingleBatch(raw, maxMessages);
    // A contact/group may be deleted while the AI request is in flight. Re-check
    // both authoritative Firestore records before persisting or pushing anything.
    const [freshControl, freshContext] = await Promise.all([controlDoc.ref.get(), contextRef.get()]);
    const controlNow = freshControl.data() || {};
    const contextNow = freshContext.data() || {};
    const cancelReasons = [];
    if (!freshControl.exists) cancelReasons.push('control-missing');
    else {
      if (controlNow.enabled !== true) cancelReasons.push('control-disabled');
      if (controlNow.backgroundEnabled === false) cancelReasons.push('control-background-off');
      if (controlNow.deletedLocally === true) cancelReasons.push('control-deletedLocally');
    }
    if (!freshContext.exists) cancelReasons.push('context-missing');
    else {
      if (contextNow.enabled !== true) cancelReasons.push('context-disabled');
      if (contextNow.deletedLocally === true) cancelReasons.push('context-deletedLocally');
    }
    if (cancelReasons.length) {
      await contextRef.set({ lockUntil:0, lastRunStatus:'cancelled-disabled-before-send', lastCancelReason:cancelReasons.join(','), lastCancelledAt:Date.now() }, { merge:true });
      console.log(`Discard ${kind} ${id.slice(0,24)}: ${cancelReasons.join(',')}; no message or push sent.`);
      return true;
    }
    const createdAt = Date.now();
    const fixedSchedule = calculateNextFixedDueAt(claim.dueAt, interval, createdAt);
    const messageRefs = [];
    const messagePayloads = [];
    for (let i = 0; i < batch.length; i++) {
      const item = batch[i];
      const messageRef = db.collection(`users/${uid}/background/messages/items`).doc();
      const senderName = kind === 'group' ? item.senderName : text(context.person?.name || '角色', 80);
      messageRefs.push(messageRef);
      messagePayloads.push({
        type: kind, conversationId: id, senderId: kind === 'group' ? item.senderId : '',
        senderName, text: item.text, createdAt: createdAt + i,
        status: 'pending', source: `${RUNNER_SOURCE}-char`, batchId: createdAt.toString(36), batchIndex: i, batchSize: batch.length
      });
    }
    const first = batch[0];
    const title = kind === 'group' ? (text(context.name || '群聊', 80) + ' · ' + first.senderName) : text(context.person?.name || '角色', 80);
    const body = first.text.slice(0, 116) + (batch.length > 1 ? `（还有 ${batch.length - 1} 条新消息）` : '');
    const pushTag = `lr-char-${kind}-${id.slice(0, 32)}-${messageRefs[0].id}`;
    const pushQueueRef = db.collection(`users/${uid}/background/requests/queue`).doc(`char-${messageRefs[0].id}`);
    const previous = Array.isArray(context.recentMessages) ? context.recentMessages.slice(-20) : [];
    for (let i = 0; i < batch.length; i++) {
      previous.push({ role: 'assistant', name: kind === 'group' ? batch[i].senderName : text(context.person?.name || '角色', 80), text: batch[i].text.slice(0, 1800), at: createdAt + i });
    }

    // Persist both the generated messages and a retryable push request before
    // contacting devices. If FCM/Web Push is temporarily unavailable, the CHAR
    // batch is not regenerated; the next worker poll retries this same push.
    const batchWriter = db.batch();
    messageRefs.forEach((messageRef, index) => batchWriter.set(messageRef, messagePayloads[index]));
    batchWriter.set(pushQueueRef, {
      type: 'char-push', status: 'pending', attemptCount: 0,
      contextDocId: controlDoc.id, conversationId: id, conversationType: kind,
      title, body, url: './index.html', tag: pushTag,
      messageId: messageRefs[0].id, messageCount: batch.length,
      createdAt, updatedAt: FieldValue.serverTimestamp()
    }, { merge: true });
    batchWriter.set(contextRef, {
      recentMessages: previous.slice(-20),
      lastGeneratedAt: createdAt,
      lastScheduledAt: claim.dueAt,
      lastScheduleLagMs: Math.max(0, createdAt - claim.dueAt),
      lastSkippedScheduleSlots: fixedSchedule.skippedSlots,
      nextDueAt: fixedSchedule.nextDueAt,
      scheduledIntervalMinutes: interval,
      scheduleAnchorAt: claim.sameSchedule
        ? (Number(context.scheduleAnchorAt) || claim.dueAt)
        : (Number(context.lastGeneratedAt) || claim.dueAt),
      lastMessageId: messageRefs.at(-1).id,
      lockUntil: 0,
      lastRunStatus: 'generated-push-pending',
      lastBatchCount: batch.length,
      lastCancelReason: FieldValue.delete(),
      lastError: FieldValue.delete()
    }, { merge: true });
    await batchWriter.commit();

    const delivery = await deliverQueuedCharPush(uid, pushQueueRef, {
      type: 'char-push', contextDocId: controlDoc.id, conversationId: id, conversationType: kind,
      title, body, url: './index.html', tag: pushTag, messageId: messageRefs[0].id, messageCount: batch.length,
      attemptCount: 0
    });
    console.log(`CHAR batch generated for UID ${uid.slice(0, 8)} / ${kind} conversation; messages=${batch.length}; devices=${delivery.sent}/${delivery.active}; scheduledAt=${claim.dueAt}; generatedAt=${createdAt}; scheduleLagMs=${Math.max(0, createdAt - claim.dueAt)}; skippedSlots=${fixedSchedule.skippedSlots}; nextDueAt=${fixedSchedule.nextDueAt}; interval=${interval}m; pushStatus=${delivery.status}`);
    return true;
  } catch (error) {
    await contextRef.set({ lockUntil: 0, lastRunStatus: 'error', lastError: text(error?.message || 'generation failed', 240), lastAttemptAt: Date.now() }, { merge: true });
    console.warn(`CHAR generation failed for UID ${uid.slice(0, 8)} / ${kind}:`, text(error?.message || error, 180));
    return false;
  }
}
async function run() {
  const runnerStartedAt = Date.now();
  const userSnap = await db.collection('users').get();
  let failures = 0;
  console.log(`Background runner started: source=${RUNNER_SOURCE}; startedAt=${runnerStartedAt}; users=${userSnap.size}.`);
  for (const userDoc of userSnap.docs) {
    const uid = userDoc.id;
    try {
      await processTestRequests(uid);
      const root = userDoc.ref.collection('background');
      const [settingsSnap, profileSnap, apiSnap] = await Promise.all([
        root.doc('settings').get(), root.doc('cloudProfile').get(), root.doc('private').collection('secrets').doc('apiConfig').get()
      ]);
      if (!settingsSnap.exists) {
        console.log(`Skip UID ${uid.slice(0, 8)}: cloud background settings document is missing at users/${uid}/background/settings.`);
        continue;
      }
      const settings = settingsSnap.data() || {};
      await root.doc('settings').set({ lastWorkerCheckAt: runnerStartedAt, lastWorkerSource: RUNNER_SOURCE }, { merge: true });
      // Prefer the explicit flag written by newer clients. Fall back to `enabled`
      // for older V28–V36 installs. This is the cloud-background switch only;
      // foregroundAutonomousEnabled is intentionally never consulted by this runner.
      const backgroundEnabled = typeof settings.backgroundEnabled === 'boolean'
        ? settings.backgroundEnabled
        : settings.enabled === true;
      console.log(`UID ${uid.slice(0, 8)}: cloudBackgroundEnabled=${backgroundEnabled}; legacyEnabled=${settings.enabled === true}; foregroundAutonomySettingsAreIgnored=true; syncingContext=${settings.syncingContext === true}.`);
      if (!backgroundEnabled) {
        console.log(`Skip UID ${uid.slice(0, 8)}: cloud background switch is disabled. Foreground autonomous messaging is independent.`);
        continue;
      }
      if (settings.syncingContext === true) {
        console.log(`Skip UID ${uid.slice(0, 8)}: character context is currently syncing; it will be checked on the next poll.`);
        continue;
      }
      const profile = profileSnap.data() || {};
      if (profile.consentToBackgroundAI !== true) { console.log(`Skip UID ${uid.slice(0, 8)}: cloud AI consent/profile is missing.`); continue; }
      if (!apiSnap.exists) { console.log(`Skip UID ${uid.slice(0, 8)}: private AI API configuration is missing.`); continue; }
      if (inQuietHours(settings)) { console.log(`Skip UID ${uid.slice(0, 8)}: quiet hours are active.`); continue; }
      const api = apiSnap.data() || {};
      const controlSnap = await root.doc('settings').collection('conversations').where('enabled', '==', true).limit(30).get();
      const controls = controlSnap.docs.filter(doc => doc.data()?.backgroundEnabled !== false);
      console.log(`UID ${uid.slice(0, 8)}: enabled background conversations=${controls.length}; global interval=${Number(settings.intervalMinutes) || 120}m; batch=${settings.messagesPerRun || '2-3'}.`);
      for (const controlDoc of controls) { const ok = await runConversation(uid, text(profile.userName || '用户', 80), settings, controlDoc, api); if (ok === false) failures++; }
      if (!controls.length) console.log(`Skip UID ${uid.slice(0, 8)}: no enabled cloud-background single/group conversations (foreground autonomy is separate).`);
    } catch (error) {
      failures++;
      console.warn(`Background processing failed for UID ${uid.slice(0, 8)}:`, text(error?.message || error, 200));
    }
  }
  if (failures) throw new Error(`${failures} background conversation(s) failed; GitHub Actions will retry the runner.`);
}
if (require.main === module) {
  run().then((result) => { console.log('Background runner completed.', result || ''); process.exit(0); })
    .catch((error) => { console.error('Background runner fatal error:', text(error?.message || error, 300)); process.exit(1); });
} else {
  module.exports = { run, calculateNextFixedDueAt };
}
