/* ============================================================================
 * MDCU & POSN Study Radar — Deterministic Study & Calculation Engine
 * Pure JS (zero DOM dependencies) — shared by Browser PWA & Automated QA Suite
 * ============================================================================ */
(function (root) {
  'use strict';

  var TH_DAYS_SHORT = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
  var TH_DAYS_FULL = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
  var TH_MONTHS_SHORT = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

  /* --------------------------------------------------------------------------
   * 1. ASIA/BANGKOK DATE UTILITIES
   * -------------------------------------------------------------------------- */
  function getTodayBkk() {
    try {
      var parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Bangkok',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).formatToParts(new Date());
      var y = '', m = '', d = '';
      for (var i = 0; i < parts.length; i++) {
        if (parts[i].type === 'year') y = parts[i].value;
        if (parts[i].type === 'month') m = parts[i].value;
        if (parts[i].type === 'day') d = parts[i].value;
      }
      if (y && m && d) return y + '-' + m + '-' + d;
    } catch (e) {}
    var now = new Date();
    var bkk = new Date(now.getTime() + (7 * 60 + now.getTimezoneOffset()) * 60000);
    return bkk.toISOString().slice(0, 10);
  }

  function parseDateStr(dateStr) {
    var p = String(dateStr).split('-');
    return new Date(Date.UTC(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10), 12, 0, 0));
  }

  function pad2(n) {
    var s = String(n);
    return s.length < 2 ? ('0' + s) : s;
  }

  function formatDateStr(utcDate) {
    var y = utcDate.getUTCFullYear();
    var m = pad2(utcDate.getUTCMonth() + 1);
    var d = pad2(utcDate.getUTCDate());
    return y + '-' + m + '-' + d;
  }

  function addDays(dateStr, delta) {
    var dt = parseDateStr(dateStr);
    dt.setUTCDate(dt.getUTCDate() + delta);
    return formatDateStr(dt);
  }

  function diffDays(startStr, endStr) {
    var a = parseDateStr(startStr).getTime();
    var b = parseDateStr(endStr).getTime();
    return Math.round((b - a) / 86400000);
  }

  function getDayOfWeek(dateStr) {
    return parseDateStr(dateStr).getUTCDay(); // 0=Sun, 1=Mon ... 6=Sat
  }

  function getDayOfMonth(dateStr) {
    return parseDateStr(dateStr).getUTCDate();
  }

  function formatThaiDate(dateStr, fullDay) {
    var dt = parseDateStr(dateStr);
    var dow = dt.getUTCDay();
    var d = dt.getUTCDate();
    var m = dt.getUTCMonth();
    var buddhistYear = (dt.getUTCFullYear() + 543) % 100;
    var prefix = fullDay ? ('วัน' + TH_DAYS_FULL[dow] + 'ที่ ') : (TH_DAYS_SHORT[dow] + ' ');
    return prefix + d + ' ' + TH_MONTHS_SHORT[m] + ' ' + buddhistYear;
  }

  function getMondayOfWeek(dateStr) {
    var dow = getDayOfWeek(dateStr); // 0=Sun -> back 6 days; 1=Mon -> 0
    var offset = dow === 0 ? -6 : (1 - dow);
    return addDays(dateStr, offset);
  }

  /* --------------------------------------------------------------------------
   * 2. RULE 1 (25th REST), FREEZE WINDOWS & MVD CHECKS
   * -------------------------------------------------------------------------- */
  function is25thRestDay(dateStr) {
    return getDayOfMonth(dateStr) === 25;
  }

  function getActivePauseForDate(state, dateStr) {
    if (state.settings && state.settings.campFreezeActive) {
      var todayRef = (state.settings && state.settings.activeDateOverride) || getTodayBkk();
      if (dateStr === todayRef) {
        return { id: 'manual_freeze', label: 'โหมดพักตารางชั่วคราว (Camp / สอบ รร. / EYPT)' };
      }
    }
    var periods = (state.settings && state.settings.pausePeriods) || [];
    for (var i = 0; i < periods.length; i++) {
      var p = periods[i];
      if (p.enabled && dateStr >= p.start && dateStr <= p.end) {
        return p;
      }
    }
    return null;
  }

  function isMvdDay(state, dateStr) {
    var list = (state.settings && state.settings.mvdDays) || [];
    return list.indexOf(dateStr) !== -1;
  }

  /* --------------------------------------------------------------------------
   * 3. SEQUENTIAL DEPENDENCY GATE & COURSE MUTATION GUARDS (Rule 3)
   * -------------------------------------------------------------------------- */
  function findCourse(state, courseId) {
    for (var i = 0; i < state.courses.length; i++) {
      if (state.courses[i].id === courseId) return state.courses[i];
    }
    return null;
  }

  function getCourseLockInfo(state, course) {
    if (!course) return { locked: true, reason: 'ไม่พบคอร์ส' };
    if (course.prereqId) {
      var pre = findCourse(state, course.prereqId);
      if (pre && pre.done < pre.total) {
        return {
          locked: true,
          prereqId: pre.id,
          prereqName: pre.name,
          reason: 'ล็อกลำดับ (Rule 3): ต้องจบ ' + pre.name + ' ครบ 100% (' + pre.done + '/' + pre.total + ' ' + pre.unit + ') ก่อน'
        };
      }
    }
    if (course.id === 'posn_em' && state.settings && !state.settings.mathGatePassed) {
      var thermal = findCourse(state, 'posn_thermal');
      if (thermal && thermal.done >= thermal.total) {
        return {
          locked: true,
          prereqId: 'math_gate',
          prereqName: 'Math Prerequisite Gate (21 ธ.ค.)',
          reason: 'ด่านบังคับ: ต้องติ๊กผ่าน Math Prerequisite Gate (พิกัดทรงกลม/ทรงกระบอก & Flux 2 ชม.) ก่อนขึ้น EM'
        };
      }
    }
    return { locked: false, reason: '' };
  }

  function canModifyCourseEp(state, courseId, delta) {
    var c = findCourse(state, courseId);
    if (!c) return { ok: false, reason: 'ไม่พบคอร์ส ' + courseId };

    if (delta > 0) {
      var lock = getCourseLockInfo(state, c);
      if (lock.locked) return { ok: false, reason: lock.reason };
      if (c.done >= c.total) return { ok: false, reason: c.name + ' เรียนจบครบ 100% แล้ว' };
      return { ok: true, nextDone: Math.min(c.total, c.done + delta) };
    }

    if (delta < 0) {
      if (c.done <= 0) return { ok: false, reason: 'อยู่ที่ 0 ' + c.unit + ' แล้ว' };
      // Check if reducing below 100% breaks a downstream dependent course that already has progress!
      var nextDone = Math.max(0, c.done + delta);
      if (c.done === c.total && nextDone < c.total) {
        for (var i = 0; i < state.courses.length; i++) {
          var dep = state.courses[i];
          if (dep.prereqId === c.id && dep.done > 0) {
            return {
              ok: false,
              reason: 'ลด EP ไม่ได้: คอร์สต่อเนื่อง "' + dep.name + '" เริ่มเรียนไปแล้ว (' + dep.done + '/' + dep.total + ') หากต้องการย้อน ต้องลดคอร์สปลายทางเป็น 0 ก่อน'
            };
          }
        }
      }
      return { ok: true, nextDone: nextDone };
    }

    return { ok: true, nextDone: c.done };
  }

  function applyPosnBranchConfig(state, branch) {
    var b = branch === 'B' ? 'B' : 'A';
    state.settings.posnBranch = b;
    var osc = findCourse(state, 'posn_osc_optics');
    if (osc) {
      if (b === 'A') {
        osc.total = 9;
        osc.hoursPerUnit = 3.11; // ~28h
        osc.note = 'Branch A (Default): คอร์ส Optics+Osc 7 คลิป + อ่านเอง Topic 4 Waves & Gaps';
      } else {
        osc.total = 6;
        osc.hoursPerUnit = 3.5; // ~21h
        osc.note = 'Branch B (Self-Study 100%): Step 1 Osc → Step 2 Waves → Step 3 Physical Optics';
      }
      if (osc.done > osc.total) osc.done = osc.total;
    }
    return osc;
  }

  /* --------------------------------------------------------------------------
   * 4. DYNAMIC QUEUE SCHEDULE GENERATOR (Today / Week Mon-Sun / Month)
   *    Zero rigid EP-date binding: uses virtualCursor[courseId] from live doneEp!
   * -------------------------------------------------------------------------- */
  var COURSE_NOT_BEFORE = {
    eng_main: '2027-01-22',
    phy_ap39: '2027-01-22',
    posn_lab_mocks: '2027-02-01',
    tpat1_course: '2027-05-01',
    eng_ielts: '2027-05-01',
    thai_social: '2027-08-01',
    eng_tgat1: '2027-08-01',
    eng_alevel: '2027-08-01',
    phy_ap26: '2027-11-01',
    bio_mockup: '2027-11-01'
  };

  function pickFirstIncomplete(state, cursor, courseIds, ignoreLockForProjection, dateStr) {
    for (var i = 0; i < courseIds.length; i++) {
      var c = findCourse(state, courseIds[i]);
      if (!c) continue;
      if (dateStr && COURSE_NOT_BEFORE[c.id] && dateStr < COURSE_NOT_BEFORE[c.id]) continue;
      var projectedDone = c.done + (cursor[c.id] || 0);
      if (projectedDone >= c.total) continue;

      if (!ignoreLockForProjection) {
        // Check if prerequisite is satisfied either in live state OR via earlier projected cursor!
        if (c.prereqId) {
          var pre = findCourse(state, c.prereqId);
          var preProjected = pre ? (pre.done + (cursor[pre.id] || 0)) : 0;
          if (pre && preProjected < pre.total) continue;
        }
      }
      return c;
    }
    return null;
  }

  function consumeSlot(state, cursor, courseIds, timeLabel, blockTag, fallbackTask, blockHours, dateStr) {
    var c = pickFirstIncomplete(state, cursor, courseIds, false, dateStr);
    if (!c) {
      return fallbackTask || null;
    }
    var alreadyProjected = cursor[c.id] || 0;
    var remUnits = c.total - (c.done + alreadyProjected);
    var bHrs = Number(blockHours) || 2.8;
    var unitH = Number(c.hoursPerUnit) || 2.5;
    var qty = 1;

    // Short-clip / lecture courses consume multiple units proportionally within a multi-hour block
    if (c.group !== 'สอวน.' && c.id !== 'bio_mockup' && unitH < 1.6) {
      var fit = Math.floor((bHrs + 0.25) / unitH);
      qty = Math.max(1, Math.min(remUnits, fit));
    }

    var nextNum = c.done + alreadyProjected + 1;
    var endNum = nextNum + qty - 1;
    cursor[c.id] = alreadyProjected + qty;

    var rangeLabel = qty > 1
      ? (c.unit + 'ที่ ' + nextNum + '–' + endNum + ' / ' + c.total + ' (' + qty + ' ' + c.unit + ')')
      : (c.unit + 'ที่ ' + nextNum + ' / ' + c.total);

    return {
      kind: 'COURSE',
      time: timeLabel,
      tag: blockTag,
      courseId: c.id,
      courseName: c.name,
      group: c.group,
      speed: c.speed,
      epNumber: nextNum,
      epEnd: endNum,
      qty: qty,
      total: c.total,
      unit: c.unit,
      title: c.name + ' — ' + rangeLabel,
      canQuickTick: (alreadyProjected === 0 && getCourseLockInfo(state, c).locked === false)
    };
  }

  function getEraForDate(dateStr) {
    if (dateStr <= '2027-02-26') return 'ERA1_POSN_SPRINT';
    if (dateStr <= '2027-03-21') return 'ERA2_POSN_CAMP2';
    if (dateStr <= '2027-05-15') return 'ERA3_SUMMER_PUSH';
    if (dateStr >= '2027-10-01' && dateStr <= '2027-10-24') return 'ERA4B_OCT_BREAK';
    if (dateStr <= '2027-10-31') return 'ERA4_M6_TERM1';
    if (dateStr <= '2028-02-29') return 'ERA5_PHASE4_ADVANCE';
    return 'ERA6_FINAL_TAPER';
  }

  function buildDayPlan(state, dateStr, cursor, reviewRadar) {
    var dow = getDayOfWeek(dateStr); // 0=Sun..6=Sat
    var dom = getDayOfMonth(dateStr);
    var era = getEraForDate(dateStr);

    // 1. Inviolable Rule 1: The 25th Full Rest Day
    if (is25thRestDay(dateStr)) {
      return {
        date: dateStr,
        thaiDate: formatThaiDate(dateStr, true),
        shortDate: formatThaiDate(dateStr, false),
        mode: 'REST_25TH',
        badge: '🌿 วันพักผ่อน 100% (กฎเหล็กวันที่ 25)',
        wakeSleep: 'ตื่นตามสบาย • นอน 22:30–23:00 น.',
        slots: [
          {
            kind: 'REST',
            time: 'ตลอดทั้งวัน',
            tag: 'Rule 1 Lock',
            title: 'พักสมองและร่างกาย 100% — ห้ามแตะคอร์สหรือทำโจทย์วิชาการเด็ดขาด',
            detail: 'ชาร์จพลังระยะยาวเพื่อให้ยืนระยะถึงมีนาคม 2571 โดยไม่ Burnout'
          }
        ]
      };
    }

    // 2. Camp / Exam Freeze Window (Zero Debt!)
    var pause = getActivePauseForDate(state, dateStr);
    if (pause) {
      return {
        date: dateStr,
        thaiDate: formatThaiDate(dateStr, true),
        shortDate: formatThaiDate(dateStr, false),
        mode: 'PAUSED',
        badge: '⏸️ ' + pause.label,
        wakeSleep: 'โหมดแช่แข็งคิว (ไม่สร้างหนี้คลิปค้าง)',
        slots: [
          {
            kind: 'PAUSE',
            time: 'ทั้งวัน',
            tag: 'Zero-Debt Freeze',
            title: pause.label + ' — คิวคอร์สทั้งหมดถูกเลื่อนไปรอวันถัดไปอัตโนมัติ',
            detail: 'โฟกัสภารกิจตรงหน้า 100% ไม่ต้องกังวลเรื่องตาราง MDCU รวน'
          }
        ]
      };
    }

    // 3. Minimum Viable Day (Sick / Exhausted 15-20m mode)
    if (isMvdDay(state, dateStr)) {
      return {
        date: dateStr,
        thaiDate: formatThaiDate(dateStr, true),
        shortDate: formatThaiDate(dateStr, false),
        mode: 'MVD',
        badge: '🩹 โหมด MVD 15–20 นาที (ป่วย/ล้าจัด)',
        wakeSleep: 'รักษาสายพาน 15 นาที → เข้านอนทันที',
        slots: [
          {
            kind: 'MVD',
            time: '15–20 นาที',
            tag: 'Rule 9 MVD',
            title: 'เปิดเล่ม #3 Vocab หรือกวาดตา iPad Error Log เบาๆ 15 นาที แล้วพักผ่อนทันที',
            detail: 'คิวคลิปของวันนี้ถูกขยับไปวันถัดไปโดยไม่ทบหนี้ 2 เท่า'
          }
        ]
      };
    }

    // 4. Special Fixed Exam / Gate Dates
    if (dateStr === '2027-01-09' || dateStr === '2027-01-10') {
      var slotsNetsat = [
        {
          kind: 'EXAM',
          time: '08:30–16:30',
          tag: 'Official Exam',
          title: '🔥 สนามสอบจริง NETSAT 1/2570 (เป้าโควตา มข. ≥ 72.20%)',
          detail: 'โฟกัสชีวะ (30%) + เคมี (20%) + อังกฤษพ้นเกณฑ์ขั้นต่ำ 30% แบบมีสติสูงสุด'
        }
      ];
      if (dateStr === '2027-01-10') {
        slotsNetsat.push({
          kind: 'GATE',
          time: '19:30–20:30',
          tag: 'Decision Gate',
          title: '🧭 ตัดสินใจเลือก POSN Phase 3: Branch A (คอร์ส+อ่านเอง) หรือ Branch B (อ่านเองล้วน)',
          detail: 'กดสลับ Branch A / B ได้ที่การ์ดคอร์ส สอวน. ด้านล่าง'
        });
      }
      return {
        date: dateStr,
        thaiDate: formatThaiDate(dateStr, true),
        shortDate: formatThaiDate(dateStr, false),
        mode: 'EXAM_DAY',
        badge: '🎯 วันสอบจริง NETSAT 1/2570',
        wakeSleep: 'ตื่น 06:30 • นอน 22:30 น.',
        slots: slotsNetsat
      };
    }

    if (dateStr === '2026-12-21') {
      var slotsGate = [];
      var engG = consumeSlot(state, cursor, ['eng_main'], '19:10–19:45', 'ภาษา (หัวค่ำ)', null, 0.6, dateStr);
      if (engG) slotsGate.push(engG);
      slotsGate.push({
        kind: 'GATE',
        time: '20:00–22:00',
        tag: 'Hard Gate',
        title: '📐 Math Prerequisite Gate (2.0 ชม.): พิกัดทรงกระบอก/ทรงกลม & Flux Integrals',
        detail: 'ผ่านด่านนี้แล้วติ๊กปลดล็อกปุ่ม Math Gate เพื่อเปิดคอร์ส POSN Electromagnetism'
      });
      return {
        date: dateStr,
        thaiDate: formatThaiDate(dateStr, true),
        shortDate: formatThaiDate(dateStr, false),
        mode: 'ACTIVE',
        badge: '📐 ด่านคณิตศาสตร์ก่อนขึ้น EM',
        wakeSleep: 'กลับบ้าน 18:30 • นอน 22:30 น.',
        slots: slotsGate
      };
    }

    var slots = [];
    var isWeekend = (dow === 0 || dow === 6);
    var is24thNight = (dom === 24);

    function buildEveningReviewSlot() {
      if (is24thNight) {
        var memTitles = (reviewRadar && reviewRadar.memory24thQueue || []).map(function (t) { return t.title; });
        return {
          kind: 'REVIEW_AB',
          time: '19:45–21:00',
          tag: 'คืนที่ 24 (A+B)',
          title: '🧠 ทวนสายจำ & ภาษา (A+B) ก่อนวันพักที่ 25 (สูงสุด 3–4 บทป้าย 🔴/🟡)',
          detail: memTitles.length ? ('คิวแนะนำ: ' + memTitles.join(' • ')) : 'กวาดตา iPad Error Log แบบปิดคำตอบทายในใจ (Active Recall 45–75 นาที)'
        };
      }
      var calcTitles = (reviewRadar && reviewRadar.sundayCalcQueue || []).map(function (t) { return t.title; });
      return {
        kind: 'REVIEW_AC',
        time: '19:30–21:30',
        tag: 'คืนอาทิตย์ (A+C)',
        title: '⚡ Hybrid Spaced Review (A+C) & iPad Error Log (เลิก 21:30 น.)',
        detail: calcTitles.length ? ('สุ่มทำโจทย์ปิดชีต 3–5 ข้อ: ' + calcTitles.join(' • ')) : '20 นาทีแรกพิสูจน์สมการลงกระดาษเปล่า + 70 นาทีสุ่มทำโจทย์ปิดชีตจากบท 🔴/🟡'
      };
    }

    /* ---------------- ERA 1: POSN 81-DAY SPRINT (Dec 69 - 26 Feb 70) ---------------- */
    if (era === 'ERA1_POSN_SPRINT') {
      var posnTheoryChain = ['posn_rotation', 'posn_thermal', 'posn_em', 'posn_osc_optics'];
      var isEngSprint = (dateStr >= '2027-01-22');
      var inFebProtected = (dateStr >= '2027-02-01');
      var inPosnTaper = (dateStr >= '2027-02-24');
      var vocabMicroSlot = {
        kind: 'VOCAB_10M',
        time: '19:35–19:45',
        tag: 'Vocab 10m',
        title: '📖 เปิดเล่ม #3 Vocab กวาดศัพท์ 10 นาที (พักคลิป Main Eng ถึง 21 ม.ค. โฟกัสค่าย 2)',
        detail: 'ประคองคลังศัพท์เบาๆ โดยไม่กวนเวลาฟิสิกส์ สอวน. และเริ่มสปริ้น Main Eng วันที่ 22 ม.ค. 70'
      };

      if (inPosnTaper) {
        slots.push({
          kind: 'TAPER',
          time: isWeekend ? '09:00–11:30' : '19:30–21:30',
          tag: 'Final Taper',
          title: '🧘 POSN Final Taper (24–26 ก.พ.): งดโจทย์ใหม่ 100% ทวนเฉพาะ iPad Error & Insight Log',
          detail: 'รักษาความสดสมองสูงสุดและเข้านอน 22:00–22:30 น. ก่อนเข้าค่าย 2 วันที่ 27 ก.พ.'
        });
      } else if (dateStr === '2026-12-10') {
        slots.push({
          kind: 'DEEP_WORK',
          time: '09:00–12:00',
          tag: 'วันหยุด (กะเช้า)',
          title: '🔬 POSN Deep Work: โจทย์ Topic 1 Approximation & Perturbation (5 ข้อ ปิดชีต)',
          detail: 'Taylor expansion & Linearization รอบจุดสมดุล + เช็ก Limiting Cases'
        });
        var holidayPosn = consumeSlot(state, cursor, posnTheoryChain, '19:15–21:45', 'POSN Video @1.0x', null, 2.5, dateStr);
        if (holidayPosn) slots.push(holidayPosn);
      } else if (dow >= 1 && dow <= 3) {
        // Mon - Wed
        if (isEngSprint) {
          var engMW = consumeSlot(state, cursor, ['eng_main'], '18:45–19:45', 'สปริ้นอิ้ง (หัวค่ำ)', null, 1.0, dateStr);
          if (engMW) slots.push(engMW);
        } else {
          slots.push(vocabMicroSlot);
        }
        var mainChainMW = inFebProtected
          ? ['posn_lab_mocks', 'phy_ap39', 'chem_l4']
          : (isEngSprint ? ['posn_rotation', 'posn_thermal', 'posn_em', 'posn_osc_optics', 'phy_ap39', 'chem_l4'] : posnTheoryChain);
        var posnMW = consumeSlot(
          state,
          cursor,
          mainChainMW,
          '20:00–22:30',
          inFebProtected ? 'Protected Zone / AP39' : 'POSN @1.0x',
          { kind: 'DEEP_WORK', time: '20:00–22:30', tag: inFebProtected ? 'Post-Mortem' : 'POSN โจทย์', title: inFebProtected ? 'ผ่าแผลข้อสอบ Mock & ซ่อมจุดอ่อนรายบท' : 'ทบทวนสมการหลักครบ 9 หมวด & โจทย์ค่าย 2' },
          2.5,
          dateStr
        );
        if (posnMW) slots.push(posnMW);
      } else if (dow === 4) {
        // Thu (Home 17:30)
        if (isEngSprint) {
          var engThu = consumeSlot(state, cursor, ['eng_main'], '18:15–19:15', 'สปริ้นอิ้ง (หัวค่ำ)', null, 1.0, dateStr);
          if (engThu) slots.push(engThu);
        } else {
          slots.push({
            kind: 'VOCAB_10M',
            time: '18:50–19:00',
            tag: 'Vocab 10m',
            title: '📖 เปิดเล่ม #3 Vocab กวาดศัพท์ 10 นาที (พักคลิป Main Eng ถึง 21 ม.ค.)',
            detail: 'เตรียมลุยบล็อกฟิสิกส์ค่าย 2 เต็มสูบ 19:15–22:15 น.'
          });
        }
        var thuChain = inFebProtected
          ? ['posn_lab_mocks', 'phy_ap39']
          : (isEngSprint ? ['posn_osc_optics', 'phy_ap39', 'chem_l4'] : posnTheoryChain);
        var thuMain = consumeSlot(
          state,
          cursor,
          thuChain,
          '19:15–22:15',
          inFebProtected ? 'Lab Math / Mock' : 'POSN Sprint',
          {
            kind: 'DEEP_WORK',
            time: '19:15–22:15',
            tag: 'POSN โจทย์ 60/40',
            title: '✍️ POSN Symbolic Problem Solving (ปิดหนังสือทำโจทย์ Topics ศูนย์สอบ)',
            detail: 'เช็ก Dimensional Analysis และ Limiting Cases ทุกข้อ + จด Error Log 3 สี'
          },
          3.0,
          dateStr
        );
        if (thuMain) slots.push(thuMain);
      } else if (dow === 5) {
        // Fri (Home 17:30)
        if (isEngSprint) {
          var engFri = consumeSlot(state, cursor, ['eng_main'], '18:15–19:15', 'สปริ้นอิ้ง (หัวค่ำ)', null, 1.0, dateStr);
          if (engFri) slots.push(engFri);
        } else {
          slots.push({
            kind: 'VOCAB_10M',
            time: '18:50–19:00',
            tag: 'Vocab 10m',
            title: '📖 เปิดเล่ม #3 Vocab กวาดศัพท์ 10 นาที (พักคลิป Main Eng ถึง 21 ม.ค.)',
            detail: 'ต่อด้วย Chem L4 ประจำวันศุกร์ 19:15–22:00 น.'
          });
        }
        var chemFri = consumeSlot(state, cursor, ['chem_l4', 'chem_uc18'], '19:15–22:00', 'เคมีวันศุกร์', null, 2.75, dateStr);
        if (chemFri) slots.push(chemFri);
      } else if (dow === 6) {
        // Sat (09:00-12:00 + 13:30-16:30 + 19:30-21:30 light/Eng sprint)
        var satMorn = consumeSlot(
          state,
          cursor,
          inFebProtected ? ['posn_lab_mocks'] : (isEngSprint ? ['posn_osc_optics', 'phy_ap39', 'chem_l4'] : posnTheoryChain),
          '09:00–12:00',
          inFebProtected ? 'เสาร์เช้า (Timed Mock)' : 'เสาร์กะเช้า (3h)',
          { kind: 'DEEP_WORK', time: '09:00–12:00', tag: 'เสาร์กะเช้า (3h)', title: 'ซ้อมโจทย์โอลิมปิกจับเวลาจริงรอบเช้า 09:00 น.' },
          3.0,
          dateStr
        );
        if (satMorn) slots.push(satMorn);

        var satAft = consumeSlot(state, cursor, ['bio_tinbio', 'bio_essential'], '13:30–16:30', 'เสาร์กะบ่าย (3h)', null, 3.0, dateStr);
        if (satAft) slots.push(satAft);

        if (isEngSprint) {
          var satEve = consumeSlot(state, cursor, ['eng_main'], '19:30–21:30', 'เสาร์ค่ำสปริ้นอิ้ง (2h)', null, 2.0, dateStr);
          if (satEve) slots.push(satEve);
        } else {
          slots.push({
            kind: 'BUFFER',
            time: '19:30–21:30',
            tag: 'Homework & Vocab',
            title: '📘 ส่อง #3 Vocab 15 นาที + เคลียร์การบ้านของคอร์ส/โรงเรียนเบาๆ (ห้ามอัดคำนวณหนักใหม่)',
            detail: 'เข้านอน 22:30 น. เพื่อตื่น 07:30 น. วันอาทิตย์อย่างสดชื่น'
          });
        }
      } else if (dow === 0) {
        // Sun (09:00-12:00 + 13:30-16:30 + 19:30-21:30 Review)
        var sunMorn = (!inFebProtected && !isEngSprint)
          ? consumeSlot(state, cursor, posnTheoryChain, '09:00–12:00', 'อาทิตย์กะเช้า (เร่งปิดค่าย 2)', null, 3.0, dateStr)
          : null;
        if (sunMorn) {
          slots.push(sunMorn);
        } else {
          slots.push({
            kind: 'DEEP_WORK',
            time: '09:00–12:00',
            tag: inFebProtected ? 'Post-Mortem Mock' : 'อาทิตย์กะเช้า (3h)',
            title: inFebProtected ? '🔍 Post-Mortem ผ่าแผลข้อสอบ Timed Mock ลงสมุด Error Log 3 สี' : '🔥 POSN Unseen Symbolic Problems (ซ้อมสมองสดรอบเช้า 09:00–12:00)',
            detail: 'ทำโจทย์ Tier 1 แบบปิดชีต 100% พร้อมเช็ก Dimensional Analysis'
          });
        }
        if (isEngSprint && !inFebProtected) {
          var sunAftAp = consumeSlot(state, cursor, ['posn_osc_optics', 'phy_ap39'], '13:30–16:30', 'อาทิตย์กะบ่าย (3h)', null, 3.0, dateStr);
          if (sunAftAp) slots.push(sunAftAp);
        } else {
          slots.push({
            kind: 'DEEP_WORK',
            time: '13:30–16:30',
            tag: 'อาทิตย์กะบ่าย (3h)',
            title: '🛠️ ซ่อมโจทย์จุดที่พลาด + เก็บตกโจทย์คงค้างประจำสัปดาห์',
            detail: 'พักเย็นยาว 16:30–19:30 น. ออกกำลังกาย/กินข้าว'
          });
        }
        slots.push(buildEveningReviewSlot());
      }

      if (is24thNight && dow !== 0 && !inPosnTaper) {
        slots.push(buildEveningReviewSlot());
      }

      return {
        date: dateStr,
        thaiDate: formatThaiDate(dateStr, true),
        shortDate: formatThaiDate(dateStr, false),
        mode: 'ACTIVE',
        badge: inFebProtected ? '🛡️ POSN Protected Zone (Mocks & Lab Math)' : '🚀 POSN Camp 2 Sprint (81-Day)',
        wakeSleep: isWeekend ? 'ตื่น 07:30 • กะเช้า 09:00 + บ่าย 13:30 • นอน 22:30' : (dow <= 3 ? 'กลับบ้าน 18:30 • นอน 22:30' : 'กลับบ้าน 17:30 • นอน 22:30'),
        slots: slots
      };
    }

    /* ---------------- ERA 3: SUMMER BIG PUSH & ERA 4B: OCT BREAK ---------------- */
    if (era === 'ERA3_SUMMER_PUSH' || era === 'ERA4B_OCT_BREAK') {
      var isOct = (era === 'ERA4B_OCT_BREAK');
      if (dow === 0) {
        var sSun1 = consumeSlot(
          state, cursor,
          isOct ? ['phy_ap25', 'chem_uc18', 'chem_uc19', 'tpat1_course', 'math_upskill'] : ['math_tcas', 'phy_ap39', 'math_upskill'],
          '09:00–12:00', 'กะเช้า (3h)',
          { kind: 'PHASE4_DRILL', time: '09:00–12:00', tag: 'Phase 3–4', title: 'ซ้อมข้อสอบจริง A-Level ปี 64–67 รอบเช้า (จับเวลาจริง)' },
          3.0, dateStr
        );
        var sSun2 = consumeSlot(
          state, cursor,
          isOct ? ['tpat1_course', 'thai_social', 'eng_alevel', 'eng_tgat1'] : ['bio_tinbio', 'bio_essential', 'chem_l4', 'tpat1_course'],
          '13:30–16:30', 'กะบ่าย (3h)',
          { kind: 'PHASE4_DRILL', time: '13:30–16:30', tag: 'Phase 3–4', title: 'ซ้อมข้อสอบจริง A-Level รอบบ่าย + ผ่าแผลลง Error Log' },
          3.0, dateStr
        );
        if (sSun1) slots.push(sSun1);
        if (sSun2) slots.push(sSun2);
        slots.push(buildEveningReviewSlot());
      } else {
        var mornChain = isOct
          ? ((dow % 2 === 1) ? ['phy_ap25', 'chem_uc18', 'chem_uc19', 'math_upskill', 'tpat1_course'] : ['chem_uc18', 'chem_uc19', 'phy_ap25', 'tpat1_course'])
          : ((dow % 2 === 1) ? ['math_tcas', 'phy_ap39'] : ['phy_ap39', 'math_tcas']);
        var aftChain = isOct
          ? ((dow % 2 === 1) ? ['tpat1_course', 'thai_social', 'eng_tgat1', 'eng_alevel'] : ['thai_social', 'eng_alevel', 'eng_tgat1', 'tpat1_course'])
          : ((dow % 2 === 1) ? ['bio_tinbio', 'chem_l4', 'bio_essential', 'chem_uc18'] : ['chem_l4', 'bio_tinbio', 'chem_uc18', 'bio_essential']);
        var eveChain = isOct
          ? ['thai_social', 'eng_tgat1', 'eng_alevel']
          : ['eng_main', 'eng_ielts'];

        var mSlot = consumeSlot(state, cursor, mornChain, '09:00–12:00', 'กะเช้า (3h)',
          { kind: 'PHASE4_DRILL', time: '09:00–12:00', tag: 'Phase 3–4', title: 'ประเดิมข้อสอบจริง A-Level ปี 64–67 รอบเช้า (จับเวลา + 2B)' }, 3.0, dateStr);
        var aSlot = consumeSlot(state, cursor, aftChain, '13:30–16:30', 'กะบ่าย (3h)',
          { kind: 'PHASE4_DRILL', time: '13:30–16:30', tag: 'Phase 3–4', title: 'ประเดิมข้อสอบจริง A-Level ปี 64–67 รอบบ่าย' }, 3.0, dateStr);
        var eSlot = consumeSlot(state, cursor, eveChain, '19:30–22:00', isOct ? 'กะค่ำ (ภาษา/จำ)' : 'กะค่ำสปริ้นภาษา (2.5h)', null, 2.5, dateStr);
        if (mSlot) slots.push(mSlot);
        if (aSlot) slots.push(aSlot);
        if (eSlot) slots.push(eSlot);
        if (is24thNight) slots.push(buildEveningReviewSlot());
      }
      return {
        date: dateStr,
        thaiDate: formatThaiDate(dateStr, true),
        shortDate: formatThaiDate(dateStr, false),
        mode: 'ACTIVE',
        badge: isOct ? '🍂 ปิดเทอมตุลาคม ม.6 (เร่งปิดคอร์สสู่ Phase 3–4)' : '☀️ Summer Big Push (ปิดเทอมใหญ่ขึ้น ม.6)',
        wakeSleep: 'ตื่น 07:30 • เช้า 09:00 + บ่าย 13:30 • นอน 22:30',
        slots: slots
      };
    }

    /* ---------------- ERA 4 & 5 & 6: M.6 TERM 1 -> PHASE 4 -> TAPER ---------------- */
    if (era === 'ERA6_FINAL_TAPER') {
      return {
        date: dateStr,
        thaiDate: formatThaiDate(dateStr, true),
        shortDate: formatThaiDate(dateStr, false),
        mode: 'ACTIVE',
        badge: '🏁 Final Tapering สู่สนาม A-Level (16 มี.ค. 71)',
        wakeSleep: 'ตื่น 07:00 • ปรับนาฬิกาชีวภาพห้องสอบ • นอน 22:00',
        slots: [
          {
            kind: 'TAPER',
            time: '09:00–12:00',
            tag: '2B Exam Bio-Rhythm',
            title: 'ทวนเฉพาะ iPad Error Log 3 สี & สูตร/นิยาม สสวท. (งดโจทย์ยากนอกหลักสูตร 100%)',
            detail: 'รักษาความมั่นใจและความคมก่อนสอบจริง 16 มี.ค. 2571'
          }
        ]
      };
    }

    var afterAug1 = (dateStr >= '2027-08-01');
    var earlyLangChain = afterAug1
      ? ((dow % 2 === 1) ? ['thai_social', 'eng_tgat1', 'eng_alevel', 'eng_main'] : ['eng_tgat1', 'eng_alevel', 'thai_social', 'eng_main'])
      : ['eng_main', 'eng_ielts'];

    // Catch-up fallback chains (ensures 100% of courses finish on schedule before full Phase 4!)
    var catchUpNonCalc = ['bio_tinbio', 'bio_essential', 'tpat1_course', 'thai_social', 'eng_tgat1', 'eng_alevel', 'eng_ielts', 'eng_main'];
    var catchUpAll = ['phy_ap39', 'chem_l4', 'math_tcas', 'bio_tinbio', 'bio_essential', 'chem_uc18', 'phy_ap25', 'math_upskill', 'chem_uc19', 'tpat1_course', 'phy_ap26', 'thai_social', 'eng_tgat1', 'eng_alevel', 'eng_ielts'];

    if (!isWeekend) {
      // M.6 Mon-Fri: Home at 17:30 every day! Early slot 18:15-19:20 + Main 19:30-22:30 (Max 1 heavy calc/day)
      var earlyM6 = consumeSlot(state, cursor, earlyLangChain, '18:15–19:20', 'หัวค่ำ (65m)', null, 1.2, dateStr);
      if (earlyM6) slots.push(earlyM6);

      var mainChainByDow = {
        1: ['math_tcas', 'math_upskill'].concat(catchUpAll),
        2: ['phy_ap39', 'phy_ap25', 'phy_ap26'].concat(catchUpAll),
        3: ['math_tcas', 'math_upskill', 'phy_ap39', 'phy_ap25', 'tpat1_course'].concat(catchUpAll),
        4: ['bio_tinbio', 'bio_essential', 'chem_l4', 'chem_uc18', 'chem_uc19'].concat(catchUpNonCalc).concat(catchUpAll),
        5: ['chem_l4', 'chem_uc18', 'chem_uc19', 'bio_essential'].concat(catchUpAll)
      }[dow] || catchUpAll;

      var mainM6 = consumeSlot(
        state,
        cursor,
        mainChainByDow,
        dow === 5 ? '19:30–22:15' : '19:30–22:30',
        'บล็อกหลัก (3h)',
        {
          kind: 'PHASE4_DRILL',
          time: '19:30–22:00',
          tag: 'Phase 3–4 (90+)',
          title: dow === 1 || dow === 3
            ? '🔥 ซ้อมจับเวลาคณิต 1 (75 นาที + ฝน 2B): ข้อสอบจริงปี 64–70 / เล่ม #7 พี่ณัฐ & #19 SpoonMath'
            : (dow === 2
              ? '⚡ ซ้อมจับเวลาฟิสิกส์ A-Level (75 นาที + ฝน 2B) + ผ่าแผลลง Error Log'
              : '🧪 ซ้อมจับเวลาเคมี/ชีวะ A-Level (75 นาที + เล่ม #14 Bio Mock-up)')
        },
        3.0,
        dateStr
      );
      if (mainM6) slots.push(mainM6);
      if (is24thNight) slots.push(buildEveningReviewSlot());
    } else if (dow === 6) {
      // M.6 Saturday
      var satM6Morn = consumeSlot(
        state,
        cursor,
        ['phy_ap39', 'math_tcas', 'math_upskill', 'phy_ap25', 'phy_ap26'].concat(catchUpAll),
        '09:00–12:00',
        'เสาร์กะเช้า (3h)',
        { kind: 'PHASE4_DRILL', time: '09:00–12:00', tag: 'Phase 4 Sim (2B)', title: '🎯 ซ้อม Full Paper รอบเช้า (คณิต 1 / ฟิสิกส์ บีบเวลา 75 นาที + ฝน 2B) & เล่ม #7/#19/#17' },
        3.0,
        dateStr
      );
      var satM6Aft = consumeSlot(
        state,
        cursor,
        ['chem_l4', 'chem_uc18', 'chem_uc19', 'tpat1_course', 'bio_essential'].concat(catchUpNonCalc),
        '13:30–16:30',
        'เสาร์กะบ่าย (3h)',
        { kind: 'PHASE4_DRILL', time: '13:30–16:30', tag: 'Phase 4 Sim (2B)', title: '🎯 ซ้อม Full Paper รอบบ่าย (เคมี / อังกฤษ A-Level บีบเวลา 75 นาที + ฝน 2B)' },
        3.0,
        dateStr
      );
      if (satM6Morn) slots.push(satM6Morn);
      if (satM6Aft) slots.push(satM6Aft);

      var satM6Eve = consumeSlot(
        state,
        cursor,
        ['thai_social', 'eng_tgat1', 'eng_alevel', 'eng_main', 'eng_ielts'],
        '19:30–21:30',
        'เสาร์ค่ำเบาๆ',
        { kind: 'BUFFER', time: '19:30–21:30', tag: 'Light / Homework', title: 'ทวนศัพท์เล่ม #3 Vocab + เคลียร์การบ้านโรงเรียนเบาๆ' },
        2.0,
        dateStr
      );
      if (satM6Eve) slots.push(satM6Eve);
      if (is24thNight) slots.push(buildEveningReviewSlot());
    } else {
      // M.6 Sunday
      var sunM6Morn = consumeSlot(
        state,
        cursor,
        ['tpat1_course', 'phy_ap39', 'phy_ap25', 'phy_ap26'].concat(catchUpAll),
        '09:00–12:00',
        'อาทิตย์กะเช้า (3h)',
        { kind: 'PHASE4_DRILL', time: '09:00–12:00', tag: 'TPAT1 / A-Level Sim', title: '🩺 ซ้อมจับเวลาจริง TPAT1 3 พาร์ต / ข้อสอบจริง A-Level รอบเช้า' },
        3.0,
        dateStr
      );
      var sunM6Aft = consumeSlot(
        state,
        cursor,
        era === 'ERA5_PHASE4_ADVANCE' ? ['bio_mockup', 'bio_essential', 'thai_social', 'eng_alevel'] : ['bio_essential', 'tpat1_course', 'eng_ielts'].concat(catchUpNonCalc),
        '13:30–16:30',
        'อาทิตย์กะบ่าย (3h)',
        { kind: 'PHASE4_DRILL', time: '13:30–16:30', tag: 'Bio Phase 4', title: '🧬 ซ้อมจับเวลาชีววิทยา เล่ม #14 Mock-up I–III (75 นาที + ฝน 2B)' },
        3.0,
        dateStr
      );
      if (sunM6Morn) slots.push(sunM6Morn);
      if (sunM6Aft) slots.push(sunM6Aft);
      slots.push(buildEveningReviewSlot());
    }

    return {
      date: dateStr,
      thaiDate: formatThaiDate(dateStr, true),
      shortDate: formatThaiDate(dateStr, false),
      mode: 'ACTIVE',
      badge: era === 'ERA5_PHASE4_ADVANCE' ? '🔥 Phase 4 Advance Mode (90+ Surgical Mastery)' : '📚 ม.6 เทอม 1 (กลับบ้าน 17:30 ทุกวัน)',
      wakeSleep: isWeekend ? 'ตื่น 07:30 • เช้า 09:00 + บ่าย 13:30 • นอน 22:30' : 'กลับบ้าน 17:30 • หัวค่ำ 18:20 + หลัก 19:30 • นอน 22:30',
      slots: slots
    };
  }

  function buildSchedule(state, refDateStr, realAnchorStr) {
    var realToday = realAnchorStr || getTodayBkk();
    var viewDate = refDateStr || (state.settings && state.settings.activeDateOverride) || realToday;
    var anchorDate = viewDate < realToday ? viewDate : realToday;
    var radar = buildReviewRadar(state, viewDate);

    // Fast-forward cursor from realToday -> viewDate when user previews a future date!
    var baseCursor = {};
    if (viewDate > anchorDate) {
      var simGap = Math.min(600, diffDays(anchorDate, viewDate));
      for (var sg = 0; sg < simGap; sg++) {
        buildDayPlan(state, addDays(anchorDate, sg), baseCursor, radar);
      }
    }

    // 1. Viewed Day's exact plan
    var todayCursor = JSON.parse(JSON.stringify(baseCursor));
    var todayPlan = buildDayPlan(state, viewDate, todayCursor, radar);
    var todayStr = viewDate;

    // 2. Weekly Mon-Sun plan around viewDate
    var mondayStr = getMondayOfWeek(todayStr);
    var weekCursor = {};
    if (mondayStr > anchorDate) {
      var wGap = Math.min(600, diffDays(anchorDate, mondayStr));
      for (var wg = 0; wg < wGap; wg++) {
        buildDayPlan(state, addDays(anchorDate, wg), weekCursor, radar);
      }
    }
    var weekDays = [];
    for (var i = 0; i < 7; i++) {
      var dStr = addDays(mondayStr, i);
      if (dStr < anchorDate) {
        var pastMode = is25thRestDay(dStr) ? 'REST_25TH' : (isMvdDay(state, dStr) ? 'MVD' : 'PAST');
        weekDays.push({
          date: dStr,
          thaiDate: formatThaiDate(dStr, true),
          shortDate: formatThaiDate(dStr, false),
          isPast: true,
          isToday: false,
          mode: pastMode,
          badge: pastMode === 'REST_25TH' ? '🌿 วันพักที่ 25' : (pastMode === 'MVD' ? '🩹 MVD' : '✓ ผ่านไปแล้ว'),
          slots: []
        });
      } else {
        var plan = buildDayPlan(state, dStr, weekCursor, radar);
        plan.isPast = (dStr < todayStr);
        plan.isToday = (dStr === todayStr);
        weekDays.push(plan);
      }
    }

    // 3. Monthly 30-day forward projection from viewDate
    var monthCursor = JSON.parse(JSON.stringify(baseCursor));
    var restDaysCount = 0;
    var pausedDaysCount = 0;
    var activeStudyDays = 0;
    var projectedUnitsByCourse = {};

    for (var m = 0; m < 30; m++) {
      var mDate = addDays(todayStr, m);
      var beforeSnap = JSON.stringify(monthCursor);
      var mPlan = buildDayPlan(state, mDate, monthCursor, radar);
      if (mPlan.mode === 'REST_25TH') restDaysCount++;
      else if (mPlan.mode === 'PAUSED') pausedDaysCount++;
      else activeStudyDays++;
      void beforeSnap;
    }

    var courseProjections = [];
    for (var k in monthCursor) {
      if (Object.prototype.hasOwnProperty.call(monthCursor, k) && monthCursor[k] > 0) {
        var cObj = findCourse(state, k);
        if (cObj) {
          courseProjections.push({
            courseId: cObj.id,
            name: cObj.name,
            group: cObj.group,
            currentDone: cObj.done,
            projectedDone: Math.min(cObj.total, cObj.done + monthCursor[k]),
            total: cObj.total,
            unit: cObj.unit,
            addedUnits: monthCursor[k]
          });
          projectedUnitsByCourse[k] = monthCursor[k];
        }
      }
    }

    var milestones = (root.MDCU_MILESTONES || []).map(function (ms) {
      return {
        id: ms.id,
        date: ms.date,
        thaiDate: formatThaiDate(ms.date, false),
        title: ms.title,
        target: ms.target,
        daysLeft: diffDays(todayStr, ms.date)
      };
    });

    return {
      todayStr: todayStr,
      today: todayPlan,
      weekMonday: mondayStr,
      weekSunday: addDays(mondayStr, 6),
      weekDays: weekDays,
      monthSummary: {
        windowStart: todayStr,
        windowEnd: addDays(todayStr, 29),
        activeStudyDays: activeStudyDays,
        restDaysCount: restDaysCount,
        pausedDaysCount: pausedDaysCount,
        courseProjections: courseProjections,
        milestones: milestones
      }
    };
  }

  /* --------------------------------------------------------------------------
   * 5. AUTO SPACED-REVIEW RADAR (Rule 6 & Rule 8: Sunday A+C vs 24th A+B)
   * -------------------------------------------------------------------------- */
  function buildReviewRadar(state, refDateStr) {
    var todayStr = refDateStr || getTodayBkk();
    var topics = (state && state.topics) || [];

    var counts = { unseen: 0, red: 0, yellow: 0, green: 0, total: topics.length };
    var calcCandidates = [];
    var memCandidates = [];

    for (var i = 0; i < topics.length; i++) {
      var t = topics[i];
      var st = t.status || 'unseen';
      if (counts[st] !== undefined) counts[st]++;

      if (st === 'red' || st === 'yellow') {
        var daysSince = t.lastReviewedAt ? Math.max(0, diffDays(t.lastReviewedAt, todayStr)) : 999;
        var severityScore = (st === 'red' ? 1000 : 400) + (t.weight || 5) * 15 + Math.min(daysSince, 120);
        var item = {
          id: t.id,
          subject: t.subject,
          title: t.title,
          status: st,
          reviewType: t.reviewType,
          repairHint: t.repairHint,
          lastReviewedAt: t.lastReviewedAt,
          daysSince: daysSince,
          priorityScore: severityScore
        };
        if (t.reviewType === 'CALC_AC') calcCandidates.push(item);
        else memCandidates.push(item);
      }
    }

    calcCandidates.sort(function (a, b) { return b.priorityScore - a.priorityScore; });
    memCandidates.sort(function (a, b) { return b.priorityScore - a.priorityScore; });

    // Calculate next Sunday & next 24th dates
    var dow = getDayOfWeek(todayStr);
    var daysToSunday = dow === 0 ? 0 : (7 - dow);
    var nextSundayStr = addDays(todayStr, daysToSunday);

    var dt = parseDateStr(todayStr);
    var y = dt.getUTCFullYear();
    var m = dt.getUTCMonth() + 1;
    var dom = dt.getUTCDate();
    var next24Str;
    if (dom <= 24) {
      next24Str = y + '-' + pad2(m) + '-24';
    } else {
      var nm = m === 12 ? 1 : m + 1;
      var ny = m === 12 ? y + 1 : y;
      next24Str = ny + '-' + pad2(nm) + '-24';
    }

    return {
      counts: counts,
      nextSundayStr: nextSundayStr,
      nextSundayThai: formatThaiDate(nextSundayStr, false),
      next24Str: next24Str,
      next24Thai: formatThaiDate(next24Str, false),
      sundayCalcQueue: calcCandidates.slice(0, 3),   // Top 3 calc topics (3-5 problems closed-book)
      memory24thQueue: memCandidates.slice(0, 4),    // Strictly capped 3-4 chapters before 25th rest day!
      allFlaggedCount: calcCandidates.length + memCandidates.length
    };
  }

  /* --------------------------------------------------------------------------
   * 6. PORTFOLIO VELOCITY & 4-PHASE SUBJECT READINESS
   * -------------------------------------------------------------------------- */
  function computePortfolioStats(state, refDateStr) {
    var todayStr = refDateStr || getTodayBkk();
    var totalRealHoursAll = 0;
    var doneRealHoursAll = 0;
    var remainingRealHoursAll = 0;
    var completedCourses = 0;

    var bySubject = {};

    for (var i = 0; i < state.courses.length; i++) {
      var c = state.courses[i];
      var hPer = Number(c.hoursPerUnit) || 1;
      var doneH = c.done * hPer;
      var totalH = c.total * hPer;
      var remH = Math.max(0, (c.total - c.done) * hPer);

      totalRealHoursAll += totalH;
      doneRealHoursAll += doneH;
      remainingRealHoursAll += remH;
      if (c.done >= c.total) completedCourses++;

      if (!bySubject[c.group]) {
        bySubject[c.group] = {
          group: c.group,
          doneHours: 0,
          totalHours: 0,
          remHours: 0,
          coursesDone: 0,
          coursesTotal: 0,
          currentPhase: 'P1'
        };
      }
      var g = bySubject[c.group];
      g.doneHours += doneH;
      g.totalHours += totalH;
      g.remHours += remH;
      g.coursesTotal += 1;
      if (c.done >= c.total) g.coursesDone += 1;
    }

    // Determine live Phase (P1 -> P2 -> P3 -> P4) per subject group
    var groupsOrder = ['สอวน.', 'คณิต 1', 'ฟิสิกส์', 'เคมี', 'ชีววิทยา', 'อังกฤษ', 'TPAT1', 'ไทย-สังคม'];
    var subjectSummaries = [];
    for (var j = 0; j < groupsOrder.length; j++) {
      var gName = groupsOrder[j];
      var info = bySubject[gName];
      if (!info) continue;
      var pct = info.totalHours > 0 ? Math.round((info.doneHours / info.totalHours) * 100) : 0;
      var phaseLabel = 'Phase 1: เก็บเนื้อหา';
      if (pct >= 100) {
        phaseLabel = 'Phase 3–4: ข้อสอบจริง & 90+';
      } else {
        // Check active unlocked incomplete course in this group
        for (var ci = 0; ci < state.courses.length; ci++) {
          var cc = state.courses[ci];
          if (cc.group === gName && cc.done < cc.total && !getCourseLockInfo(state, cc).locked) {
            if (cc.phase.indexOf('P4') !== -1) phaseLabel = 'Phase 4: Advance 90+';
            else if (cc.phase.indexOf('P3') !== -1) phaseLabel = 'Phase 3: ลองข้อสอบจริง';
            else if (cc.phase.indexOf('P2') !== -1 && cc.done > 0) phaseLabel = 'Phase 2: ทวนผ่านโจทย์';
            else if (cc.phase === 'P2') phaseLabel = 'Phase 2: ทวนผ่านโจทย์';
            break;
          }
        }
      }
      subjectSummaries.push({
        group: gName,
        pct: pct,
        doneHours: Math.round(info.doneHours * 10) / 10,
        remHours: Math.round(info.remHours * 10) / 10,
        coursesDone: info.coursesDone,
        coursesTotal: info.coursesTotal,
        phaseLabel: phaseLabel
      });
    }

    // Count active study days remaining until A-Level D-Day (2028-03-16), excluding 25th rest days & enabled pausePeriods
    var dDay = '2028-03-16';
    var totalCalDays = Math.max(0, diffDays(todayStr, dDay));
    var activeDaysLeft = 0;
    var pausedDaysLeft = 0;
    var rest25DaysLeft = 0;
    for (var d = 0; d < totalCalDays; d++) {
      var cur = addDays(todayStr, d);
      if (is25thRestDay(cur)) rest25DaysLeft++;
      else if (getActivePauseForDate(state, cur)) pausedDaysLeft++;
      else activeDaysLeft++;
    }

    var avgHoursPerActiveDay = activeDaysLeft > 0 ? (remainingRealHoursAll / activeDaysLeft) : 0;

    return {
      overallPct: totalRealHoursAll > 0 ? Math.round((doneRealHoursAll / totalRealHoursAll) * 1000) / 10 : 0,
      doneHours: Math.round(doneRealHoursAll * 10) / 10,
      remainingHours: Math.round(remainingRealHoursAll * 10) / 10,
      totalHours: Math.round(totalRealHoursAll * 10) / 10,
      completedCourses: completedCourses,
      totalCourses: state.courses.length,
      daysToPosnCamp2: diffDays(todayStr, '2027-02-27'),
      daysToNetsat1: diffDays(todayStr, '2027-01-09'),
      daysToTpat1: diffDays(todayStr, '2027-12-18'),
      daysToALevel: totalCalDays,
      activeDaysLeft: activeDaysLeft,
      pausedDaysLeft: pausedDaysLeft,
      rest25DaysLeft: rest25DaysLeft,
      requiredHrsPerActiveDay: Math.round(avgHoursPerActiveDay * 100) / 100,
      subjects: subjectSummaries
    };
  }

  /* --------------------------------------------------------------------------
   * 7. DUAL SCORE CALCULATORS: กสพท. (82.97%) & NETSAT KKU (72.20%)
   * -------------------------------------------------------------------------- */
  function clampScore(val, max) {
    var n = parseFloat(val);
    if (isNaN(n) || n < 0) return 0;
    if (n > max) return max;
    return n;
  }

  function computeGspth(draft) {
    var p1 = clampScore(draft.tpat1_p1, 100);
    var p2 = clampScore(draft.tpat1_p2, 100);
    var p3 = clampScore(draft.tpat1_p3, 100);
    var tpat1Raw = p1 + p2 + p3; // /300

    var math1 = clampScore(draft.math1, 100);
    var eng = clampScore(draft.eng, 100);
    var bio = clampScore(draft.bio, 100);
    var phy = clampScore(draft.phy, 100);
    var chem = clampScore(draft.chem, 100);
    var thai = clampScore(draft.thai, 100);
    var soc = clampScore(draft.soc, 100);

    // Exact กสพท. weights matching mdcu_master.md Section 1:
    // TPAT1 = 30%, Math1 = 14%, Eng = 14%, Sci (Bio+Phy+Chem) = 28% (9.33% each), Thai = 7%, Social = 7%
    var wTpat1 = Math.round(((tpat1Raw / 300) * 30) * 100) / 100;
    var wMath = Math.round((math1 * 0.14) * 100) / 100;
    var wEng = Math.round((eng * 0.14) * 100) / 100;
    var wBio = Math.round((bio * 0.0933) * 100) / 100;
    var wPhy = Math.round((phy * 0.0933) * 100) / 100;
    var wChem = Math.round((chem * 0.0933) * 100) / 100;
    var wThai = Math.round((thai * 0.07) * 100) / 100;
    var wSoc = Math.round((soc * 0.07) * 100) / 100;

    var total = Math.round((wTpat1 + wMath + wEng + wBio + wPhy + wChem + wThai + wSoc) * 100) / 100;

    // 30% Minimum Guard across the 5 A-Level subject groups (กสพท. rule)
    var sciAvg = (bio + phy + chem) / 3;
    var minViolations = [];
    if (math1 < 30) minViolations.push('คณิต 1 ต่ำกว่าเกณฑ์ขั้นต่ำ 30% (' + math1 + ')');
    if (eng < 30) minViolations.push('อังกฤษ ต่ำกว่าเกณฑ์ขั้นต่ำ 30% (' + eng + ')');
    if (sciAvg < 30) minViolations.push('กลุ่มวิทย์รวมเฉลี่ยต่ำกว่า 30% (' + sciAvg.toFixed(1) + ')');
    if (thai < 30) minViolations.push('ภาษาไทย ต่ำกว่าเกณฑ์ขั้นต่ำ 30% (' + thai + ')');
    if (soc < 30) minViolations.push('สังคม ต่ำกว่าเกณฑ์ขั้นต่ำ 30% (' + soc + ')');

    var safeTarget = 82.97;
    var peakTarget = 87.92;
    var gapToSafe = Math.round((total - safeTarget) * 100) / 100;
    var gapToPeak = Math.round((total - peakTarget) * 100) / 100;

    var zone = 'BELOW_SAFE';
    var zoneLabel = 'ต่ำกว่า Safe Zone (' + (gapToSafe >= 0 ? '+' : '') + gapToSafe.toFixed(2) + '%)';
    if (minViolations.length > 0) {
      zone = 'DISQUALIFIED_MIN30';
      zoneLabel = '⚠️ ติดเกณฑ์ขั้นต่ำ 30% กสพท.';
    } else if (total >= peakTarget) {
      zone = 'PEAK_MDCU';
      zoneLabel = '🏆 Peak Zone 90+ (มั่นคงระดับท็อป MDCU!)';
    } else if (total >= safeTarget) {
      zone = 'SAFE_MDCU';
      zoneLabel = '✅ ผ่าน Safe Zone แพทย์ จุฬาฯ / ศิริราช / รามาฯ';
    }

    return {
      tpat1Raw: Math.round(tpat1Raw * 100) / 100,
      total: total,
      safeTarget: safeTarget,
      peakTarget: peakTarget,
      gapToSafe: gapToSafe,
      gapToPeak: gapToPeak,
      minViolations: minViolations,
      zone: zone,
      zoneLabel: zoneLabel,
      breakdown: {
        tpat1: Math.round(wTpat1 * 100) / 100,
        math1: Math.round(wMath * 100) / 100,
        eng: Math.round(wEng * 100) / 100,
        bio: Math.round(wBio * 100) / 100,
        phy: Math.round(wPhy * 100) / 100,
        chem: Math.round(wChem * 100) / 100,
        thai: Math.round(wThai * 100) / 100,
        soc: Math.round(wSoc * 100) / 100
      }
    };
  }

  function computeNetsatKku(draft) {
    // KKU CPIRD / Inclusive Medical Quota Weights (mdcu_master.md Section 1):
    // Bio 30%, Chem 20%, Math 15%, Physics 15%, Thai 10%, English 10%
    var bio = clampScore(draft.bio, 100);
    var chem = clampScore(draft.chem, 100);
    var math = clampScore(draft.math, 100);
    var phy = clampScore(draft.phy, 100);
    var thai = clampScore(draft.thai, 100);
    var eng = clampScore(draft.eng, 100);

    var total = Math.round(
      (bio * 0.30 + chem * 0.20 + math * 0.15 + phy * 0.15 + thai * 0.10 + eng * 0.10) * 1000
    ) / 1000;

    var minViolations = [];
    var pairs = [
      ['ชีววิทยา', bio], ['เคมี', chem], ['คณิต', math],
      ['ฟิสิกส์', phy], ['ภาษาไทย', thai], ['ภาษาอังกฤษ', eng]
    ];
    for (var i = 0; i < pairs.length; i++) {
      if (pairs[i][1] < 30) {
        minViolations.push(pairs[i][0] + ' ต่ำกว่าเกณฑ์ขั้นต่ำ 30% (' + pairs[i][1] + ')');
      }
    }
    if (total < 50) {
      minViolations.push('คะแนนรวมต่ำกว่าเกณฑ์ขั้นต่ำ 50% (' + total.toFixed(2) + '%)');
    }

    var safeTarget = 72.20;
    var gapToSafe = Math.round((total - safeTarget) * 100) / 100;

    var zone = 'BELOW_SAFE';
    var zoneLabel = 'ยังขาดอีก ' + Math.abs(gapToSafe).toFixed(2) + '% ถึงเป้า Safe (72.20%)';
    if (minViolations.length > 0) {
      zone = 'MIN_GUARD_ALERT';
      zoneLabel = '⚠️ ติดเกณฑ์ขั้นต่ำรายวิชา < 30% (ต้องดึงให้พ้น 30 ก่อน!)';
    } else if (total >= safeTarget) {
      zone = 'SAFE_KKU';
      zoneLabel = '✅ ผ่าน Safe Target โควตาแพทย์ มข. (≥ 72.20%)';
    }

    return {
      total: Math.round(total * 100) / 100,
      exactTotal: total,
      safeTarget: safeTarget,
      gapToSafe: gapToSafe,
      minViolations: minViolations,
      zone: zone,
      zoneLabel: zoneLabel
    };
  }

  /* --------------------------------------------------------------------------
   * 8. ACTION-DELTA MERGE ENGINE (Resolves GitHub 409 Conflict Zero-Data-Loss)
   *    Replays local offline mutations onto freshly pulled remote JSON state!
   * -------------------------------------------------------------------------- */
  function applyDeltaAction(targetState, action) {
    if (!action || !action.type) return false;

    if (action.type === 'COURSE_SET_DONE') {
      var c = findCourse(targetState, action.courseId);
      if (!c) return false;
      var desired = Math.max(0, Math.min(c.total, Number(action.done)));
      c.done = desired;
      return true;
    }

    if (action.type === 'COURSE_DELTA') {
      var check = canModifyCourseEp(targetState, action.courseId, Number(action.delta));
      if (!check.ok) return false;
      var c2 = findCourse(targetState, action.courseId);
      c2.done = check.nextDone;
      return true;
    }

    if (action.type === 'TOPIC_SET_STATUS') {
      for (var i = 0; i < targetState.topics.length; i++) {
        if (targetState.topics[i].id === action.topicId) {
          targetState.topics[i].status = action.status;
          if (action.reviewedDate) targetState.topics[i].lastReviewedAt = action.reviewedDate;
          return true;
        }
      }
      return false;
    }

    if (action.type === 'BOOK_SET_DONE') {
      for (var b = 0; b < targetState.books.length; b++) {
        if (targetState.books[b].id === action.bookId) {
          var bk = targetState.books[b];
          bk.doneSets = Math.max(0, Math.min(bk.totalSets || 99, Number(action.doneSets)));
          return true;
        }
      }
      return false;
    }

    if (action.type === 'TOGGLE_MVD_DAY') {
      if (!targetState.settings.mvdDays) targetState.settings.mvdDays = [];
      var idx = targetState.settings.mvdDays.indexOf(action.date);
      if (action.enabled && idx === -1) targetState.settings.mvdDays.push(action.date);
      if (!action.enabled && idx !== -1) targetState.settings.mvdDays.splice(idx, 1);
      return true;
    }

    if (action.type === 'SET_SETTING') {
      targetState.settings[action.key] = action.value;
      if (action.key === 'posnBranch') {
        applyPosnBranchConfig(targetState, action.value);
      }
      return true;
    }

    if (action.type === 'UPDATE_PAUSES') {
      targetState.settings.pausePeriods = action.pausePeriods;
      return true;
    }

    if (action.type === 'SAVE_EXAM_DRAFT') {
      if (action.examKind === 'GSPTH') targetState.exams.gspthDraft = action.draft;
      if (action.examKind === 'NETSAT') targetState.exams.netsatDraft = action.draft;
      return true;
    }

    if (action.type === 'ADD_EXAM_LOG') {
      targetState.exams.logs.unshift(action.entry);
      return true;
    }

    if (action.type === 'DELETE_EXAM_LOG') {
      targetState.exams.logs = targetState.exams.logs.filter(function (x) { return x.id !== action.logId; });
      return true;
    }

    return false;
  }

  var TH_MONTHS_FULL = [
    'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
    'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
  ];

  var SHORT_COURSE_LABELS = {
    posn_rotation: 'Rot',
    posn_thermal: 'Therm',
    posn_em: 'EM',
    posn_osc_optics: 'Osc/Opt',
    posn_lab_mocks: 'Mock',
    chem_l3: 'Chem3',
    chem_l4: 'Chem4',
    chem_uc18: 'UC18',
    chem_uc19: 'UC19',
    bio_tinbio: 'Tinbio',
    bio_essential: 'EssBio',
    bio_mockup: 'MockBio',
    phy_ap39: 'AP39',
    phy_ap25: 'AP25',
    phy_ap26: 'AP26',
    math_tcas: 'Math',
    math_upskill: 'Upskill',
    eng_main: 'Eng',
    eng_ielts: 'IELTS',
    eng_tgat1: 'TGAT1',
    eng_alevel: 'AL-Eng',
    tpat1_course: 'TPAT1',
    thai_social: 'ไทยสังคม'
  };

  function makeSlotChip(slot) {
    if (!slot) return null;
    if (slot.kind === 'COURSE') {
      var shortName = SHORT_COURSE_LABELS[slot.courseId] || slot.group;
      var numTxt = (slot.qty && slot.qty > 1) ? (slot.epNumber + '–' + slot.epEnd) : String(slot.epNumber);
      return { text: shortName + ' #' + numTxt, tone: slot.group === 'สอวน.' ? 'pink' : 'accent' };
    }
    if (slot.kind === 'REST') return { text: 'พัก 100%', tone: 'green' };
    if (slot.kind === 'PAUSE') return { text: 'พักค่าย', tone: 'yellow' };
    if (slot.kind === 'MVD') return { text: 'MVD 15m', tone: 'yellow' };
    if (slot.kind === 'EXAM') return { text: 'สอบจริง!', tone: 'red' };
    if (slot.kind === 'GATE') return { text: 'Gate', tone: 'red' };
    if (slot.kind === 'REVIEW_AB') return { text: 'ทวน A+B', tone: 'pink' };
    if (slot.kind === 'REVIEW_AC') return { text: 'ทวน A+C', tone: 'accent' };
    if (slot.kind === 'DEEP_WORK') return { text: 'โจทย์ลึก', tone: 'neutral' };
    if (slot.kind === 'PHASE4_DRILL') return { text: 'ซ้อม 90+', tone: 'pink' };
    if (slot.kind === 'TAPER') return { text: 'Taper', tone: 'green' };
    return null;
  }

  function buildMonthCalendar(state, year, month, realAnchorStr) {
    var todayStr = realAnchorStr || getTodayBkk();
    var radar = buildReviewRadar(state, todayStr);

    var y = Number(year);
    var m = Number(month); // 1..12
    if (!y || !m) {
      var td = parseDateStr(todayStr);
      y = td.getUTCFullYear();
      m = td.getUTCMonth() + 1;
    }

    var firstDateStr = y + '-' + pad2(m) + '-01';
    var lastDayDate = new Date(Date.UTC(y, m, 0, 12, 0, 0));
    var daysInMonth = lastDayDate.getUTCDate();
    var lastDateStr = y + '-' + pad2(m) + '-' + pad2(daysInMonth);

    // Map milestones by date
    var milestoneByDate = {};
    var msList = root.MDCU_MILESTONES || [];
    for (var mi = 0; mi < msList.length; mi++) {
      milestoneByDate[msList[mi].date] = msList[mi];
    }

    // Fast-forward virtualCursor from todayStr up to firstDateStr if viewing a future month
    var calCursor = {};
    if (firstDateStr > todayStr) {
      var gap = Math.min(600, diffDays(todayStr, firstDateStr));
      for (var g = 0; g < gap; g++) {
        buildDayPlan(state, addDays(todayStr, g), calCursor, radar);
      }
    }

    // Leading empty cells so calendar starts on Monday (Mon=0 .. Sun=6)
    var firstDow = getDayOfWeek(firstDateStr); // 0=Sun..6=Sat
    var leadingBlanks = firstDow === 0 ? 6 : (firstDow - 1);

    var cells = [];
    for (var b = 0; b < leadingBlanks; b++) {
      cells.push({ isBlank: true });
    }

    var stats = { activeDays: 0, restDays: 0, pausedDays: 0 };
    var daysByDate = {};

    for (var d = 1; d <= daysInMonth; d++) {
      var dStr = y + '-' + pad2(m) + '-' + pad2(d);
      var msHit = milestoneByDate[dStr] || null;
      var dow = getDayOfWeek(dStr);

      if (dStr < todayStr) {
        var pastRest = is25thRestDay(dStr);
        var pastMvd = isMvdDay(state, dStr);
        var pastPause = getActivePauseForDate(state, dStr);
        var pastCell = {
          isBlank: false,
          date: dStr,
          dayNum: d,
          dow: dow,
          isPast: true,
          isToday: false,
          mode: pastRest ? 'REST_25TH' : (pastPause ? 'PAUSED' : (pastMvd ? 'MVD' : 'PAST')),
          milestone: msHit,
          chips: pastRest ? [{ text: 'พัก 100%', tone: 'green' }] : (msHit ? [{ text: msHit.title.slice(0, 12), tone: 'red' }] : [{ text: 'ผ่านแล้ว', tone: 'neutral' }]),
          plan: {
            date: dStr,
            thaiDate: formatThaiDate(dStr, true),
            shortDate: formatThaiDate(dStr, false),
            mode: pastRest ? 'REST_25TH' : 'PAST',
            badge: pastRest ? '🌿 วันพักผ่อน 100% (วันที่ 25)' : '✓ วันที่ผ่านมาแล้ว',
            wakeSleep: 'คิวปัจจุบันคำนวณต่อจาก EP ล่าสุดของคุณตั้งแต่วันนี้เป็นต้นไป',
            slots: msHit ? [{ kind: 'EXAM', time: 'หมุดหมาย', tag: 'Milestone', title: msHit.title, detail: msHit.target }] : []
          }
        };
        cells.push(pastCell);
        daysByDate[dStr] = pastCell;
      } else {
        var plan = buildDayPlan(state, dStr, calCursor, radar);
        if (plan.mode === 'REST_25TH') stats.restDays++;
        else if (plan.mode === 'PAUSED') stats.pausedDays++;
        else stats.activeDays++;

        var chips = [];
        if (msHit) {
          chips.push({ text: '🎯 ' + msHit.title.replace(/^G\d:\s*/, '').slice(0, 11), tone: 'red' });
        }
        for (var si = 0; si < plan.slots.length; si++) {
          if (chips.length >= 3) break;
          if (plan.slots[si].kind === 'BUFFER') continue;
          var ch = makeSlotChip(plan.slots[si]);
          if (ch) chips.push(ch);
        }

        var liveCell = {
          isBlank: false,
          date: dStr,
          dayNum: d,
          dow: dow,
          isPast: false,
          isToday: (dStr === todayStr),
          is24th: (d === 24),
          isSunday: (dow === 0),
          mode: plan.mode,
          milestone: msHit,
          chips: chips,
          plan: plan
        };
        cells.push(liveCell);
        daysByDate[dStr] = liveCell;
      }
    }

    // Trailing blanks to complete the final 7-day row
    while (cells.length % 7 !== 0) {
      cells.push({ isBlank: true });
    }

    // Build Month-End Course Snapshot for this viewed month!
    var monthEndCourses = [];
    for (var ci = 0; ci < state.courses.length; ci++) {
      var cObj = state.courses[ci];
      var addedTotal = calCursor[cObj.id] || 0;
      var projDone = Math.min(cObj.total, cObj.done + addedTotal);
      if (projDone > 0 || cObj.group === 'สอวน.') {
        monthEndCourses.push({
          courseId: cObj.id,
          group: cObj.group,
          name: cObj.name,
          currentDone: cObj.done,
          projectedDone: projDone,
          total: cObj.total,
          unit: cObj.unit,
          isCompleted: projDone >= cObj.total
        });
      }
    }

    return {
      year: y,
      month: m,
      thaiMonthYear: TH_MONTHS_FULL[m - 1] + ' ' + (y + 543),
      firstDateStr: firstDateStr,
      lastDateStr: lastDateStr,
      cells: cells,
      daysByDate: daysByDate,
      monthEndCourses: monthEndCourses,
      stats: stats
    };
  }

  function mergeRemoteWithPendingQueue(remoteState, pendingQueue) {
    var merged = JSON.parse(JSON.stringify(remoteState));
    var applied = 0;
    var q = pendingQueue || [];
    for (var i = 0; i < q.length; i++) {
      if (applyDeltaAction(merged, q[i])) applied++;
    }
    merged.meta = merged.meta || {};
    merged.meta.revision = (Number(merged.meta.revision) || 1) + 1;
    merged.meta.updatedAt = new Date().toISOString();
    return { state: merged, appliedCount: applied };
  }

  root.MDCUEngine = {
    getTodayBkk: getTodayBkk,
    addDays: addDays,
    diffDays: diffDays,
    formatThaiDate: formatThaiDate,
    is25thRestDay: is25thRestDay,
    getActivePauseForDate: getActivePauseForDate,
    isMvdDay: isMvdDay,
    findCourse: findCourse,
    getCourseLockInfo: getCourseLockInfo,
    canModifyCourseEp: canModifyCourseEp,
    applyPosnBranchConfig: applyPosnBranchConfig,
    buildSchedule: buildSchedule,
    buildMonthCalendar: buildMonthCalendar,
    buildReviewRadar: buildReviewRadar,
    computePortfolioStats: computePortfolioStats,
    computeGspth: computeGspth,
    computeNetsatKku: computeNetsatKku,
    applyDeltaAction: applyDeltaAction,
    mergeRemoteWithPendingQueue: mergeRemoteWithPendingQueue
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
