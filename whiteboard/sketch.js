const ink='#192b42', blue='#255fce', coral='#c6402c', pale='#e8effc', muted='#51647c';
const fmt=n=>Number(n.toPrecision(4)).toString();
const W=1000,H=560;

export function drawBoard(canvas,topic,data,strokes=[]){
  const c=canvas.getContext('2d');
  c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
  c.fillStyle='#fbfdff';c.fillRect(0,0,W,H);
  c.lineCap='round';c.lineJoin='round';
  function line(points,color=ink,width=3){
    c.beginPath();c.strokeStyle=color;c.lineWidth=width;
    points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();
  }
  function text(value,x,y,color=ink,size=22,align='left'){
    c.font='600 '+size+'px "DM Sans",system-ui,sans-serif';c.fillStyle=color;c.textAlign=align;c.fillText(value,x,y);
  }
  function circle(x,y,r,fill,stroke=ink){
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill();c.strokeStyle=stroke;c.lineWidth=3;c.stroke();
  }
  function arrow(x,y,a,b,color=coral){
    const angle=Math.atan2(b-y,a-x), spread=.5, tip=16;
    line([[x,y],[a,b]],color,4);
    line([[a-tip*Math.cos(angle-spread),b-tip*Math.sin(angle-spread)],[a,b],[a-tip*Math.cos(angle+spread),b-tip*Math.sin(angle+spread)]],color,4);
  }
  function dims(x1,x2,y,label){
    line([[x1,y],[x2,y]],muted,1.5);
    for(const x of [x1,x2])line([[x-5,y+6],[x+5,y-6]],muted,2);
    text(label,(x1+x2)/2,y-12,muted,19,'center');
  }
  function section(label,y){ text(label,55,y,muted,17); }
  function grid(){
    for(let x=16;x<W;x+=24)for(let y=16;y<H;y+=24){c.fillStyle='#e0e8f4';c.fillRect(x,y,1.5,1.5);}
  }
  grid();
  if(topic==='beam'){
    const x=150+700*data.a/data.L;
    section('FREE-BODY DIAGRAM',48);
    line([[150,180],[850,180]],ink,12);
    for(const p of [150,850]){
      line([[p,186],[p-22,221],[p+22,221],[p,186]],ink,3);
      if(p===850){circle(p-10,229,5,'#fbfdff');circle(p+10,229,5,'#fbfdff');}
      line([[p-35,239],[p+35,239]],muted,2);
      arrow(p,318,p,252,blue);
    }
    arrow(x,88,x,171);
    text('P = '+fmt(data.P)+' kN',x,75,coral,21,'center');
    text('A · pin',150,262,ink,18,'right');
    text('B · roller',850,262,ink,18);
    text('Rₐ = '+fmt(data.left)+' kN',150,344,blue,20,'center');
    text('Rᵦ = '+fmt(data.right)+' kN',850,344,blue,20,'center');
    dims(150,850,388,'L = '+fmt(data.L)+' m');
    section('BENDING MOMENT',429);
    line([[150,520],[850,520]],muted,1.5);
    line([[150,520],[x,455],[850,520]],blue,4);
    text(fmt(data.moment)+' kN·m',Math.max(220,Math.min(780,x)),448,blue,20,'center');
  }else if(topic==='divider'){
    section('DC CIRCUIT',48);
    line([[350,110],[350,133]]);
    function resistor(y,label,value){
      c.fillStyle=pale;c.fillRect(325,y,50,70);
      line([[325,y],[375,y],[375,y+70],[325,y+70],[325,y]]);
      text(label+' = '+fmt(value)+' kΩ',402,y+42,ink,24);
    }
    resistor(133,'R₁',data.top);resistor(320,'R₂',data.bottom);
    line([[350,203],[350,320]]);line([[350,390],[350,456]]);
    circle(350,103,7,'#fbfdff',blue);circle(350,258,6,coral,coral);
    line([[350,258],[662,258]],coral,4);circle(665,258,8,'#fbfdff',coral);
    text('Vᵢₙ = '+fmt(data.volts)+' V',385,105,blue,25);
    text('Vₒᵤₜ = '+fmt(data.out)+' V',690,266,coral,25);
    for(const [y,w] of [[456,42],[469,26],[482,10]])line([[350-w/2,y],[350+w/2,y]]);
    text('Reference ground',385,476,muted,21);
  }else if(topic==='rc'){
    section('CAPACITOR VOLTAGE OVER TIME',48);
    const left=145,right=840,top=120,base=440,toX=t=>left+t*(right-left)/5,toY=f=>base-f*(base-top);
    arrow(left,base,right+45,base,ink);arrow(left,base,left,top-37,ink);
    text('V꜀',91,107);text('Time (s)',825,496);
    c.setLineDash([7,8]);line([[left,top],[right,top]],muted,2);c.setLineDash([]);
    text('Vₛ = '+fmt(data.volts)+' V',right,105,muted,21,'right');
    const samples=Array.from({length:101},(_,i)=>{const t=i/20;return[toX(t),toY(1-Math.exp(-t))];});
    line(samples,blue,6);
    for(let i=0;i<=5;i++){
      const x=toX(i);line([[x,base-5],[x,base+7]],ink,2);
      text(fmt(i*data.tau),x,base+34,muted,18,'center');
    }
    const x=toX(1),y=toY(1-Math.exp(-1));
    c.setLineDash([5,6]);line([[left,y],[x,y],[x,base]],coral,2);c.setLineDash([]);
    circle(x,y,7,coral,coral);
    text('τ = '+fmt(data.tau)+' s',x+15,y-14,coral,23);
    text('V꜀(τ) = '+fmt(data.atTau)+' V',x+15,y+18,coral,20);
  }else if(topic==='gear'){
    section('EXTERNAL SPUR GEAR PAIR · SCHEMATIC',48);
    const leftRadius=54+104*data.input/(data.input+data.output),rightRadius=212-leftRadius;
    const left=500-leftRadius,right=500+rightRadius,y=234;
    function gear(x,r,teeth,color,fill){
      const count=Math.min(32,teeth);
      const points=Array.from({length:count*4+1},(_,i)=>{
        const a=i*2*Math.PI/(count*4),rad=i%4===1||i%4===2?r+8:r-5;
        return[x+rad*Math.cos(a),y+rad*Math.sin(a)];
      });
      c.beginPath();points.forEach(([px,py],i)=>i?c.lineTo(px,py):c.moveTo(px,py));
      c.fillStyle=fill;c.fill();line(points,color,3);
      c.setLineDash([4,7]);circleOutline(x,y,r,color);c.setLineDash([]);
      circle(x,y,12,'#fbfdff',color);
    }
    function circleOutline(x,y,r,color){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.strokeStyle=color;c.lineWidth=2;c.stroke();}
    gear(left,leftRadius,data.input,blue,pale);gear(right,rightRadius,data.output,coral,'#fae9e5');
    text('↻',left,y+53,blue,36,'center');text('↺',right,y+53,coral,36,'center');
    text('Driver',left,446,blue,24,'center');text('Driven',right,446,coral,24,'center');
    text(data.input+' teeth',left,478,ink,21,'center');text(data.output+' teeth',right,478,ink,21,'center');
    text(fmt(data.rpm)+' rpm',left,508,muted,20,'center');text(fmt(data.speed)+' rpm',right,508,muted,20,'center');
  }else if(topic==='stress'){
    section('AXIAL TENSION',48);
    c.fillStyle=pale;c.fillRect(265,190,470,101);
    line([[265,190],[735,190],[735,291],[265,291],[265,190]],blue,4);
    c.setLineDash([8,9]);line([[265,241],[735,241]],muted,1.5);c.setLineDash([]);
    arrow(263,241,95,241);arrow(737,241,905,241);
    text('P = '+fmt(data.load)+' kN',98,214,coral,20);
    text('P = '+fmt(data.load)+' kN',902,214,coral,20,'right');
    line([[625,190],[625,291]],blue,3);
    text('A = '+fmt(data.area)+' mm²',625,165,blue,23,'center');
    dims(265,735,346,'Original length, L₀');
    c.setLineDash([6,7]);line([[735,390],[785,390],[785,447],[735,447]],blue,3);c.setLineDash([]);
    line([[265,390],[735,390],[735,447],[265,447],[265,390]],muted,3);
    dims(735,785,494,'ΔL');
    text('Extension shown exaggerated',265,481,muted,20);
  }else{
    text('Choose an engineering topic to start.',W/2,H/2,muted,26,'center');
  }
  for(const stroke of strokes){
    if(stroke.length===1)circle(stroke[0][0],stroke[0][1],2.4,'#7b3cc4','#7b3cc4');
    else line(stroke,'#7b3cc4',4);
  }
}

export const boardSize={width:W,height:H};
