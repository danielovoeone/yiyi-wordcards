import {env,pipeline} from './transformers.min.js'
env.allowRemoteModels=false
env.localModelPath=new URL('./',self.location).href
env.backends.onnx.wasm.wasmPaths=env.localModelPath
env.backends.onnx.wasm.numThreads=1
let model
self.onmessage=async({data:{samples}})=>{
 try{
   model ||= await pipeline('automatic-speech-recognition','model',{quantized:true})
   postMessage({busy:true})
   const result=await model(samples,{chunk_length_s:25,stride_length_s:4,return_timestamps:false})
   postMessage({text:result.text.trim()})
 }catch(e){console.error(e);postMessage({error:true})}
}
