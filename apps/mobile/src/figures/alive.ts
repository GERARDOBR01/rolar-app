// Generado por tools/escenas/barrio.mjs: no se edita a mano (decisión 0087).
// Lo que se mueve en los lugares: el neón y el costal del Sótano, el agua del Lago y del mar. Cada pedacito va encima de la imagen, en su
// misma cuadrícula, y trae solo los pixeles que cambian (como los de sprites.ts). `steps`: [cuadro, ms]; 0 es la imagen tal cual.
import type { DayPart } from '@rolar/core';

import type { Place } from './scenes';

export interface AlivePatch {
  x: number;
  y: number;
  w: number;
  h: number;
  steps: readonly (readonly [frame: number, ms: number])[];
  frames: readonly string[];
  colors: Record<DayPart, Readonly<Record<string, string>>>;
}

export const ALIVE: Partial<Record<Place, readonly AlivePatch[]>> = {
  sotano: [
    {
      x: 108, y: 95, w: 12, h: 10,
      steps: [[1,220],[0,900],[1,260]],
      frames: [
        '12~./...4~a5~./...aaa.a4~./..a..a.a4~./..a.aa.aa.../..a.aa..a.../.8~a.../.4~a.4~a../.7~a.a../aa.a..aa.a..',
      ],
      colors: {
        noche: { a: '#D5573E' },
        amanecer: { a: '#D5573E' },
        dia: { a: '#D5573E' },
        tarde: { a: '#D5573E' },
      },
    },
    {
      x: 36, y: 110, w: 30, h: 58,
      steps: [[1,420],[0,300],[2,420],[0,300],[1,420]],
      frames: [
        '30~./30~./30~./30~./30~./30~./30~./30~./30~./30~./30~./.ab.cde.c.fb..g.h.i8~.jk./.abdc..d.l.b..g.himi4~.ji.j.k/.abf.lflf.b.na.ko6~.pop...o/..ana.naop...q.r..s...t...sp.k/..a.nanaopu..q.r.s8~.tuk./...a.nanopu..q.r.s8~.tp.o/.kana.nakp..q..r..s7~.tuk./7~.nopu..q.r.s8~.tp../...a...nkpu..q.r..s7~.tu../..ana.nakp...q.r..s7~.tp.k/...a...nkpu..q..r.s7~.tp../..a4~.nkp...q.r...s6~.tp../..ana.nakpu.q..r..s7~.tp../.n.a.nankpu..q.r...s6~.to../..a...n.apu..q..r.s7~.tpko/..nai.kiovwx...yzy8~.zu.k/..nj.mAmAwy15~.Bj.o/..niA..mAwyz14~.Bj../.nbimAm.Awyz14~.Bo../..bi.mAmAwyz14~.Bko./..niA.m.Awyz14~.B.../..nh...mAwyz14~.B.../..nim.AmAwyz13~.Bz.../..aba.n.ap.q.r...s6~.tsrp.o/...a..n.apu..q..r...s..tstr.../...a.nanapu..q..r4~.st..sroj./.k..a.n.apu..q..r...sts.tsrjo./...a.nanapu..q..r4~.st..sro../...a..n.apu..q..r5~.st.sC.../..k.a.n.ap...q...r5~.stsC..j/...an.anapu..q..r5~.st.sC.../...k...napu..q..r8~.srj../.i.ka.nakpu...q.r...st.stsr.../.kik.nankpu..q..r8~.srj../..ik..nakp...q..r...stst.sr.../..p.nk.pu..q.r.s.t..D.w.v.Cuqu/..pbdclcf.bhn.hih5~.ij..i.../..nlcd.clf.b..g..h8~.i.../.hnb4~.l.f.bnb.n...a.k.o.p.o./.sa..nank..pup.u.q.r5~.sroj./.san.ankou4~.q..r7~.srjo./.sabn..apu...q...r7~.srk../.sa.n..apu...q..r9~.soij/.skba.nkpu4~.q..r7~.sr.../.tknb..naopu4~.q7~.rqu.../.tiafbnbnbna.ko..p4~.u.pkoi../.tk.abfbf...b4~.n.ana.nkoijo.',
        '30~./30~./30~./30~./30~./30~./30~./30~./30~./30~./30~./bc.dec.f.bg..h.i.j8~.ko../bdcd..l.b.g..h.imij4~.ij.k.o./bfl.flfb.n.ak.op6~.opo...k./.nan.aopq...r.s..t...s...pk.o./.n.anaopuq..r.s.t8~.uko../..n.anopuq..r.s.t8~.po.k./anan.akpq..r..s..t7~.uko../6~.opuq..r.s.t8~.pa.../..n...kpuq..r.s..t7~.uk.../.nan.akpq...r.s..t7~.pk.o./..n...kpuq..r..s.t7~.pk.../.n4~.kpq...r.s...t6~.pk.../.nan.akpuq.r..s..t7~.pk.../a.n.ankpuq..r.s...t6~.ok.../.n...a.puq..r..s.t7~.pkok./.aik.iovwxy...zyz8~.uk.o./.jm.AmAwyB15~.jo.k./.iAm..AwyzB14~.jo.../bimAmA.wyzB14~.ok.../.im.AmAwyzB14~.kok../.iAm.A.wyzB14~.o4~./.hm...AwyzB14~.o4~./.imA.mAwyzB13~.zo4~./.ban.a.pq.r.s...t6~.srpo.p./..n..a.puq..r..s...t..stro4~./..n.anapuq..r..s4~.ts..rojo../a..n.a.puq..r..s...tst.srjoj../..n.anapuq..r..s4~.ts..roj.../..n..a.puq..r..s5~.ts.Cj4~./.a.n.a.pq...r...s5~.tsCj..C./..na.napuq..r..s5~.ts.Co4~./..n...apuq..r..s8~.rjC.../k.an.akpuq...r.s...ts.tsrC4~./ikn.ankpuq..r..s8~.rjC.../.kn..akpq...r..s...tsts.rC4~./.n.kp.uq..r.s.t.D..w.v.C.uquq./.bdclcfb.hnh.ihi5~.ji..q4~./.lcdc.lfb.g..h..i8~.o4~./nbl4~.f.b.nbn.a...k.o.p.o.j../an..ankp..upu.q.r.s5~.rojo../ana.nkouq4~.r..s7~.rjoj../abna..puq...r...s7~.rki.../an.a..puq...r..s9~.oiji./kban.kpuq4~.r..s7~.rj4~./knbn..aopuq4~.r7~.quj4~./iafbnbnbnak.op..u4~.p.koij.../ka.bfbfb...n4~.a.nan.koijoj..',
      ],
      colors: {
        noche: { a: '#481B36', b: '#331533', c: '#190D28', d: '#140B24', e: '#0F091C', f: '#291230', g: '#33222A', h: '#402B2E', i: '#4C3133', j: '#5A3C3C', k: '#531E37', l: '#210F2D', m: '#453559', n: '#3D1734', o: '#5F2334', p: '#6B2730', q: '#80352D', r: '#873F37', s: '#8D4A39', t: '#8D553F', u: '#762E2E', v: '#70524F', w: '#7A5E5C', x: '#8D6A56', y: '#8D7A85', z: '#8D81A1', A: '#564465', B: '#8D85B1', C: '#664542', D: '#8D5F46' },
        amanecer: { a: '#822C39', b: '#5C2236', c: '#2E152B', d: '#241126', e: '#1B0E1E', f: '#4A1D32', g: '#5C382C', h: '#734631', i: '#8A5036', j: '#A2623F', k: '#97313A', l: '#3C182F', m: '#7C575F', n: '#6E2637', o: '#AC3937', p: '#C24132', q: '#E8572F', r: '#F4683A', s: '#FF793C', t: '#FF8B43', u: '#D54C31', v: '#CB8654', w: '#DD9A62', x: '#FFAD5B', y: '#FFC88C', z: '#FFD3AA', A: '#9C706B', B: '#FFDBBC', C: '#B97245', D: '#FF9D4A' },
        dia: { a: '#823248', b: '#5C2744', c: '#2E1836', d: '#241430', e: '#1B1026', f: '#4A2140', g: '#5C4038', h: '#73503E', i: '#8A5C44', j: '#A27050', k: '#97384A', l: '#3C1C3C', m: '#7C6478', n: '#6E2C46', o: '#AC4146', p: '#C24A40', q: '#E8643C', r: '#F4774A', s: '#FF8A4C', t: '#FF9F55', u: '#D5573E', v: '#CB996A', w: '#DDB07C', x: '#FFC674', y: '#FFE5B2', z: '#FFF1D8', A: '#9C8088', B: '#FFFAEE', C: '#B98258', D: '#FFB35E' },
        tarde: { a: '#82272D', b: '#5C1E2A', c: '#2E1321', d: '#24101E', e: '#1B0C18', f: '#4A1A28', g: '#5C3223', h: '#733E26', i: '#8A482A', j: '#A25732', k: '#972C2E', l: '#3C1625', m: '#7C4E4A', n: '#6E222B', o: '#AC332B', p: '#C23A28', q: '#E84E25', r: '#F45D2E', s: '#FF6C2F', t: '#FF7C35', u: '#D54426', v: '#CB7742', w: '#DD894D', x: '#FF9B48', y: '#FFB36E', z: '#FFBC86', A: '#9C6454', B: '#FFC393', C: '#B96537', D: '#FF8C3A' },
      },
    },
  ],
  lago: [
    {
      x: 1, y: 172, w: 30, h: 22,
      steps: [[1,520],[2,520],[1,520],[2,520]],
      frames: [
        '30~./26~.aba./30~./7~.ba4~.bab.ab.aba.b5~./30~./..ab4~.ababa.b.a13~./30~./...bababa..baba..bab10~./30~./26~.a.c./30~./21~.b...ac.../30~./...db.dc...e.abd.f4~.dfdf4~./30~./.bc4~.e..gh..g.bi5~.f..dfdf/30~./cghj.ghj.gjgh.gbd4~.fd...bfb./30~./...ghgh4~.gh.ghgcaf.d.fdf.dfa/30~./g9~.h.ga.cabdfdf8~.',
        '30~./30~./14~.ba10~.bab./30~./9~.ab6~.a12~./30~./..baba.ba.bab.a.bab11~./30~./b15~.ab.ab4~.abab./30~./25~.b4~./30~./10~.db4~.db4~.db.ac.../30~./...bdbd.b.ace.gb..fd10~./30~./gh4~.jh4~.g.bd4~.fd..f5~./30~./..ghgh11~.gb..d..fdf.da/30~./g4~.jghghjh..gjgadfdf6~.b./30~.',
      ],
      colors: {
        noche: { a: '#453559', b: '#34274D', c: '#564465', d: '#2A1F42', e: '#70524F', f: '#201736', g: '#7A5E5C', h: '#8D7A85', i: '#33222A', j: '#8D7467' },
        amanecer: { a: '#7C575F', b: '#5E4152', c: '#9C706B', d: '#4C3345', e: '#CB8654', f: '#3A2639', g: '#DD9A62', h: '#FFC88C', i: '#5C382C', j: '#FFBE6D' },
        dia: { a: '#7C6478', b: '#5E4A68', c: '#9C8088', d: '#4C3A58', e: '#CB996A', f: '#3A2C48', g: '#DDB07C', h: '#FFE5B2', i: '#5C4038', j: '#FFD98A' },
        tarde: { a: '#7C4E4A', b: '#5E3A40', c: '#9C6454', d: '#4C2D37', e: '#CB7742', f: '#3A222D', g: '#DD894D', h: '#FFB36E', i: '#5C3223', j: '#FFA956' },
      },
    },
  ],
  hamaca: [
    {
      x: 154, y: 152, w: 40, h: 20,
      steps: [[1,480],[2,480],[1,480],[2,480]],
      frames: [
        '40~./a..ba..cac...d...cd...a17~./40~./..aca4~.c...a.c...d10~.ad.a..dcdc/40~./10~.d...ad...cad.a..ea12~./40~./6~.c.b.acac6~.adadfd..ada.d.c..dfd/40~./.da...c6~.d..ad4~.adfa11~.d../40~./...c..ac4~.acad16~.adfd..f./40~./6~.ac4~.d..ada8~.d.fd4~.fd..a./40~./5~.c..dc.df4~.da4~.dfd.fdfadf.d5~./40~./..a16~.d..fd..fdfdfd.f.dfda./40~./.d4~.ac4~.ada.dfdfad.adafdad.f.dada...',
        'a.c10~.a26~./40~./4~.cdc.ad.cd...afd..a..da.df..ad7~./40~./...bac5~.ad.c4~.dcd.a...ea...dadf..d./40~./4~.cacdcd4~.c5~.d8~.ad..fda...f/40~./5~.dc4~.d5~.fada.df..a.dada.dfa..f./40~./.d...a..cd...ac.dacdc..dc4~.a.cd7~./40~./10~.d.ca4~.fa...d.fda6~.d.a.f./40~./8~.cd6~.c...d4~.afad5~.afcdca/40~./5~.d..cd5~.fdfd..fdfd.f.dadf.a6~./40~./..a5~.c..dcad9~.afdfdafdfadaf.../40~.',
      ],
      colors: {
        noche: { a: '#7A5E5C', b: '#52758F', c: '#8D7A85', d: '#8D7467', e: '#70524F', f: '#8D6A56' },
        amanecer: { a: '#DD9A62', b: '#94C097', c: '#FFC88C', d: '#FFBE6D', e: '#CB8654', f: '#FFAD5B' },
        dia: { a: '#DDB07C', b: '#94DCC0', c: '#FFE5B2', d: '#FFD98A', e: '#CB996A', f: '#FFC674' },
        tarde: { a: '#DD894D', b: '#94AC77', c: '#FFB36E', d: '#FFA956', e: '#CB7742', f: '#FF9B48' },
      },
    },
  ],
};
