const format = value => Number(value.toPrecision(5)).toString();
const show = (value, unit) => format(value) + ' ' + unit;
const field = (key,label,unit,value,min=0,max=1e9) => ({key,label,unit,value,min,max});
const step = (title,math,note) => ({title,math,note});

export const lessons = {
  beam:{
    title:'Simply supported beam', subject:'Statics',
    assumption:'Ideal pin and roller, one downward point load, and negligible beam weight.',
    source:['University of Waterloo · Beam examples','https://www.civil.uwaterloo.ca/tarek/205/205-notes.pdf#page=14'],
    fields:[field('length','Span','m',6,0.01,1e4),field('load','Point load','kN',18,0.01),field('position','From left support','m',2,0.001,1e4)],
    valid:p=>p.position<p.length?'':'The load position must be inside the span.',
    solve({length:L,load:P,position:a}){
      const right=P*a/L, left=P-right, moment=left*a;
      return {
        result:'Rₐ = '+show(left,'kN')+' · Rᵦ = '+show(right,'kN'),
        diagram:{L,P,a,left,right,moment},
        steps:[
          step('Draw the free-body diagram','A — a — ↓ P — (L − a) — B','Replace the supports with upward reactions. Measure the load position from A.'),
          step('Take moments about A','ΣMₐ = RᵦL − Pa = 0','Positive counterclockwise. The left reaction has zero moment about A.'),
          step('Solve the two reactions','Rᵦ = Pa/L = '+show(right,'kN')+'\nRₐ = P − Rᵦ = '+show(left,'kN'),'Use vertical force balance to find the left reaction.'),
          step('Check the peak moment','Mₘₐₓ = Rₐa = '+show(moment,'kN·m'),'The moment is zero at both supports and reaches its peak under the load.')
        ]
      };
    }
  },
  divider:{
    title:'Voltage divider', subject:'Electronics',
    assumption:'Ideal DC source, two series resistors, and an unloaded output.',
    source:['OpenStax · Resistors in Series and Parallel','https://openstax.org/books/university-physics-volume-2/pages/10-2-resistors-in-series-and-parallel'],
    fields:[field('volts','Input voltage','V',12,-1e4,1e4),field('top','Upper resistor R₁','kΩ',2,0.001),field('bottom','Lower resistor R₂','kΩ',1,0.001)],
    solve({volts,top,bottom}){
      const current=volts/(top+bottom), out=current*bottom;
      return {result:'Vₒᵤₜ = '+show(out,'V'),diagram:{volts,top,bottom,out},steps:[
        step('Sketch the circuit','Vᵢₙ → R₁ → Vₒᵤₜ → R₂ → ground','Measure the output across R₂, relative to ground.'),
        step('Find the series current','I = Vᵢₙ/(R₁ + R₂) = '+show(current,'mA'),'Volts divided by kilo-ohms gives milliamps.'),
        step('Calculate the output','Vₒᵤₜ = IR₂ = '+show(out,'V'),'The same current flows through both resistors in this unloaded circuit.'),
        step('Write the general rule','Vₒᵤₜ = Vᵢₙ × R₂/(R₁ + R₂)','A load connected at the output changes the effective lower resistance.')
      ]};
    }
  },
  rc:{
    title:'RC charging curve', subject:'Electronics',
    assumption:'Ideal DC step, initially uncharged capacitor, and series resistance.',
    source:['OpenStax · RC Circuits','https://openstax.org/books/university-physics-volume-2/pages/10-5-rc-circuits'],
    fields:[field('volts','Supply voltage','V',5,0.001),field('resistance','Resistance','kΩ',10,0.001),field('capacitance','Capacitance','µF',100,0.001)],
    solve({volts,resistance,capacitance}){
      const tau=resistance*capacitance/1000, atTau=volts*(1-Math.exp(-1));
      return {result:'τ = '+show(tau,'s')+' · V꜀(τ) = '+show(atTau,'V'),diagram:{volts,tau,atTau},steps:[
        step('Mark the initial and final values','V꜀(0) = 0 V · V꜀(∞) = '+show(volts,'V'),'Draw the supply voltage as a horizontal asymptote.'),
        step('Calculate the time constant','τ = RC = '+show(tau,'s'),'Convert kΩ to Ω and µF to F before multiplying.'),
        step('Write the charging equation','V꜀(t) = Vₛ(1 − e⁻ᵗ⁄τ)','The slope is largest immediately after the source is connected.'),
        step('Label the curve at one time constant','V꜀(τ) = 0.632 × Vₛ ≈ '+show(atTau,'V'),'At five time constants the capacitor reaches about 99.3% of the supply voltage.')
      ]};
    }
  },
  gear:{
    title:'Spur gear ratio', subject:'Machine design',
    assumption:'One external gear pair with a common module. Ignore friction and losses.',
    source:['MIT OpenCourseWare · Gears and linkages','https://ocw.mit.edu/courses/2-00aj-exploring-sea-space-earth-fundamentals-of-engineering-design-spring-2009/e8c25391a19f4a1ef3c427017307f509_MIT2_00AJs09_lec07.pdf'],
    fields:[field('input','Driver teeth','teeth',20,4,240),field('output','Driven teeth','teeth',60,4,240),field('rpm','Driver speed','rpm',900,0,1e6)],
    valid:p=>[p.input,p.output].every(Number.isInteger)?'':'Use whole numbers for tooth counts.',
    solve({input,output,rpm}){
      const ratio=output/input, speed=rpm/ratio;
      return {result:'Driven speed = '+show(speed,'rpm'),diagram:{input,output,rpm,speed},steps:[
        step('Identify the gears','N₁ = '+input+' teeth · N₂ = '+output+' teeth','Draw the driver and driven gear with pitch circles touching.'),
        step('Calculate the ratio','i = N₂/N₁ = '+format(ratio)+':1','This convention gives a ratio greater than one for speed reduction.'),
        step('Find speed and direction','n₂ = n₁/i = '+show(speed,'rpm'),'External gears rotate in opposite directions.'),
        step('Relate the ideal torques','T₂/T₁ = i = '+format(ratio),'The ideal torque ratio is the inverse of the speed ratio. Real losses reduce output torque.')
      ]};
    }
  },
  stress:{
    title:'Axial stress and strain', subject:'Mechanics of materials',
    assumption:'Uniform straight bar under centric tension, within the linear elastic range.',
    source:['OpenStax · Stress, Strain, and Elastic Modulus','https://openstax.org/books/university-physics-volume-1/pages/12-3-stress-strain-and-elastic-modulus'],
    fields:[field('load','Tensile load','kN',20,0.001),field('area','Cross-sectional area','mm²',200,0.001),field('modulus','Young’s modulus','GPa',200,0.001)],
    solve({load,area,modulus}){
      const stress=1000*load/area, strain=stress/(1000*modulus);
      return {result:'σ = '+show(stress,'MPa')+' · ε = '+show(strain*1000,'mm/m'),diagram:{load,area,stress,strain},steps:[
        step('Sketch the bar under tension','← P     [ bar, area A ]     P →','Show equal outward forces inline with the axis of the bar.'),
        step('Calculate the axial stress','σ = P/A = '+show(stress,'MPa'),'Convert kN to N. One N/mm² is one MPa.'),
        step('Apply Hooke’s law','ε = σ/E = '+format(strain),'Use the same units for σ and E so strain is dimensionless.'),
        step('Interpret the result','ε = '+show(strain*1000,'mm/m'),'This is the extension per metre of original bar length under the stated assumptions.')
      ]};
    }
  }
};

