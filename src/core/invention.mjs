/** G9: a bounded, property-driven design grammar, not a list of unlocks.
 * Pure functions: candidate generation grants no knowledge, goods or work.
 * New application/head/assembly primitives can extend this grammar without
 * individually defining every combination. All coefficients are game priors. */
export const PURPOSES=Object.freeze({
  cutting:{label:'Cutting and scraping',applications:['seed','bin'],study:'plant',minHardness:.7,heads:['edge']},
  digging:{label:'Loosening soil',applications:['root','sow'],study:'root',minHardness:.35,heads:['edge','point']}
});
export const APPLICATIONS=Object.freeze(Object.values(PURPOSES).flatMap(p=>p.applications));
export const HEADS=Object.freeze({
  edge:{material:'stone',part:'stone-flake',label:'stone edge',principle:'cutting'},
  point:{material:'wood',part:'digging-stick',label:'wooden point',principle:'shaping'}
});
const HANDLES=Object.freeze({compact:{mass:320,leverage:1,precision:1.15},extended:{mass:680,leverage:1.48,precision:.83}});
const JOINTS=Object.freeze({single:1,double:2});
export const INVENTION_RULES=Object.freeze({minProblemHours:40,additionalProblemHours:32,fieldTestHours:2,effortFraction:.055,minimumUsefulBenefit:.09,projectDays:14,adoptionTrials:3,adoptionReturn:.8});
export const newInventionPerson=()=>({work:Object.fromEntries(APPLICATIONS.map(k=>[k,0])),attemptAt:Object.fromEntries(Object.keys(PURPOSES).map(k=>[k,0]))});
export const newInventionCamp=()=>({workHours:0,effortHours:0,project:null});
const finite=n=>Number.isFinite(n)&&n>=0;
export function problemHours(h,purpose){return PURPOSES[purpose].applications.reduce((n,k)=>n+(h.technology?.invention?.work[k]??0),0);}
export function newProblemHours(h,purpose){return problemHours(h,purpose)-(h.technology?.invention?.attemptAt[purpose]??0);}
/** Evidence is reconstructed from paid existing individual work/use and
 * personal prior-day method knowledge, not from a new research currency.
 * Instruction alone gives knowledge but not hands-on material understanding. */
export function principleEvidence(h,day){
  const b=h.technology?.methods??{};
  const has=(id,work,use)=>b[id]?.learnedDay!=null&&b[id].learnedDay<day&&(b[id].workedHours>=work||use>0&&b[id].usedHours>=use);
  return {cutting:has('stone-flake',.8,4),shaping:has('digging-stick',1,4),binding:has('cordage',.9,0)};
}
export function designEvidence(h,design,day){
  const p=principleEvidence(h,day);
  return p.shaping&&p.binding&&p[HEADS[design.head].principle]&&problemHours(h,design.purpose)>=INVENTION_RULES.minProblemHours&&newProblemHours(h,design.purpose)>=INVENTION_RULES.additionalProblemHours;
}
/** Head, handle and flexible joint are composable functional primitives.
 * Material screening and equations determine feasible designs, input parts,
 * leverage/precision trade-offs, labor, service life and workmanship fit.
 * No independently authored recipe/tech ID per combination. */
export function generateDesigns(materials){
  const result={};
  for(const [purpose,p] of Object.entries(PURPOSES))for(const head of p.heads){
    const h=HEADS[head],hardness=materials[h.material]?.hardness;
    if(!(hardness>=p.minHardness)||!(materials.wood?.hardness>=.35)||!(materials.fibre?.flexibility>=.8))continue;
    for(const [handle,l] of Object.entries(HANDLES))for(const [joint,bands] of Object.entries(JOINTS)){
      const stability=Math.min(1,(.72+.32*bands)*materials.fibre.flexibility/(.88+.55*(l.leverage-1)));
      if(stability<.65)continue;
      const power=(.09+.105*hardness)*l.leverage*stability,precision=(.12+.115*hardness)*l.precision*stability;
      // For soil work, precise control aids root digging and leverage aids
      // sowing. In cutting, reach aids seed gathering and control aids bins.
      const uses=purpose==='cutting'?{seed:power,bin:precision}:{root:precision,sow:power};
      const id='design:'+purpose+':'+head+':'+handle+':'+joint;
      result[id]=Object.freeze({
        label:(handle==='compact'?'Compact':'Extended')+' '+h.label+' '+(purpose==='cutting'?'cutter':'soil tool')+' · '+joint+' lashing',
        design:Object.freeze({purpose,head,handle,joint,principles:Object.freeze([...new Set([h.principle,'shaping','binding'])])}),
        inputs:Object.freeze({wood:l.mass}),parts:Object.freeze([h.part,...Array(bands).fill('cordage')]),
        requires:Object.freeze([...new Set([h.part,'digging-stick','cordage'])]),
        hours:1.1+l.mass/600+.35*bands,life:Math.round((32+22*hardness+18*bands)*stability/(.86+.14*l.leverage)),
        uses:Object.freeze(uses),study:p.study,fit:.72+.28*stability
      });
    }
  }
  return Object.freeze(result);
}
export function validInventionPerson(t){
  return t&&t.work&&t.attemptAt&&Object.keys(t.work).length===APPLICATIONS.length&&APPLICATIONS.every(k=>finite(t.work[k]))&&Object.keys(t.attemptAt).length===Object.keys(PURPOSES).length&&Object.entries(PURPOSES).every(([k,p])=>finite(t.attemptAt[k])&&t.attemptAt[k]<=p.applications.reduce((n,a)=>n+t.work[a],0)+1e-8);
}
export function validInventionCamp(t,hours){
  return t&&finite(t.workHours)&&finite(t.effortHours)&&t.effortHours<=hours+1e-7&&(t.project===null||t.project&&typeof t.project.id==='string'&&typeof t.project.actorId==='string'&&Number.isSafeInteger(t.project.startedDay)&&t.project.startedDay>=0&&Array.isArray(t.project.reserved)&&t.project.reserved.every(x=>typeof x==='string')&&new Set(t.project.reserved).size===t.project.reserved.length);
}
/** Selection uses familiar working problems, experienced stock and local
 * trial history. It does not read unobserved future prototype quality or
 * rank theoretical performance equations as if the NPC knew their answer. */
export function designPreference(h,id,r,c,stock,wearPressure=false){
  const d=r.design,p=PURPOSES[d.purpose],work=h.technology.invention.work;
  const need=work[p.applications[0]]+work[p.applications[1]];
  const reachShare=need?work[d.purpose==='cutting'?'seed':'sow']/need:.5;
  const reach=d.handle==='extended'?reachShare:1-reachShare;
  const wearEvidence=wearPressure||c.broken>0||c.productionFailures>0;
  const binding=d.joint==='double'?(wearEvidence ? .24 : -.13):.15;
  const materialExperience=h.technology.methods[HEADS[d.head].part]?.workedHours??0;
  return reach+binding+.12*Math.min(1,materialExperience/20)+.2*Math.min(1,(stock.wood??0)/r.inputs.wood)-.25*(h.technology.methods[id]?.attempts??0);
}

/** Local evidence, not a guaranteed gain: after enough made and spent tools,
 * an observed low work return can make repeated production unattractive. A
 * short initial trial still gets a chance, and all observed knowledge remains. */
export function costlyDesign(c){
  return c.made>=INVENTION_RULES.adoptionTrials&&c.broken>=2&&c.fieldHours>=INVENTION_RULES.fieldTestHours&&c.effortHours>0&&c.fieldBenefitHours<c.effortHours*INVENTION_RULES.adoptionReturn;
}
