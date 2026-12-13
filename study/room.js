import {demonstration} from './session.js?v=3';
import {readMaterial} from './materials.js?v=1';
import {guidedLesson,practiceStep,assessPractice} from './guided.js?v=2';

const byId=id=>document.getElementById(id);
const board=byId('board-items'), goal=byId('goal'), notes=byId('notes'), question=byId('question');
const progress=byId('progress'), voice=window.speechSynthesis;
let steps=[], index=-1, revealed=0, speaking=false, sound=Boolean(voice), voiceRun=0, timer;
let worker, waiting=false, requestId=0, requestTimer, fileId=0, example=false;
let guided=null, guidedIndex=0, checking=false;
const current=()=>steps[index];
const element=(name,text,cls)=>{
  const node=document.createElement(name);
  if(text)node.textContent=text;
  if(cls)node.className=cls;
  return node;
};

function drawDiagram(item){
  const labels={circuit:'Series circuit schematic',capacitor:'Series RC charging circuit',beam:'Beam and support schematic',gear:'Two meshing gears',curve:'Conceptual rising curve',flow:'Labeled flow diagram'};
  if(item.diagram==='flow'){
    const flow=element('div','', 'figure flow');
    flow.setAttribute('aria-label',labels.flow);
    item.labels.forEach((label,i)=>{
      if(i)flow.append(element('b','→'));
      flow.append(element('span',label));
    });
    return flow;
  }
  const figure=element('div','', 'figure'), canvas=document.createElement('canvas');
  canvas.width=760;canvas.height=290;canvas.setAttribute('role','img');canvas.setAttribute('aria-label',labels[item.diagram]);
  figure.append(canvas);
  const c=canvas.getContext('2d');
  c.strokeStyle='#265947';c.fillStyle='#263a2f';c.lineWidth=4;c.lineJoin='round';c.lineCap='round';
  c.font='600 21px system-ui';c.textAlign='center';
  function line(points){
    c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();
  }
  function circle(x,y,r){c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.stroke();}
  function label(text,x,y){c.fillText(text,x,y);}
  if(item.diagram==='circuit'||item.diagram==='capacitor'){
    line([[140,123],[140,64],[307,64]]);
    line([[307,64],[321,49],[339,79],[357,49],[375,79],[393,49],[409,64],[602,64]]);
    if(item.diagram==='capacitor'){
      line([[602,64],[602,119]]);line([[575,119],[629,119]]);
      line([[575,147],[629,147]]);line([[602,147],[602,211]]);
      label('Capacitor',667,140);
    }else line([[602,64],[602,211]]);
    line([[602,211],[140,211],[140,157]]);
    line([[112,121],[168,121]]);line([[124,157],[156,157]]);
    label('Source',94,245);label('Resistor',365,112);label('Return path',480,245);
  }else if(item.diagram==='beam'){
    line([[130,140],[630,140]]);
    line([[130,145],[105,189],[155,189],[130,145]]);
    line([[630,145],[605,182],[655,182],[630,145]]);
    circle(619,191,6);circle(641,191,6);
    line([[380,44],[380,131],[369,116]]);line([[380,131],[391,116]]);
    label('Load',380,34);label('Pin',130,227);label('Roller',630,227);
  }else if(item.diagram==='gear'){
    function gear(x,y,r){
      const points=Array.from({length:65},(_,i)=>{
        const a=i*2*Math.PI/64,rad=i%4===1||i%4===2?r+7:r-4;
        return [x+rad*Math.cos(a),y+rad*Math.sin(a)];
      });
      line(points);circle(x,y,10);
    }
    gear(290,133,61);gear(440,133,89);
    label('Driver',290,249);label('Driven',440,249);
  }else if(item.diagram==='curve'){
    line([[130,228],[130,45],[119,59]]);line([[130,45],[141,59]]);
    line([[130,228],[644,228],[630,217]]);line([[644,228],[630,239]]);
    line(Array.from({length:55},(_,i)=>[130+9*i,228-151*(1-Math.exp(-i/16))]));
    label('Input',623,268);label('Output',68,55);
  }
  return figure;
}

