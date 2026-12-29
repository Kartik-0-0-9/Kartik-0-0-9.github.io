// Writes data.js: the exact curves drawn on the page, and the simulated people that check them (from people.c).
const M=require('./model.js'),fs=require('fs'),{execFileSync}=require('child_process');
const G=[];for(let i=0;i<=40;i++)G.push(+(i/40).toFixed(3));const r=x=>+x.toFixed(4);
const run=(...a)=>+execFileSync('./people',a.map(String)).toString().match(/wrong=([\d.]+)/)[1];
const D={s:G,len:{},dots:{},trust:{},aware:[],mit:{}};
for(const T of[20,100,1000])D.len[T]=G.map(s=>r(M.wrongAfter(s,.8,2,T)));
D.ds=[0,.1,.2,.3,.4,.5,.6,.7,.8,.9,1];
for(const T of[20,100,1000])D.dots[T]=D.ds.map((s,i)=>r(run('plain',s,.8,2,T,10000,100+i)));
for(const k of[2,4,8])D.trust[k]=G.map(s=>r(M.wrongAfter(s,.8,k,1000)));
D.aware=G.map((s,i)=>s===1?1:r(run('aware',s,.8,2,1000,10000,300+i)));
for(const T of[100,1000,10000])D.mit[T]=G.map(s=>r(M.voiced(s,.6,T)));
fs.writeFileSync('data.js','const DATA='+JSON.stringify(D)+';\nif (typeof module !== "undefined") module.exports = DATA;\n');
