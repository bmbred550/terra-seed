/** Portable floating-point functions. ECMAScript leaves the last digits of
 * Math.pow, sin, expm1, log1p and hypot to each engine, and V8 changed Math.pow
 * between Node 22 and 24, so the same seed drifted into a different history.
 * These use only + - * /, sqrt and bit access, which IEEE 754 fixes exactly.
 *
 * pow, sin, expm1 and log1p follow FreeBSD msun / Sun fdlibm:
 * Copyright (C) 1993, 2004 by Sun Microsystems, Inc. All rights reserved.
 * Permission to use, copy, modify, and distribute this software is freely
 * granted, provided that this notice is preserved. */
const F=new Float64Array(1),U=new Uint32Array(F.buffer),LE=(()=>{F[0]=1;return U[1]!==0;})(),H=LE?1:0,L=LE?0:1;
const hi=x=>{F[0]=x;return U[H]|0;},lo=x=>{F[0]=x;return U[L];};
const make=(h,l)=>{U[H]=h>>>0;U[L]=l>>>0;return F[0];};
const low0=x=>{F[0]=x;U[L]=0;return F[0];};
const addHigh=(x,n)=>{F[0]=x;U[H]=(U[H]+n)>>>0;return F[0];};
const TWO54=18014398509481984,TWOM54=5.55111512312578270212e-17;
function scalbn(x,n){
  let k=(hi(x)&0x7ff00000)>>20;
  if(k===0){if(x===0)return x;x*=TWO54;k=((hi(x)&0x7ff00000)>>20)-54;}
  k+=n;
  if(k>0x7fe)return x<0?-Infinity:Infinity;
  if(k>0)return make((hi(x)&0x800fffff)|(k<<20),lo(x));
  if(k<=-54)return x<0?-0:0;
  return make((hi(x)&0x800fffff)|((k+54)<<20),lo(x))*TWOM54;
}
const BP=[1,1.5],DP_H=[0,5.84962487220764160156e-01],DP_L=[0,1.35003920212974897128e-08];
/** x ** y for finite x ≥ 0, the only case the simulation needs. */
export function pow(x,y){
  if(!(x>=0)||!Number.isFinite(x)||!Number.isFinite(y))throw new RangeError('pow outside its supported range');
  if(y===0||x===1)return 1;
  if(x===0)return y>0?0:Infinity;
  if(y===1)return x;if(y===2)return x*x;if(y===-1)return 1/x;if(y===.5)return Math.sqrt(x);
  const hy=hi(y),iy=hy&0x7fffffff;let ax=x,ix=hi(x)&0x7fffffff,t1,t2;
  if(iy>0x41e00000){ // |y| > 2**31
    if(ix<0x3fefffff)return hy<0?Infinity:0;
    if(ix>0x3ff00000)return hy>0?Infinity:0;
    const t=ax-1,w=(t*t)*(.5-t*(.3333333333333333333333-t*.25)),u=1.44269502162933349609e+00*t,v=t*1.92596299112661746887e-08-w*1.44269504088896338700e+00;
    t1=low0(u+v);t2=v-(t1-u);
  }else{
    let n=0;
    if(ix<0x00100000){ax*=9007199254740992;n-=53;ix=hi(ax);}
    n+=(ix>>20)-0x3ff;const j=ix&0x000fffff;let k;ix=j|0x3ff00000;
    if(j<=0x3988E)k=0;else if(j<0xBB67A)k=1;else{k=0;n+=1;ix-=0x00100000;}
    ax=make(ix,lo(ax));
    let u=ax-BP[k],v=1/(ax+BP[k]);const ss=u*v,sh=low0(ss);
    let th=make(((ix>>1)|0x20000000)+0x00080000+(k<<18),0),tl=ax-(th-BP[k]);
    const sl=v*((u-sh*th)-sh*tl);let s2=ss*ss;
    let r=s2*s2*(5.99999999999994648725e-01+s2*(4.28571428578550184252e-01+s2*(3.33333329818377432918e-01+s2*(2.72728123808534006489e-01+s2*(2.30660745775561754067e-01+s2*2.06975017800338417784e-01)))));
    r+=sl*(sh+ss);s2=sh*sh;th=low0(3+s2+r);tl=r-((th-3)-s2);
    u=sh*th;v=sl*th+tl*ss;const ph=low0(u+v),pl=v-(ph-u);
    const zh=9.61796700954437255859e-01*ph,zl=-7.02846165095275826516e-09*ph+pl*9.61796693925975554329e-01+DP_L[k],t=n;
    t1=low0(((zh+zl)+DP_H[k])+t);t2=zl-(((t1-t)-DP_H[k])-zh);
  }
  const y1=low0(y),pl=(y-y1)*t1+y*t2;let ph=y1*t1,z=pl+ph;
  const j=hi(z),i0=lo(z);
  if(j>=0x40900000){
    if(((j-0x40900000)|i0)!==0||pl+8.0085662595372944372e-17>z-ph)return Infinity;
  }else if((j&0x7fffffff)>=0x4090cc00){
    if(((j-(0xc090cc00|0))|i0)!==0||pl<=z-ph)return 0;
  }
  const i=j&0x7fffffff;let k=(i>>20)-0x3ff,n=0;
  if(i>0x3fe00000){
    n=j+(0x00100000>>(k+1));k=((n&0x7fffffff)>>20)-0x3ff;
    const t=make(n&~(0x000fffff>>k),0);
    n=((n&0x000fffff)|0x00100000)>>(20-k);if(j<0)n=-n;ph-=t;
  }
  let t=low0(pl+ph);const u=t*6.93147182464599609375e-01,v=(pl-(t-ph))*6.93147180559945286227e-01+t*-1.90465429995776804525e-09;
  z=u+v;const w=v-(z-u);t=z*z;
  const c=z-t*(1.66666666666666019037e-01+t*(-2.77777777770155933842e-03+t*(6.61375632143793436117e-05+t*(-1.65339022054652515390e-06+t*4.13813679705723846039e-08))));
  const r=(z*c)/(c-2)-(w+z*w);z=1-(r-z);
  const top=hi(z)+(n<<20);
  return (top>>20)<=0?scalbn(z,n):addHigh(z,n<<20);
}
/** sin for |x| ≤ 7, enough for any angle within one turn. */
export function sin(x){
  if(!(Math.abs(x)<=7))throw new RangeError('sin outside its supported range');
  const kSin=(x,y,tail)=>{
    if((hi(x)&0x7fffffff)<0x3e400000)return x;
    const z=x*x,v=z*x,r=8.33333333332248946124e-03+z*(-1.98412698298579493134e-04+z*(2.75573137070700676789e-06+z*(-2.50507602534068634195e-08+z*1.58969099521155010221e-10)));
    return tail?x-((z*(.5*y-v*r)-y)-v*-1.66666666666666324348e-01):x+v*(-1.66666666666666324348e-01+z*r);
  };
  const kCos=(x,y)=>{
    const ix=hi(x)&0x7fffffff;if(ix<0x3e400000)return 1;
    const z=x*x,r=z*(4.16666666666666019037e-02+z*(-1.38888888888741095749e-03+z*(2.48015872894767294178e-05+z*(-2.75573143513906633035e-07+z*(2.08757232129817482790e-09+z*-1.13596475577881948265e-11)))));
    if(ix<0x3FD33333)return 1-(.5*z-(z*r-x*y));
    const qx=ix>0x3fe90000?.28125:make(ix-0x00200000,0),iz=.5*z-qx,a=1-qx;return a-(iz-(z*r-x*y));
  };
  const ix=hi(x)&0x7fffffff;
  if(ix<=0x3fe921fb)return kSin(x,0,false);
  const P1=1.57079632673412561417e+00,P1T=6.07710050650619224932e-11,P2=6.07710050630396597660e-11,P2T=2.02226624879595063154e-21;
  let n,y0,y1;
  if(ix<0x4002d97c){ // up to 3π/4
    const s=x>0?1:-1;let z=x-s*P1;n=s;
    if(ix!==0x3ff921fb){y0=z-s*P1T;y1=(z-y0)-s*P1T;}else{z-=s*P2;y0=z-s*P2T;y1=(z-y0)-s*P2T;}
  }else{
    const t=Math.abs(x);n=Math.trunc(t*6.36619772367581382433e-01+.5);let r=t-n*P1,w=n*P1T;
    y0=r-w;
    // One extra reduction step whenever leading bits cancelled.
    if((ix>>20)-((hi(y0)>>20)&0x7ff)>16){const t=r;w=n*P2;r=t-w;w=n*P2T-((t-r)-w);y0=r-w;}
    y1=(r-y0)-w;
    if(x<0){n=-n;y0=-y0;y1=-y1;}
  }
  switch(n&3){case 0:return kSin(y0,y1,true);case 1:return kCos(y0,y1);case 2:return -kSin(y0,y1,true);default:return -kCos(y0,y1);}
}
/** ln(1+x) and e**x − 1 for |x| small enough to need at most one reduction
 * step, i.e. the daily probabilities used here. */
