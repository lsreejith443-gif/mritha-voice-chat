import {introduction,identityAnswer,illegalRequestAnswer} from './persona.js?v=fast1';
import {resolveSpeech,wordQuestion,quickFact} from './speech-input.js?v=fast2';

const byId = id => document.getElementById(id);
const status = byId('status'), log = byId('log'), mic = byId('mic'), scroll = byId('scroll');
const mute = byId('mute'), stop = byId('stop'), threads = byId('threads');
const ageKey='mritha:voice:age-confirmed';
let ageConfirmed=false;
const synthesis = window.speechSynthesis;
const AudioContextClass = window.AudioContext || window.webkitAudioContext;
let audioContext, voiceWorker, speechSequence = 0;
function prepareVoice(){
  if(voiceWorker)return;
  const worker=new Worker(new URL('./voice.js?v=continuous1',import.meta.url),{type:'module'});
  voiceWorker=worker;
  worker.addEventListener('error',()=>{
    if(voiceWorker===worker){worker.terminate();voiceWorker=null;}
  });
  worker.postMessage({prepare:true});
}
function unlockAudio(){
  try{
    if(AudioContextClass){audioContext ??= new AudioContextClass();audioContext.resume().catch(()=>{});}
  }catch{}
  synthesis?.resume();
}
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const recognition = Recognition ? new Recognition() : null;
const storagePrefix = 'mritha:webchat:chat:';
const activeChatKey = 'mritha:webchat:active';
let history = [], threadId = '', active = false, muted = false, listening = false;
let discard = false, pending = null, engine, restartTimer;

