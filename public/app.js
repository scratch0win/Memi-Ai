const lockScreen=document.getElementById("lockScreen");
const dashboard=document.getElementById("userDashboard");
const unlockForm=document.getElementById("unlockForm");
const passwordInput=document.getElementById("passwordInput");
const unlockError=document.getElementById("unlockError");
const orb=document.getElementById("voiceOrb");
const statusLine=document.getElementById("status");
let memiPassword="";
let recognition=null;
let listening=false;
let lastTap=0;
let busy=false;
let conversation=[];
const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;

function say(text){
 if(!("speechSynthesis" in window))return;
 window.speechSynthesis.cancel();
 const utterance=new SpeechSynthesisUtterance(text);
 utterance.lang="bn-IN";utterance.rate=1;
 window.speechSynthesis.speak(utterance);
}
function setStatus(text){statusLine.textContent=text;}
async function unlock(password){
 const response=await fetch("/api/unlock",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({password})});
 const data=await response.json().catch(()=>({}));
 if(!response.ok||!data.ok)throw new Error(data.error||"Password মিলছে না।");
 memiPassword=password;
 lockScreen.hidden=true;
 dashboard.hidden=false;
 say("Yes Boss, বলুন।");
}
unlockForm.addEventListener("submit",async event=>{
 event.preventDefault();
 const button=unlockForm.querySelector("button");
 button.disabled=true;unlockError.textContent="";
 try{await unlock(passwordInput.value);passwordInput.value="";}
 catch(error){unlockError.textContent=error.message||"Memi খুলতে সমস্যা হয়েছে।";passwordInput.select();}
 finally{button.disabled=false;}
});
async function askMemi(text){
 if(busy)return;
 busy=true;setStatus("Boss, আপনার কথা বুঝছি…");
 try{
  const messages=[...conversation,{role:"user",content:text}].slice(-12);
  const response=await fetch("/api/chat",{method:"POST",headers:{"Content-Type":"application/json","X-Memi-Password":memiPassword},body:JSON.stringify({messages})});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.error||"AI service এখন পাওয়া যাচ্ছে না।");
  const reply=String(data.reply||"").trim();
  if(!reply)throw new Error("Memi কোনো উত্তর পায়নি।");
  conversation=[...messages,{role:"assistant",content:reply}].slice(-12);
  say(reply);setStatus("Yes Boss, বলুন।");
 }catch(error){const message="Boss, "+(error.message||"আবার চেষ্টা করুন।");say(message);setStatus(message);}
 finally{busy=false;}
}
if(SpeechRecognition){
 recognition=new SpeechRecognition();
 recognition.continuous=true;
 recognition.interimResults=false;
 recognition.maxAlternatives=1;
 recognition.lang="bn-IN";
 recognition.onstart=()=>{orb.classList.add("active");orb.setAttribute("aria-pressed","true");setStatus("Memi শুনছে, Boss…");};
 recognition.onresult=event=>{
  for(let i=event.resultIndex;i<event.results.length;i++){
   if(!event.results[i].isFinal)continue;
   const transcript=event.results[i][0]?.transcript?.trim();
   if(!transcript||busy)continue;
   const normalized=transcript.toLowerCase();
   if(/^(hello memi|হ্যালো মেমি)[.!?।]*$/.test(normalized)){say("Yes Boss, বলুন।");continue;}
   askMemi(transcript);
  }
 };
 recognition.onerror=event=>{
  if(event.error==="not-allowed"||event.error==="service-not-allowed"){
   listening=false;setStatus("Boss, microphone permission allow করুন।");
  }else if(event.error==="network"){setStatus("Boss, voice recognition-এর জন্য internet connection দরকার।");}
 };
 recognition.onend=()=>{
  if(listening){try{recognition.start();}catch{}}
  else{orb.classList.remove("active");orb.setAttribute("aria-pressed","false");setStatus("Voice control বন্ধ। চালু করতে orb-এ double tap করুন।");}
 };
}
function toggleListening(){
 if(!recognition){setStatus("Boss, এই browser voice recognition support করে না। Chrome ব্যবহার করুন।");return;}
 if(listening){listening=false;recognition.stop();return;}
 listening=true;recognition.lang="bn-IN";
 try{recognition.start();}
 catch{listening=false;setStatus("Boss, microphone ব্যস্ত। একটু পরে আবার চেষ্টা করুন।");}
}
orb.addEventListener("click",()=>{
 const now=Date.now();
 if(now-lastTap>0&&now-lastTap<450){lastTap=0;toggleListening();}
 else lastTap=now;
});
