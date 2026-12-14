const corrections = new Map([
  ['whats','what’s'], ['waht','what'], ['whta','what'], ['whst','what'], ['yuo','you'], ['youu','you'],
  ['teh','the'], ['thier','their'], ['hte','the'], ['becuase','because'], ['becasue','because'],
  ['exaplin','explain'], ['exlpain','explain'], ['defne','define'], ['capcitor','capacitor'],
  ['capaciter','capacitor'], ['capacitator','capacitor'], ['resister','resistor'], ['resitance','resistance'],
  ['chlorophyl','chlorophyll'], ['chlorophl','chlorophyll'], ['photosythesis','photosynthesis'],
  ['photosintesis','photosynthesis'], ['triange','triangle'], ['trianlge','triangle'],
  ['voltge','voltage'], ['curent','current'], ['gravty','gravity'], ['captial','capital']
]);

export function cleanTranscript(raw){
  const text=String(raw??'').normalize('NFKC').replace(/\s+/g,' ').trim();
  if(!text || /^(?:my name is|call me|spell|how do you spell|the word is)\b/i.test(text))return text;
  return text.replace(/\b[A-Za-z]+\b/g,word=>corrections.get(word.toLowerCase())??word)
    .replace(/\b(voltage)\s+(?:dividor|devider)\b/gi,'$1 divider')
    .replace(/\b(ohms?|homes)\s+(?:law|low)\b/gi,'Ohm’s law')
    .replace(/\bwho\s+(?:maid|maed|mayde)\s+you\b/gi,'who made you')
    .replace(/^(what|who|how|why|where|can)\s+\1\b/i,'$1');
}

function characters(text){
  return text.toLowerCase().replace(/[^\p{L}\p{N} ]/gu,'').replace(/\s+/g,' ').trim();
}
function nearMatch(first,second){
  if(first.length>110||second.length>110||Math.abs(first.length-second.length)>2)return false;
  if((first.match(/\d+/g)||[]).join(',')!==(second.match(/\d+/g)||[]).join(','))return false;
  let costs=Array.from({length:second.length+1},(_,i)=>i);
  for(let i=1;i<=first.length;i++){
    const row=[i];
    for(let j=1;j<=second.length;j++){
      row[j]=Math.min(costs[j]+1,row[j-1]+1,costs[j-1]+Number(first[i-1]!==second[j-1]));
    }
    costs=row;
  }
  return costs.at(-1)<=2;
}

export function resolveSpeech(alternatives,quickAnswer){
  const original=String(alternatives[0]?.transcript??'').trim();
  let text=cleanTranscript(original);
  if(!text)return null;
  const firstAnswer=quickAnswer(text);
  const best=alternatives[0]?.confidence;
  if(!firstAnswer){
    const nearby=alternatives.slice(1).map(item=>cleanTranscript(item?.transcript))
      .find(candidate=>candidate&&nearMatch(characters(text),characters(candidate))&&quickAnswer(candidate));
    if(nearby)text=nearby;
  }else if(best>0 && best<0.65){
    const disagreement=alternatives.slice(1).some(item=>{
      if(!(item.confidence>0)||best-item.confidence>0.1)return false;
      const answer=quickAnswer(cleanTranscript(item.transcript));
      return answer&&answer!==firstAnswer;
    });
    if(disagreement)return {text,original,clarify:true};
  }
  const unclear=/^(?:(?:uh+|um+|hmm+|what|can you|please|sorry|i mean)\s*)+[?!.,]*$/i.test(text);
  return {text,original,clarify:unclear||(best>0&&best<0.3&&!quickAnswer(text))};
}