function render(){
  const step=current();
  byId('title').textContent=step?.title||'Start with a question';
  byId('step-number').textContent=step?'Step '+(index+1)+(example?' · worked example':''):'Whiteboard';
  if(step){
    board.replaceChildren(...step.items.slice(0,revealed).map(item=>
      item.kind==='diagram'?drawDiagram(item):element(item.kind==='equation'?'div':'p',item.text,item.kind)));
  }else{
    board.replaceChildren(element('p','Your tutor will write each worked step here.','idle'));
  }
  byId('narration').textContent=step?.narration||'';
  byId('narration').hidden=!step?.narration;
  byId('checkpoint').hidden=!step?.check||revealed<step.items.length;
  byId('check-text').textContent=step?.check||'';
  byId('stop').hidden=!waiting&&!speaking;
  byId('back').disabled=index<=0;
  byId('play').disabled=!step||waiting;
  byId('play').textContent=speaking?'Pause':'Play';
  byId('next').disabled=!step||waiting;
  byId('hint').disabled=!step;
  byId('quiz').disabled=!step||waiting;
  byId('send').disabled=waiting;
  byId('start').disabled=waiting;
  byId('sound').disabled=!voice;
  byId('sound').setAttribute('aria-pressed',String(sound));
  byId('sound').textContent=sound?'Sound on':'Sound off';
}

function stopReading(){
  voiceRun++;
  clearInterval(timer);timer=undefined;
  voice?.cancel();
  speaking=false;
}
function stopRequest(){
  requestId++;
  clearTimeout(requestTimer);
  if(waiting){worker?.terminate();worker=null;}
  waiting=false;
}
function finishReading(run){
  if(run!==voiceRun)return;
  clearInterval(timer);timer=undefined;
  speaking=false;revealed=current()?.items.length||0;render();
}
function present(){
  stopReading();
  const step=current();
  if(!step){render();return;}
  const run=voiceRun;
  revealed=Math.min(1,step.items.length);
  speaking=true;
  render();
  const duration=Math.max(900,Math.min(3600,step.narration.length*41/Math.max(1,step.items.length)));
  const narrated=sound&&voice&&step.narration;
  let openedAt=Date.now();
  timer=setInterval(()=>{
    if(run!==voiceRun)return;
    if(revealed<step.items.length){revealed++;render();}
    else if(!narrated||Date.now()-openedAt>Math.max(18000,step.narration.length*140))finishReading(run);
  },duration);
  if(narrated){
    try{
      const utterance=new SpeechSynthesisUtterance(step.narration);
      const preferred=voice.getVoices().find(item=>/^en/i.test(item.lang)&&/aria|jenny|sonia|samantha|zira|female/i.test(item.name));
      if(preferred)utterance.voice=preferred;
      utterance.lang=preferred?.lang||'en-US';
      utterance.rate=.95;
      utterance.onstart=()=>{openedAt=Date.now();};
      utterance.onboundary=event=>{
        if(run!==voiceRun)return;
        const next=Math.min(step.items.length,1+Math.floor(event.charIndex*step.items.length/step.narration.length));
        if(next>revealed){revealed=next;render();}
      };
      utterance.onend=()=>finishReading(run);
      utterance.onerror=()=>finishReading(run);
      voice.speak(utterance);
    }catch{finishReading(run);}
  }
}
function pushStep(step){
  steps=steps.slice(0,index+1);
  steps.push(step);
  index=steps.length-1;
  present();
}

function workerForLesson(){
  worker??=new Worker(new URL('./tutor-worker.js?v=3',import.meta.url),{type:'module'});
  return worker;
}
function request(kind,prompt,initial=false){
  const target=goal.value.trim()||(notes.value.trim()?'Study the supplied notes':'');
  if(!target){
    progress.textContent='Enter a topic or add study notes first.';
    goal.focus();
    return false;
  }
  stopReading();stopRequest();
  if(initial){
    steps=[];index=-1;revealed=0;
    guided=guidedLesson(target,notes.value);
    guidedIndex=0;checking=false;
  }
  example=false;
  function showGuided(step){
    progress.textContent=(guided.fromNotes?'Worked lesson from your notes · ':'Worked lesson · ')+guided.topic;
    pushStep(step);
    return true;
  }
  if(guided){
    if(initial)return showGuided(guided.steps[0]);
    if(kind==='Quiz'||(kind==='Continue'&&guidedIndex+1>=guided.steps.length)){
      checking=true;
      return showGuided(practiceStep(guided.practice));
    }
    if(kind==='Continue'){
      checking=false;
      return showGuided(guided.steps[++guidedIndex]);
    }
    if(kind==='Question or practice answer'&&checking){
      const assessment=assessPractice(guided.practice,prompt);
      if(assessment){
        checking=assessment.title!=='That is correct';
        return showGuided(assessment);
      }
    }
    if(kind==='Question or practice answer'&&guided.match.test(prompt)){
      const step=guided.steps[guidedIndex];
      return showGuided({...step,title:'Let’s look at '+guided.topic.toLowerCase()});
    }
  }
  waiting=true;render();
  progress.textContent='Preparing a board step…';
  const id=requestId;
  function finish(message){
    if(id!==requestId)return;
    clearTimeout(requestTimer);
    waiting=false;
    progress.textContent=message;
    render();
  }
  try{
    const engine=workerForLesson();
    engine.onerror=()=>{
      if(id!==requestId)return;
      engine.terminate();worker=null;
      finish('The model could not start. Check your connection and try again.');
    };
    engine.onmessage=({data})=>{
      if(data.id!==id||id!==requestId)return;
      if(data.error){finish(data.error);return;}
      finish(data.sourceReading?'The tutor returned a reading step from your notes.':data.usedNotes?'Step generated using a relevant excerpt from your notes.':'Step generated by the local tutor. Check technical details against your course.');
      pushStep(data.step);
    };
    requestTimer=setTimeout(()=>{
      if(id!==requestId)return;
      engine.terminate();worker=null;
      finish('The model took too long. Try again with a shorter question.');
    },240000);
    const history=steps.slice(0,index+1).slice(-3).map(step=>step.title+': '+step.items
      .map(item=>item.text||item.diagram).join(' · ').slice(0,220)+(step.check?' Practice question: '+step.check:''));
    engine.postMessage({id,kind,question:prompt,goal:target,notes:notes.value,history});
    return true;
  }catch{finish('The tutor is unavailable in this browser.' );return false;}
}