function drawPortrait(phase = 0) {
  const ctx = byId('portrait').getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = '#232c25'; ctx.fillRect(0,0,700,580);
  ctx.fillStyle = '#435044';
  for(let x=12;x<700;x+=24) for(let y=12;y<580;y+=24) ctx.fillRect(x,y,1.5,1.5);
  ctx.save(); ctx.translate(350,273); ctx.rotate(-0.19);
  for(let row=0;row<112;row+=2){
    const v=(row-55.5)/56, radius=Math.sqrt(1-v*v);
    ctx.beginPath();
    for(let col=0;col<=200;col+=2){
      const angle=col*Math.PI/200;
      const x=225*radius*Math.cos(angle);
      const y=169*v+radius*(45*Math.sin(2.5*angle+3*v+phase)+28*Math.cos(4*angle-4*v-phase));
      if(col===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
    }
    ctx.strokeStyle='hsl('+(255+24*row/111)+' 78% '+(68+16*Math.sin(row/111*Math.PI))+'%)';
    ctx.lineWidth=1.75; ctx.stroke();
  }
  ctx.restore();
}
drawPortrait();

let frame, speaking, preferredVoice, localVoice;
let speechIssue = '';
function chooseVoice(){
  const voices = synthesis?.getVoices() || [];
  const english = voices.filter(voice => /^en(?:[-_]|$)/i.test(voice.lang));
  const female = english.filter(voice => /\b(female|aria|jenny|sonia|michelle|emma|zira|samantha|karen|moira|tessa|veena|susan|serena)\b/i.test(voice.name));
  const natural=voice=>/natural|neural|premium|enhanced/i.test(voice.name);
  const local=female.filter(voice=>voice.localService===true);
  localVoice=local.find(natural)||local[0];
  preferredVoice=female.find(natural)||female[0];
}
chooseVoice();
synthesis?.addEventListener('voiceschanged', chooseVoice);
function restWave(){
  if(frame !== undefined){cancelAnimationFrame(frame);frame=undefined;drawPortrait();}
}
function cancelSpeech(){
  const previous=speaking;
  speaking=null; speechIssue='';
  previous?.cancel?.();
  synthesis?.cancel(); restWave();
}
function speakReply(text){
  if(speaking || !text.trim())return;
  const voice={};
  speaking=voice;refresh();
  let lastFrame=0;
  function animate(time){
    if(speaking!==voice) return;
    if(time-lastFrame>=40){drawPortrait(time/650);lastFrame=time;}
    frame=requestAnimationFrame(animate);
  }
  voice.onstart=voice.onresume=()=>{
    if(speaking!==voice)return;
    voice.started=true;
    refresh();
    if(speaking===voice && !matchMedia('(prefers-reduced-motion: reduce)').matches){
      cancelAnimationFrame(frame); frame=requestAnimationFrame(animate);
    }
  };
  voice.onpause=()=>{if(speaking===voice)restWave();};
  voice.onend=()=>{
    if(speaking!==voice)return;
    speaking=null;restWave();refresh();
  };
  voice.onerror=()=>{
    if(speaking!==voice)return;
    cancelSpeech();speechIssue='Voice playback is unavailable on this device.';
    active=false;releaseRuntime();refresh(speechIssue);
  };
  let browserTried=false;
  function browserSpeech(selected,onError){
    if(speaking!==voice)return;
    browserTried=true;
    try{
      const utterance=new SpeechSynthesisUtterance(text);
      utterance.voice=selected;
      utterance.lang=selected.lang;
      function clearStart(){clearTimeout(startTimer);}
      const startTimer=setTimeout(()=>{
        utterance.onstart=utterance.onend=utterance.onerror=null;
        synthesis.cancel();
        if(speaking===voice)onError();
      },6000);
      voice.cancel=clearStart;
      utterance.onstart=()=>{clearStart();voice.onstart();};
      utterance.onresume=voice.onresume;
      utterance.onpause=voice.onpause;
      utterance.onend=()=>{clearStart();voice.onend();};
      utterance.onerror=()=>{clearStart();if(speaking===voice)onError();};
      synthesis.speak(utterance);
    }catch{voice.cancel?.();onError();}
  }
  function fallback(){
    if(!browserTried && preferredVoice && synthesis)browserSpeech(preferredVoice,voice.onerror);
    else voice.onerror();
  }
  function synthesize(){
    if(speaking!==voice)return;
    try{if(audioContext)prepareVoice();}catch{fallback();return;}
    if(!audioContext || !voiceWorker){fallback();return;}
    const id=++speechSequence,worker=voiceWorker;
    const timer=setTimeout(failed,150000);
    function cleanup(){
      clearTimeout(timer);
      worker.removeEventListener('message',received);
      worker.removeEventListener('error',failed);
    }
    function failed(){cleanup();fallback();}
    function received({data}){
      if(data.id!==id)return;
      cleanup();
      if(speaking!==voice)return;
      if(data.error || audioContext.state!=='running'){fallback();return;}
      try{
        const buffer=audioContext.createBuffer(1,data.audio.length,data.sampleRate);
        buffer.copyToChannel(data.audio,0);
        const source=audioContext.createBufferSource();
        source.buffer=buffer;
        source.connect(audioContext.destination);
        source.onended=voice.onend;
        voice.cancel=()=>source.stop();
        source.start();
        voice.onstart();
      }catch{fallback();}
    }
    voice.cancel=()=>{
      cleanup();
      worker.terminate();
      if(voiceWorker===worker)voiceWorker=null;
    };
    worker.addEventListener('message',received);
    worker.addEventListener('error',failed);
    worker.postMessage({id,text});
  }
  if(localVoice&&synthesis)browserSpeech(localVoice,synthesize);
  else synthesize();
}
function refresh(message){
  mic.textContent=active?'End voice chat':'Start voice chat';
  mic.setAttribute('aria-pressed', String(active));
  mute.textContent=muted?'Unmute mic':'Mute mic';
  mute.setAttribute('aria-pressed', String(muted));
  mute.disabled=!active;
  stop.disabled=!pending && !speaking;
  status.textContent=message || (speaking?(speaking.started?'Mritha is speaking…':'Preparing Mritha’s voice…'):pending?'Mritha is thinking…':
    active?(muted?'Microphone muted':listening?'Listening…':'Getting ready to listen…'):
    recognition?'Start voice chat and speak when Mritha is listening.':'Voice recognition is unavailable in this browser.');
  clearTimeout(restartTimer);
  if(active && !muted && !listening && !pending && !speaking){
    restartTimer=setTimeout(listen,220);
  }
}

function listen(){
  if(!recognition || listening || !active || muted || pending || speaking)return;
  discard=false;
  try{recognition.start();listening=true;refresh();}
  catch{active=false;releaseRuntime();refresh('Could not start the microphone. Try again.');}
}
function pauseMic(){
  if(listening){discard=true;recognition.abort();}
}
function getWorker(){
  engine ??= new Worker(new URL('./engine.js?v=fast1',import.meta.url),{type:'module'});
  return engine;
}
function cancelReply(){
  if(pending){
    clearTimeout(pending.timeout);
    engine?.terminate();engine=null;
    pending.user.parentNode.remove();pending.reply.parentNode.remove();
    pending=null;
  }
  cancelSpeech();
}
function releaseRuntime(){
  engine?.terminate();
  engine=null;
  voiceWorker?.terminate();
  voiceWorker=null;
  const context=audioContext;
  audioContext=null;
  context?.close().catch(()=>{});
}
function addMessage(role,text,original){
  const box=document.createElement('div'),label=document.createElement('b'),body=document.createElement('span');
  box.className='message '+role;
  label.textContent=role==='user'?'You':'Mritha';
  if(original && original!==text){
    label.textContent='You · interpreted';
    label.title='Originally heard: '+original;
  }
  body.textContent=text;
  box.append(label,body); log.append(box);
  scroll.scrollTop=scroll.scrollHeight;
  return body;
}
function directAnswer(text){
  const question=wordQuestion(text);
  const identity=identityAnswer(question);
  if(identity)return identity;
  const boundary=illegalRequestAnswer(question);
  if(boundary)return boundary;
  const fact=quickFact(text);
  if(fact)return fact;
  const userName=[...history,{role:'user',content:text}].filter(message=>message.role==='user').map(message=>
    /(?:^|[.!?]\s+)(?:my name is|call me)\s+([\p{L}][\p{L}'’-]*(?:[ ]+[\p{L}][\p{L}'’-]*){0,3})(?=[.!?,]|$)/iu.exec(message.content)?.[1]
  ).filter(Boolean).at(-1);
  if (/\b(?:what (?:can you do|you can do|are your capabilities)|how (?:can|could) you help(?: me)?|what can you help (?:me )?with)\b/.test(question)){
    return "I’m here to talk. We can chat about your day, explore an idea, or practice a conversation together.";
  }
  if (/\b(?:what(?:'s| is) my name|do you (?:know|remember) my name|what (?:did i ask you to|do you) call me)\b/.test(question)){
    return userName ? "You told me to call you "+userName+"." : "I don't have your name in this conversation yet. What should I call you?";
  }
  if (/^(?:my name is|call me)\b/.test(question) && userName && !text.includes('?')){
    return "Nice to meet you, "+userName+". "+introduction;
  }
  if (/^(?:(?:are you|you are|you're|youre|can you be) (?:really )?(?:(?:a|an|the) )?(?:flying )?(?:bird|parrot|eagle|animal|human|person)(?: (?:right|aren't you))?|(?:can|do) you fly)$/.test(question)){
    return introduction+" I don’t have a physical body or the ability to fly.";
  }
  if (/\b(?:latest news|current time|current weather|weather (?:today|tomorrow|right now)|stock price right now|news today)\b/.test(question)){
    return "I don't have live information in this chat. If you share what you're looking at, I can help you make sense of it.";
  }
  if (/^(?:what did i (?:just|last) say|what was my last message)$/.test(question)){
    const previous=history.findLast(message=>message.role==='user');
    return previous ? "You said: "+previous.content : "This is your first message in this conversation.";
  }
  if (/\b(?:the )?sun (?:goes|moves|turns|orbits|revolves)(?: around)? (?:the )?earth\b/.test(question)){
    return "Earth orbits the Sun. Earth's rotation makes the Sun appear to move across the sky each day.";
  }
  if (/\b(?:earth is flat|flat earth|is (?:the )?earth flat)\b/.test(question)){
    return "Earth is roughly spherical. One clue is that it casts a curved shadow on the Moon during a lunar eclipse.";
  }
  if (/\b(?:how many sides (?:does |has )?(?:a )?triangle|(?:a )?triangle (?:has|have) (?:\d+|two|three|four|five|six) sides|does (?:a )?triangle have (?:\d+|two|three|four|five|six) sides)\b/.test(question)){
    return "A triangle has three sides. A closed shape with four straight sides is called a quadrilateral.";
  }
  const newActivity=/^i (?:just |recently )?started learning ([\p{L}][\p{L} -]{0,35}?)(?=\s+and\b|[,!.?]|$)/iu.exec(text)?.[1].trim();
  if(newActivity){
    return "How has learning "+newActivity+" been going for you so far?";
  }
  if (!history.length && /^(?:tell me more|what about that|what did (?:i|we) say|what does (?:that|it) mean)$/.test(question)){
    return "What are you referring to? Give me a little context and I'll try to help.";
  }
}

function ask({text,original,clarify}){
  const turn={user:addMessage('user',text,original),reply:addMessage('assistant','…')};
  pending=turn;
  refresh();
  const messages=[...history,{role:'user',content:text}];
  const grounded=clarify?'I didn’t catch that clearly. Could you repeat the question?':directAnswer(text);
  if(grounded){
    turn.reply.textContent=grounded;
    if(active)speakReply(grounded);
    pending=null;
    if(!clarify){
      history.push({role:'user',content:text},{role:'assistant',content:grounded});
      saveThread();
    }
    refresh(speechIssue);
    return;
  }
  function fail(){
    if(pending!==turn)return;
    cancelReply();
    active=false;
    releaseRuntime();
    refresh('Could not get a reply. Try again.');
  }
  try{
    const worker=getWorker();
    turn.timeout=setTimeout(fail,420000);
    worker.onerror=fail;
    worker.onmessage=({data})=>{
      if(pending!==turn)return;
      if(data.error){fail();return;}
      if(data.answer){
        clearTimeout(turn.timeout);
        turn.reply.textContent=data.answer;
        scroll.scrollTop=scroll.scrollHeight;
        if(active)speakReply(data.answer);
        pending=null;
        history.push({role:'user',content:text},{role:'assistant',content:data.answer});
        saveThread();
        refresh(speechIssue);
      }
    };
    worker.postMessage(messages);
  }catch{fail();}
}
if(recognition){
  recognition.lang=navigator.language || 'en-US';
  recognition.maxAlternatives=3;
  recognition.onresult=event=>{
    if(!active||muted||discard||pending||speaking)return;
    const result=event.results[event.resultIndex];
    if(!result||result.isFinal===false)return;
    const input=resolveSpeech(Array.from(result),directAnswer);
    if(!input)return;
    pauseMic();
    ask(input);
  };
  recognition.onend=()=>{listening=false;refresh();};
  recognition.onerror=event=>{
    if(['aborted','no-speech'].includes(event.error))return;
    active=false;
    cancelReply();
    releaseRuntime();
    const message=event.error==='not-allowed'?'Allow microphone access to start voice chat.':'Microphone recognition is unavailable right now.';
    recognition.onend=()=>{listening=false;refresh(message);};
    refresh(message);
  };
}
mic.disabled=!recognition;
mic.onclick=()=>{
  if(!ageConfirmed||!recognition)return;
  active=!active;
  muted=false;
  if(!active){pauseMic();cancelReply();releaseRuntime();refresh();return;}
  unlockAudio();
  chooseVoice();
  recognition.onend=()=>{listening=false;refresh();};
  if(history.length){refresh();listen();return;}
  if(!log.childElementCount)addMessage('assistant',introduction);
  speakReply(introduction);
};
mute.onclick=()=>{
  muted=!muted;
  if(muted)pauseMic();
  refresh();
};
stop.onclick=()=>{cancelReply();refresh();};

function savedThreads(){
  try{
    return Object.keys(localStorage).filter(key=>key.startsWith(storagePrefix)).flatMap(key=>{
      try{
        const chat=JSON.parse(localStorage.getItem(key));
        if(chat.messages?.length && chat.messages.every(m=>['user','assistant'].includes(m.role) && typeof m.content==='string')){
          return [{...chat,id:key.slice(storagePrefix.length)}];
        }
      }catch{}
      return [];
    }).sort((a,b)=>b.updated-a.updated);
  }catch{return [];}
}
function refreshThreads(){
  threads.replaceChildren(new Option('New conversation',''));
  for(const chat of savedThreads())threads.add(new Option(chat.messages[0].content.slice(0,48),chat.id));
  threads.value=threadId;
}
function saveThread(){
  try{
    threadId ||= crypto.randomUUID();
    localStorage.setItem(storagePrefix+threadId,JSON.stringify({updated:Date.now(),messages:history}));
    localStorage.setItem(activeChatKey,threadId);
    refreshThreads();
  }catch{}
}
function openThread(chat){
  pauseMic();cancelReply();
  active=false;muted=false;
  releaseRuntime();
  threadId=chat?.id || '';history=chat?.messages || [];
  log.replaceChildren();
  for(const item of history)addMessage(item.role,item.content);
  try{localStorage.setItem(activeChatKey,threadId);}catch{}
  refreshThreads();refresh();
}
threads.onchange=()=>openThread(savedThreads().find(chat=>chat.id===threads.value));
byId('fresh').onclick=()=>openThread();
function enterVoiceChat(){
  ageConfirmed=true;
  byId('age-gate').hidden=true;
  byId('app').hidden=false;
  byId('fresh').hidden=false;
  try{openThread(savedThreads().find(chat=>chat.id===localStorage.getItem(activeChatKey)));}
  catch{openThread();}
}
byId('confirm-age').onclick=()=>{
  try{localStorage.setItem(ageKey,'yes');}catch{}
  enterVoiceChat();
  mic.focus();
};
try{if(localStorage.getItem(ageKey)==='yes')enterVoiceChat();}catch{}



