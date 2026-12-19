/* ============================================================================
 * MDCU & POSN Study Radar — SSOT Seed Database (As of 2026-12-07 / 7 ธ.ค. 2569)
 * Source of Truth: D:\MDCU\mdcu_master.md & D:\MDCU\mdcu_current_state.md
 * ============================================================================ */
(function (root) {
  'use strict';

  var SEED_STATE = {
    schemaVersion: 1,
    meta: {
      updatedAt: '2026-12-07T15:10:00+07:00',
      updatedBy: 'antigravity-ssot-init',
      deviceLabel: 'MDCU SSOT Seed',
      revision: 1
    },
    settings: {
      theme: 'light',
      activeDateOverride: null, // null = live Asia/Bangkok date
      posnBranch: 'A',          // 'A' (7 clips + Waves self-study) | 'B' (100% self-study 3 steps)
      mathGatePassed: false,    // 21 ธ.ค. 69 Math Prerequisite Gate before EM
      campFreezeActive: false,  // Quick toggle when inside POSN Camp 2 / EYPT
      pausePeriods: [
        // Pre-scheduled POSN Camp 2 freeze window (editable by user)
        { id: 'posn_camp2', label: 'เข้าค่าย 2 สอวน. ฟิสิกส์', start: '2027-02-27', end: '2027-03-21', enabled: true }
      ],
      mvdDays: [] // Array of 'YYYY-MM-DD' dates marked as Minimum Viable Day (15-20m Vocab/Error Log)
    },

    /* ------------------------------------------------------------------------
     * 1. MASTER COURSE INVENTORY (23 Operational Tracks — Exact SSOT)
     * ------------------------------------------------------------------------ */
    courses: [
      {
        id: 'posn_rotation',
        group: 'สอวน.',
        subjectKey: 'POSN',
        name: 'POSN: Rotation',
        done: 2,
        total: 5,
        unit: 'EP',
        hoursPerUnit: 3.0, // Remaining 3 EP = 9.0h @1.0x (video + derivation)
        speed: '1.0x',
        phase: 'P1',
        windowText: 'จบ 9 ธ.ค. 69',
        prereqId: null,
        note: 'วันละ 1 คลิป: 7 ธ.ค. EP3 → 8 ธ.ค. EP4 → 9 ธ.ค. EP5 จบ 100%'
      },
      {
        id: 'posn_thermal',
        group: 'สอวน.',
        subjectKey: 'POSN',
        name: 'POSN: Thermal + Topics 1,2,8',
        done: 0,
        total: 7,
        unit: 'คลิป',
        hoursPerUnit: 4.36, // 17.5h video + 13h problems = 30.5h across 7 units
        speed: '1.0x',
        phase: 'P1-P2',
        windowText: '10 – 20 ธ.ค. 69',
        prereqId: 'posn_rotation',
        note: 'ต่อด้วย Math Prerequisite Gate (21 ธ.ค.) ก่อนขึ้น EM'
      },
      {
        id: 'posn_em',
        group: 'สอวน.',
        subjectKey: 'POSN',
        name: 'POSN: EM + Topics 6,7,9',
        done: 0,
        total: 7,
        unit: 'คลิป',
        hoursPerUnit: 4.93, // 17.5h video + 17h problems = 34.5h across 7 units
        speed: '1.0x',
        phase: 'P1-P2',
        windowText: '22 ธ.ค. 69 – 7 ม.ค. 70',
        prereqId: 'posn_thermal',
        note: 'ต้องผ่าน Math Gate (21 ธ.ค.) และจบก่อนสอบ NETSAT 1/70 (9–10 ม.ค.)'
      },
      {
        id: 'posn_osc_optics',
        group: 'สอวน.',
        subjectKey: 'POSN',
        name: 'POSN: Osc, Waves & Optics',
        done: 0,
        total: 9, // Branch A: 7 clips + 2 self-study problem blocks (Branch B switches to 6 blocks / 21h)
        unit: 'บล็อก',
        hoursPerUnit: 3.11, // ~28h in Branch A
        speed: '1.0x',
        phase: 'P1-P2',
        windowText: 'จบคลิป 21 ม.ค. 70',
        prereqId: 'posn_em',
        note: 'โฟกัสปิดทุกคอร์สค่าย 2 ภายใน 21 ม.ค. 70 (Hard Gate ไม่เกิน 31 ม.ค.)'
      },
      {
        id: 'posn_lab_mocks',
        group: 'สอวน.',
        subjectKey: 'POSN',
        name: 'POSN: Lab Math (3 ชุด) & 5 Mocks',
        done: 0,
        total: 8,
        unit: 'ชุด',
        hoursPerUnit: 4.38, // ~35h total
        speed: 'จับเวลาจริง',
        phase: 'P3-P4',
        windowText: '1 – 26 ก.พ. 70',
        prereqId: 'posn_osc_optics',
        note: 'Protected Zone: ซ้อม Mock กะเช้า 09:00 → Taper 24–26 ก.พ. → เข้าค่าย 27 ก.พ.'
      },
      {
        id: 'chem_l3',
        group: 'เคมี',
        subjectKey: 'CHEM',
        name: 'Chem L3',
        done: 30,
        total: 30,
        unit: 'EP',
        hoursPerUnit: 2.5,
        speed: '1.0x',
        phase: 'P1',
        windowText: 'จบแล้ว (7 พ.ย. 69)',
        prereqId: null,
        note: 'ปิดคอร์สสมบูรณ์ 100%'
      },
      {
        id: 'chem_l4',
        group: 'เคมี',
        subjectKey: 'CHEM',
        name: 'Chem L4',
        done: 6,
        total: 38,
        unit: 'EP',
        hoursPerUnit: 2.75, // 32 EP = 88.0h
        speed: '1.0x',
        phase: 'P1',
        windowText: 'ธ.ค. 69 – 30 เม.ย. 70',
        prereqId: 'chem_l3',
        note: 'ช่วงค่าย 2 เดินศุกร์ละ 1 EP (ถึง 16/38) → เร่งจบปิดเทอมใหญ่ 30 เม.ย.'
      },
      {
        id: 'chem_uc18',
        group: 'เคมี',
        subjectKey: 'CHEM',
        name: 'Chem UC18 (Entrance)',
        done: 0,
        total: 41,
        unit: 'EP',
        hoursPerUnit: 3.78, // ~155.0h @1.5x theory (from 205h)
        speed: '1.5x ทฤษฎี',
        phase: 'P1-P2',
        windowText: '1 พ.ค. – 15 ก.ย. 70',
        prereqId: 'chem_l4',
        note: 'ล็อกลำดับ: ต้องจบ Chem L4 100% (38/38) ก่อนเปิดเรียน'
      },
      {
        id: 'chem_uc19',
        group: 'เคมี',
        subjectKey: 'CHEM',
        name: 'Chem UC19 (ตะลุยโจทย์)',
        done: 0,
        total: 14,
        unit: 'EP',
        hoursPerUnit: 5.0, // 70.0h @1.0x
        speed: '1.0x',
        phase: 'P2',
        windowText: '16 ก.ย. – 31 ต.ค. 70',
        prereqId: 'chem_uc18',
        note: 'ล็อกลำดับ: ต้องจบ UC18 100% ก่อน (ปิดคอร์สเคมี 31 ต.ค. 70!)'
      },
      {
        id: 'bio_tinbio',
        group: 'ชีววิทยา',
        subjectKey: 'BIO',
        name: 'Tinbiology',
        done: 31,
        total: 59,
        unit: 'EP',
        hoursPerUnit: 3.2, // 28 EP = 89.6h
        speed: '1.0x',
        phase: 'P1',
        windowText: 'ธ.ค. 69 – 18 เม.ย. 70',
        prereqId: null,
        note: 'ช่วงค่าย 2 เดินเสาร์บ่าย 1 EP (ถึง 41/59) → เร่งจบ 18 เม.ย. 70'
      },
      {
        id: 'bio_essential',
        group: 'ชีววิทยา',
        subjectKey: 'BIO',
        name: 'Essential Bio I & II (Replay)',
        done: 0,
        total: 218,
        unit: 'lec',
        hoursPerUnit: 0.413, // ~90.0h @1.4x (from 126h)
        speed: '1.4x',
        phase: 'P1-P2',
        windowText: '19 เม.ย. – 31 ก.ค. 70',
        prereqId: 'bio_tinbio',
        note: 'ล็อกลำดับ: ต้องจบ Tinbiology 100% (59/59) ก่อนเปิดเทป Replay'
      },
      {
        id: 'bio_mockup',
        group: 'ชีววิทยา',
        subjectKey: 'BIO',
        name: 'Mockup Bio (สด 1 Section)',
        done: 0,
        total: 15,
        unit: 'สัปดาห์',
        hoursPerUnit: 2.5, // 37.5h
        speed: 'สด 1.0x',
        phase: 'P4',
        windowText: '2 พ.ย. 70 – 10 ก.พ. 71',
        prereqId: 'bio_essential',
        note: 'สมัคร 8 พ.ค. 70 | ล็อกกะบ่ายวันอาทิตย์ ม.6 เทอม 2'
      },
      {
        id: 'phy_ap39',
        group: 'ฟิสิกส์',
        subjectKey: 'PHY',
        name: 'Physics AP39',
        done: 5,
        total: 88,
        unit: 'EP',
        hoursPerUnit: 1.41, // 83 EP = ~117.0h @2.0x
        speed: '2.0x',
        phase: 'P1',
        windowText: '22 ม.ค. – พ.ค. 70',
        prereqId: null,
        pausedDuringPosn: false,
        note: 'เริ่มเติมหลังคลิปค่าย 2 จบ (22 ม.ค.) + เร่งปิดเทอมใหญ่ ดูครบ 100% ที่สปีด 2.0x'
      },
      {
        id: 'phy_ap25',
        group: 'ฟิสิกส์',
        subjectKey: 'PHY',
        name: 'Physics AP25 (Entrance)',
        done: 0,
        total: 52,
        unit: 'EP',
        hoursPerUnit: 3.56, // ~185.0h @1.5x (from 260h)
        speed: '1.5x',
        phase: 'P2',
        windowText: '16 มิ.ย. – 15 ต.ค. 70',
        prereqId: 'phy_ap39',
        note: 'ล็อกลำดับ: เริ่มหลัง AP39 จบครบ 100% (88/88)'
      },
      {
        id: 'phy_ap26',
        group: 'ฟิสิกส์',
        subjectKey: 'PHY',
        name: 'Physics AP26 (ตะลุยโจทย์)',
        done: 0,
        total: 12,
        unit: 'EP',
        hoursPerUnit: 3.75, // ~45.0h @1.5x (from 60h)
        speed: '1.5x',
        phase: 'P4',
        windowText: '1 – 30 พ.ย. 70',
        prereqId: 'phy_ap25',
        note: 'เริ่มหลังลองข้อสอบจริงปี 64–67 (ปิดคอร์สฟิสิกส์ 30 พ.ย. 70!)'
      },
      {
        id: 'math_tcas',
        group: 'คณิต 1',
        subjectKey: 'MATH',
        name: 'Math TCAS',
        done: 0,
        total: 60,
        unit: 'EP',
        hoursPerUnit: 2.3, // ~138.0h @1.5x basics (from 193h)
        speed: '1.5x พื้นฐาน',
        phase: 'P1',
        windowText: 'ปลาย มี.ค. – 31 ก.ค. 70',
        prereqId: null,
        pausedDuringPosn: true,
        note: 'พักช่วงค่าย 2; เริ่มทันทีที่ออกจากค่าย 2 สอวน.'
      },
      {
        id: 'math_upskill',
        group: 'คณิต 1',
        subjectKey: 'MATH',
        name: 'Math Upskill',
        done: 0,
        total: 18,
        unit: 'EP',
        hoursPerUnit: 3.0, // 54.0h @1.0x
        speed: '1.0x',
        phase: 'P2',
        windowText: '1 ส.ค. – 30 ก.ย. 70',
        prereqId: 'math_tcas',
        note: 'ปิดคอร์สคณิตทั้งชีวิต 30 ก.ย. 70 → ปลดล็อกคลังหนังสือ P3–P4 19 สัปดาห์!'
      },
      {
        id: 'eng_main',
        group: 'อังกฤษ',
        subjectKey: 'ENG',
        name: 'Main English (#dek70)',
        done: 28,
        total: 283,
        unit: 'EP',
        hoursPerUnit: 0.48, // 255 EP = ~122h @1.0x-1.3x
        speed: '1.0x–1.3x',
        phase: 'P1',
        windowText: 'สปริ้น 22 ม.ค. – 5 พ.ค. 70',
        prereqId: null,
        note: 'พักคลิปถึง 21 ม.ค. (ส่อง #3 Vocab 10m) → สปริ้นจบต้น พ.ค. ครบ 100% (283 EP)'
      },
      {
        id: 'eng_ielts',
        group: 'อังกฤษ',
        subjectKey: 'ENG',
        name: 'Targeted IELTS (Band 7.0–7.5)',
        done: 0,
        total: 55,
        unit: 'ชม.',
        hoursPerUnit: 1.0,
        speed: '1.0x',
        phase: 'P2',
        windowText: 'พ.ค. – 31 ก.ค. 70',
        prereqId: null,
        note: 'เริ่มทันทีหลัง Main Eng จบต้น พ.ค. → สอบปลาย ก.ค./ต้น ส.ค. 70'
      },
      {
        id: 'eng_tgat1',
        group: 'อังกฤษ',
        subjectKey: 'ENG',
        name: 'TGAT1 ตะลุยโจทย์',
        done: 0,
        total: 60,
        unit: 'คลิป',
        hoursPerUnit: 0.783, // 47.0h
        speed: '1.0x',
        phase: 'P2',
        windowText: '1 ส.ค. – 15 พ.ย. 70',
        prereqId: 'eng_main',
        note: 'สลับวันกับ A-Level Eng ช่วงหัวค่ำ/สุดสัปดาห์'
      },
      {
        id: 'eng_alevel',
        group: 'อังกฤษ',
        subjectKey: 'ENG',
        name: 'A-Level Eng ตะลุยโจทย์',
        done: 0,
        total: 80,
        unit: 'EP',
        hoursPerUnit: 0.781, // 62.5h
        speed: '1.0x',
        phase: 'P2',
        windowText: '1 ส.ค. – 10 ธ.ค. 70',
        prereqId: 'eng_main',
        note: 'สลับวันกับ TGAT1 → ปิดคอร์สอังกฤษ 10 ธ.ค. 70'
      },
      {
        id: 'tpat1_course',
        group: 'TPAT1',
        subjectKey: 'TPAT1',
        name: 'TPAT1 Course (เชาวน์ + จริยธรรม + เชื่อมโยง)',
        done: 0,
        total: 35,
        unit: 'EP',
        hoursPerUnit: 3.2, // 112.0h
        speed: '1.0x',
        phase: 'P1-P2',
        windowText: '1 มิ.ย. – 15 ต.ค. 70',
        prereqId: null,
        note: 'ซ้อม Full Sim 3 พาร์ต พ.ย.–ธ.ค. 70 ก่อนสอบจริง ธ.ค. 70'
      },
      {
        id: 'thai_social',
        group: 'ไทย-สังคม',
        subjectKey: 'TH_SOC',
        name: 'Thai + Social Combined (ครบทุกบท)',
        done: 0,
        total: 265,
        unit: 'ชม.เนื้อหา',
        hoursPerUnit: 0.714, // ~189h real time @1.4x
        speed: '1.4x',
        phase: 'P1-P2',
        windowText: '1 ส.ค. – 31 ธ.ค. 70',
        prereqId: null,
        note: 'เริ่ม 1 ส.ค. 70 เก็บหัวค่ำ + ค่ำเสาร์เบาๆ + ปิดเทอม ต.ค. ดูครบไม่ตัดบท'
      }
    ],

    /* ------------------------------------------------------------------------
     * 2. 19-BOOK UNLOCK QUEUE & PAST-PAPER PHASE 3-4 TRACKER
     * ------------------------------------------------------------------------ */
    books: [
      { id: 'b03', code: '#3', tier: 'TIER1', subject: 'อังกฤษ', title: 'Vocab (ดร.ศุภวัฒน์)', windowText: 'ตลอดปี / MVD 15m', status: 'active', doneSets: 2, totalSets: 20, role: 'สะสมคลังศัพท์รายวัน & วัน MVD' },
      { id: 'b07', code: '#7', tier: 'TIER1', subject: 'คณิต 1', title: 'แนวข้อสอบ A-Level คณิต 1 (พี่ณัฐ)', windowText: 'พ.ย. 70 – ก.พ. 71 (P4)', status: 'locked_p4', unlockCourseId: 'math_upskill', doneSets: 0, totalSets: 10, role: 'ซ้อมจับเวลาบีบสปีด 75 นาที + ฝน 2B' },
      { id: 'b19', code: '#19', tier: 'TIER1', subject: 'คณิต 1', title: 'จำลองข้อสอบ A-Level คณิต 1 (SpoonMath)', windowText: 'พ.ย. 70 – ก.พ. 71 (P4)', status: 'locked_p4', unlockCourseId: 'math_upskill', doneSets: 0, totalSets: 8, role: 'สลับซ้อมคู่ #7 เก็บกับดัก สสวท. ดันสู่ 92+' },
      { id: 'b14', code: '#14', tier: 'TIER1', subject: 'ชีววิทยา', title: 'A-Level Bio Mock-up I–III (ดร.ศุภณัฐ)', windowText: 'ธ.ค. 70 – ก.พ. 71 (P4)', status: 'locked_p4', unlockCourseId: 'bio_essential', doneSets: 0, totalSets: 9, role: 'ซ้อมบีบเวลาชีวะ 75 นาที เสริมคอร์สสด Mockup' },

      { id: 'b17', code: '#17', tier: 'TIER2', subject: 'คณิต 1', title: 'PrompyPayyYY (GRIT MATH)', windowText: 'Phase 4 / สุ่มคืนอาทิตย์', status: 'spot_repair', doneSets: 0, totalSets: 6, role: 'โจทย์ประยุกต์คัดเกรดหลังคล่อง #7 & #19' },
      { id: 'b18', code: '#18', tier: 'TIER2', subject: 'คณิต 1', title: 'Mathkemethics (GRIT MATH)', windowText: 'Phase 4 / สุ่มคืนอาทิตย์', status: 'spot_repair', doneSets: 0, totalSets: 6, role: 'โจทย์ประยุกต์คัดเกรดคู่เล่ม #17' },
      { id: 'b05', code: '#5', tier: 'TIER2', subject: 'คณิต 1', title: 'Vaccine (พี่ณัฐ)', windowText: 'คืนวันอาทิตย์ (A+C)', status: 'spot_repair', doneSets: 0, totalSets: 12, role: 'สุ่มซ่อม 3–5 ข้อเฉพาะบทป้าย 🔴/🟡 (ห้ามทำเรียงหน้า)' },
      { id: 'b04', code: '#4', tier: 'TIER2', subject: 'คณิต 1', title: 'Syntax (พี่ณัฐ)', windowText: 'สำรองเช็กนิยาม', status: 'spot_repair', doneSets: 0, totalSets: 10, role: 'เช็กนิยามหลอกสั้นๆ เฉพาะจุดติด 🔴' },
      { id: 'b06', code: '#6', tier: 'TIER2', subject: 'คณิต 1', title: 'Crack (พี่ณัฐ)', windowText: 'สำรองเฉพาะจุด', status: 'spot_repair', doneSets: 0, totalSets: 8, role: 'สำรองซ่อมเฉพาะบทที่ต้องการโจทย์เพิ่ม' },
      { id: 'b09', code: '#9', tier: 'TIER2', subject: 'ชีววิทยา', title: 'Biology Problems Book (Revised A-Level)', windowText: 'ส.ค. – ต.ค. 70', status: 'spot_repair', doneSets: 0, totalSets: 15, role: 'เปิดสุ่มโจทย์แยกบทเฉพาะบทชีวะที่ติด 🔴/🟡' },
      { id: 'b13', code: '#13', tier: 'TIER2', subject: 'ชีววิทยา', title: 'Mock-up Biology Revised Edition', windowText: 'ก.ย. – พ.ย. 70', status: 'spot_repair', doneSets: 0, totalSets: 8, role: 'สุ่มซ้อมเฉพาะพาร์ตที่เสียแต้มหลังจบ Essential' },
      { id: 'b01', code: '#1', tier: 'TIER2', subject: 'อังกฤษ', title: 'Basic Grammar (ดร.ศุภวัฒน์)', windowText: 'เฉพาะจุด 🔴', status: 'spot_repair', doneSets: 0, totalSets: 10, role: 'เปิดทำเฉพาะหัวข้อ Grammar ที่ยังติดป้าย 🔴' },
      { id: 'b02', code: '#2', tier: 'TIER2', subject: 'อังกฤษ', title: 'Basic English (ดร.ศุภวัฒน์)', windowText: 'เฉพาะจุด 🔴', status: 'spot_repair', doneSets: 0, totalSets: 10, role: 'เสริมพื้นฐานเฉพาะจุดที่พลาดใน Main Eng' },

      { id: 'b10', code: '#10', tier: 'SKIP', subject: 'ชีววิทยา', title: 'Biology Problems Book (ฉบับเก่า)', windowText: 'เก็บเข้ากล่อง 100%', status: 'skipped', doneSets: 0, totalSets: 0, role: 'ซ้ำกับฉบับปรับปรุง #9' },
      { id: 'b11', code: '#11', tier: 'SKIP', subject: 'ชีววิทยา', title: 'POSN Biology Past Papers', windowText: 'เก็บเข้ากล่อง 100%', status: 'skipped', doneSets: 0, totalSets: 0, role: 'ลึกเกินกรอบ A-Level คนละสนาม' },
      { id: 'b12', code: '#12', tier: 'SKIP', subject: 'ชีววิทยา', title: 'POSN Biology Mock-up', windowText: 'เก็บเข้ากล่อง 100%', status: 'skipped', doneSets: 0, totalSets: 0, role: 'ลึกเกินกรอบ A-Level คนละสนาม' },
      { id: 'b08', code: '#8', tier: 'SKIP', subject: 'คณิต 1', title: '25 พ.ศ. คณิตศาสตร์', windowText: 'เก็บเข้ากล่อง 100%', status: 'skipped', doneSets: 0, totalSets: 0, role: 'โจทย์ยุคเก่าเกินแนว สสวท. ปัจจุบัน' },
      { id: 'b15', code: '#15', tier: 'SKIP', subject: 'คณิต 1', title: 'Hi-Speed Math (2 เล่ม)', windowText: 'เก็บเข้ากล่อง 100%', status: 'skipped', doneSets: 0, totalSets: 0, role: 'เซฟเวลา ~250 ชม. ไม่แตะต้อง' },
      { id: 'b16', code: '#16', tier: 'SKIP', subject: 'คณิต 1', title: '1001 Math Test (เล่ม 2–3)', windowText: 'เก็บเข้ากล่อง 100%', status: 'skipped', doneSets: 0, totalSets: 0, role: 'เซฟเวลา ~250 ชม. ไม่แตะต้อง' }
    ],

    /* ------------------------------------------------------------------------
     * 3. TOPIC MASTERY RADAR (Replaces GoodNotes TOC coloring — Zero Double Entry)
     *    status: 'unseen' (⚪) | 'red' (🔴 <65%) | 'yellow' (🟡 65-79%) | 'green' (🟢 >=80%)
     *    reviewType: 'CALC_AC' (Sunday Night 3-5 problems) | 'MEM_AB' (24th Night Active Recall)
     * ------------------------------------------------------------------------ */
    topics: [
      // --- POSN Physics Camp 2 (11 Core Modules) ---
      { id: 't_posn_rot', subject: 'สอวน. ฟิสิกส์', title: 'Rigid Body Rotation & Angular Momentum', reviewType: 'CALC_AC', status: 'yellow', weight: 10, repairHint: 'พิสูจน์สมการลงกระดาษเปล่า + โจทย์ Morin 2 ข้อ', lastReviewedAt: '2026-12-06' },
      { id: 't_posn_t1', subject: 'สอวน. ฟิสิกส์', title: 'Topic 1: Approximation & Perturbation (Taylor)', reviewType: 'CALC_AC', status: 'unseen', weight: 10, repairHint: 'Boas Ch.1 / Morin App.A (Linearization รอบสมดุล)', lastReviewedAt: null },
      { id: 't_posn_t2', subject: 'สอวน. ฟิสิกส์', title: 'Topic 2: Rotating Frames, Coriolis & Kepler', reviewType: 'CALC_AC', status: 'unseen', weight: 10, repairHint: 'Effective potential & แรงเทียมในกรอบหมุน 2 ข้อ', lastReviewedAt: null },
      { id: 't_posn_therm', subject: 'สอวน. ฟิสิกส์', title: 'Thermal Physics, Entropy & Engines + Topic 8', reviewType: 'CALC_AC', status: 'unseen', weight: 10, repairHint: 'First/Second Law + Clausius-Clapeyron / ความชื้น', lastReviewedAt: null },
      { id: 't_posn_mathgate', subject: 'สอวน. ฟิสิกส์', title: 'Math Gate: Cylindrical/Spherical Coords & Flux', reviewType: 'CALC_AC', status: 'unseen', weight: 9, repairHint: 'เขียน dV, dA, dl ทรงกลม/ทรงกระบอกโดยไม่เปิดโพย', lastReviewedAt: null },
      { id: 't_posn_em', subject: 'สอวน. ฟิสิกส์', title: 'Electrostatics, Magnetostatics & Topic 6 (Image Charges)', reviewType: 'CALC_AC', status: 'unseen', weight: 10, repairHint: 'Griffiths Image Charges & ExB drift', lastReviewedAt: null },
      { id: 't_posn_cir', subject: 'สอวน. ฟิสิกส์', title: 'Topic 7: AC/RLC Circuits, Q-Factor & Nonlinear Diodes', reviewType: 'CALC_AC', status: 'unseen', weight: 9, repairHint: 'Kalda Circuits / Purcell Ch.8', lastReviewedAt: null },
      { id: 't_posn_rel', subject: 'สอวน. ฟิสิกส์', title: 'Topic 9: Special Relativity & 4-Momentum Collisions', reviewType: 'CALC_AC', status: 'unseen', weight: 10, repairHint: 'Morin Ch.11–12 (Lorentz & Relativistic Compton)', lastReviewedAt: null },
      { id: 't_posn_osc', subject: 'สอวน. ฟิสิกส์', title: 'Topic 3: Coupled Oscillations & Normal Modes', reviewType: 'CALC_AC', status: 'unseen', weight: 9, repairHint: 'Physical pendulum & LC analogy', lastReviewedAt: null },
      { id: 't_posn_wave_opt', subject: 'สอวน. ฟิสิกส์', title: 'Topics 4–5: Waves, Sound, Interference & Diffraction', reviewType: 'CALC_AC', status: 'unseen', weight: 9, repairHint: 'Hecht Thin film, Bragg, Brewster, Malus', lastReviewedAt: null },
      { id: 't_posn_lab', subject: 'สอวน. ฟิสิกส์', title: 'Lab Math: Error Propagation, Linearization & Least-Squares', reviewType: 'CALC_AC', status: 'unseen', weight: 9, repairHint: 'ซ้อมจัดรูปกราฟเส้นตรง & สูตรความชัน Regression', lastReviewedAt: null },

      // --- คณิตศาสตร์ประยุกต์ 1 (14% กสพท.) ---
      { id: 't_math_set_logic', subject: 'คณิต 1', title: 'เซต ตรรกศาสตร์ และจำนวนจริง', reviewType: 'CALC_AC', status: 'green', weight: 8, repairHint: 'สุ่ม #5 Vaccine 3 ข้อเช็กนิยามหลอก', lastReviewedAt: '2026-11-20' },
      { id: 't_math_func_expo', subject: 'คณิต 1', title: 'ความสัมพันธ์ ฟังก์ชัน และ Expo-Log', reviewType: 'CALC_AC', status: 'green', weight: 9, repairHint: 'สุ่ม #5 Vaccine 3–5 ข้อ', lastReviewedAt: '2026-11-25' },
      { id: 't_math_trig', subject: 'คณิต 1', title: 'ฟังก์ชันตรีโกณมิติ & เวกเตอร์', reviewType: 'CALC_AC', status: 'yellow', weight: 8, repairHint: 'สุ่ม #5 Vaccine 3–5 ข้อ ปิดชีต', lastReviewedAt: '2026-11-18' },
      { id: 't_math_matrix_comp', subject: 'คณิต 1', title: 'เมทริกซ์ และจำนวนเชิงซ้อน', reviewType: 'CALC_AC', status: 'unseen', weight: 8, repairHint: 'สุ่ม #5 Vaccine + เช็กสมบัติ det/inverse', lastReviewedAt: null },
      { id: 't_math_conic', subject: 'คณิต 1', title: 'เรขาคณิตวิเคราะห์และภาคตัดกรวย', reviewType: 'CALC_AC', status: 'unseen', weight: 7, repairHint: 'สุ่ม #4 Syntax / #5 Vaccine', lastReviewedAt: null },
      { id: 't_math_prob', subject: 'คณิต 1', title: 'หลักการนับเบื้องต้น ความน่าจะเป็น & ทวินาม', reviewType: 'CALC_AC', status: 'unseen', weight: 9, repairHint: 'โจทย์ประยุกต์แนว สสวท. #5 / #17', lastReviewedAt: null },
      { id: 't_math_seq_calc', subject: 'คณิต 1', title: 'ลำดับอนุกรม ดอกเบี้ย และแคลคูลัสเบื้องต้น', reviewType: 'CALC_AC', status: 'unseen', weight: 10, repairHint: 'บททำแต้มใหญ่ A-Level — ซ้อมบีบเวลา #7/#19', lastReviewedAt: null },
      { id: 't_math_stat', subject: 'คณิต 1', title: 'สถิติและการแจกแจงความน่าจะเป็น (Z, Normal)', reviewType: 'CALC_AC', status: 'unseen', weight: 9, repairHint: 'เช็กนิยาม สสวท. #4 Syntax + โจทย์ #7', lastReviewedAt: null },

      // --- ฟิสิกส์ A-Level (9.33% กสพท.) ---
      { id: 't_phy_mech', subject: 'ฟิสิกส์', title: 'กลศาสตร์ 1–2 (การเคลื่อนที่ แรง งานพลังงาน โมเมนตัม หมุน)', reviewType: 'CALC_AC', status: 'green', weight: 9, repairHint: 'ฐานแน่นจาก สอวน. — เช็กนิยาม สสวท. ใน AP25', lastReviewedAt: '2026-12-01' },
      { id: 't_phy_wave_opt', subject: 'ฟิสิกส์', title: 'คลื่น เสียง และแสงเชิงรังสี/เชิงฟิสิกส์', reviewType: 'CALC_AC', status: 'unseen', weight: 8, repairHint: 'โจทย์ AP25 บีบสปีด 3 ข้อ', lastReviewedAt: null },
      { id: 't_phy_elec_mag', subject: 'ฟิสิกส์', title: 'ไฟฟ้าสถิต กระแสตรง กระแสสลับ และแม่เหล็กไฟฟ้า', reviewType: 'CALC_AC', status: 'unseen', weight: 9, repairHint: 'โจทย์ AP25 + Error Log', lastReviewedAt: null },
      { id: 't_phy_matter_mod', subject: 'ฟิสิกส์', title: 'ของไหล ความร้อน แก๊ส อะตอม นิวเคลียร์ และฟิสิกส์อนุภาค', reviewType: 'CALC_AC', status: 'unseen', weight: 8, repairHint: 'เก็บรายละเอียดบรรยาย สสวท. ใน AP39/AP25', lastReviewedAt: null },

      // --- เคมี (9.33% กสพท. & 20% NETSAT — แยกสายคำนวณ vs สายจำ) ---
      { id: 't_chem_atom_bond', subject: 'เคมี', title: 'อะตอม ตารางธาตุ และพันธะเคมี (L1–L2)', reviewType: 'MEM_AB', status: 'green', weight: 8, repairHint: 'Active Recall ข้อยกเว้นพันธะ/รูปร่างโมเลกุลใน Error Log', lastReviewedAt: '2026-11-10' },
      { id: 't_chem_mol_stoich', subject: 'เคมี', title: 'ปริมาณสารสัมพันธ์ แก๊ส และอัตราการเกิดปฏิกิริยา (L2–L3)', reviewType: 'CALC_AC', status: 'yellow', weight: 9, repairHint: 'ทำโจทย์ปริมาณสาร/แก๊ส 3 ข้อแบบจับเวลา 10 นาที', lastReviewedAt: '2026-11-15' },
      { id: 't_chem_eq_acid', subject: 'เคมี', title: 'สมดุลเคมี และกรด–เบส (L3 จบแล้ว)', reviewType: 'CALC_AC', status: 'red', weight: 10, repairHint: 'จุดทำแต้ม NETSAT & A-Level! สุ่มโจทย์ Buffer/Titration 3–5 ข้อ', lastReviewedAt: '2026-11-08' },
      { id: 't_chem_electro', subject: 'เคมี', title: 'เคมีไฟฟ้า (L4 กำลังเรียน)', reviewType: 'CALC_AC', status: 'yellow', weight: 9, repairHint: 'เช็กขั้วเซลล์กัลวานิก/อิเล็กโทรไลต์ + ดุลสมการรีดอกซ์ 3 ข้อ', lastReviewedAt: '2026-12-04' },
      { id: 't_chem_organic_poly', subject: 'เคมี', title: 'เคมีอินทรีย์ พอลิเมอร์ และทักษะความปลอดภัยในห้องแล็บ (L4)', reviewType: 'MEM_AB', status: 'unseen', weight: 9, repairHint: 'ทวนหมู่ฟังก์ชัน ปฏิกิริยาอินทรีย์ & ไอโซเมอร์คืนวันที่ 24', lastReviewedAt: null },

      // --- ชีววิทยา (9.33% กสพท. & 30% NETSAT!) ---
      { id: 't_bio_cell_div', subject: 'ชีววิทยา', title: 'เคมีพื้นฐานสิ่งมีชีวิต เซลล์ และการแบ่งเซลล์', reviewType: 'MEM_AB', status: 'green', weight: 9, repairHint: 'กวาดตา Error Log ระยะไมโทซิส/ไมโอซิส', lastReviewedAt: '2026-11-12' },
      { id: 't_bio_human_sys1', subject: 'ชีววิทยา', title: 'ระบบร่างกายมนุษย์ 1 (ย่อย หมุนเวียนเลือด น้ำเหลือง หายใจ ขับถ่าย)', reviewType: 'MEM_AB', status: 'yellow', weight: 10, repairHint: 'Active Recall แผนผังฮอร์โมนควบคุมไต/การหายใจ + สุ่ม #9', lastReviewedAt: '2026-11-24' },
      { id: 't_bio_human_sys2', subject: 'ชีววิทยา', title: 'ระบบร่างกายมนุษย์ 2 (ประสาท ฮอร์โมน สืบพันธุ์ เอ็มบริโอ พฤติกรรม)', reviewType: 'MEM_AB', status: 'red', weight: 10, repairHint: 'น้ำหนักสูงสุดใน NETSAT 30%! ปิดคำตอบทายกราฟฮอร์โมน/Action Potential', lastReviewedAt: '2026-11-24' },
      { id: 't_bio_genetics', subject: 'ชีววิทยา', title: 'พันธุศาสตร์ เมนเดล โมเลกุล (DNA/RNA) และวิวัฒนาการ', reviewType: 'CALC_AC', status: 'yellow', weight: 10, repairHint: 'ทำโจทย์ Pedigree / Hardy-Weinberg / Transcription 3 ข้อ', lastReviewedAt: '2026-11-30' },
      { id: 't_bio_plant', subject: 'ชีววิทยา', title: 'โครงสร้างพืช สังเคราะห์ด้วยแสง ลำเลียง สืบพันธุ์ & ฮอร์โมนพืช', reviewType: 'MEM_AB', status: 'unseen', weight: 9, repairHint: 'เทียบ C3 / C4 / CAM & ฮอร์โมนพืชใน Error Log', lastReviewedAt: null },
      { id: 't_bio_eco_tax', subject: 'ชีววิทยา', title: 'ความหลากหลายทางชีวภาพ (Taxonomy) และระบบนิเวศ/ประชากร', reviewType: 'MEM_AB', status: 'unseen', weight: 8, repairHint: 'Active Recall ตารางไฟลัม & ไบโอมคืนวันที่ 24', lastReviewedAt: null },

      // --- ภาษาอังกฤษ (14% กสพท. & 10% NETSAT — คอขวดเร่งด่วน!) ---
      { id: 't_eng_grammar', subject: 'อังกฤษ', title: 'Core Grammar & Error Identification (Main Eng EP 1–142)', reviewType: 'MEM_AB', status: 'red', weight: 10, repairHint: 'จุดเร่งด่วน NETSAT! ทวน Error Log โครงสร้าง S-V / Participle / Clause', lastReviewedAt: '2026-12-05' },
      { id: 't_eng_reading', subject: 'อังกฤษ', title: 'Reading Comprehension & Speed Skimming (EP 143–213)', reviewType: 'MEM_AB', status: 'yellow', weight: 10, repairHint: 'ฝึกจับ Main Idea / Tone / Inference จับเวลา', lastReviewedAt: null },
      { id: 't_eng_vocab_conv', subject: 'อังกฤษ', title: 'Academic Vocab, Cloze & Conversation (EP 214–283 + เล่ม #3)', reviewType: 'MEM_AB', status: 'red', weight: 10, repairHint: 'ทวนศัพท์เล่ม #3 ดร.ศุภวัฒน์ แบบปิดคำแปลทายในใจ', lastReviewedAt: '2026-12-06' },

      // --- TPAT1 (30% กสพท.!) ---
      { id: 't_tpat1_apt', subject: 'TPAT1', title: 'พาร์ต 1: เชาวน์ปัญญา (อนุกรม มิติสัมพันธ์ คณิต-ตรรกะ อ่านจับใจความ)', reviewType: 'CALC_AC', status: 'unseen', weight: 10, repairHint: 'ซ้อมจับเวลาบีบสปีดข้อละไม่เกิน 1.5 นาที', lastReviewedAt: null },
      { id: 't_tpat1_ethics', subject: 'TPAT1', title: 'พาร์ต 2: จริยธรรมทางการแพทย์ (Medical Ethics & กฎหมายแพทย์)', reviewType: 'MEM_AB', status: 'unseen', weight: 10, repairHint: 'ทวนหลัก 4 Pillars (Autonomy, Beneficence, Non-maleficence, Justice)', lastReviewedAt: null },
      { id: 't_tpat1_link', subject: 'TPAT1', title: 'พาร์ต 3: ความคิดเชื่อมโยง (เป้า 100 เต็มห้ามพลาดแม้แต่รหัสเดียว)', reviewType: 'MEM_AB', status: 'unseen', weight: 10, repairHint: 'เช็กกับดัก A/D/F/99H จาก Error Log', lastReviewedAt: null },

      // --- ภาษาไทย & สังคมศึกษา (7% + 7% กสพท. — เริ่มคอร์ส 1 ส.ค. 70) ---
      { id: 't_thai_read_gram', subject: 'ภาษาไทย', title: 'การอ่านจับใจความ อนุมาน บกพร่อง และหลักภาษา A-Level/NETSAT', reviewType: 'MEM_AB', status: 'yellow', weight: 7, repairHint: 'ทวนชนิดของคำ ประโยคซับซ้อน และสำนวนโวหาร', lastReviewedAt: '2026-11-01' },
      { id: 't_soc_relig_civ', subject: 'สังคมศึกษา', title: 'ศาสนา หน้าที่พลเมือง และกฎหมายในชีวิตประจำวัน', reviewType: 'MEM_AB', status: 'unseen', weight: 7, repairHint: 'Active Recall คืนวันที่ 24 (หลังเริ่มคอร์ส ส.ค. 70)', lastReviewedAt: null },
      { id: 't_soc_econ_hist_geo', subject: 'สังคมศึกษา', title: 'เศรษฐศาสตร์ ประวัติศาสตร์ และภูมิศาสตร์', reviewType: 'MEM_AB', status: 'unseen', weight: 7, repairHint: 'ทวนกราฟการเงินการคลัง & เครื่องมือภูมิศาสตร์คืนวันที่ 24', lastReviewedAt: null }
    ],

    /* ------------------------------------------------------------------------
     * 4. OFFICIAL & MOCK SCORE LOG + LIVE SIMULATOR INPUTS
     * ------------------------------------------------------------------------ */
    exams: {
      // Live simulator values pre-filled with Safe Zone target baseline or user's latest probe
      gspthDraft: {
        tpat1_p1: 82,
        tpat1_p2: 70,
        tpat1_p3: 98,
        math1: 87,
        eng: 87,
        bio: 85,
        phy: 83,
        chem: 82,
        thai: 80,
        soc: 67
      },
      netsatDraft: {
        bio: 62.0,
        chem: 36.0,
        math: 52.5,
        phy: 56.0,
        thai: 48.0,
        eng: 28.0,
        sciTech: 60.0
      },
      logs: [
        {
          id: 'ex_netsat_2_69',
          type: 'NETSAT',
          title: 'NETSAT 2/2569 (Official Baseline)',
          date: '2026-08-20',
          scores: { bio: 62.0, chem: 36.0, math: 52.5, phy: 56.0, thai: 48.0, eng: 28.0, sciTech: 60.0 },
          zScores: { bio: '+0.68', chem: '+0.93', math: '+2.67 (Top 0.4%)', phy: '+2.27 (Top 1.2%)', thai: '-0.46', eng: '-0.14', sciTech: '+2.44' },
          weightedTotal: 49.68,
          note: 'ฐานคณิต-ฟิสิกส์ระดับหัวกะทิประเทศ; จุดเร่งด่วนคือยกระดับ อังกฤษ (≥30% ขั้นต่ำ!) + เคมี + ชีวะ สู่เป้า ≥72.20%'
        },
        {
          id: 'ex_dekd_69',
          type: 'MOCK',
          title: 'Dek-D Pre-Ad ม.5 (สนามจริงวันแรก 4 วิชา)',
          date: '2026-10-31',
          scores: { phy: 44.0, bio: 28.0, thai: 32.0, soc: 18.0 },
          zScores: { phy: '+1.06 (T=56.82, Top 12.8%)', bio: '-0.57 (T=46.35)', thai: '-1.73 (T=38.86)', soc: '-1.82 (T=38.32)' },
          weightedTotal: null,
          note: 'ฟิสิกส์ Top 12.8% (1,232/9,596 ค่าเฉลี่ยประเทศ 26.06); ชีวะสอบตอนเรียน Tinbio ~45%; ไทย-สังคมยังไม่เริ่มคอร์ส (ระวังเกณฑ์ขั้นต่ำสังคม ≥30% กสพท.! วันที่ 2 ขาดสอบเพราะป่วย)'
        }
      ]
    }
  };

  var MILESTONES = [
    { id: 'G0_DEC15', date: '2026-12-15', title: 'ประกาศผล Dek-D Pre-Ad', target: 'บันทึกคะแนนลงระบบ' },
    { id: 'G0_NETSAT1', date: '2027-01-09', title: 'สอบจริง NETSAT 1/2570', target: 'รวมถ่วงน้ำหนัก มข. ≥ 72.20%' },
    { id: 'G1_POSN_THEORY', date: '2027-01-31', title: 'G1: POSN Hard Theory Cutoff', target: 'ปิดทฤษฎีครบ 9 หมวด 100%' },
    { id: 'G2_POSN_CAMP2', date: '2027-02-27', title: 'G2: เข้าค่าย 2 สอวน. ฟิสิกส์', target: 'ล่า Top 6 ผู้แทนศูนย์สู่ TPhO' },
    { id: 'G3_SUMMER_END', date: '2027-04-30', title: 'G3: ปิดคอร์ส Tinbio & Chem L4', target: 'ปลดล็อก Essential Bio & Chem UC18' },
    { id: 'G4_P1_CLEAR', date: '2027-07-31', title: 'G4: จบ AP39, Main Eng, Math TCAS, Essential + สอบ IELTS', target: 'IELTS Band ≥ 7.0–7.5' },
    { id: 'G5_P2_CLEAR', date: '2027-10-31', title: 'G5: ปิดคอร์สคณิต-วิทย์ครบทุกตัว', target: 'เข้าสู่ Phase 3–4 เต็มรูปแบบ (19 สัปดาห์)' },
    { id: 'G6_TPAT1', date: '2027-12-18', title: 'G6: สอบจริง TPAT1 (กสพท. 30%)', target: 'เป้า 250–260+ / 300' },
    { id: 'G7_ALEVEL', date: '2028-03-16', title: 'G7: สอบจริง A-Level 7 วิชา', target: 'Safe 82.97% → Peak 87.92%+ (MDCU)' }
  ];

  root.MDCU_SEED = SEED_STATE;
  root.MDCU_MILESTONES = MILESTONES;
})(typeof globalThis !== 'undefined' ? globalThis : window);
