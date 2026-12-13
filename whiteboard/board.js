import {lessons,identify,explainBoard} from './lessons.js?v=2';
import {drawBoard,boardSize} from './sketch.js';

const get=id=>document.getElementById(id);
const canvas=get('sketch'), status=get('status'), paramsForm=get('parameters');
const topics=get('topics'), tutorPanel=get('tutor-panel'), tutorQuestion=get('followup');
const tutorAnswer=get('tutor-answer'), tutorSend=get('tutor-send'), tutorStop=get('tutor-stop');
let topic, values, solution, strokes=[], penOn=false, pointer=null;
let tutor, request=0;

function make(tag,text,cls){
  const element=document.createElement(tag);
  element.textContent=text;
  if(cls)element.className=cls;
  return element;
}
function renderSketch(){
  drawBoard(canvas,topic,solution?.diagram,strokes);
  get('undo').disabled=get('clear').disabled=!strokes.length;
}
function applyValues(proposed,{resetInk=false}={}){
  const lesson=lessons[topic];
  for(const item of lesson.fields){
    const value=proposed[item.key];
    if(!Number.isFinite(value)||value<item.min||value>item.max){
      status.textContent=item.label+' must be between '+item.min+' and '+item.max+' '+item.unit+'.';
      return false;
    }
  }
  const invalid=lesson.valid?.(proposed);
  if(invalid){status.textContent=invalid;return false;}
  values=proposed;
  if(resetInk)strokes=[];
  status.textContent='';
  solution=lesson.solve(values);
  get('lesson-title').textContent=lesson.title;
  get('subject').textContent=lesson.subject;
  get('result').textContent=solution.result;
  get('assumption').textContent=lesson.assumption;
  const source=get('source');
  source.textContent=lesson.source[0]+' ↗';
  source.href=lesson.source[1];
  const notes=solution.steps.map(item=>{
    const row=make('li','');
    row.append(make('h3',item.title),make('code',item.math,'math'),make('p',item.note));
    return row;
  });
  get('steps').replaceChildren(...notes);
  canvas.setAttribute('aria-label',lesson.title+' sketch. '+solution.result);
  renderSketch();
  return true;
}
function selectLesson(key,overrides={}){
  const previous=topic;
  const lesson=lessons[key];
  const next=Object.fromEntries(lesson.fields.map(item=>[item.key,overrides[item.key]??item.value]));
  topic=key;
  if(!applyValues(next,{resetInk:true})){topic=previous;return false;}
  for(const button of topics.children)button.setAttribute('aria-pressed',String(button.dataset.topic===key));
  const inputs=lesson.fields.map(item=>{
    const label=make('label',item.label+' ('+item.unit+')');
    const input=document.createElement('input');
    input.type='number';
    input.name=item.key;
    input.min=String(item.min);
    input.max=String(item.max);
    input.step='any';
    input.required=true;
    input.value=String(values[item.key]);
    label.append(input);
    return label;
  });
  const apply=make('button','Update values');
  apply.type='submit';
  paramsForm.replaceChildren(...inputs,apply);
  return true;
}
for(const [key,lesson] of Object.entries(lessons)){
  const button=make('button',lesson.title);
  button.type='button';
  button.dataset.topic=key;
  button.setAttribute('aria-pressed','false');
  button.append(make('small',lesson.subject));
  button.onclick=()=>{
    selectLesson(key);
    get('question').value='';
  };
  topics.append(button);
}
get('question-form').onsubmit=event=>{
  event.preventDefault();
  const question=get('question').value.trim();
  if(!question){status.textContent='Enter a question or choose an example.';return;}
  const match=identify(question);
  if(!match||match.unsupported){
    status.textContent=match?.unsupported||'There is no worked sketch for this question yet. You can ask the tutor for a text explanation.';
    tutorPanel.open=true;
    tutorQuestion.value=question;
    return;
  }
  if(selectLesson(match.topic,match.parameters)){
    const defaults=lessons[match.topic].fields.filter(item=>!(item.key in match.parameters)).map(item=>item.label);
    if(defaults.length)status.textContent='Example values used for '+defaults.join(', ')+'. Change them below the sketch.';
  }
};
paramsForm.onsubmit=event=>{
  event.preventDefault();
  const next=Object.fromEntries([...paramsForm.querySelectorAll('input')].map(input=>[input.name,input.valueAsNumber]));
  applyValues(next);
};

