import {env,pipeline} from './transformers.min.js'
env.allowRemoteModels=false
env.localModelPath=new URL('./',self.location).href
env.backends.onnx.wasm.wasmPaths=env.localModelPath
env.backends.onnx.wasm.numThreads=1
let loading
self.onmessage=async({data:{samples,warm}})=>{
 try{
   loading ||= pipeline('automatic-speech-recognition','model',{quantized:true})
   const model=await loading
   if(warm)return
   postMessage({busy:true})
   const result=await model(samples,{chunk_length_s:samples.length<=480000?0:30,stride_length_s:3,return_timestamps:false})
   postMessage({text:result.text.trim()})
 }catch(e){loading=null;if(!warm)postMessage({error:true})}
}
