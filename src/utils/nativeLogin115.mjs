// Native authentication only. No learning data, raw error messages or token logging.
export function createNativeLogin({load, available, webClientId, exchange, timeoutMs=60000}) {
  let busy=false, timedOut=false;
  const fault=(stage,reason)=>new Error(`Android 인증 [${stage}/${reason}]. ${reason==='TIMEOUT'?'앱을 정상 종료 후 다시 열어 주세요.':'인증 설정을 확인해 주세요.'}`);
  const classify=e=>{
    const s=String(e?.code||'')+' '+String(e?.message||'');
    if(/28444|developer console|DEVELOPER_ERROR|\b12500\b/i.test(s))return 'OAUTH_CONFIG';
    if(/cancel|12501/i.test(s))return 'CANCELLED';
    if(/network|offline/i.test(s))return 'NETWORK';
    if(/invalid-credential|invalid-idp-response/i.test(s))return 'FIREBASE_CREDENTIAL';
    if(/not implemented|not available|unimplemented/i.test(s))return 'PLUGIN_UNAVAILABLE';
    return 'FAILED';
  };
  async function step(stage,fn){
    let timer;
    try{return await Promise.race([Promise.resolve().then(fn),new Promise((_,reject)=>{timer=setTimeout(()=>{timedOut=true;reject(fault(stage,'TIMEOUT'));},timeoutMs);})]);}
    catch(e){if(timedOut)throw fault(stage,'TIMEOUT');throw fault(stage,classify(e));}
    finally{clearTimeout(timer);}
  }
  return async function login(){
    if(timedOut)throw fault('SESSION','TIMEOUT');
    if(busy)throw fault('SESSION','BUSY');
    busy=true;
    try{
      if(!available())throw fault('PLUGIN','PLUGIN_UNAVAILABLE');
      const {SocialLogin}=await step('LOAD',load);
      await step('INIT',()=>SocialLogin.initialize({google:{webClientId,mode:'online'}}));
      const result=await step('GOOGLE',()=>SocialLogin.login({provider:'google',options:{}}));
      const id=result?.result?.idToken;
      if(typeof id!=='string'||!id)throw fault('GOOGLE','NO_ID_CREDENTIAL');
      return await step('FIREBASE',()=>exchange(id));
    }finally{busy=false;}
  };
}
