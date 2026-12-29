// Road paths for the made-up riders of the demo and the preview, as encoded polylines. Made once with OSRM from OpenStreetMap data (ODbL).
import { distanceMetres } from './journey.ts'

export type Place = [lng: number, lat: number]
/** Reads an encoded polyline. */
export function decode(text: string): Place[] {
  const out: Place[] = []
  let [i, lat, lng] = [0, 0, 0]
  const next = () => {
    let [value, shift, part] = [0, 0, 0]
    do {
      part = text.charCodeAt(i++) - 63
      value |= (part & 31) << shift
      shift += 5
    } while (part >= 32)
    return value & 1 ? ~(value >> 1) : value >> 1
  }
  while (i < text.length) {
    lat += next()
    lng += next()
    out.push([lng / 1e5, lat / 1e5])
  }
  return out
}

/** The place after a share of the way, from 0 to 1. */
export function along(path: Place[]): (share: number) => Place {
  const far = [0]
  for (let i = 1; i < path.length; i++)
    far.push(far[i - 1] + distanceMetres({ lng: path[i - 1][0], lat: path[i - 1][1] }, { lng: path[i][0], lat: path[i][1] }))
  return (share) => {
    const goal = share * far[far.length - 1]
    const i = Math.max(1, far.findIndex((d) => d >= goal))
    const f = far[i] === far[i - 1] ? 0 : (goal - far[i - 1]) / (far[i] - far[i - 1])
    return [path[i - 1][0] + (path[i][0] - path[i - 1][0]) * f, path[i - 1][1] + (path[i][1] - path[i - 1][1]) * f]
  }
}