export function wordQuestion(text){
  return text.toLowerCase().replace(/[’]/g,"'").replace(/[^a-z0-9' ]/g,' ').replace(/\s+/g,' ').trim();
}

const numbers=new Map(Object.entries({
  zero:0,oh:0,one:1,won:1,two:2,to:2,too:2,three:3,four:4,for:4,five:5,six:6,seven:7,eight:8,ate:8,nine:9,
  ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,
  twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90
}));
function numberFromSpeech(value){
  if(/^[+-]?\d+(?:\.\d+)?$/.test(value)){
    const n=Number(value);
    return Number.isFinite(n)&&Math.abs(n)<=1e12?n:null;
  }
  const words=value.split(/\s+|-/).filter(Boolean);
  const sign=['minus','negative'].includes(words[0])?(words.shift(),-1):1;
  if(words.length===1 && numbers.has(words[0]))return sign*numbers.get(words[0]);
  if(words.length===2 && (numbers.get(words[0])??0)>=20 && (numbers.get(words[1])??99)<10){
    return sign*(numbers.get(words[0])+numbers.get(words[1]));
  }
  return null;
}
function arithmetic(text){
  const question=text.toLowerCase().replace(/\s+/g,' ').trim().replace(/[?!]$|\.(?=\s*$)/g,'').trim()
    .replace(/^(?:please )?(?:(?:what is|what’s|what's|calculate|work out|tell me)\s+)/,'')
    .replace(/(?:\s*[?.!]\s*|\s+)(?:please|give a short answer)$/,'');
  const match=/^(.+?)\s*(plus|minus|times|multiplied by|divided by|percent of|[%]\s*of|[+*/×÷]|\s-\s|(?<=\d)-(?=\d))\s*(.+)$/.exec(question);
  if(!match)return;
  const left=numberFromSpeech(match[1].trim()), right=numberFromSpeech(match[3].trim());
  if(left===null||right===null)return;
  const op=match[2].trim();
  let answer;
  if(op==='plus'||op==='+')answer=left+right;
  else if(op==='minus'||op==='-')answer=left-right;
  else if(['times','multiplied by','*','×'].includes(op))answer=left*right;
  else if(op.includes('of'))answer=left*right/100;
  else {
    if(right===0)return 'Division by zero is undefined.';
    answer=left/right;
  }
  const rounded=Number(answer.toPrecision(12));
  const digits=rounded!==0 && Math.abs(rounded)<1e-10
    ? String(rounded) : rounded.toLocaleString('en-US',{maximumFractionDigits:12});
  return 'The answer is '+digits+'.';
}

const facts=[
  // OpenStax University Physics 2, §1.4, Heat Transfer, Specific Heat, and Calorimetry.
  [/^(?:(?:explain|what is|what's|tell me) (?:the )?difference between (?:heat and temperature|temperature and heat)|how (?:is|are) (?:heat and temperature different|heat different from temperature))\b/, 'Temperature tells you how hot or cold something is. Heat is energy transferred from one thing to another because their temperatures differ.'],
  [/^(?:why (?:do|are) (?:the )?leaves (?:look )?green|what makes (?:the )?leaves green)\b/, 'Leaves look green because chlorophyll absorbs red and blue light more strongly and reflects or transmits more green light.'],
  [/^(?:what is|what's|define|explain) (?:a )?(?:capacitor|capacitance)(?: in (?:simple terms|a circuit)| briefly| please)?$/, 'A capacitor stores separated electric charge on two conductors. For a given voltage, a higher capacitance means it stores more charge.'],
  [/^(?:what (?:is|does)|what's|explain|define) ohm'?s law(?: say| mean| please)?$/, 'Ohm’s law says voltage equals current times resistance: V equals I times R. For example, 12 volts across 6 ohms gives 2 amperes.'],
  [/^(?:what is|what's|define|explain) (?:a )?voltage divider(?: in simple terms| please)?$/, 'A voltage divider uses series resistors to take a fraction of the input voltage. With two equal resistors and no load, the midpoint is half the input voltage.'],
  [/^(?:what is|what's|what do you mean by|explain) photosynthesis(?: in simple terms| please)?$/, 'Photosynthesis uses light energy to turn water and carbon dioxide into sugars. Plants release oxygen during that process.'],
  [/^(?:what is|what's) (?:the )?capital(?: city)? of france(?: please)?$/, 'Paris is the capital of France.'],
  [/^(?:what is|what's) (?:the )?capital(?: city)? of india(?: please)?$/, 'New Delhi is the capital of India.'],
  [/^(?:what is|what's) (?:the )?capital(?: city)? of japan(?: please)?$/, 'Tokyo is the capital of Japan.'],
  [/^(?:hi|hello|hey)(?: mritha| mitra| mira)?$/, 'Hi! What’s on your mind?']
];

export function quickFact(text){
  const result=arithmetic(text);
  if(result)return result;
  const question=wordQuestion(text);
  return facts.find(([pattern])=>pattern.test(question))?.[1];
}
