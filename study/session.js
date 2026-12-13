const stopWords=new Set(['about','what','where','which','would','could','should','explain','please','this','that','with','from','teach','show','step','next','give','the','and','for','how','are','you','can','find','help']);
const limit=(value,n)=>String(value??'').trim().slice(0,n);
const terms=text=>[...new Set((text.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu)||[]).filter(word=>!stopWords.has(word)))];

export function relevantNotes(notes,question,goal){
  const text=limit(notes,30000);
  if(text.length<=1450)return text;
  const chunks=[];
  for(let start=0;start<text.length;start+=460){
    const from=start===0?0:Math.max(0,text.lastIndexOf(' ',start)+1);
    const end=Math.min(text.length,start+540);
    chunks.push({value:text.slice(from,end).trim(),start});
  }
  const query=terms(question), topic=terms(goal);
  const ranked=chunks.map(chunk=>{
    const words=new Set(terms(chunk.value));
    const score=query.filter(word=>words.has(word)).length*3+topic.filter(word=>words.has(word)).length;
    return {...chunk,score};
  });
  return ranked.sort((a,b)=>b.score-a.score||a.start-b.start).slice(0,2)
    .sort((a,b)=>a.start-b.start).map(chunk=>chunk.value).join('\n…\n').slice(0,1450);
}

const allowedDiagrams=new Set(['circuit','beam','gear','curve','flow']);
const markers=/^(?:\s*[-*#]\s*)?(TITLE|SAY|WRITE|EQUATION|DRAW|FLOW|CHECK|HINT)\s*:\s*(.*)$/i;
const clean=value=>value.replace(/<\|[^|]*\|>/g,'').replace(/\*\*/g,'').trim();
const normalize=value=>value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();

export function parseStep(output,question){
  const fields={write:[],equation:[],flow:[]};
  let active;
  for(const line of limit(output,4500).split(/\r?\n/)){
    const match=markers.exec(clean(line));
    if(match){
      active=match[1].toLowerCase();
      const content=clean(match[2]);
      if(active==='flow'){
        fields.flow=content.split(/\s*(?:→|>|\|)\s*/).map(label=>limit(label,42)).filter(Boolean).slice(0,4);
      }else if(Array.isArray(fields[active])){
        if(content)fields[active].push(limit(content,250));
      }else if(!fields[active])fields[active]=content;
    }else if(active==='say' && line.trim()){
      fields.say=limit((fields.say||'')+' '+clean(line),650);
    }
  }
  const goalWords=normalize(question);
  const addsContent=text=>text && normalize(text)!==goalWords;
  const items=[
    ...fields.write.filter(addsContent).slice(0,4).map(text=>({kind:'note',text})),
    ...fields.equation.filter(addsContent).slice(0,3).map(text=>({kind:'equation',text}))
  ];
  const diagram=(fields.draw||'').replace(/`/g,'').split(/[\s,]/)[0].toLowerCase();
  if(allowedDiagrams.has(diagram)&&(diagram!=='flow'||fields.flow.length>=2))items.push({kind:'diagram',diagram,labels:fields.flow});
  const narration=limit(fields.say,650);
  if(!addsContent(narration)){
    if(!items.length)return null;
    if(!items.some(item=>item.kind==='note'||item.kind==='equation'))return null;
  }
  if(!items.length && narration)items.push({kind:'note',text:narration});
  return {title:limit(fields.title,90)||'Work through the idea',narration:items.length&&addsContent(narration)?narration:'',
    items,check:limit(fields.check,220),hint:limit(fields.hint,230)};
}

export function addressesGoal(step,goal){
  if(!step)return false;
  const text=[step.title,step.narration,...step.items.map(item=>item.text||'')].join(' ').toLowerCase();
  const keywords=terms(goal).filter(word=>!['lesson','topic','learn','reason','work','study','supplied','notes'].includes(word));
  return !keywords.length||keywords.some(word=>text.includes(word.length>4?word.slice(0,-1):word));
}

export function sourceReadingStep(excerpt){
  const passage=limit(excerpt,780);
  if(!passage)return null;
  return {
    title:'Work from the source',
    narration:'Let’s start with this excerpt from your notes. Choose the term, equation, or step you want to work through first.',
    items:[{kind:'note',text:passage}],
    check:'Which part of this excerpt do you want to understand?',
    hint:'Pick one equation or unfamiliar term and ask about it.'
  };
}

export const demonstration={
  goal:'Ohm’s law · a worked example',
  notes:'An ideal 12 V DC source is connected across one 6 Ω resistor. Ohm’s law relates voltage V, current I and resistance R: V = IR.',
  steps:[
    {title:'Start with the circuit',narration:'Let’s label the problem. The battery supplies twelve volts across a six-ohm resistor. We want the current through that resistor.',items:[
      {kind:'note',text:'Given: 12 V across one 6 Ω resistor. Find the current.'},
      {kind:'diagram',diagram:'circuit',labels:[]}
    ],check:'Which two quantities do we already know?',hint:'Start by reading the voltage and the resistance.'},
    {title:'Solve for current',narration:'Ohm’s law says voltage equals current times resistance. Divide both sides by resistance, then substitute the two values. Twelve divided by six is two amperes.',items:[
      {kind:'equation',text:'V = IR → I = V / R'},
      {kind:'equation',text:'I = 12 V / 6 Ω = 2 A'}
    ],check:'If the resistance doubles while voltage stays the same, what happens to the current?',hint:'Look at which quantity is in the denominator.'}
  ]
};
