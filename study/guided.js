import {identify,lessons} from '../whiteboard/lessons.js?v=2';
import {relevantNotes} from './session.js?v=3';

const note=text=>({kind:'note',text});
const equation=text=>({kind:'equation',text});
const diagram=kind=>({kind:'diagram',diagram:kind,labels:[]});
const format=value=>String(Number(value.toPrecision(5)));

function capacitor(){
  return {
    topic:'Capacitor basics',match:/capacitor|capacitance|charging|time constant|^why\b/i,
    steps:[
      {title:'What a capacitor stores',narration:'A capacitor has two conducting plates separated by an insulating layer. A power source moves charge so one plate becomes positive and the other negative.',
        items:[note('Two conductors separated by an insulator.'),equation('Q = CV'),note('Q is charge, C is capacitance and V is voltage.')],
        check:'At the same voltage, which stores more charge: 10 microfarads or 20 microfarads?',hint:'Multiply capacitance by the same voltage.'},
      {title:'Why the voltage rises gradually',narration:'Add a resistor in series with the capacitor. Initially the capacitor voltage is zero, so the full supply voltage is across the resistor. As the capacitor charges, the resistor gets less voltage and the current falls.',
        items:[diagram('capacitor'),equation('I = (Vₛ − V꜀) / R'),note('As V꜀ approaches Vₛ, the current approaches zero.')],
        check:'Is the charging current largest at the beginning or at the end?',hint:'Compare the resistor voltage before and after the capacitor has charged.'},
      {title:'Use the time constant',narration:'Take a one kiloohm resistor and a one hundred microfarad capacitor. The time constant is one tenth of a second. At that time the capacitor has reached about sixty-three percent of the supply voltage.',
        items:[equation('τ = RC = 1,000 Ω × 0.0001 F = 0.1 s'),equation('V꜀(τ) ≈ 0.632 Vₛ'),diagram('curve')],
        check:'If the capacitance doubles with the same resistance, what happens to the time constant?',hint:'Look at how C appears in τ = RC.'}
    ],
    practice:{question:'A 2 kΩ resistor charges a 100 µF capacitor. Find the time constant in seconds.',hint:'Convert kΩ to Ω and µF to F, then multiply R and C.',answer:0.2,unit:'s',equation:'τ = (2,000 Ω)(0.0001 F) = 0.2 s'}
  };
}

const configs={
  beam:{kind:'beam',match:/beam|moment|reaction|support|load/i,practice:{question:'An 8 kN point load is at the center of a simply supported beam. What is the left reaction in kN?',hint:'Both supports carry equal loads for a centered force.',answer:4,unit:'kN',equation:'Rₐ = P/2 = 8/2 = 4 kN'}},
  divider:{kind:'circuit',match:/divider|resistor|voltage|ohm/i,practice:{question:'An unloaded divider has a 12 V input and two equal resistors. What is the output voltage?',hint:'The bottom resistor is half the total resistance.',answer:6,unit:'V',equation:'Vₒᵤₜ = 12 × ½ = 6 V'}},
  rc:{kind:'capacitor',match:/capacitor|charg|time constant|\brc\b/i,practice:capacitor().practice},
  gear:{kind:'gear',match:/gear|teeth|torque|speed|ratio/i,practice:{question:'A 20-tooth driver spins at 900 rpm and turns a 60-tooth gear. What is the output speed?',hint:'Divide the input speed by the driven-to-driver tooth ratio.',answer:300,unit:'rpm',equation:'n₂ = 900 × 20/60 = 300 rpm'}},
  stress:{kind:null,match:/stress|strain|bar|tension|modulus/i,practice:{question:'An axial bar carries 1,000 N over 100 mm². What is the stress in MPa?',hint:'Use force divided by area. One N/mm² is one MPa.',answer:10,unit:'MPa',equation:'σ = 1,000/100 = 10 MPa'}}
};

export function guidedLesson(goal,notes=''){
  const source=notes.trim();
  if(!source&&/\bcapacitor\b/i.test(goal)&&!/\brc\b|\d\s*(?:µf|uf|nf|kω)|discharg/i.test(goal))return capacitor();
  const topicFromGoal=identify(goal);
  const recognized=source?identify(goal+'\n'+relevantNotes(source,goal,goal)):topicFromGoal;
  if(!recognized?.topic)return null;
  const lesson=lessons[recognized.topic], config=configs[recognized.topic];
  if(source&&(topicFromGoal?.unsupported||topicFromGoal?.topic&&topicFromGoal.topic!==recognized.topic
      ||lesson.fields.some(field=>!(field.key in recognized.parameters))))return null;
  const input=Object.fromEntries(lesson.fields.map(field=>[field.key,recognized.parameters[field.key]??field.value]));
  if(lesson.fields.some(field=>!Number.isFinite(input[field.key])||input[field.key]<field.min||input[field.key]>field.max)||lesson.valid?.(input))return null;
  const {steps}=lesson.solve(input);
  const setup=lesson.fields.map(field=>field.label+' = '+format(input[field.key])+' '+field.unit).join(' · ');
  return {topic:lesson.title,fromNotes:Boolean(source),match:config.match,practice:config.practice,steps:steps.map((item,i)=>({
    title:item.title,narration:item.note,
    items:[...(i===0?[note((source?'Values read from your notes · ':'')+setup),note(lesson.assumption),...(config.kind?[diagram(config.kind)]:[])]:[]),equation(item.math)],
    check:i===0?'Which quantities are given, and which one are you trying to find?':'',hint:i===0?'Start with the labeled inputs. Then identify the unknown in the worked equation.':''
  }))};
}

export function practiceStep(practice){
  return {title:'Try it yourself',narration:practice.question,items:[note(practice.question)],check:practice.question,hint:practice.hint};
}

export function assessPractice(practice,response){
  let match=/^\s*([+-]?(?:\d[\d,]*(?:\.\d+)?|\.\d+))(?:\s*([\p{L}]+))?\s*[.!]?\s*$/iu.exec(response);
  if(!match)return null;
  const given=Number(match[1].replaceAll(',',''));
  const unit=match[2]?.toLowerCase();
  if(unit&&unit!==practice.unit.toLowerCase()&&!(practice.unit==='s'&&['ms','sec','secs','second','seconds'].includes(unit)))return null;
  const value=unit==='ms'&&practice.unit==='s'?given/1000:given;
  const correct=Math.abs(value-practice.answer)<Math.max(1e-6,Math.abs(practice.answer)*0.005);
  return correct
    ? {title:'That is correct',narration:'That is correct. Here is the calculation.',items:[equation(practice.equation)],check:'',hint:''}
    : {title:'Try one more step',narration:practice.hint,items:[note(practice.hint)],check:practice.question,hint:practice.hint};
}
