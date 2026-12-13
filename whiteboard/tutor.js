const modelId='onnx-community/Qwen2.5-0.5B-Instruct';
const revision='22942cb7d7ba4cc81bb4673549ca4d4614469b5e';
let loading;

function load(){
  loading??=import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2/dist/transformers.min.js')
    .then(({pipeline,env})=>{
      env.allowLocalModels=false;
      env.backends.onnx.wasm.numThreads=1;
      return pipeline('text-generation',modelId,{revision,device:'wasm',dtype:'int8'});
    }).catch(error=>{loading=null;throw error;});
  return loading;
}

self.onmessage=async ({data:{id,question}})=>{
  try{
    const generator=await load();
    const system='You are an engineering study tutor. Explain one concept in two or three short sentences. Answer the question directly, state assumptions, and admit uncertainty. Do not invent calculations, citations or diagrams. Keep the guidance for safe educational use.';
    const clean=value=>value.replace(/<\|[^|]*\|>/g,'');
    const content=clean(question);
    const [result]=await generator([{role:'system',content:system},{role:'user',content}],{
      max_new_tokens:100,do_sample:false,repetition_penalty:1.1
    });
    const raw=result.generated_text.at(-1)?.content?.trim();
    const normalize=value=>value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
    const answer=raw&&normalize(raw)!==normalize(question)?raw:'I could not produce a useful explanation. Try giving the concept and what part is unclear.';
    self.postMessage({id,answer});
  }catch{self.postMessage({id,error:true});}
};