function point(event){
  const bounds=canvas.getBoundingClientRect();
  return [(event.clientX-bounds.left)/bounds.width*boardSize.width,(event.clientY-bounds.top)/bounds.height*boardSize.height];
}
get('pen').onclick=()=>{
  penOn=!penOn;
  get('pen').setAttribute('aria-pressed',String(penOn));
  canvas.classList.toggle('drawing',penOn);
};
canvas.onpointerdown=event=>{
  if(!penOn||pointer!==null||event.button!==0)return;
  pointer=event.pointerId;
  canvas.setPointerCapture(pointer);
  strokes.push([point(event)]);
  renderSketch();
};
canvas.onpointermove=event=>{
  if(pointer!==event.pointerId||!strokes.length)return;
  strokes.at(-1).push(point(event));
  renderSketch();
};
canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=event=>{
  if(event.pointerId===pointer)pointer=null;
};
get('undo').onclick=()=>{strokes.pop();renderSketch();};
get('clear').onclick=()=>{strokes=[];renderSketch();};
get('save').onclick=()=>{
  canvas.toBlob(blob=>{
    if(!blob){status.textContent='Could not export the sketch.';return;}
    const url=URL.createObjectURL(blob);
    const link=document.createElement('a');
    link.href=url;
    link.download='mritha-'+topic+'.png';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  },'image/png');
};
get('copy').onclick=async()=>{
  const lesson=lessons[topic];
  const notes=[lesson.title,lesson.assumption,solution.result,...solution.steps.map((item,i)=>
    (i+1)+'. '+item.title+'\n'+item.math+'\n'+item.note),lesson.source[1]].join('\n\n');
  try{await navigator.clipboard.writeText(notes);status.textContent='Worked solution copied.';}
  catch{status.textContent='Clipboard unavailable. You can select and copy the worked solution.';}
};

get('tutor-form').onsubmit=event=>{
  event.preventDefault();
  const question=tutorQuestion.value.trim();
  if(!question||tutorSend.disabled)return;
  const relevant=identify(question);
  const context=relevant?.topic===topic||(!relevant&&/\b(?:the sketch|the board|that result|step \d|this equation|this diagram)\b/i.test(question));
  if(context){
    tutorAnswer.textContent=explainBoard(topic,question,solution);
    return;
  }
  if(relevant?.topic){
    tutorAnswer.textContent='Open the '+lessons[relevant.topic].title.toLowerCase()+' topic for its sketch and worked solution.';
    return;
  }
  if(relevant?.unsupported){
    tutorAnswer.textContent=relevant.unsupported;
    return;
  }
  const id=++request;
  tutorSend.disabled=true;
  tutorStop.hidden=false;
  tutorAnswer.textContent='Preparing a text explanation…';
  const end=message=>{
    if(id!==request)return;
    tutorSend.disabled=false;
    tutorStop.hidden=true;
    tutorAnswer.textContent=message;
  };
  try{
    tutor??=new Worker(new URL('./tutor.js?v=2',import.meta.url),{type:'module'});
    tutor.onmessage=({data})=>{if(data.id===id)end(data.answer||'The tutor could not answer. Try a shorter question.');};
    tutor.onerror=()=>{tutor?.terminate();tutor=null;end('The tutor could not load. Check the connection and try again.');};
    tutor.postMessage({id,question});
  }catch{end('The tutor is unavailable in this browser.');}
};
function stopTutor(){
  request++;
  tutor?.terminate();
  tutor=null;
  tutorSend.disabled=false;
  tutorStop.hidden=true;
}
tutorStop.onclick=()=>{stopTutor();tutorAnswer.textContent='Tutor stopped.';};
tutorPanel.ontoggle=()=>{if(!tutorPanel.open){if(tutorSend.disabled)tutorAnswer.textContent='Tutor stopped.';stopTutor();}};

selectLesson('beam');
