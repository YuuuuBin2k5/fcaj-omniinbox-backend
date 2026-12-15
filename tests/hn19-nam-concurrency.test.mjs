import test from 'node:test';
import assert from 'node:assert/strict';
import { createHandler as normalizer } from '../functions/omni-message-normalizer/index.mjs';
import { createHandler as api } from '../functions/omni-api-handler/index.mjs';

// Local, in-memory tests. No live AWS, SSM, Telegram, or WebSocket calls.
// Deliberately small DynamoDB test double: supports only the expressions used
// by the audited handlers. Unsupported expressions fail rather than pass silently.
const T = Date.parse('2026-12-14T09:00:00.000Z');
const iso = ms => new Date(ms).toISOString();
const CID = 'CONV#webchat#hn19-local';
const A = 'agent.a@example.test', B = 'agent.b@example.test';
const C = 'OmniConversations', M = 'OmniMessages', I = 'OmniIdempotency';
const clone = v => structuredClone(v);
const err = (name, extra = {}) => Object.assign(new Error(name), {name, ...extra});
const own = (o,k) => o != null && Object.hasOwn(o,k);
const keyOf = (table, item) => table === C ? item.conversationId : table === I ? item.messageKey : JSON.stringify([item.conversationId,item.messageId]);
function splitTop(s) {
  let depth=0, start=0; const out=[];
  for (let i=0;i<s.length;i++) { if(s[i]==='(') depth++; if(s[i]===')') depth--; if(s[i]===','&&depth===0) {out.push(s.slice(start,i).trim());start=i+1;} }
  out.push(s.slice(start).trim()); return out;
}
function matches(input,item) {
  const s=input.ConditionExpression; if(!s) return true;
  const tokens=s.match(/attribute_not_exists|attribute_exists|AND\b|OR\b|<=|>=|<>|[=<>(),]|[:#]?[A-Za-z_][A-Za-z0-9_]*/g) || [];
  assert.equal(tokens.join(''),s.replace(/\s/g,''),'unsupported condition: '+s);
  let i=0;
  const name=x=>input.ExpressionAttributeNames?.[x]??x;
  const take=x=>assert.equal(tokens[i++],x,'condition syntax: '+s);
  const value=x=>x.startsWith(':')?input.ExpressionAttributeValues[x]:item?.[name(x)];
  function atom(){
    const x=tokens[i++]; assert.ok(x,'missing condition operand');
    if(x==='('){const v=or();take(')');return v;}
    if(x==='attribute_exists'||x==='attribute_not_exists'){take('(');const k=name(tokens[i++]);take(')');return x==='attribute_exists'?own(item,k):!own(item,k);}
    const op=tokens[i++], y=tokens[i++];
    const a=value(x),b=value(y); if(a===undefined||b===undefined)return false;
    switch(op){case '=':return a===b;case '<>':return a!==b;case '<':return a<b;case '>':return a>b;case '<=':return a<=b;case '>=':return a>=b;default:throw new Error('unsupported operator '+op);}
  }
  function and(){let v=atom();while(tokens[i]==='AND'){i++;const r=atom();v=v&&r;}return v;}
  function or(){let v=and();while(tokens[i]==='OR'){i++;const r=and();v=v||r;}return v;}
  const result=or();assert.equal(i,tokens.length,'unparsed condition');return result;
}
function updated(input,old){
  const item={...clone(old??{}),...input.Key}, names=input.ExpressionAttributeNames??{},v=input.ExpressionAttributeValues??{};
  const name=x=>names[x]??x;
  const expression=input.UpdateExpression;
  const m=/^SET (.*?)(?: ADD (.*))?$/.exec(expression);assert.ok(m,'unsupported update '+expression);
  function val(s){s=s.trim();if(s.startsWith(':')){assert.ok(own(v,s),'missing token '+s);return v[s];}
    const f=/^if_not_exists\(([^,]+),\s*(:\w+)\)$/.exec(s);if(f)return own(old,name(f[1].trim()))?old[name(f[1].trim())]:v[f[2]];
    const plus=/^if_not_exists\(([^,]+),\s*(:\w+)\)\s*\+\s*(:\w+)$/.exec(s);if(plus)return (old?.[name(plus[1].trim())]??v[plus[2]])+v[plus[3]];
    throw new Error('unsupported update value '+s);
  }
  for(const part of splitTop(m[1])){const n=/^([#\w]+)\s*=\s*(.+)$/.exec(part);assert.ok(n,'unsupported SET '+part);item[name(n[1])]=val(n[2]);}
  if(m[2])for(const part of splitTop(m[2])){const n=/^([#\w]+)\s+(:\w+)$/.exec(part);assert.ok(n,'unsupported ADD '+part);item[name(n[1])]=(old?.[name(n[1])]??0)+v[n[2]];}
  return item;
}
function setup({assignedAgent=A,status='IN_PROGRESS',version=1,missing=false}={}){
  const tables=new Map([[C,new Map()], [M,new Map()], [I,new Map()]]);
  const seed={conversationId:CID,channel:'webchat',customerId:'hn19-local',customerName:'Test only',status,assignedAgent,unreadCount:2,lastMessage:'latest before race',lastMessageAt:iso(T),lastMessageId:`MSG#${T}#latest`,lastMessageDirection:'INBOUND',gsi1pk:'CONV',version};
  if (version === null) delete seed.version;
  if (!missing) tables.get(C).set(CID,clone(seed));
  const get=(table,key)=>tables.get(table).get(keyOf(table,key));
  const write=(table,item)=>tables.get(table).set(keyOf(table,item),clone(item));
  const db={beforeTxn:null,conversation:()=>clone(get(C,seed)),items:table=>[...tables.get(table).values()].map(clone),errors:[],txConflicts:0};
  function prepare(kind,input){const old=get(input.TableName,kind==='Put'?input.Item:input.Key);if(!matches(input,old))return null;
    return kind==='Put'?clone(input.Item):updated(input,old);}
  db.client={async send(cmd){try{
    const input=cmd.input;
    switch(cmd.constructor.name){
      case 'GetCommand':return {Item:clone(get(input.TableName,input.Key))};
      case 'PutCommand':{const item=prepare('Put',input);if(!item)throw err('ConditionalCheckFailedException');write(input.TableName,item);
        return {};}
      case 'UpdateCommand':{const item=prepare('Update',input);if(!item)throw err('ConditionalCheckFailedException');write(input.TableName,item);return {Attributes:clone(item)};}
      case 'TransactWriteCommand':{if(db.beforeTxn){const hook=db.beforeTxn;db.beforeTxn=null;await hook();}
        const operations=input.TransactItems.map(x=>{const [kind,op]=Object.entries(x)[0];assert.ok(['Put','Update'].includes(kind));return {op,item:prepare(kind,op)};});
        if(operations.some(x=>!x.item)){db.txConflicts++;throw err('TransactionCanceledException',{CancellationReasons:operations.map(x=>({Code:x.item?'None':'ConditionalCheckFailed'}))});}
        for(const x of operations)write(x.op.TableName,x.item);return {};}
      default:throw new Error('unsupported command '+cmd.constructor.name);
    }
  }catch(e){if(!['ConditionalCheckFailedException','TransactionCanceledException'].includes(e.name))db.errors.push(e);throw e;}}};
  const deps={env:{},ddbClient:db.client,now:()=>T+2000,verifyOrigin:async()=>null,ssmClient:{send:async()=>{throw new Error('Unexpected SSM call');}},fetch:async()=>{throw new Error('Unexpected network call');}};
  const n=normalizer(deps), a=api(deps);
  const auth=email=>({authorizer:{claims:{email}}});
  db.patch=(body,email=A)=>a({httpMethod:'PATCH',resource:'/conversations/{conversationId}',pathParameters:{conversationId:encodeURIComponent(CID)},requestContext:auth(email),body:JSON.stringify(body)});
  db.inboundRaw=(ms=T-1000, externalMessageId='late-1')=>n({Records:[{messageId:'local-inbound',attributes:{ApproximateReceiveCount:'1'},body:JSON.stringify({channel:'webchat',receivedAt:iso(ms),payload:{customerId:'hn19-local',externalMessageId,text:'late inbound'}})}]});
  db.inbound=async(ms=T-1000,id='late-1')=>{const response=await db.inboundRaw(ms,id);assert.deepEqual(db.errors,[],'mock/handler errors');assert.deepEqual(response,{batchItemFailures:[]});};
  return db;
}

test('NAM: new conversation is version 1; duplicate changes neither version nor unread', async()=>{
  const db=setup({missing:true}); await db.inbound();
  assert.equal(db.conversation().version,1); assert.equal(db.conversation().unreadCount,1);
  await db.inbound(T+10000); assert.equal(db.conversation().version,1); assert.equal(db.conversation().unreadCount,1);
  assert.equal(db.items(M).length,1); assert.equal(db.items(I).filter(x=>x.state==='DONE').length,1);
});
test('NAM: late inbound upgrades legacy conversation without changing preview', async()=>{
  const db=setup({version:null}); const old=db.conversation(); await db.inbound();
  assert.equal(db.conversation().version,1); assert.equal(db.conversation().unreadCount,3);
  assert.equal(db.conversation().lastMessageId,old.lastMessageId); assert.equal(db.conversation().lastMessageAt,old.lastMessageAt);
});
test('NAM: PATCH expectedVersion 0 upgrades a legacy row only once', async()=>{
  const db=setup({version:null}); const res=await db.patch({status:'RESOLVED',expectedVersion:0});
  assert.equal(res.statusCode,200); assert.equal(JSON.parse(res.body).conversation.version,1);
  assert.equal((await db.patch({status:'OPEN',expectedVersion:0})).statusCode,409);
  assert.equal(db.conversation().status,'RESOLVED'); assert.equal(db.conversation().version,1);
});
test('NAM: invalid or missing expectedVersion is rejected without mutation', async()=>{
  const db=setup(); const original=db.conversation();
  for(const v of [undefined,null,-1,1.5,'1',Number.MAX_SAFE_INTEGER]){
    assert.equal((await db.patch({status:'RESOLVED',expectedVersion:v})).statusCode,400);
  }
  assert.deepEqual(db.conversation(),original); assert.deepEqual(db.errors,[]);
});
test('NAM: assignment requires expectedAssignedAgent even with correct version', async()=>{
  const db=setup(); const old=db.conversation();
  for(const value of [undefined,null,'',4]){
    assert.equal((await db.patch({assignedAgent:B,expectedVersion:1,expectedAssignedAgent:value},B)).statusCode,400);
  }
  assert.deepEqual(db.conversation(),old);
});
test('NAM: API cannot recreate a missing conversation', async()=>{
  const db=setup({missing:true});
  assert.equal((await db.patch({status:'OPEN',expectedVersion:0})).statusCode,404);
  assert.equal(db.conversation(),undefined);
});
test('NAM: valid assignment changes version; a stale version is rejected even when expected agent matches', async()=>{
  const db=setup();
  assert.equal((await db.patch({assignedAgent:B,expectedAssignedAgent:A,expectedVersion:1},B)).statusCode,200);
  assert.equal(db.conversation().version,2);
  const stale=await db.patch({assignedAgent:A,expectedAssignedAgent:B,expectedVersion:1});
  assert.equal(stale.statusCode,409); assert.equal(JSON.parse(stale.body).conversation.version,2);
  assert.equal(db.conversation().assignedAgent,B);
});
test('NAM: stale mark-read is rejected after late inbound; fresh mark-read succeeds', async()=>{
  const db=setup(); const old=db.conversation(); await db.inbound();
  assert.equal(db.conversation().lastMessageAt,old.lastMessageAt);
  const stale=await db.patch({unreadCount:0,expectedVersion:old.version,expectedLastMessageAt:old.lastMessageAt});
  assert.equal(stale.statusCode,409); assert.equal(JSON.parse(stale.body).conversation.unreadCount,3);
  assert.equal(db.conversation().version,2);
  assert.equal((await db.patch({unreadCount:0,expectedVersion:2,expectedLastMessageAt:old.lastMessageAt})).statusCode,200);
  assert.equal(db.conversation().version,3); assert.equal(db.conversation().unreadCount,0);
});
test('NAM: version-only conflict forces inbound to re-read; late messages keep preview', async()=>{
  const db=setup(); const old=db.conversation();
  db.beforeTxn=async()=>{assert.equal((await db.patch({unreadCount:0,expectedVersion:1})).statusCode,200);};
  await db.inbound(); assert.equal(db.txConflicts,1); assert.equal(db.conversation().version,3);
  assert.equal(db.conversation().unreadCount,1); assert.equal(db.conversation().lastMessageId,old.lastMessageId);
  assert.equal(db.items(M).length,1); assert.equal(db.items(I).filter(x=>x.state==='DONE').length,1);
});
test('NAM: concurrent late inbound increments version and unread exactly twice', async()=>{
  const db=setup(); const old=db.conversation(); db.beforeTxn=async()=>{await db.inbound(T-2000,'late-2');};
  await db.inbound(); assert.equal(db.txConflicts,1); assert.equal(db.conversation().version,3);
  assert.equal(db.conversation().unreadCount,4); assert.equal(db.conversation().lastMessageId,old.lastMessageId);
  assert.equal(db.items(M).length,2); assert.equal(db.items(I).filter(x=>x.state==='DONE').length,2);
});
test('NAM: retry exhaustion leaves message uncommitted and idempotency PROCESSING', async()=>{
  const db=setup(); let attempts=0;
  const hook=async()=>{attempts++;const current=db.conversation();assert.equal((await db.patch({status:current.status,expectedVersion:current.version})).statusCode,200);db.beforeTxn=hook;};
  db.beforeTxn=hook;
  const result=await db.inboundRaw();
  assert.deepEqual(result,{batchItemFailures:[{itemIdentifier:'local-inbound'}]});
  assert.equal(attempts,3); assert.equal(db.txConflicts,3); assert.equal(db.items(M).length,0);
  assert.equal(db.items(I)[0].state,'PROCESSING'); assert.equal(db.conversation().unreadCount,2);
});
test('NAM: invalid stored version is not silently repaired by inbound', async()=>{
  const db=setup({version:'1'}); const before=db.conversation();
  assert.deepEqual(await db.inboundRaw(),{batchItemFailures:[{itemIdentifier:'local-inbound'}]});
  assert.deepEqual(db.conversation(),before); assert.equal(db.items(M).length,0);
  assert.equal(db.items(I)[0].state,'PROCESSING');
});
