// Pure recognition helpers: no microphone access, network requests or storage.
export type SpeechResult = ArrayLike<{transcript:string}> & {isFinal?:boolean};
export type SpeechEvent = {resultIndex?:number;results:ArrayLike<SpeechResult>};
export function isEmergencyPhrase(value:string):boolean {
 const text=value.toLowerCase().replace(/[^a-z\s]/g,' ').trim().replace(/\s+/g,' ');
 return /(?:^|\s)(?:safevoice|safe voice) emergency(?:\s|$)/.test(text);
}
export function readRecognition(event:SpeechEvent):{heard:string;matched:boolean} {
 let heard='',matched=false;
 for(let i=event.resultIndex??0;i<event.results.length;i++){
  const result=event.results[i]; const spoken=result[0]?.transcript?.trim()||'';
  if(spoken)heard=spoken;
  if(result.isFinal!==false&&spoken&&isEmergencyPhrase(spoken))matched=true;
 }
 return {heard,matched};
}
export const speechError=(error:string):string=>({
 'not-allowed':'Microphone permission blocked. Allow microphone in Chrome site settings, then reload.',
 'service-not-allowed':'Speech recognition service is blocked. Try Chrome with internet access or use manual SOS.',
 'audio-capture':'No working microphone found. Check the selected input device and Windows microphone privacy settings.',
 'network':'Browser speech service is unreachable. Check internet access, try regular Chrome, or use manual SOS.',
 'language-not-supported':'Speech language unavailable. Try another English recognition language.',
 'aborted':'Voice recognition was interrupted. Start another session when ready.',
 'no-speech':'No speech detected. Speak clearly near the microphone.'
} as Record<string,string>)[error]||'Voice recognition failed ('+error+'). Use manual SOS if needed.';
export const micError=(error:string):string=>({
 NotAllowedError:'Microphone access denied. Allow this site to use the microphone in Chrome site settings.',
 NotFoundError:'No microphone detected. Connect or enable an input device.',
 NotReadableError:'Microphone is unavailable or used by another app. Check the input device and try again.',
 SecurityError:'Microphone blocked by browser security settings.',
 AbortError:'Microphone access was interrupted.'
} as Record<string,string>)[error]||'Microphone could not be opened. Check browser and operating system permissions.';
