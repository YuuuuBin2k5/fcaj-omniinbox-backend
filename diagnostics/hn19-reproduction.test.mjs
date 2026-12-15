import test from 'node:test';
import assert from 'node:assert/strict';
import { createHandler as normalizer } from '../functions/omni-message-normalizer/index.mjs';
import { createHandler as api } from '../functions/omni-api-handler/index.mjs';
import { createHandler as outbound } from '../functions/omni-outbound-sender/index.mjs';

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
function setup({assignedAgent=A,status='IN_PROGRESS'}={}){
  const tables=new Map([[C,new Map()], [M,new Map()], [I,new Map()]]);
  const seed={conversationId:CID,channel:'webchat',customerId:'hn19-local',customerName:'Test only',status,assignedAgent,unreadCount:2,lastMessage:'latest before race',lastMessageAt:iso(T),lastMessageId:`MSG#${T}#latest`,lastMessageDirection:'INBOUND',gsi1pk:'CONV',version:1};
  tables.get(C).set(CID,clone(seed));
  const get=(table,key)=>tables.get(table).get(keyOf(table,key));
  const write=(table,item)=>tables.get(table).set(keyOf(table,item),clone(item));
  const db={beforeTxn:null,afterOutboundReserve:null,conversation:()=>clone(get(C,seed)),items:table=>[...tables.get(table).values()].map(clone),errors:[],txConflicts:0};
  function prepare(kind,input){const old=get(input.TableName,kind==='Put'?input.Item:input.Key);if(!matches(input,old))return null;
    return kind==='Put'?clone(input.Item):updated(input,old);}
  db.client={async send(cmd){try{
    const input=cmd.input;
    switch(cmd.constructor.name){
      case 'GetCommand':return {Item:clone(get(input.TableName,input.Key))};
      case 'PutCommand':{const item=prepare('Put',input);if(!item)throw err('ConditionalCheckFailedException');write(input.TableName,item);
        if(input.TableName===M&&item.direction==='OUTBOUND'&&db.afterOutboundReserve){const hook=db.afterOutboundReserve;db.afterOutboundReserve=null;await hook();}return {};}
      case 'UpdateCommand':{const item=prepare('Update',input);if(!item)throw err('ConditionalCheckFailedException');write(input.TableName,item);return {Attributes:clone(item)};}
      case 'TransactWriteCommand':{if(db.beforeTxn){const hook=db.beforeTxn;db.beforeTxn=null;await hook();}
        const operations=input.TransactItems.map(x=>{const [kind,op]=Object.entries(x)[0];assert.ok(['Put','Update'].includes(kind));return {op,item:prepare(kind,op)};});
        if(operations.some(x=>!x.item)){db.txConflicts++;throw err('TransactionCanceledException',{CancellationReasons:operations.map(x=>({Code:x.item?'None':'ConditionalCheckFailed'}))});}
        for(const x of operations)write(x.op.TableName,x.item);return {};}
      default:throw new Error('unsupported command '+cmd.constructor.name);
    }
  }catch(e){if(!['ConditionalCheckFailedException','TransactionCanceledException'].includes(e.name))db.errors.push(e);throw e;}}};
  const deps={env:{},ddbClient:db.client,now:()=>T+2000,verifyOrigin:async()=>null,ssmClient:{send:async()=>{throw new Error('Unexpected SSM call');}},fetch:async()=>{throw new Error('Unexpected network call');}};
  const n=normalizer(deps), a=api(deps), o=outbound(deps);
  const auth=email=>({authorizer:{claims:{email}}});
  db.patch=(body,email=A)=>a({httpMethod:'PATCH',resource:'/conversations/{conversationId}',pathParameters:{conversationId:encodeURIComponent(CID)},requestContext:auth(email),body:JSON.stringify(body)});
  db.reply=()=>o({httpMethod:'POST',resource:'/messages/reply',requestContext:auth(A),body:JSON.stringify({conversationId:CID,content:'reply during race'})});
  db.inbound=async(ms=T-1000)=>{const response=await n({Records:[{messageId:'local-inbound',attributes:{ApproximateReceiveCount:'1'},body:JSON.stringify({channel:'webchat',receivedAt:iso(ms),payload:{customerId:'hn19-local',externalMessageId:'late-1',text:'late inbound'}})}]});assert.deepEqual(db.errors,[],'mock/handler errors');assert.deepEqual(response,{batchItemFailures:[]});assert.equal(db.items(I).filter(x=>x.state==='DONE').length,1);};
  return db;
}

test('CONTROL A: normalizer re-reads after concurrent PATCH status',async()=>{
  const db=setup({status:'OPEN'});
  db.beforeTxn=async()=>{const res=await db.patch({status:'IN_PROGRESS',expectedVersion:1,expectedLastMessageAt:iso(T)});assert.equal(res.statusCode,200);};
  await db.inbound(T+1000);
  assert.equal(db.conversation().status,'IN_PROGRESS');assert.equal(db.conversation().unreadCount,3);assert.ok(db.txConflicts>=1);assert.equal(db.items(M).length,1);
});
test('CONTROL B: stale expectedAssignedAgent is rejected',async()=>{
  const db=setup({assignedAgent:'unassigned'});
  assert.equal((await db.patch({assignedAgent:A,expectedAssignedAgent:'unassigned',expectedVersion:1})).statusCode,200);
  assert.equal((await db.patch({assignedAgent:B,expectedAssignedAgent:'unassigned',expectedVersion:1},B)).statusCode,409);
  assert.equal(db.conversation().assignedAgent,A);assert.deepEqual(db.errors,[]);
});
test('GAP A: assignment without a concurrency precondition must not overwrite owner',async()=>{
  const db=setup();const res=await db.patch({assignedAgent:B},B);
  assert.deepEqual(db.errors,[]);assert.deepEqual({rejected:[400,409,428].includes(res.statusCode),owner:db.conversation().assignedAgent},{rejected:true,owner:A});
});
test('GAP B: stale mark-read must not erase unread from a late inbound with unchanged preview',async()=>{
  const db=setup();const old=db.conversation();await db.inbound();
  assert.equal(db.conversation().lastMessageAt,old.lastMessageAt);assert.equal(db.conversation().lastMessageId,old.lastMessageId);assert.equal(db.conversation().unreadCount,3);
  const res=await db.patch({unreadCount:0,expectedLastMessageAt:old.lastMessageAt,expectedVersion:old.version});
  assert.deepEqual(db.errors,[]);assert.deepEqual({status:res.statusCode,unread:db.conversation().unreadCount},{status:409,unread:3});
});
test('GAP C: outbound delivery must preserve unread when late inbound commits after outbound snapshot',async()=>{
  const db=setup();const old=db.conversation();
  db.afterOutboundReserve=async()=>{await db.inbound();assert.equal(db.conversation().lastMessageAt,old.lastMessageAt);assert.equal(db.conversation().lastMessageId,old.lastMessageId);assert.equal(db.conversation().unreadCount,3);};
  const res=await db.reply();assert.deepEqual(db.errors,[]);assert.equal(res.statusCode,200);assert.equal(JSON.parse(res.body).ok,true);assert.equal(db.items(M).length,2);assert.equal(db.items(M).find(x=>x.direction==='OUTBOUND')?.status,'SENT');
  assert.equal(db.conversation().unreadCount,3,'inbound arrived during send: do not clear unseen unread');
});
