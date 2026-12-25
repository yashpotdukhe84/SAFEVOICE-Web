import {test} from 'node:test';
import assert from 'node:assert/strict';
import {isEmergencyPhrase,readRecognition,speechError,micError} from '../src/voice.ts';
test('speech phrase matching accepts punctuation and surrounding words, not unrelated speech',()=>{
 for(const phrase of ['SafeVoice emergency','Safe Voice, emergency!','please Safe Voice emergency now'])assert.equal(isEmergencyPhrase(phrase),true);
 for(const phrase of ['emergency','safe voice','unsafe voice emergency','safe voice emergencies'])assert.equal(isEmergencyPhrase(phrase),false);
});
test('only final and newly returned results trigger alert; interim transcript is visible',()=>{
 const result=(phrase,isFinal)=>Object.assign([{transcript:phrase}],{isFinal});
 assert.deepEqual(readRecognition({results:[result('Safe voice emergency',false)]}),{heard:'Safe voice emergency',matched:false});
 assert.deepEqual(readRecognition({results:[result('Safe voice emergency',true)]}),{heard:'Safe voice emergency',matched:true});
 assert.equal(readRecognition({resultIndex:1,results:[result('Safe voice emergency',true),result('hello',true)]}).matched,false);
});
test('microphone and speech failures have actionable messages',()=>{
 assert.match(micError('NotAllowedError'),/permission|allow/i);assert.match(speechError('network'),/internet/i);assert.match(speechError('audio-capture'),/microphone/i);
});
