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
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;

function speak(text){
 if(!("speechSynthesis" in window))return;
 window.speechSynthesis.cancel();
 const u=new SpeechSynthesisUtterance(text);u.lang="bn-IN";u.rate=1;
 window.speechSynthesis.speak(u);
}
unlockForm.addEventListener("submit",async e=>{
 e.preventDefault();
 const password=passwordInput.value;if(!password)return;
 const button=unlockForm.querySelector("button");button.disabled=true;unlockError.textContent="";
 try{
  const res=await fetch("/api/unlock",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({password})});
  const data=await res.json().catch(()=>({}));
  if(!res.ok||!data.ok)throw new Error(data.error||"Incorrect password.");
  memiPassword=password;passwordInput.value="";lockScreen.hidden=true;dashboard.hidden=false;
  speak("Yes Boss, বলুন।");
 }catch(err){unlockError.textContent=err.message||"Unable to unlock Memi.";passwordInput.select();}
 finally{button.disabled=false;}
});
if(SR){
 recognition=new SR();recognition.continuous=true;recognition.interimResults=false;recognition.lang="bn-IN";
 recognition.onstart=()=>{listening=true;orb.classList.add("active");orb.setAttribute("aria-pressed","true");};
 recognition.onresult=e=>{
  for(let i=e.resultIndex;i<e.results.length;i++){
   if(!e.results[i].isFinal)continue;
   const words=e.results[i][0]?.transcript?.trim();if(!words)continue;
   const normalized=words.toLowerCase();
   if(/হ্যালো মেমি|hello memi/.test(normalized))speak("Yes Boss, বলুন।");
   else speak("Boss, আপনার নির্দেশ শুনেছি। এই কাজের জন্য Memi Android App-এর প্রয়োজন হতে পারে।");
  }
 };
 recognition.onerror=e=>{if(e.error==="not-allowed"||e.error==="service-not-allowed"){listening=false;orb.classList.remove("active");}};
 recognition.onend=()=>{if(listening){try{recognition.start();}catch{}}else{orb.classList.remove("active");orb.setAttribute("aria-pressed","false");}};
}
orb.addEventListener("click",()=>{
 const now=Date.now();
 if(now-lastTap<420){
  lastTap=0;
  if(!recognition){speak("Boss, এই ব্রাউজারে voice recognition নেই।");return;}
  if(listening){listening=false;recognition.stop();}
  else{listening=true;try{recognition.start();}catch{listening=false;}}
 }else lastTap=now;
});