byId('start').onclick=()=>{
  voice?.resume();
  request('Begin','Teach the first step for this lesson goal. Start with the givens or a simple example.',true);
};
byId('demo').onclick=()=>{
  stopReading();stopRequest();
  guided={topic:'Ohm’s law',match:/ohm|current|voltage|resistance|^why\b/i,steps:demonstration.steps,
    practice:{question:'A 12 V source is connected across a 4 Ω resistor. What is the current in amperes?',
      hint:'Divide voltage by resistance.',answer:3,unit:'A',equation:'I = 12 V / 4 Ω = 3 A'}};
  guidedIndex=0;checking=false;
  voice?.resume();
  goal.value=demonstration.goal;notes.value=demonstration.notes;
  example=true;steps=[...demonstration.steps];index=0;
  progress.textContent='Worked example. Try the quick check or move to the next step.';
  present();
};
byId('sound').onclick=()=>{
  sound=!sound;
  if(!sound&&speaking){
    stopReading();revealed=current()?.items.length||0;
  }else if(sound){voice?.resume();}
  render();
};
byId('play').onclick=()=>{
  if(speaking){stopReading();render();return;}
  voice?.resume();present();
};
byId('back').onclick=()=>{
  if(index<=0)return;
  stopReading();stopRequest();index--;
  revealed=current().items.length;progress.textContent='Earlier step.';render();
};
byId('next').onclick=()=>{
  if(example&&index+1<steps.length){index++;guidedIndex=index;voice?.resume();present();return;}
  if(index+1<steps.length){index++;present();return;}
  voice?.resume();
  request('Continue','Teach the next small step. Build on the board and avoid repeating the previous step.');
};
byId('ask').onsubmit=event=>{
  event.preventDefault();
  const text=question.value.trim();
  if(!text)return;
  voice?.resume();
  if(request('Question or practice answer',text))question.value='';
};
question.onkeydown=event=>{
  if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){
    event.preventDefault();if(!waiting)byId('ask').requestSubmit();
  }
};
byId('hint').onclick=()=>{
  const hint=current()?.hint;
  if(hint){
    stopReading();revealed=current().items.length;
    progress.textContent='Hint · '+hint;render();
  }else request('Hint','Give one clue for this step without revealing the answer.');
};
byId('quiz').onclick=()=>request('Quiz','Ask one practice question on this lesson. Do not reveal its answer.');
byId('stop').onclick=()=>{
  stopReading();stopRequest();progress.textContent='Paused. You can ask your next question.';render();
};
byId('file').onchange=async event=>{
  const file=event.target.files?.[0];
  if(!file)return;
  const id=++fileId;
  const output=byId('file-status');
  output.textContent='Reading '+file.name+'…';
  try{
    const result=await readMaterial(file,message=>{if(id===fileId)output.textContent=message;});
    if(id!==fileId)return;
    if(!result.text)throw Error('This file has no readable text.');
    notes.value=result.text;
    output.textContent=file.name+' · '+result.detail;
    byId('source-notes').open=true;
  }catch(error){if(id===fileId)output.textContent=error.message||'Could not read that file.';}
  finally{if(id===fileId)event.target.value='';}
};
render();
