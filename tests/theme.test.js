const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const source=fs.readFileSync("theme.js","utf8");
function harness(initial,dark){
 let saved=initial, handlers={},mq={matches:dark,addEventListener:(n,f)=>handlers.media=f},select={id:"evoThemeSelect"},meta={},root={dataset:{}};
 const ctx={localStorage:{getItem:()=>saved,setItem:(k,v)=>saved=v},window:{matchMedia:()=>mq},document:{documentElement:root,querySelector:()=>meta,getElementById:()=>select,addEventListener:(n,f)=>handlers[n]=f}};
 vm.runInNewContext(source,ctx);handlers.DOMContentLoaded();
 return {root,select,meta,get saved(){return saved},change:v=>handlers.change({target:{id:"evoThemeSelect",value:v}}),system:v=>{mq.matches=v;handlers.media()}};
}
let h=harness(null,true);assert.equal(h.root.dataset.evoTheme,"light");assert.equal(h.meta.content,"#f5f6f8");h.change("dark");assert.equal(h.saved,"dark");assert.equal(h.root.dataset.evoTheme,"dark");h.change("auto");h.system(false);assert.equal(h.root.dataset.evoTheme,"light");h.system(true);assert.equal(h.root.dataset.evoTheme,"dark");assert.equal(h.select.value,"auto");
assert.equal(harness("dark",false).root.dataset.evoTheme,"dark");assert.equal(harness("invalid",true).root.dataset.evoTheme,"light");h.change("invalid");assert.equal(h.saved,"auto");
console.log("PASS: default light, persisted dark, system theme updates, invalid preference, metadata and selector");