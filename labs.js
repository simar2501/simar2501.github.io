function predict(text,{lemma,weights,stop,bias}){
 const tokens=text.toLowerCase().replace(/[^a-z\s]/g,' ').split(/\s+/).filter(x=>x.length>2&&!stop.includes(x)).map(x=>Object.hasOwn(lemma,x)?lemma[x]:x).filter(x=>x.length>=2)
 if(tokens.length<5)return 'Please add a few more sentences in English.'
 const counts=new Map()
 tokens.forEach((x,i)=>{for(const key of [x,x+' '+tokens[i+1]])if(Object.hasOwn(weights,key))counts.set(key,(counts.get(key)||0)+1)})
 let sum=0,norm=0
 for(const [key,n] of counts){const [idf,w]=weights[key],v=idf*n;sum+=v*w;norm+=v*v}
 if(!norm)return 'No matching vocabulary. Try a longer passage.'
 const p=1/(1+Math.exp(-bias-sum/Math.sqrt(norm)))
 return (p>.6?'Closer to articles labeled fake':p<.4?'Closer to articles labeled real':'Unclear')+' · Model confidence '+(100*Math.max(p,1-p)).toFixed(1)+'%'
}

const $=s=>document.querySelector(s),dialog=$('dialog'),input=$('#input'),out=$('output'),run=$('#run'),photo=$('#photo')
const samples=['I loved this movie. The characters felt real, and the ending made me smile.','The city council voted on Tuesday to approve funding for a new public library. Officials said construction would begin in June and the building would open the following year.']
const help=['Classify a movie review in English. The compact browser model uses the first 128 tokens. First download is about 83 MB. The accuracy reported above is for the original model.','Paste a few sentences in English. This 4 MB model compares wording with WELFake articles. Always check claims against reliable sources.','Choose a photo or try the sample chair. This 34 MB image demo uses the same MobileNet-SSD model and class thresholds as the Python webcam app.']
let mode,version=0,source,news,review,detector
async function get(url,json=false){
 const r=await fetch(url)
 if(!r.ok)throw Error('File unavailable: '+url)
 return json?r.json():new Uint8Array(await r.arrayBuffer())
}
function drawImage(){
 const scale=Math.min(1,1080/Math.max(source.naturalWidth,source.naturalHeight))
 photo.width=source.naturalWidth*scale;photo.height=source.naturalHeight*scale
 photo.getContext('2d').drawImage(source,0,0,photo.width,photo.height)
}
async function choose(file){
 const v=++version
 run.disabled=true;out.textContent=''
 const url=file?URL.createObjectURL(file):'test.jpg'
 try{const image=new Image();image.src=url;await image.decode();if(v!==version)return;source=image;drawImage();run.disabled=false}
 catch{out.textContent='Please choose a JPG, PNG or WebP image.'}
 finally{if(file)URL.revokeObjectURL(url)}
}
document.querySelectorAll('[data-id]').forEach(el=>el.onclick=()=>{
 mode=Number(el.dataset.id);version++
 $('#title').textContent=el.closest('article').querySelector('h3').textContent
 $('#instructions').textContent=help[mode]
 $('#vision').hidden=mode!==2;input.hidden=$('#label').hidden=mode===2
 $('#label').textContent=mode===0?'Movie review':'Article text'
 run.textContent=mode===2?'Detect objects':'Analyze text';run.disabled=false
 input.value=samples[mode]||'';out.textContent='';$('#upload').value=''
 dialog.showModal()
 if(mode===2)choose()
})
$('#example').onclick=()=>{if(mode===2){$('#upload').value='';choose()}else{input.value=samples[mode];input.oninput()}}
$('#upload').onchange=e=>choose(e.target.files[0])
input.oninput=()=>{version++;out.textContent='';run.disabled=false}
$('#close').onclick=()=>dialog.close()
dialog.onclose=()=>{version++;photo.width=0;source=null;input.value='';$('#upload').value=''}
async function loadReview(){
 const [ort,{Tokenizer},vocab,config,...parts]=await Promise.all([import('./ort.wasm.min.mjs'),import('./tokenizers.min.mjs'),get('tokenizer.json',true),get('tokenizer_config.json',true),...[0,1,2,3].map(i=>get('reviews-'+i+'.bin'))])
 ort.env.wasm.numThreads=1
 const model=new Uint8Array(await new Blob(parts).arrayBuffer())
 const session=await ort.InferenceSession.create(model,{executionProviders:['wasm']})
 const tokenizer=new Tokenizer(vocab,config)
 return async text=>{
  const ids=tokenizer.encode(text).ids.slice(0,128);ids[ids.length-1]=102
  const tensor=values=>new ort.Tensor('int64',BigInt64Array.from(values,BigInt),[1,ids.length])
  const results=await session.run({ids:tensor(ids),pos:tensor(ids.map((_,i)=>i))})
  const [neg,pos]=results[session.outputNames[0]].data
  const best=Math.max(neg,pos),label=pos>=neg?'Positive':'Negative'
  return (best<.6?'Too close to call':best<.85?'Leans '+label.toLowerCase():label)+' · '+(pos*100).toFixed(1)+'% positive / '+(neg*100).toFixed(1)+'% negative'
 }
}
async function loadVision(){
 const script=new Promise((resolve,reject)=>{
  const s=document.createElement('script');s.src='opencv.js';s.onload=()=>window.cv.then(()=>resolve());s.onerror=reject;document.head.append(s)
 })
 const [cfg,weights]=await Promise.all([get('deploy.prototxt'),get('mobilenet_iter_73000.caffemodel'),script])
 const cv=window.cv
 cv.FS_createDataFile('/','cfg',cfg,true,false,false);cv.FS_createDataFile('/','weights',weights,true,false,false)
 const net=cv.readNetFromCaffe('cfg','weights')
 const classes='background aeroplane bicycle bird boat bottle bus car cat chair cow diningtable dog horse motorbike person pottedplant sheep sofa train tvmonitor'.split(' ')
 const cutoff={pottedplant:.65,sofa:.65,chair:.6,diningtable:.6,tvmonitor:.6,boat:.6,bottle:.55}
 return ()=>{
  drawImage()
  const img=cv.imread(photo),bgr=new cv.Mat()
  let blob,result
  try{
   cv.cvtColor(img,bgr,cv.COLOR_RGBA2BGR)
   blob=cv.blobFromImage(bgr,.007843,new cv.Size(300,300),new cv.Scalar(127.5,127.5,127.5),false,false)
   net.setInput(blob);result=net.forward()
   const data=result.data32F,c=photo.getContext('2d'),w=photo.width,h=photo.height,found=[]
   c.font='bold '+Math.max(15,Math.round(w/36))+'px sans-serif';c.lineWidth=Math.max(3,w/220)
   for(let i=0;i<data.length;i+=7){
    const label=classes[data[i+1]],confidence=data[i+2]
    if(!label||label==='background'||confidence<(cutoff[label]||.5))continue
    const x=Math.max(0,data[i+3]*w),y=Math.max(0,data[i+4]*h)
    c.strokeStyle='#006350';c.strokeRect(x,y,data[i+5]*w-x,data[i+6]*h-y)
    const name=label+' '+Math.round(confidence*100)+'%';found.push(name)
    const top=Math.max(25,y);c.fillStyle='#006350';c.fillRect(x,top-25,c.measureText(name).width+12,26);c.fillStyle='white';c.fillText(name,x+5,top-6)
   }
   return found.length?found.length+' detected · '+found.join(', '):'No confident matches among the 20 supported categories.'
  }finally{img.delete();bgr.delete();blob?.delete();result?.delete()}
 }
}
$('form').onsubmit=async e=>{
 e.preventDefault()
 const v=++version,text=input.value.trim(),current=mode
 if(!current&&text.split(/\s+/).length<3){out.textContent='Please enter at least three words.';return}
 run.disabled=true;out.textContent='Loading the model and running it on your device…'
 try{
  let answer
  if(current===0){review??=loadReview();answer=await (await review)(text)}
  if(current===1){news??=get('news.json',true);answer=predict(text,await news)}
  if(current===2){detector??=loadVision();const detect=await detector;if(v===version)answer=detect()}
  if(v===version)out.textContent=answer
 }catch(err){
  console.error(err)
  if(!current)review=null;else if(current===1)news=null;else detector=null
  if(v===version)out.textContent='The model could not start. Check your connection and try again in a recent desktop browser.'
 }finally{if(v===version)run.disabled=false}
}