export const ROADS = {
  falcon: [
    "cwvvCoz~wKJGBCq@mAGMOWKUACMYUe@Qa@?CcAcCESWgAI]AIS}@a@gB]kAWw@D_ABa@@]@YB]Bi@@a@B[Fu@DeBLuBJS?SFc@H}@DU\\k@B?@?B?@A@C?A?Ct@EPGlDiB_CwEeAuBcAuBoAgCRItAgAv@s@jAkAd@i@X[V[f@s@bAyAT[Ve@Rm@Fs@?Q?WBaA@O?k@?w@C{@Ag@C]Ca@_@uCIk@NEvAu@r@[BASk@IYIUIYY}@C@GBw@\\GDYL",
    "_svvCqnbxKXMFEv@]FCBAr@[BAnAg@bBu@JEjAg@\\MRKBA\\OZMt@[FERInF_CJE|@hFfCk@|D_BRKdGgClAg@n@YjCmANIZS|As@l@Lb@RFFJJR\\Xh@HRVn@f@hAHR`@`@f@Yv@_@FEHCz@c@^KB?BANEp@KHAJAz@QzBY`BYDAzAWb@GZGNCj@IvB]pBY`C]LARC`CYxCWbG_@tMw@pEY`AI|E_@v@Gh@EbAItC_@p@MREJALCXEh@E\\Ab@CbIm@`JkARCpKcApBSjLmApAAn@@jAD~EhAjBb@rD|@RDP?PC`@KDCNCL?^JLNHRBTCTCJL^t@f@dBnARN|CzBFBPLVRd@ZhFrDrAbAhBzArBfBvBbBJUjE}AHErAg@",
    "ulmvCezbxKsAf@IDo@{Bo@gCm@aCu@qCe@iBSYYEgCM_DUmFc@cBKwHc@g@Ci@?CJIJQNGBOBMAMCMGMMGQCQ[Ma@KmCs@wG_BuA[kBIaAAm@Re@DcIv@GHMJMNKNKRIVIZKv@F|A\\dNF|A[@GcBCu@KwDQmGE}AC}@OwEC{AMwE]cJGgBYoJIyBIoCCaA@sAAeAC}@KyAIi@Ke@Mk@SkBE[Iu@KkAIkAIuA]sFCi@Gs@Eq@G{@Co@Iy@e@{DKi@G[G]s@wFS{Ag@iD_@eDi@aDkAoIaAgHw@}E]uB]aCYuAWu@Ue@o@{@k@w@W_@w@cAGGVSx@qAt@cBw@iA",
    "kcqvC}nixKv@hAu@bBy@pAOZGGKMk@u@a@i@sF}H{AsBaAoAu@gAqAkB_AqAo@{@CGCWAUD]Pg@Jw@rBsEnBiEe@YKXs@`BIPc@~@[l@IRc@fA}@xBaAa@",
    "_`rvCwijxK`A`@cA`Cg@lAq@|Aw@rBs@dBaBzDUd@h@\\zBsFdCoGd@g@`@eALQJGHAQf@_AvBe@jA}EpL}DxJmDrIyAnDGPGNs@dB{A|CgAdB}@lAk@p@A@YZe@f@qApAgAr@sAn@eBn@_HrBkBd@[HoC`A]NUJc@PEBsEhBsA\\mAZyCv@]LqCbA_Cl@gCt@y@TwA`@KDgF`BMDeDbAiAVuA^eAZ_I`CaARa@LYHSDSBO?QCUIOMMQKWGWAQAM?M@MBMDKDIFILMNMHGBCBGFQHg@A[Kw@]sAK}@]qAKk@Io@G{@?O?KAMOa@Ag@IUKOCCGA}@AuGK}@AWFQHGFGDKBI?IAGCGECGYMGAq@A]AkCEyBE]IYMQQYKUKC?E?C@EBCBc@p@GDGBo@x@SXQTS\\kAnBs@pAkAnBKNMPKP[UQOa@[OIcE{B_DiB{CcBoDgBgDkB}CiBgDqBSKeFqCoFsCcFsCIEIGUMaH{DOIOOKQGQEOKq@EUCIAGMUMSQUQSi@e@g@]m@a@k@a@g@]]Wm@c@QDIBKBGDMFq@jAaChEqA`CmElImExH[h@q@lAWb@Wb@s@T]@YAYISSQSIUGY?a@Js@Lq@?y@Sw@g@q@Ws@qCqBsAaAUQ{EoDs@k@YU_CaB[UeCgBeAgA_@]_BaBc@e@eByAc@_@i@e@gByAiEkDaDkCSQeByAs@m@WUy@s@KMUWMQQYm@_AuA}B]g@s@iAGKu@mAcA}AQ]o@kA]k@{BwDaC{Do@gAe@u@Qa@CSGs@eBoCSYo@gA]k@aDqFw@m@GGs@gAoByC}DgGU_@mAqBGIaEyGQYa@s@_@o@MQGI}F}JiFwIaDmF_DmFmD_GS]wCaFgDqF}G}JyImM}@qA_CiDi@s@g@s@eA{AKOMS[e@{CaEURuAvAsAlAp@z@_BvA",
    "ihbwC_}oxKgC|Bt@fAbAzANR`ArA`CgB\\[PM\\]j@fAmA`AyBzAyBfBWRgAz@u@TwB`Bo@d@_GjEiB|AmBzAWPc@\\e@Z]TkCzBgA|@iCtByAhAwBjBq@l@m@h@yD|CgChBq@b@c@XqAp@y@Vi@N[FuAVo@Lg@T[D[HMJMNMVCLCJCd@d@xH?x@l@~LLfABXBF@F?HCFEF|B|CxApBvAlBtAjBxAnB|AtBxAnBvAlBvAlBxApBxAnBnBjCC|@CnAEpCGlCG~CK`EKtEc@b@kAhAkAhAmAfAoB|AfAtAbBtBnAlBXb@Z\\VBLJJNDT?TCH?BGLIHKFKBM?OCOIIFQJq@l@cBbBiItHa@\\ABmIxH]X?HAFCDEBE@E?GAONmElEm@f@}BxB_@^k@Xi@Rm@Nq@DUFSJk@d@i@h@e@p@e@z@QR_@l@Qp@BN?NANEJGJKHKDK@K?MAIEQTOTiA`B_AvA}@pAaAxA_AtAcAxAcA|A_AtAeAxA_AxAaAvAeA|AaAxAmAjBc@r@Yf@_@l@GJw@`Aw@hAQVc@n@kDhFkFbIlB`B]f@aAtArAlAjAfAPrBRtB@NPjBPrB{@xAcAbBlAdAtAjAf@`@h@d@vAlAvAjAh@b@"
  ],
  markhor: [
    "_spvCynvxKDb@BRHl@L`AP|AD^PvANnAThB?DVCBTLbAx@pHb@zDLhAr@tGz@MHl@kFr@sEn@{F`A_@DcH|@wGdAm@FUDcDf@wDh@MBG@cBV_AN]DgALs@HITMNA@A??`@Bd@NpAZvCpCvUjClTj@fFb@lDFp@r@lG`@jDvCvVp@`GjA|JFZDVJZPb@NFNJHNDR?TERKNQLUBUCKGKIGMy@L_ANqCb@sF|@e@HcBVa@FoCd@}KfBI@yAT{@N}@NsBZe@HUDsCb@_BTuARg@HaANA?KBmC^g@H]FgBXiB\\_Cf@sE`AsAXg@Nq@\\{@l@g@d@y@x@uClDoB~By@|@i@h@YRa@Pk@X_@Pa@FoDFeAD_@B]FQFKDOLMJOPSVs@`AMTGFKNMJIDGDo@RqDtASFi@J_Dj@a@H}@Xq@Xa@NeAr@e@XwClB_Aj@ORCVBZJN^n@N^Vl@Vp@DJP^|@jBBDVh@HP^v@FJLV`@v@`@t@NVR`@`@v@Vf@FJNV@DTb@Vf@FNZl@FNNXHRaKtFTh@Zp@uBvA_ExB~@rBN^",
    "ervvCgolxKO_@_AsBkB`Aw@cByF|CMJgGuNWm@}C{GOWIGI?E?OBaAv@aAXMLgBxAu@j@SPsH`GIFGDQPOJ_@Zi@`@KBcDbCyCxB{BbB[Xa@d@]d@[`@g@|@e@fA_@~@CTe@tAmAtDUp@Yz@o@|B}D`MkAvDYv@Uf@qA~BwDhH{AlCS^ARC`@BZ@FBJlAx@~DnCf@^h@\\vClB`C`BtBvAfBnA\\EdAS"
  ],
  chinar: [
    "qk_wCs_mxKcExCFJP\\HNT`@^v@fDnFl@~@DHz@rAJP`CjDr@jAr@lAlCpEJP`@p@lArBnB`DXb@vBlDnCzE~@xAPVnBbD`@n@v@jAjAhBzA~B|@rAJPbAjBlB~Cj@`AXb@_@\\UWMQiAn@k@f@k@l@MHKHa@DODSLQRCRB\\Ah@?b@IJEv@AJA`@Ad@L\\JZE\\YnAONSf@o@pA[j@v@h@b@Z`@X|AhAXe@JQLWp@iAPL{@xAEJu@nAu@tAk@`AU`@EFg@f@k@t@CDkB~Bq@hAUhAA~@FtFZrN?ZDhI?Xa@rIC`AWxF_@tHO|CQjFMhEMrACZCVKhBE~@Cv@GjAE`AQ~EGdAkAvVCb@Ed@A`@I|AAPQpFg@|KEn@JNAf@GpBMpCEfAAPTAxAGnDK@j@{DJc@Lk@^NVPRhAp@"
  ],
  eagle: [
    "{ruwFxjqbMkDxKENQj@M\\sDdLg@~AIVLHHDtA~@BBJFHWh@aBbBmFlAwDH[IGcBkAKGKGkAy@_@UOIOIoAy@YOIGKGw@i@m@a@IGIGgBeAIGMIaBgAKGIGeBkAKIIEeBiAKGKGMIuA}@KGKIa@WeAq@OKSMCCcBgAKIIGgBiAIGMIcBiAKGKGaBiAMIKGeBiAKGKI[SiAu@KGKGeBkAIGq@c@_Am@MI[SIGiAu@KGKGKIwA_AECGEIGm@_@w@i@IGMIcBgAKGMIoAy@UOKIIGeBiAIGMIeBiAQMUOgBiAIGMIk@_@y@i@SIKZCFWz@ELY|@m@jBoBdGIXITa@pAEL}A~Ei@fAEJCDCBEBC@A@IDULE?C@C?C@GDEBGFCDEHEHCFSh@CFCBA@A@E@G@E?a@?M@O?O?c@?O@}@?M?O@eCBO?M@eC?O?Q?}@@eA@M@I?wABO?]@E?O?M?Q?yB@M?M?eCCK@OAaCEO?MAcCCMAQ?_CEM?Q?aCEM?SAMAGAEAGCIC}@i@SMSMcAo@e@]IEMIgBiAIGKGuA{@QMKGKGiBmAGCKKwA}@QMKIIEgBkAIGMGi@]_Ao@QKSMiBoAIEKIw@i@[SSMKIKGgBkAIGKGoAy@UOKGMIeBkAIEMIgBkAIGKIk@_@}@k@SMHWxEeOHWJYt@}BlA{Dr@{B`@oAHWPM@ELe@FUFSJu@Fc@?UHa@",
    "sx|wFt{mbM??BQDQDMDODOHQFOTc@d@_AHQFOFOFSFUFWHYFYd@aCLu@RaAHc@DUDQDMHWBKBIHQFQHOHOHKJKHGLGHEHEJENCJCr@KJCJCLCJENGJIPKNKJKHKHIFKf@_AZm@HADEHIFGRMFENMLKJIPQPQPSr@y@FIFKLJfBhAJFHFhBlAHFHFhBjAJFFFhBjALFBBBBVPHDXRl@^TNNJ\\TlAv@JHJFfBjAFDHFfAr@`@XLFHFhBlAHFJFfBjAHFHDhBlAJFJHfBjARLFQZ_AxAuEHWFSjBcGHUPg@FQlBeGFUHSnA}D`@qAJ]JYdDiKHUNJn@`@z@j@HFJFjAv@ZRJFHF^TfAp@JFHFpAx@TNJFHFbAp@`@VJHJFdBhAJFJHDBj@`@TN\\THFJFbAp@`@TJHHFTNpAx@JHHDfAv@\\VHDJHfBhAHFJFx@j@LH\\TJFJF\\TJHX?@?DA@?@ABA@CBCDQ?Q@S@SDm@@K@KBMBIBKdA_Db@uArB{Ft^{gAzGqSlDuKrCyIr@uBj@eBTo@L_@z@gCDKDM^iAd@k@HKBGDK^iATk@Vg@@CHOj@q@Z[JMPURSbBeBhFuFhAiAnAoAn@o@HIFGDGFGLMj@k@PSl@m@NODETYXFXBFAXCRB~ARxAPv@LPBN@v@LP@NBrDb@zC\\NBPBL@l@HhALhBVJ@N@`@DjANz@Jf@FnBTD@TBL@j@JDBF@DUX_C`@sDDg@Ba@Fk@h@sED_@Hm@xBmRZkCPkBVwBDYBUF[D_@FW^kANu@FUHWHYHUHUHOFMHKHIHGJGLGXMPCLAL?J?NBJBJDJDLHJHLLLLRRf@\\TRPNPLPLRJRLpAp@hBz@d@Vf@VtA`@~D~BTJRLPJRNRLPLRNPLRNPNPPPPNNPPNPzKrMRVPRNRLPLRLRNTLTLRLXLTJVJVJVJVJXHXJZHZHXFXFXh@nCr@dERhAvBdMF\\FZFXH\\FVHXHZJXJXHVLXL\\LVRb@hB`ELVLTJVNVPXLPJRPT|@tANVLRNRNTLRNVJTLTJRLVnBdEpB`Ex@bBz@~Ax@~Az@~Ar@tAr@rAp@rAr@pApFvJhEzGdCjDnChDtB`CnA|AhAnA^b@d@f@\\\\XTz@p@r@d@z@`@v@Vr@PrAVr@Rx@\\nFfCdHfDnAl@dK|EjB~@pCvAJTtC|AfAl@p@f@bA|@^RNHPH`CfAtBt@LBPFRFjAX`ARxDt@z@NRDBX^bE\\xDNlBAfAG|DGpD?TP?D?pH}@NCv@ILCpAOhJgANCLA`Hy@JALCzJiADAPEJEDAnBUpC]NCLAfGu@NAHA|KsALCJAlGu@RCBUJs@X_CBUBSf@uDFm@Fe@PmABYBSBQ^qCFe@h@gEVuBJ_ADSBSPsA\\oCp@oFJ{@@E@MBQBQJu@\\qC@GDY@G@GR}ALeADYDYDwARkH?U@OFmDDqB@U@UDyBJ}EBaBBmA@SBoA@UDmBNwH@K?SN@j@BjAFN@J?zCNb@@J@F?@?"
  ],
  shaheen: [
    "kcqvC}nixKv@hAu@bBIl@?f@D^DZXf@zAtBR`@Xv@VxAb@lC\\nBt@|ElBvMf@bDb@hDVlCBPBT^vCx@pFNpAXtBf@jEDp@\\|FJfBRvCDd@HhBJhAN|@T|@`@jBLj@Fb@Hn@Ft@D`B@`@@\\DzAFlCFlABdADxALpF?H@xA@\\DxBBt@T`JBdARp@FLHLPPPNNJ\\D|Dc@`BQb@@l@FpAAn@@jAD~EhAjBb@rD|@RDP?PC`@KDCNCL?^JLNHRBTCTCJL^t@f@dBnARN|CzBFBPLVRd@ZhFrDrAbAhBzArBfBvBbBJUjE}AHErAg@"
  ],
  ravi: [
    "_svvCqnbxKXMFEv@]FCBAr@[BAnAg@bBu@JEjAg@\\MRKBA\\OZMt@[FERInF_CJE|@hFfCk@|D_BRKdGgClAg@n@YjCmANIZS|As@l@Lb@RFFJJR\\Xh@HRVn@f@hAHR`@`@f@Yv@_@FEHCz@c@^KB?BANEp@KHAJAz@QzBY`BYDAzAWb@GZGNCj@IvB]pBY`C]LARC`CYxCWbG_@tMw@pEY`AI|E_@v@Gh@EbAItC_@p@MREJALCXEh@E\\Ab@CbIm@`JkARCpKcApBSjLmApAAn@@jAD~EhAjBb@rD|@RDP?PC`@KDCNCL?^JLNHRBTCTCJL^t@f@dBnARN|CzBFBPLVRd@ZhFrDrAbAhBzArBfBvBbBJUjE}AHErAg@"
  ],
  earlier: [
    "cwvvCoz~wKJGBCq@mAGMOWKUACMYUe@Qa@?CcAcCESWgAI]AIS}@a@gB]kAWw@D_ABa@@]@YB]Bi@@a@B[Fu@DeBLuBJS?SFc@H}@DU\\k@B?@?B?@A@C?A?Ct@EPGlDiB_CwEeAuBcAuBoAgCk@gAc@{@a@u@i@gAeDmGm@mA_AeBGOiEwHcE{HyCgFcDsFcD_Gk@_AgCyEO]Qa@aAkBQ[OWm@iAYg@W]OOMISOaAi@YSu@a@QIa@SWMgBaAoCoA}CkA_@MiBo@s@WmBs@oBs@OGm@Ue@Ow@YgC_A_A_@c@QgA[[GMC[By@Da@DW?KCUCg@QmA]CAuAa@wDeAEAWIiA[QGyC{@mBi@mBg@mBi@iFwAaD}@MEwCw@u@SKEBKVmAZ{AZ{A?C\\yAZ{A@A\\aBXsADSRaADUTeADOXuAVgABM\\aB^aBXsAZwAVsA^yANm@Pa@h@o@u@wAi@eA[s@Ws@m@cBw@sBKOFOXq@ZgAx@cB~@_BP]H_@Dg@?[G[O[U[KWIc@Aa@Dg@Lw@Hm@Aa@Mg@We@]e@_B}Am@_AsAaAUQ{EoDs@k@YU_CaB[UeCgBeAgA_@]_BaBc@e@eByAc@_@i@e@gByAiEkDaDkCSQeByAs@m@WUy@s@KMUWMQQYm@_AuA}B]g@s@iAGKu@mAcA}AQ]o@kA]k@{BwDaC{Do@gAe@u@Qa@CSGs@eBoCSYo@gA]k@aDqFw@m@GGs@gAoByC}DgGU_@mAqBGIaEyGQYa@s@_@o@MQGI}F}JiFwIaDmF_DmFmD_GS]wCaFgDqF}G}JyImM}@qA_CiDi@s@g@s@eA{AKOMS[e@{CaEURuAvAsAlAp@z@_BvA",
    "ihbwC_}oxKgC|Bt@fAkD~CFL}DrDZ`@\\d@??~@rALRNKtBcBdBwA`FwDhA}@dAcApDkDtAuAp@k@bAeAz@iAdCmDdAuAn@_AnBiCfG{Iz@qAv@iAFIj@_Ap@iAzBmDfCgDLO`B{B|@{AhDaFfCaDvAiB`D_EpCuDpAiBdAqAnDwC~AmAn@g@tLuJ`@]dCmBTOTKXMNCPARCVCLAf@GT?VC\\IFCNE`@KVK\\QlDqBhIgFvA}@dBgAdOuJfEmC~@c@fAs@HEfJ_GfNsJRc@JUHYBWDYB]CiC@aC?YFqAAcCSc@CoAS{GAoA?_A?_FAmG?qA@}@Bk@@C?ABAB?z@z@FVT|@@FBABEBIFiGbAFF?nBH?c@DqBAk@@Q?GCOLaGDmABwA@_@FYPw@z@_DBGDKBIFe@BeDJeINiHB}BFuCAGBeABuCBqBB[RDK`FAhBBHBJFDvEPbA@dABfA@^CXINEDAFAF@H@FD^Pb@Fx@@zCBvCF~ABnCFd@?f@Bh@@lEJfEHbCSxC[bLyA|C]bBSbFm@nC]|Dc@nBShC]fAQ`Aa@l@e@l@u@^w@\\mAFc@D{@?o@Gm@Mu@i@aC{@mDWqAWcB]yBKmA@oAFu@P_ARu@Zq@t@gAnAkAbBy@rB]\\GvK{ArPaC|MmBdDc@hF}@hDm@pDo@tAQvB[vCe@tB_@hC_@fAQxCe@hEm@rDq@`AQ\\]FWNQJKNELCN?TDRLNPHX@ZCNCNQX@r@?VF|@pClVpDvZtAfLrBrQ~@vHDd@Hl@Ff@TbCHh@J\\XZLHDDNNHTBVAVGVOREXAb@Dl@b@pD|@rHNpA|@lHZjCTpBp@lF@PPp@LFBDDDT?jBUhEm@dJkA`@\\ZEnDk@tASfAQpBYPCn@KxAUdC_@zAUf@GdC_@vCc@rASVxB\\pCRdBHn@Fj@`@bDJ|@R`BJ`AF\\\\tC",
    "_spvCynvxKDb@BRHl@L`AP|AD^PvANnAThB?DVCBTLbAx@pHb@zDLhAr@tGz@MHl@kFr@sEn@{F`A_@DcH|@wGdAm@FUDcDf@wDh@MBG@cBV_AN]DgALs@HITMNA@A??`@Bd@NpAZvCpCvUjClTj@fFb@lDFp@r@lG`@jDvCvVp@`GjA|JFZDVJZPb@NFNJHNDR?TERKN?LCp@HfA^~Cz@hHHf@@V@X?NEJILMXAT@`@J`AP`BZtCt@hG|AxMl@|EPzA~@nHFh@Dn@J~@L|@Hd@t@jG^dCFXLPNRLj@Hl@l@|DRpAVpAVrAJt@Bl@?l@Gz@Kr@Md@]v@s@~AmAnCc@~@g@dAc@|@Sb@CDq@nACFWb@y@vAm@tAc@hAaAhDK\\Ut@yEdK_EbJO^O^sAzCw@fBWp@N@JLtBzCfErFLNzKlOtAfBzAtBR`@Xv@VxAb@lC\\nBt@|ElBvMf@bDb@hDVlCBPBT^vCx@pFNpAXtBf@jEDp@\\|FJfBRvCDd@HhBJhAN|@T|@`@jBLj@Fb@Hn@Ft@D`B@`@@\\DzAFlCFlABdADxALpF?H@xA@\\DxBBt@T`JBdARp@FLHLPPPNNJ\\D|Dc@`BQb@@l@FpAAn@@jAD~EhAjBb@rD|@RDP?PC`@KDCNCL?^JLNHRBTCTCJL^t@f@dBnARN|CzBFBPLVRd@ZhFrDrAbAhBzArBfBvBbBJUjE}AHErAg@",
    "ulmvCezbxKsAf@IDo@{Bo@gCm@aCu@qCe@iBSYYEgCM_DUmFc@cBKwHc@g@Ci@?CJIJQNGBOBMAMCMGMMGQCQ[Ma@KmCs@wG_BuA[kBIaAAsABuJbAsBRcMxAu@JsGv@}Fj@y@Rc@F[Dc@D_@Be@DmAJcBLcAHmAHoGd@eBHw@FwBRiJ`@g@BiDPcDTG@w@FsANqC\\C?OB{Dh@w@Jk@JI@MBK@s@L_En@mAV{En@YDq@Ju@R{@^EBEBeAl@YNOHWDiCpAOJOFgB|@sDbBuCnAuAl@q@VEDGBI@G?GAGCEEEGCICIOKOGQGQCSAQ@iGpAK@cGvAi@Pi@Ps@XgEzAyBv@gA`@qBn@EBODm@XMDSJwBz@QHcFtBe@Rq@Xa@s@O[i@iAWUwB~@mCrAWHaBt@uAn@sCrAMFC@g@T{@`@]NOHoAt@SLEBMDiBp@_B`@g@LqBd@UDqBf@_@Jy@Pi@JKBYBW?[?]C_@EYGYGo@Wq@a@i@]UGSEOAMBKDc@TWPo@d@wGzEe@\\EDWAwJcFu@c@yDqBmEsC_@k@cBgCcCsDsCmC}CiDuA_Cq@_Aw@cA{BcDeB}BoAeB}A}BcB}BaBwBkA_Bg@Sc@AW@e@f@]^i@`@_@Xe@Rg@Lm@NaCb@WD{FdAaEv@o@Ha@B]?{@@a@@_@@[?aHJmDJ{DJ}@@oBFoAB{CNsHP{DJ_ELqCk@a@GgBWu@OaAK}AGwACyAFsDOoBIgCCgc@o@wDIiD?cA?gFDmBEq@AeGU_AE_@CcBCwNSqACi@AM?aECaAE[CM?IAWCMCQCSEi@Oc@U_Au@{@o@_CgBcB_B]Y_@WsAiAsDeDaAo@y@i@aFiEmC{BWOc@MWBUDSHQJQNc@l@_DxEKNKN}CzE[f@mFfIcAvAcA~AMIYQ]SYKWK_@GWE_@CYA[?K@e@?WBWFQDQFg@Ti@XOHKDO?UCeCmCeEmEsAoAcHkGLQj@y@e@_@oAeAe@c@t@gAg@e@"
  ]
}