function quantity(text, units){
  const expression=new RegExp('([+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+))\\s*[-–]?\\s*('+units+')(?![\\p{L}\\p{N}²^])','giu');
  return [...text.matchAll(expression)].map(match=>({value:Number(match[1]),unit:match[2].toLowerCase()}));
}
const values = (text,units,scale={}) => quantity(text,units).map(p=>p.value*(scale[p.unit]??1));

export function identify(question){
  const text=question.toLowerCase().replace(/[μ]/g,'µ');
  let topic;
  if(/voltage\s+divid|potential\s+divid|\br1\b.*\br2\b|\br2\b.*\br1\b/.test(text))topic='divider';
  else if(/\brc\b|capacitor.{0,30}charg|charg.{0,30}capacitor|time constant/.test(text))topic='rc';
  else if(/\bgear|\b(?:driver|driven)\b.*tooth/.test(text))topic='gear';
  else if(/\bbeam|support reaction|bending moment|free.body.*support/.test(text))topic='beam';
  else if(/\bstress\b|\bstrain\b|young.?s modulus|bar under.{0,20}tension/.test(text))topic='stress';
  if(!topic)return null;

  const parameters={};
  const volts=values(text,'volts?|v');
  const loads=values(text,'kn|n',{n:0.001});
  const resistors=values(text,'kilo-ohms?|kilohms?|kω|kohms?|ω|ohms?',{'ω':0.001,ohm:0.001,ohms:0.001});
  const lengths=values(text,'metres?|meters?|m');
  const set=(key,value)=>{if(Number.isFinite(value))parameters[key]=value;};
  if(topic==='beam'){
    if(/uniform|distributed|cantilever|fixed.end|\bloads\b/.test(text)||loads.length>1)return {unsupported:'Choose a pin-and-roller beam with one point load, or use the beam example.'};
    const span=/\b(?:span|length)\s*(?:of|=|is)?\s*(\d+(?:\.\d+)?)\s*(?:m|metres?|meters?)\b/.exec(text);
    const position=/(\d+(?:\.\d+)?)\s*(?:m|metres?|meters?)\s+from\s+(?:the\s+)?left\b/.exec(text);
    set('length',span?Number(span[1]):lengths[0]);
    set('load',loads[0]);
    if(position)set('position',Number(position[1]));
    else if(/mid.?span|cent(?:er|re)|middle/.test(text))set('position',(parameters.length??6)/2);
    else if(lengths.length>1)set('position',lengths[1]);
  }else if(topic==='divider'){
    if(/\bload resistor|\bloaded\b|\bloading effect|\bthree resistors\b/.test(text)||resistors.length>2)return {unsupported:'This divider sketch assumes two resistors and an unloaded output.'};
    set('volts',volts[0]);
    for(const [index,key] of [[1,'top'],[2,'bottom']]){
      const match=new RegExp('\\br'+index+'\\s*(?:=|is|:)\\s*([^,;]+)').exec(text);
      set(key,match?values(match[1],'kω|kohms?|ω|ohms?',{'ω':0.001,ohm:0.001,ohms:0.001})[0]:resistors[index-1]);
    }
  }else if(topic==='rc'){
    if(/discharg|\blc\b|\brlc\b/.test(text))return {unsupported:'The RC whiteboard currently covers charging from zero through one resistor.'};
    set('volts',volts[0]);
    set('resistance',resistors[0]);
    set('capacitance',values(text,'µf|uf|nf|mf|f',{nf:0.001,mf:1000,f:1e6})[0]);
  }else if(topic==='gear'){
    if(/planetary|internal gear|worm gear|\bgear train\b/.test(text))return {unsupported:'The gear sketch covers one pair of external spur gears.'};
    const teeth=values(text,'teeth|tooth');
    set('input',teeth[0]);set('output',teeth[1]);set('rpm',values(text,'rpm')[0]);
  }else{
    if(/compress|\bshear\b|torsion|yield|plastic/.test(text))return {unsupported:'This lesson covers linear-elastic axial tension in a uniform bar.'};
    set('load',loads[0]);
    set('area',values(text,'mm²|mm\\^2|mm2')[0]);
    set('modulus',values(text,'gpa|mpa',{mpa:0.001})[0]);
  }
  return {topic,parameters};
}

const followupSteps={
  beam:[[/moment|\bpeak\b|\bwhy\b/i,[1,3]],[/reaction|support|balance/i,[1,2]]],
  divider:[[/output|why|fraction/i,[1,2,3]],[/current|series/i,[0,1]]],
  rc:[[/time constant|\btau\b|percentage|63|99/i,[1,3]],[/curve|charg|why/i,[1,2,3]]],
  gear:[[/speed|rpm|rotate|direction/i,[1,2]],[/torque|force/i,[1,3]],[/ratio|teeth/i,[0,1,2]]],
  stress:[[/strain|modulus|stretch|elongation/i,[1,2,3]],[/stress|force|area/i,[0,1]]]
};

export function explainBoard(topic,question,solution){
  const explicit=/\bstep\s+([1-4])\b/i.exec(question);
  const indices=explicit?[Number(explicit[1])-1]:followupSteps[topic].find(([pattern])=>pattern.test(question))?.[1];
  const steps=indices?indices.map(index=>solution.steps[index]):solution.steps;
  return steps.map(item=>item.title+'\n'+item.math+'\n'+item.note).join('\n\n');
}
