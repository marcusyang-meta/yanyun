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
export function startBlocker({native,pending,busy,manual,calibration,permitted,fixture}) {
 if(!native)return '请运行 Windows 安装包中的 EXE';
 if(busy)return '正在同步或处理，请稍候';
 if(!pending)return '没有待兑换码，请先同步';
 if(manual&&!validCalibration(calibration))return '手动模式需完整校准 8 个位置';
 if(manual&&!permitted&&!fixture)return '请确认目标允许自动化';
 return '';
}
export const nativeReason=(reason)=>String(reason||'').startsWith('TRANSITION_NOT_CONFIRMED_')?'点击后未识别到新页面，已停止；没有重复点击。':({
 'TARGET_MISSING':'未找到本轮已确认的窗口。',
 'SCREEN_NOT-RECOGNIZED':'未识别页面。请先打开游戏设置或兑换入口，不能自动猜测位置。',
 'SCREEN_DIALOG-FIELD-MISSING':'检测到弹窗，但未识别到兑换码输入框。',
 'SCREEN_ENTRY-AMBIGUOUS':'兑换入口不唯一或未识别，未执行点击。',
 'DIALOG_NOT_CONFIRMED':'未找到兑换弹窗，未提交。',
 'EXISTING_RESULT_AFTER_OPEN':'弹窗出现时仍有旧提示，停止。',
 'INPUT_NOT_VERIFIED':'未能核实输入框里的完整兑换码，未点击确认。',
 'CONFIRM_NOT_IDENTIFIED':'确认按钮未识别，已停止且未提交。',
 'WINDOW_SIZE_UNSUPPORTED':'窗口截图尺寸不适合本机 OCR，请检查窗口状态。',
 'PREVIOUS_RESULT_NOT_CLEARED':'上一次结果仍未消失，已停止。',
 'EXISTING_RESTRICTION':'检测到限制或验证提示，已停止。',
 'AMBIGUOUS_NEW_RESULT':'有多个结果提示，无法确认本码的结果。',
 'RESULT_NOT_VERIFIED':'已经尝试确认，但未识别到新结果，请勿盲目重复提交。',
 'Open the game redemption window first':'未检测到兑换目标窗口。请让已获许可的目标保持打开。',
 'Offline test requires the supplied fixture window':'离线测试需要打开随包附带的 HTML 测试页。',
 'No foreground window':'当前没有可识别的前台窗口。',
 'Window/focus/size changed; stopped':'窗口、焦点或大小发生变化，已停止。',
 'Stopped with Escape':'收到 Esc 停止指令。',
 'Windows OCR language unavailable':'Windows 未安装可用的 OCR 识别语言。',
}[reason]||String(reason||'未识别到结果'));
export async function runBatch({codes,calibration,adapter,onResult,onProgress=()=>{},stopped=()=>false,autoDiscover=false}) {
 if(!autoDiscover&&!validCalibration(calibration))throw Error('请先完成入口与弹窗八点校准。');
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
