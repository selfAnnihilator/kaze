import assert from "node:assert/strict";
import { installDualInterfaceFixture } from "../tests/fixtures/dualInterfaceBackend.mjs";
const { chromium } = await import(process.env.KAZE_PLAYWRIGHT_MODULE || "/home/abhi/.cache/ms-playwright-go/1.57.0/package/index.mjs");
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
try {
 const styles=process.argv.length>2?process.argv.slice(2):['brutalist','spatial','sakuga','sakuga-dark'];
 for(const style of styles){
  const context=await browser.newContext({viewport:{width:1440,height:900}});
  await context.addInitScript({content:`sessionStorage.setItem('test.interface-style','${style}');(${installDualInterfaceFixture.toString()})();`});
  await context.route('**/src/services/api.ts*',route=>route.fulfill({contentType:'text/javascript',body:`export const isTauri=()=>false;export const executeQuery=q=>window.__kazeFixture.query(q);export const dispatchCommand=c=>window.__kazeFixture.command(c);export const subscribeBackendEvents=async cb=>{window.__kazeFixture.listeners.add(cb);return ()=>window.__kazeFixture.listeners.delete(cb);};`}));
  const page=await context.newPage(),errors=[];page.setDefaultTimeout(10000);page.on('pageerror',e=>errors.push(e.message));
  await page.goto(process.env.KAZE_TEST_URL||'http://127.0.0.1:5196');
  await page.waitForFunction(()=>window.__kazeFixture.listeners.size===1);
  const sakuga=style.startsWith('sakuga'),root=sakuga?'.sk-app':'.kaze-interface';
  const next=sakuga?page.locator(root).getByRole('button',{name:'Next',exact:true}).first()
    :page.locator(style==='brutalist'?'.press-deck':'.kaze-interface > .player-bar').getByRole('button',{name:'Next Track',exact:true});
  await next.evaluate(el=>window.focusButton=el);
  await next.click();
  await page.keyboard.press('x');
  const inspect=()=>page.evaluate(()=>{const el=window.focusButton,s=getComputedStyle(el);return {connected:el.isConnected,focused:document.activeElement===el,visible:el.matches(':focus-visible'),outline:s.outlineStyle==='none'?0:parseFloat(s.outlineWidth)};});
  let state=await inspect();console.log(style,'after click and x',state);
  assert.ok(state.connected && state.focused,'mouse focus is retained, without replacing the button');
  assert.equal(state.outline,0,'an unrelated key must not outline the mouse-clicked button');
  const commands=()=>page.evaluate(()=>window.__kazeFixture.commands.map(c=>c.command));
  let before=(await commands()).length;
  await page.keyboard.press('Space');
  await page.waitForTimeout(80);
  assert.deepEqual((await commands()).slice(before),['TogglePlayPause'],'Space after pointer Next must pause, not select another track');
  before=(await commands()).length;
  await page.keyboard.press('Space');await page.waitForTimeout(80);
  assert.deepEqual((await commands()).slice(before),['TogglePlayPause'],'Space resumes after a pointer action');
  before=(await commands()).length;
  await page.keyboard.press('Enter');await page.waitForTimeout(80);
  assert.equal((await commands()).length,before,'Enter must not press the mouse-clicked button again');
  await page.keyboard.down('Space');await page.keyboard.down('Space');await page.keyboard.up('Space');await page.waitForTimeout(80);
  assert.deepEqual((await commands()).slice(before),['TogglePlayPause'],'holding Space toggles only once');
  await page.keyboard.press('Space');await page.waitForTimeout(80);
  await page.keyboard.press('Tab');await page.keyboard.press('Shift+Tab');
  state=await inspect();assert.ok(state.focused && state.outline>0,'Tab navigation still has a visible focus indicator');
  before=(await commands()).length;
  await page.keyboard.press('Space');await page.waitForTimeout(80);
  assert.deepEqual((await commands()).slice(before),['NextTrack','PlayTrack'],'Space still activates a keyboard-focused button');
  await next.click();await page.keyboard.press('Control');await page.keyboard.press('ArrowUp');
  state=await inspect();assert.equal(state.outline,0,'clicking a keyboard-focused button restores pointer styling');
  const search=page.getByRole(sakuga?'searchbox':'textbox',{name:sakuga?'Search songs and artists':'Search music online'});
  before=(await commands()).length;
  await search.click();await page.keyboard.type('Asmani music');assert.equal(await search.inputValue(),'Asmani music','typing spaces remains intact');
  assert.equal((await commands()).length,before,'typing a space must not pause');
  await page.evaluate(root=>{const dialog=document.createElement('div');dialog.id='focus-test-dialog';dialog.setAttribute('role','dialog');dialog.style.cssText='position:fixed;inset:0;z-index:100000;background:#222';const button=document.createElement('button');button.textContent='Modal action';button.onclick=()=>window.modalActionCount=(window.modalActionCount||0)+1;dialog.append(button);document.querySelector(root).append(dialog);},root);
  await page.getByRole('button',{name:'Modal action',exact:true}).click();
  before=(await commands()).length;await page.keyboard.press('Space');
  assert.equal((await commands()).length,before,'modal button keeps its own Space behavior');
  assert.equal(await page.evaluate(()=>window.modalActionCount),2);
  await page.evaluate(()=>document.getElementById('focus-test-dialog').remove());
  if(sakuga){
    await page.getByRole('button',{name:/full.?screen/i}).first().click();
    await page.locator('.sk-fullscreen').waitFor();
    before=(await commands()).length;await page.keyboard.press('Space');await page.waitForTimeout(80);
    assert.deepEqual((await commands()).slice(before),['TogglePlayPause'],'Space plays and pauses in the full-screen player');
    await page.keyboard.press('f');await page.locator('.sk-fullscreen').waitFor({state:'detached'});
  }
  assert.deepEqual(errors,[]);console.log(`PASS ${style}: click/key highlight suppressed; Tab/Shift+Tab and typing preserved`);
  await context.close();
 }
}finally{await browser.close();}
