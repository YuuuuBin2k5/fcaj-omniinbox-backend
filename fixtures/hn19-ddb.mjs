import assert from 'node:assert/strict';
const clone = v => structuredClone(v);
const own = (o,k) => o != null && Object.hasOwn(o,k);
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

export { matches, updated };
