const pdfVersion='4.10.38';
let ocrLibrary;

function loadOcr(){
  if(window.Tesseract)return Promise.resolve(window.Tesseract);
  ocrLibrary??=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js';
    script.onload=()=>resolve(window.Tesseract);
    script.onerror=()=>reject(Error('Could not load image text recognition.'));
    document.head.append(script);
  }).catch(error=>{ocrLibrary=null;throw error;});
  return ocrLibrary;
}
async function pdfText(file){
  const base='https://cdn.jsdelivr.net/npm/pdfjs-dist@'+pdfVersion+'/build/';
  const pdfjs=await import(base+'pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc=base+'pdf.worker.min.mjs';
  const task=pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false});
  try{
    const doc=await task.promise;
    const count=Math.min(doc.numPages,20);
    const pages=[];
    for(let i=1;i<=count;i++){
      const page=await doc.getPage(i), content=await page.getTextContent();
      const text=content.items.map(item=>('str' in item?item.str+(item.hasEOL?'\n':' '):'')).join('').trim();
      if(text)pages.push('[Page '+i+']\n'+text);
      if(pages.join('').length>=30000)break;
    }
    if(!pages.length)throw Error('This PDF has no selectable text. Upload a clear image of the relevant page instead.');
    return {text:pages.join('\n\n').slice(0,30000),detail:'Read selectable text from up to the first '+count+' pages.'};
  }finally{await task.destroy();}
}

export async function readMaterial(file,report){
  if(file.size>16*1024*1024)throw Error('Choose a file smaller than 16 MB.');
  if(/\.pdf$/i.test(file.name)||file.type==='application/pdf')return pdfText(file);
  if(/\.(?:png|jpe?g|webp)$/i.test(file.name)){
    report('Reading printed English text in the image…');
    const library=await loadOcr();
    const worker=await library.createWorker('eng');
    try{
      const {data}=await worker.recognize(file);
      if(!data.text.trim())throw Error('No readable text was found. Try a clearer image or paste the text.');
      return {text:data.text.trim().slice(0,30000),detail:'Check OCR text for missing symbols or misread words.'};
    }finally{await worker.terminate();}
  }
  if(/\.(?:txt|md|csv)$/i.test(file.name))return {text:(await file.text()).trim().slice(0,30000),detail:'Loaded text. You can edit it below.'};
  throw Error('Choose a PDF, text file, PNG, JPEG or WebP image.');
}
