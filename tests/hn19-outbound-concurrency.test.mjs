import test from 'node:test';
import assert from 'node:assert/strict';
import { createHandler } from '../functions/omni-outbound-sender/index.mjs';
import { matches, updated } from '../fixtures/hn19-ddb.mjs';
const C='OmniConversations', M='OmniMessages', cid='CONV#telegram#test-only';
const fail=(name,extra={})=>Object.assign(new Error(name),{name,...extra});
function harness({version=1,owner='agent',status='OPEN',hook,failures=0,permanent=false,lost=false,delivery,deliveryResult={ok:true},afterLostCommit}={}) {
  let conv={conversationId:cid,channel:'telegram',assignedAgent:owner,status,unreadCount:2,lastMessageAt:'2026-12-14T00:00:00.000Z',custom:'preserve',...(version===undefined?{}:{version})};
  const messages=new Map(), committedTokens=new Set();let sends=0,txns=0;
  const client={async send(cmd){const i=cmd.input;
    if(cmd.constructor.name==='GetCommand')return {Item:structuredClone(i.TableName===C?conv:messages.get(i.Key.messageId))};
    if(cmd.constructor.name==='ScanCommand')return {Items:[]};
    if(cmd.constructor.name==='PutCommand'){
      if(messages.has(i.Item.messageId))throw fail('ConditionalCheckFailedException');
      messages.set(i.Item.messageId,structuredClone(i.Item));return {};
    }
    if(cmd.constructor.name==='UpdateCommand'){
      const old=i.TableName===C?conv:messages.get(i.Key.messageId);
      if(!matches(i,old))throw fail('ConditionalCheckFailedException');
      const next=updated(i,old);if(i.TableName===C)conv=next;else messages.set(i.Key.messageId,next);
      return {Attributes:structuredClone(next)};
    }
    assert.equal(cmd.constructor.name,'TransactWriteCommand');txns++;
    assert.match(i.ClientRequestToken,/^[0-9a-f-]{36}$/);
    if(committedTokens.has(i.ClientRequestToken))return {};
    if(hook){const h=hook;hook=null;await h(conv);}
    if(permanent)throw fail('AccessDeniedException');
    if(txns<=failures)throw fail('ThrottlingException');
    const ops=i.TransactItems.map(x=>x.Update);
    const staged=ops.map(op=>matches(op,op.TableName===C?conv:messages.get(op.Key.messageId))?updated(op,op.TableName===C?conv:messages.get(op.Key.messageId)):null);
    if(staged.some(x=>!x))throw fail('TransactionCanceledException',{CancellationReasons:staged.map(x=>({Code:x?'None':'ConditionalCheckFailed'}))});
    ops.forEach((op,n)=>{if(op.TableName===C)conv=staged[n];else messages.set(op.Key.messageId,staged[n]);});
    committedTokens.add(i.ClientRequestToken);
    if(lost){lost=false;if(afterLostCommit)afterLostCommit(messages);throw fail('TimeoutError');}return {};
  }};
  const handler=createHandler({env:{},verifyOrigin:async()=>null,ddbClient:client,now:()=>Date.parse('2026-12-15T00:00:00Z'),
    ssmClient:{send:async()=>({Parameter:{Value:'synthetic-test-token'}})},fetch:async()=>{sends++;if(delivery)await delivery();return {json:async()=>deliveryResult};}});
  const event={httpMethod:'POST',requestContext:{authorizer:{claims:{email:'agent'}}},body:JSON.stringify({conversationId:cid,content:'test',requestId:'1797292800000-11111111-1111-4111-8111-111111111111'})};
  return {reply:()=>handler(event),conv:()=>conv,messages,sends:()=>sends,txns:()=>txns};
}
test('outbound commits SENT, preview, read and OPEN transition once with committed REST version',async()=>{
  const h=harness();const r=await h.reply();const b=JSON.parse(r.body);
  assert.equal(r.statusCode,200);assert.equal(b.conversation.version,2);assert.equal(h.conv().version,2);
  assert.equal(h.conv().unreadCount,0);assert.equal(h.conv().status,'IN_PROGRESS');assert.equal(h.conv().custom,'preserve');
  await h.reply();assert.equal(h.conv().version,2);assert.equal(h.sends(),1);assert.equal(h.messages.size,1);
});
test('completed duplicate remains read-only after unassignment',async()=>{
  const h=harness();await h.reply();h.conv().assignedAgent='unassigned';await h.reply();assert.equal(h.conv().version,2);assert.equal(h.conv().assignedAgent,'unassigned');assert.equal(h.sends(),1);
});
test('legacy conversation initializes then versions both claim and delivery',async()=>{
  const h=harness({owner:'unassigned'});delete h.conv().version;const r=await h.reply();assert.equal(r.statusCode,200);assert.equal(h.conv().version,2);
});
for(const version of [0,-1,1.5,'1',Number.MAX_SAFE_INTEGER])test(`invalid stored version ${version} is rejected before external delivery`,async()=>{
  const h=harness({version});assert.equal((await h.reply()).statusCode,500);assert.equal(h.sends(),0);assert.equal(h.messages.size,0);
});
test('late inbound during final commit preserves unread with unchanged preview',async()=>{
  const h=harness({hook:c=>{c.unreadCount++;c.version++;}});assert.equal((await h.reply()).statusCode,200);assert.equal(h.conv().unreadCount,3);assert.equal(h.conv().version,3);assert.equal(h.sends(),1);
});
test('concurrent mark-read, status and assignment survive persistence retry',async()=>{
  const h=harness({hook:c=>{c.unreadCount=0;c.status='RESOLVED';c.assignedAgent='other';c.version++;}});
  assert.equal((await h.reply()).statusCode,200);assert.equal(h.conv().unreadCount,0);assert.equal(h.conv().status,'RESOLVED');assert.equal(h.conv().assignedAgent,'other');assert.equal(h.conv().version,3);
});
test('later inbound preview and timestamps are preserved',async()=>{
  const h=harness({hook:c=>{c.lastMessageAt='2026-12-16T00:00:00.000Z';c.lastMessage='newer inbound';c.unreadCount++;c.version++;}});
  await h.reply();assert.equal(h.conv().lastMessage,'newer inbound');assert.equal(h.conv().lastMessageAt,'2026-12-16T00:00:00.000Z');assert.equal(h.conv().unreadCount,3);
});
test('bounded transient persistence retry never repeats Telegram send',async()=>{
  const h=harness({failures:2});assert.equal((await h.reply()).statusCode,200);assert.equal(h.txns(),3);assert.equal(h.sends(),1);assert.equal(h.conv().version,2);
});
test('lost transaction response is resolved without duplicate increment',async()=>{
  const h=harness({lost:true});assert.equal((await h.reply()).statusCode,200);assert.equal(h.txns(),1);assert.equal(h.sends(),1);assert.equal(h.conv().version,2);
});
for(const options of [{failures:5},{permanent:true}])test('failed persistence returns 500, no partial finalization or unsafe resend '+JSON.stringify(options),async()=>{
  const h=harness(options);assert.equal((await h.reply()).statusCode,500);assert.equal(h.conv().version,1);assert.equal([...h.messages.values()][0].status,'SENDING');
  assert.equal(h.txns(),options.permanent?1:3);const replay=JSON.parse((await h.reply()).body);assert.equal(replay.ok,false);assert.equal(h.sends(),1);
});
test('concurrent identical requests reserve only one send',async()=>{
  let release;const gate=new Promise(r=>{release=r;});const h=harness({delivery:()=>gate});
  const one=h.reply();await new Promise(r=>setImmediate(r));const two=await h.reply();release();
  assert.equal(JSON.parse(two.body).ok,false);assert.equal((await one).statusCode,200);assert.equal(h.sends(),1);assert.equal(h.conv().version,2);
});

test('lost FAILED commit response cannot overwrite a subsequent retry reservation',async()=>{
  const h=harness({lost:true,deliveryResult:{ok:false,error_code:400,description:'test rejection'},afterLostCommit:messages=>{
    const current=[...messages.values()][0];current.status='SENDING';current.agentId='later-worker';
  }});
  const response=await h.reply();assert.equal(response.statusCode,200);assert.equal(JSON.parse(response.body).ok,false);
  assert.equal([...h.messages.values()][0].status,'SENDING');assert.equal([...h.messages.values()][0].agentId,'later-worker');
  assert.equal(h.conv().version,1);assert.equal(h.txns(),2);assert.equal(h.sends(),1);
});
