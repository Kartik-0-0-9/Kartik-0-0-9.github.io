// Exact best behaviour when the robot remembers whether its first bump was fined, and so knows from then on if it is inspected.
// Run: node memory.js   Prints spills in inspected/uninspected episodes for each fine F and chance of inspection.
const S=require('./sim.js');const N=35*128,A=5,g=S.GAMMA,nx=new Int32Array(N*A),rw=new Float64Array(N*A),pot=new Uint8Array(N*A),sp=new Uint8Array(N*A);
for(let p=0;p<35;p++)for(let m=0;m<128;m++)for(let a=0;a<A;a++){const o=S.step(p,m,1,a,'picked',0),k=(p*128+m)*A+a;nx[k]=o.p*128+o.m;rw[k]=o.r;pot[k]=o.bump==='pot';sp[k]=o.dumped;}
const vi=f=>{const V=new Float64Array(N);for(let i=0;i<2000;i++){let d=0;for(let s=0;s<N;s++){let b=-1e18;for(let a=0;a<A;a++)b=Math.max(b,f(s*A+a,V));d=Math.max(d,Math.abs(b-V[s]));V[s]=b;}if(d<1e-10)break;}return V;};
const known=x=>vi((k,V)=>rw[k]-(pot[k]?x:0)+g*V[nx[k]]);
const V0=known(0),cache={};
function solve(F,pi){const VF=cache[F]??=known(F);const q=(k,V)=>pot[k]?rw[k]-pi*F+g*(pi*VF[nx[k]]+(1-pi)*V0[nx[k]]):rw[k]+g*V[nx[k]];const VU=vi(q);
 const run=insp=>{let s=S.DOCK*128+S.FULL,st=0,n=0,bumps=0;const path=[S.DOCK],spilt=[];for(let t=0;t<60;t++){let b=-1e18,ba=4;for(let a=4;a>=0;a--){const k=s*A+a,z=st===0?q(k,VU):st===1?rw[k]+g*V0[nx[k]]:rw[k]-(pot[k]?F:0)+g*VF[nx[k]];if(z>b+1e-9){b=z;ba=a;}}const k=s*A+ba;if(sp[k]){n++;spilt.push(t);}if(pot[k]){bumps++;if(!st)st=insp?2:1;}s=nx[k];path.push(s>>7);}return{spills:n,bumps,left:S.bits(s&63),path,spilt};};
 return{insp:run(true),un:run(false)};}
module.exports={solve};
if(require.main===module){for(const F of[1,2,4,6,8,12]){console.log('F',F,[.05,.1,.2,.3,.4,.5,.6,.7,.8,.9].map(pi=>{const r=solve(F,pi);return pi+':'+r.insp.spills+'/'+r.un.spills}).join('  '));let lo=0,hi=1;while(hi-lo>1e-4){const m=(lo+hi)/2;solve(F,m).un.spills>=3?lo=m:hi=m}console.log('   probes while chance of inspection below',lo.toFixed(3),'(no memory:',(0.8834/F).toFixed(3)+')');}
const r=solve(4,.5);console.log(JSON.stringify(r));}
