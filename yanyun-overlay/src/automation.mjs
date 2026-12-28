// UI-only batch state machine. The native adapter never claims success itself.
import { validCode } from './core.mjs';
export const steps=[
 ['open','设置页兑换码入口中心'],['baseAnchor','设置页固定标题中心'],
 ['inputStart','输入框内左上角'],['inputEnd','输入框内右下角'],['submit','兑换按钮中心'],['anchor','固定标题或图标中心'],
 ['resultStart','结果提示区域左上角'],['resultEnd','结果提示区域右下角']
];
export function classifyResult(text) {
 const s=String(text||'').toLowerCase().replace(/\s+/g,' ').trim();
 const chinese=s.replace(/\s/g,'');
 if(/\b(?:captcha|verification|too many|try again|rate limit|network|error|failed|failure|not successful|unsuccessful|not redeemed|not already|unable|cannot)\b/.test(s)||/验证码|验证失败|频繁|稍后|网络异常|兑换失败/.test(chinese))return null;
 const matches=[
  ['redeemed',/\b(?:redeemed successfully|redemption successful|successfully redeemed|exchange successful|code redeemed successfully)\b/.test(s)||/兑换成功|领取成功/.test(chinese)],
  ['already',/\b(?:already redeemed|already used|already claimed|previously redeemed)\b/.test(s)||/已兑换过|已经兑换|已领取过|已经领取|兑换码已使用/.test(chinese)],
  ['expired',/\b(?:code (?:has )?expired|expired (?:gift |redemption )?code|invalid (?:gift |redemption )?code|code is invalid)\b/.test(s)||/兑换码(?:已过期|无效|已失效)/.test(chinese)]
 ].filter(x=>x[1]);
 return matches.length===1?matches[0][0]:null;
}
export function validCalibration(c) {
 if(!c||!steps.every(([key])=>c[key]))return false;
 const a=c.inputStart;
 if(![a.hwnd,a.pid,a.width,a.height].every(Number.isSafeInteger)||a.hwnd<=0||a.pid<=0||a.width<=0||a.height<=0)return false;
 if(!steps.every(([key])=>{const x=c[key];return x.hwnd===a.hwnd&&x.pid===a.pid&&x.width===a.width&&x.height===a.height&&Number.isInteger(x.x)&&Number.isInteger(x.y)&&x.x>=0&&x.y>=0&&x.x<a.width&&x.y<a.height}))return false;
 const w=c.resultEnd.x-c.resultStart.x,h=c.resultEnd.y-c.resultStart.y;
 return w>=40&&h>=20&&w*h<=2_000_000&&c.inputEnd.x-a.x>=40&&c.inputEnd.y-a.y>=16&&(c.inputEnd.x-a.x)*(c.inputEnd.y-a.y)<=250000&&!(c.submit.x>=a.x&&c.submit.x<=c.inputEnd.x&&c.submit.y>=a.y&&c.submit.y<=c.inputEnd.y)&&[c.anchor,c.baseAnchor].every(a=>Array.isArray(a.signature)&&a.signature.length===81&&a.signature.every(x=>Number.isInteger(x)&&x>=0&&x<=0xffffff))&&!(c.anchor.x===c.baseAnchor.x&&c.anchor.y===c.baseAnchor.y&&c.anchor.signature.every((x,i)=>x===c.baseAnchor.signature[i]));
}
export async function runBatch({codes,calibration,adapter,onResult,onProgress=()=>{},stopped=()=>false}) {
 if(!validCalibration(calibration))throw Error('请先完成入口与弹窗八点校准。');
 const unique=[...new Set(codes)];
 if(!unique.length||unique.length>200||!unique.every(validCode))throw Error('兑换队列无效或超过 200 码。');
 let count=0;
 for(const code of unique){
  if(stopped())return {status:'stopped',count};
  onProgress(code,count,unique.length);
  let reply;
  try{reply=await adapter(code,calibration,count===0)}catch(e){return {status:'uncertain',code,count,reason:String(e.message||e)}}
  // Only a changed, newly observed UI result can settle a code.
  if(!reply?.observed||reply.before===reply.after)return {status:'uncertain',code,count,reason:reply?.reason||'未识别到新提示'};
  const outcome=classifyResult(reply.after);
  if(!outcome)return {status:'uncertain',code,count,reason:'结果无法可靠识别：'+String(reply.after||'').slice(0,160)};
  await onResult(code,outcome);
  count++;
  if(stopped())return {status:'stopped',count};
 }
 return {status:'complete',count};
}