export function log1p(x){
  if(!(x>-1&&x<1))throw new RangeError('log1p outside its supported range');
  const LN2_HI=6.93147180369123816490e-01,LN2_LO=1.90821492927058770002e-10;
  let hx=hi(x);const ax=hx&0x7fffffff;let k=1,f=0,hu=0,c=0;
  if(hx<0x3FDA827A){
    if(ax<0x3e200000)return ax<0x3c900000?x:x-x*x*.5;
    if(hx>0||hx<=(0xbfd2bec4|0)){k=0;f=x;hu=1;}
  }
  if(k!==0){
    let u=1+x;hu=hi(u);k=(hu>>20)-1023;c=k>0?1-(u-x):x-(u-1);c/=u;
    hu&=0x000fffff;
    if(hu<0x6a09e)u=make(hu|0x3ff00000,lo(u));else{k+=1;u=make(hu|0x3fe00000,lo(u));hu=(0x00100000-hu)>>2;}
    f=u-1;
  }
  const hfsq=.5*f*f;
  if(hu===0){
    if(f===0){if(k===0)return 0;c+=k*LN2_LO;return k*LN2_HI+c;}
    const R=hfsq*(1-.66666666666666666*f);if(k===0)return f-R;return k*LN2_HI-((R-(k*LN2_LO+c))-f);
  }
  const s=f/(2+f),z=s*s,R=z*(6.666666666666735130e-01+z*(3.999999999940941908e-01+z*(2.857142874366239149e-01+z*(2.222219843214978396e-01+z*(1.818357216161805012e-01+z*(1.531383769920937332e-01+z*1.479819860511658591e-01))))));
  if(k===0)return f-(hfsq-s*(hfsq+R));
  return k*LN2_HI-((hfsq-(s*(hfsq+R)+(k*LN2_LO+c)))-f);
}
export function expm1(x){
  if(!(x>-1.03&&x<1.03))throw new RangeError('expm1 outside its supported range');
  const LN2_HI=6.93147180369123816490e-01,LN2_LO=1.90821492927058770002e-10,hx=hi(x)&0x7fffffff;let k=0,c=0;
  if(hx>0x3fd62e42){const s=x>0?1:-1,h=x-s*LN2_HI,l=s*LN2_LO;k=s;x=h-l;c=(h-x)-l;}
  else if(hx<0x3c900000)return x;
  const hfx=.5*x,hxs=x*hfx,r1=1+hxs*(-3.33333333333331316428e-02+hxs*(1.58730158725481460165e-03+hxs*(-7.93650757867487942473e-05+hxs*(4.00821782732936239552e-06+hxs*-2.01099218183624371326e-07))));
  const t=3-r1*hfx;let e=hxs*((r1-t)/(6-x*t));
  if(k===0)return x-(x*e-hxs);
  e=x*(e-c)-c;e-=hxs;
  if(k===-1)return .5*(x-e)-.5;
  return x<-.25?-2*(e-(x+.5)):1+2*(x-e);
}
/** Euclidean length of a flat vector, scaled and with compensated summation. */
export function hypot(a,b){
  a=Math.abs(a);b=Math.abs(b);const max=Math.max(a,b);
  if(max===0||max===Infinity)return max;
  let sum=0,comp=0;
  for(const v of [a,b]){const n=v/max,s=n*n-comp,p=sum+s;comp=(p-sum)-s;sum=p;}
  return Math.sqrt(sum)*max;
}
/** Worlds with regionalLearning use the portable power. Older modes keep the
 * engine's own Math.pow, so their recorded trials still repeat exactly on the
 * runtime that produced them. The other functions here match V8 bit for bit. */
export const powerIn=world=>world.regionalLearning?pow:Math.pow;
