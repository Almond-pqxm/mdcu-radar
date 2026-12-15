/* ============================================================================
 * MDCU & POSN Study Radar — Main UI Controller (iPad Split-View & Desktop)
 * ============================================================================ */
(function () {
  'use strict';

  var E = window.MDCUEngine;
  var S = window.MDCUSync;

  var appState = null;
  var ui = {
    schedView: 'today',       // 'today' | 'week' | 'month'
    calYear: null,            // Currently viewed calendar year (e.g. 2026)
    calMonth: null,           // Currently viewed calendar month 1..12
    calSelectedDate: null,    // Clicked date inside Monthly Calendar
    invTab: 'courses',        // 'courses' | 'books'
    courseGroupFilter: 'ALL',
    bookTierFilter: 'ALL',
    topicFilter: 'FLAGGED',   // Default to 'FLAGGED' (🔴/🟡) or 'ALL' or subject name
    scoreTab: 'gspth'         // 'gspth' | 'netsat' | 'history'
  };

  var toastTimer = null;
  function showToast(msg) {
    var el = document.getElementById('appToast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove('show');
    }, 2800);
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getActiveDate() {
    return (appState && appState.settings && appState.settings.activeDateOverride) || E.getTodayBkk();
  }

  function commitMutation(action, toastMsg, skipFullRender) {
    E.applyDeltaAction(appState, action);
    S.enqueueAction(action);
    S.saveLocalState(appState);
    if (!skipFullRender) {
      renderAll();
    }
    S.schedulePush(appState, function (merged) {
      appState = merged;
      renderAll();
    });
    if (toastMsg) showToast(toastMsg);
  }

  /* --------------------------------------------------------------------------
   * 1. THEME & HEADER RENDERING
   * -------------------------------------------------------------------------- */
  function applyTheme(theme) {
    var t = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem('mdcu_theme', t); } catch (e) {}
    var btn = document.getElementById('btnToggleTheme');
    if (btn) btn.textContent = t === 'dark' ? '☀️' : '🌙';
  }

  function renderHeaderAndKpis(stats, sched, radar) {
    var activeDate = getActiveDate();
    var realToday = E.getTodayBkk();
    var hdr = document.getElementById('hdrTodayLabel');
    if (hdr) {
      var simNote = activeDate !== realToday ? ' (โหมดดูตารางวันที่เลือก)' : '';
      hdr.textContent = E.formatThaiDate(activeDate, true) + simNote;
    }

    var inputSim = document.getElementById('inputSimDate');
    if (inputSim && inputSim.value !== activeDate) {
      inputSim.value = activeDate;
    }

    var kpiEl = document.getElementById('kpiStrip');
    if (!kpiEl) return;

    kpiEl.innerHTML = [
      '<div class="kpi-card">',
        '<div class="kpi-label">ความคืบหน้าพอร์ตรวม</div>',
        '<div class="kpi-value">' + stats.overallPct.toFixed(1) + '%</div>',
        '<div class="kpi-sub">จบ ' + stats.completedCourses + '/' + stats.totalCourses + ' คอร์ส • เหลือ ' + stats.remainingHours + ' ชม.</div>',
      '</div>',
      '<div class="kpi-card">',
        '<div class="kpi-label">เข้าค่าย 2 สอวน.</div>',
        '<div class="kpi-value">' + (stats.daysToPosnCamp2 >= 0 ? (stats.daysToPosnCamp2 + ' วัน') : 'ผ่านแล้ว') + '</div>',
        '<div class="kpi-sub">27 ก.พ. 70 (ล่า Top 6)</div>',
      '</div>',
      '<div class="kpi-card">',
        '<div class="kpi-label">NETSAT 1/2570</div>',
        '<div class="kpi-value">' + (stats.daysToNetsat1 >= 0 ? (stats.daysToNetsat1 + ' วัน') : 'สอบแล้ว') + '</div>',
        '<div class="kpi-sub">9–10 ม.ค. 70 (เป้า ≥72.20%)</div>',
      '</div>',
      '<div class="kpi-card">',
        '<div class="kpi-label">สอบจริง A-Level 71</div>',
        '<div class="kpi-value">' + stats.daysToALevel + ' วัน</div>',
        '<div class="kpi-sub">วันเรียนจริง ' + stats.activeDaysLeft + ' วัน (' + stats.requiredHrsPerActiveDay + ' ชม./วัน)</div>',
      '</div>',
      '<div class="kpi-card">',
        '<div class="kpi-label">บทติดป้าย 🔴 / 🟡</div>',
        '<div class="kpi-value" style="color:var(--status-red);">' + radar.counts.red + ' 🔴 <span style="color:var(--status-yellow);font-size:16px;">' + radar.counts.yellow + ' 🟡</span></div>',
        '<div class="kpi-sub">แม่นแล้ว ' + radar.counts.green + '/' + radar.counts.total + ' บท 🟢</div>',
      '</div>'
    ].join('');
  }

  /* --------------------------------------------------------------------------
   * 2. ZONE 1: DYNAMIC QUEUE SCHEDULE (Today / Week / Month)
   * -------------------------------------------------------------------------- */
  function renderScheduleZone(sched) {
    var activeDate = getActiveDate();
    var mvdOn = E.isMvdDay(appState, activeDate);
    var freezeOn = Boolean(appState.settings.campFreezeActive);

    var btnMvd = document.getElementById('btnToggleMvd');
    if (btnMvd) {
      btnMvd.classList.toggle('active', mvdOn);
      btnMvd.textContent = mvdOn ? '🩹 เปิดโหมด MVD อยู่ (แตะเพื่อยกเลิก)' : '🩹 วันนี้โหมด MVD (15–20 นาที)';
    }

    var btnFreeze = document.getElementById('btnToggleFreeze');
    if (btnFreeze) {
      btnFreeze.classList.toggle('active', freezeOn);
      btnFreeze.textContent = freezeOn ? '⏸️ พักตารางอยู่ (แตะเพื่อเรียนต่อ)' : '⏸️ พักตารางวันนี้ (Camp/สอบ)';
    }

    var viewBtns = document.querySelectorAll('[data-sched-view]');
    for (var i = 0; i < viewBtns.length; i++) {
      viewBtns[i].classList.toggle('active', viewBtns[i].getAttribute('data-sched-view') === ui.schedView);
    }

    var box = document.getElementById('scheduleContent');
    if (!box) return;

    if (ui.schedView === 'today') {
      var day = sched.today;
      var bannerCls = 'day-banner';
      if (day.mode === 'REST_25TH') bannerCls += ' rest';
      else if (day.mode === 'PAUSED' || day.mode === 'MVD') bannerCls += ' paused';

      var slotsHtml = day.slots.map(function (s) {
        var actionBtn = '';
        if (s.kind === 'COURSE' && s.canQuickTick) {
          actionBtn = '<button type="button" class="btn-primary" data-quick-ep="' + esc(s.courseId) + '">✓ จบ +1 ' + esc(s.unit) + '</button>';
        } else if (s.kind === 'GATE' && activeDate === '2026-12-21') {
          var passed = Boolean(appState.settings.mathGatePassed);
          actionBtn = '<button type="button" class="' + (passed ? 'btn-subtle' : 'btn-primary') + '" id="btnQuickMathGate">' +
            (passed ? '✓ ผ่าน Math Gate แล้ว' : 'ติ๊กผ่าน Math Gate') + '</button>';
        }
        return [
          '<div class="slot-item">',
            '<div class="slot-main">',
              '<div class="slot-meta">',
                '<span class="badge accent">' + esc(s.time) + '</span>',
                '<span class="badge">' + esc(s.tag) + '</span>',
                (s.speed ? '<span class="badge pink">สปีด ' + esc(s.speed) + '</span>' : ''),
              '</div>',
              '<div class="slot-title">' + esc(s.title) + '</div>',
              (s.detail ? '<div class="slot-detail">' + esc(s.detail) + '</div>' : ''),
            '</div>',
            actionBtn,
          '</div>'
        ].join('');
      }).join('');

      box.innerHTML = [
        '<div class="' + bannerCls + '">',
          '<strong>' + esc(day.badge) + '</strong>',
          '<span style="font-size:12.5px;">' + esc(day.wakeSleep) + '</span>',
        '</div>',
        '<div class="slot-list">' + slotsHtml + '</div>'
      ].join('');

      var mgBtn = document.getElementById('btnQuickMathGate');
      if (mgBtn) {
        mgBtn.onclick = function () {
          commitMutation({ type: 'SET_SETTING', key: 'mathGatePassed', value: !appState.settings.mathGatePassed }, 'อัปเดตสถานะ Math Prerequisite Gate แล้ว');
        };
      }
      return;
    }

    if (ui.schedView === 'week') {
      var wHtml = sched.weekDays.map(function (wd) {
        var cls = 'week-day-card' + (wd.isToday ? ' today' : '') + (wd.isPast ? ' past' : '');
        var items = '';
        if (wd.isPast) {
          items = '<div style="font-size:12.5px;color:var(--text-muted);">วันก่อนหน้าในสัปดาห์นี้ (คิวถัดไปคำนวณจาก EP ล่าสุดของคุณตั้งแต่วันนี้เป็นต้นไป)</div>';
        } else {
          items = wd.slots.map(function (s) {
            return '<div style="font-size:13.5px;margin-top:4px;">• <strong>' + esc(s.time) + '</strong>: ' + esc(s.title) + '</div>';
          }).join('');
        }
        return [
          '<div class="' + cls + '">',
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">',
              '<strong>' + esc(wd.shortDate) + (wd.isToday ? ' (วันนี้)' : '') + '</strong>',
              '<span class="badge">' + esc(wd.badge) + '</span>',
            '</div>',
            items,
          '</div>'
        ].join('');
      }).join('');
      box.innerHTML = wHtml;
      return;
    }

    // Monthly Interactive Calendar Grid + Selected Day Inspector + Projections
    if (!ui.calYear || !ui.calMonth) {
      var pParts = activeDate.split('-');
      ui.calYear = parseInt(pParts[0], 10);
      ui.calMonth = parseInt(pParts[1], 10);
    }
    var cal = E.buildMonthCalendar(appState, ui.calYear, ui.calMonth);
    if (!ui.calSelectedDate || !cal.daysByDate[ui.calSelectedDate]) {
      ui.calSelectedDate = cal.daysByDate[activeDate] ? activeDate : cal.firstDateStr;
    }

    var weekdayHdr = ['จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.', 'อา.'].map(function (w) {
      return '<div>' + w + '</div>';
    }).join('');

    var cellsHtml = cal.cells.map(function (cell) {
      if (cell.isBlank) return '<div class="cal-blank"></div>';
      var cls = 'cal-cell';
      if (cell.isPast) cls += ' past';
      if (cell.mode === 'REST_25TH') cls += ' rest25';
      else if (cell.mode === 'PAUSED' || cell.mode === 'MVD') cls += ' paused';
      else if (cell.mode === 'EXAM_DAY' || cell.milestone) cls += ' exam';
      if (cell.isToday) cls += ' today';
      if (cell.date === ui.calSelectedDate) cls += ' selected';

      var icon = '';
      if (cell.mode === 'REST_25TH') icon = '🌿';
      else if (cell.milestone || cell.mode === 'EXAM_DAY') icon = '🎯';
      else if (cell.mode === 'PAUSED') icon = '⏸️';
      else if (cell.mode === 'MVD') icon = '🩹';
      else if (cell.is24th) icon = '🧠';
      else if (cell.isSunday) icon = '⚡';

      var chipsHtml = (cell.chips || []).map(function (ch) {
        return '<span class="cal-chip ' + esc(ch.tone) + '">' + esc(ch.text) + '</span>';
      }).join('');

      return [
        '<button type="button" class="' + cls + '" data-cal-date="' + esc(cell.date) + '">',
          '<div class="cal-day-top">',
            '<span class="cal-day-num">' + cell.dayNum + '</span>',
            '<span>' + icon + '</span>',
          '</div>',
          '<div class="cal-chips">' + chipsHtml + '</div>',
        '</button>'
      ].join('');
    }).join('');

    var selCell = cal.daysByDate[ui.calSelectedDate];
    var selHtml = '';
    if (selCell && selCell.plan) {
      var sp = selCell.plan;
      var sList = (sp.slots && sp.slots.length)
        ? sp.slots.map(function (s) {
            var qBtn = (selCell.isToday && s.kind === 'COURSE' && s.canQuickTick)
              ? '<button type="button" class="btn-primary" style="min-height:38px;padding:4px 10px;font-size:13px;" data-quick-ep="' + esc(s.courseId) + '">✓ จบ +1</button>'
              : '';
            return '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid var(--border-color);font-size:13.5px;">' +
              '<div><span class="badge accent">' + esc(s.time) + '</span> <strong>' + esc(s.title) + '</strong>' +
              (s.detail ? ('<div style="font-size:12px;color:var(--text-muted);margin-top:2px;">' + esc(s.detail) + '</div>') : '') +
              '</div>' + qBtn + '</div>';
          }).join('')
        : '<div style="font-size:13px;color:var(--text-muted);padding-top:4px;">' + esc(sp.wakeSleep || '') + '</div>';

      selHtml = [
        '<div class="cal-detail-card">',
          '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">',
            '<strong>📌 ' + esc(sp.thaiDate) + (selCell.isToday ? ' (วันนี้)' : '') + '</strong>',
            '<span class="badge accent">' + esc(sp.badge) + '</span>',
          '</div>',
          (selCell.milestone ? '<div style="font-size:13px;font-weight:700;color:var(--status-red);margin-bottom:6px;">🎯 หมุดหมาย: ' + esc(selCell.milestone.title) + ' (' + esc(selCell.milestone.target) + ')</div>' : ''),
          sList,
        '</div>'
      ].join('');
    }

    var ms = sched.monthSummary;
    var endSnap = cal.monthEndCourses || [];
    var doneCountAtMonthEnd = endSnap.filter(function (x) { return x.isCompleted; }).length;
    var projRows = endSnap.length
      ? endSnap.map(function (p) {
          var statusHtml = p.isCompleted
            ? '<span class="badge green">จบ 100% (' + p.total + '/' + p.total + ')</span>'
            : ('<span>' + p.currentDone + ' → <strong>' + p.projectedDone + '/' + p.total + '</strong> ' + esc(p.unit) + '</span>');
          return '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:13px;padding:5px 0;border-bottom:1px solid var(--border-color);">' +
            '<span><strong>' + esc(p.name) + '</strong></span>' +
            statusHtml +
          '</div>';
        }).join('')
      : '<p style="font-size:13px;color:var(--text-muted);">ยังไม่มีคอร์สที่เริ่มเรียน</p>';

    var mileRows = ms.milestones.map(function (m) {
      var tagCls = m.daysLeft < 0 ? 'badge green' : (m.daysLeft <= 35 ? 'badge red' : 'badge accent');
      var dTxt = m.daysLeft < 0 ? 'ผ่านแล้ว' : ('อีก ' + m.daysLeft + ' วัน');
      return '<div style="padding:6px 0;border-bottom:1px solid var(--border-color);font-size:12.5px;">' +
        '<div style="display:flex;justify-content:space-between;gap:6px;"><strong>' + esc(m.title) + '</strong><span class="' + tagCls + '">' + dTxt + '</span></div>' +
        '<div style="color:var(--text-muted);font-size:11.5px;">' + esc(m.thaiDate) + ' • ' + esc(m.target) + '</div>' +
      '</div>';
    }).join('');

    box.innerHTML = [
      '<div class="cal-toolbar">',
        '<div class="cal-nav-group">',
          '<button type="button" class="btn-subtle" data-cal-nav="-1" aria-label="เดือนก่อนหน้า">◀</button>',
          '<div class="cal-month-title">' + esc(cal.thaiMonthYear) + '</div>',
          '<button type="button" class="btn-subtle" data-cal-nav="1" aria-label="เดือนถัดไป">▶</button>',
        '</div>',
        '<button type="button" class="btn-subtle" data-cal-today="1" style="font-size:13px;">กลับเดือนปัจจุบัน</button>',
      '</div>',
      '<div class="cal-legend">',
        '<span>🌿 วันที่ 25 พัก 100%</span>',
        '<span>• 🎯 วันสอบ/Gate</span>',
        '<span>• 🧠 คืน 24 ทวน A+B</span>',
        '<span>• ⚡ อาทิตย์ทวน A+C</span>',
        '<span>• แตะช่องวันเพื่อดูตารางเต็ม</span>',
      '</div>',
      '<div class="cal-weekdays">' + weekdayHdr + '</div>',
      '<div class="cal-grid">' + cellsHtml + '</div>',
      selHtml,
      '<div class="month-grid">',
        '<div class="radar-box"><h4>📈 สถานะคอร์สเมื่อสิ้นเดือน ' + esc(cal.thaiMonthYear) + ' (จบ ' + doneCountAtMonthEnd + '/' + appState.courses.length + ')</h4>' + projRows + '</div>',
        '<div class="radar-box"><h4>🏁 หมุดหมายสำคัญ (G0–G7)</h4>' + mileRows + '</div>',
      '</div>'
    ].join('');
  }

  /* --------------------------------------------------------------------------
   * 3. ZONE 2: TOPIC MASTERY RADAR & AUTO SPACED-REVIEW QUEUES
   * -------------------------------------------------------------------------- */
  function renderTopicRadarZone(radar) {
    var sumEl = document.getElementById('topicSummaryBadges');
    if (sumEl) {
      sumEl.innerHTML =
        '<span class="badge red">🔴 ' + radar.counts.red + '</span> ' +
        '<span class="badge yellow">🟡 ' + radar.counts.yellow + '</span> ' +
        '<span class="badge green">🟢 ' + radar.counts.green + '</span>';
    }

    var qEl = document.getElementById('radarQueuesContainer');
    if (qEl) {
      var calcListHtml = radar.sundayCalcQueue.length
        ? radar.sundayCalcQueue.map(function (t) {
            var dot = t.status === 'red' ? '🔴' : '🟡';
            return [
              '<div class="radar-item">',
                '<div class="radar-item-info">',
                  '<div class="radar-item-title">' + dot + ' [' + esc(t.subject) + '] ' + esc(t.title) + '</div>',
                  '<div class="radar-item-hint">' + esc(t.repairHint) + '</div>',
                '</div>',
                '<button type="button" class="btn-subtle" style="min-height:40px;padding:4px 10px;font-size:12.5px;" data-promote-topic="' + esc(t.id) + '" title="สุ่มทำโจทย์ผ่านแล้ว อัปเป็นสีเขียว">✓ แม่น 🟢</button>',
              '</div>'
            ].join('');
          }).join('')
        : '<div style="font-size:13px;color:var(--status-green);margin-top:8px;">🎉 ไม่มีบทคำนวณติดป้าย 🔴/🟡 ค้างอยู่เลย!</div>';

      var memListHtml = radar.memory24thQueue.length
        ? radar.memory24thQueue.map(function (t) {
            var dot = t.status === 'red' ? '🔴' : '🟡';
            return [
              '<div class="radar-item">',
                '<div class="radar-item-info">',
                  '<div class="radar-item-title">' + dot + ' [' + esc(t.subject) + '] ' + esc(t.title) + '</div>',
                  '<div class="radar-item-hint">' + esc(t.repairHint) + '</div>',
                '</div>',
                '<button type="button" class="btn-subtle" style="min-height:40px;padding:4px 10px;font-size:12.5px;" data-promote-topic="' + esc(t.id) + '" title="Active Recall แม่นแล้ว อัปเป็นสีเขียว">✓ แม่น 🟢</button>',
              '</div>'
            ].join('');
          }).join('')
        : '<div style="font-size:13px;color:var(--status-green);margin-top:8px;">🎉 ไม่มีบทสายจำติดป้าย 🔴/🟡 ค้างอยู่เลย!</div>';

      qEl.innerHTML = [
        '<div class="radar-box">',
          '<h4>⚡ คิวคืนวันอาทิตย์ (สายคำนวณ A+C)</h4>',
          '<div style="font-size:12px;color:var(--text-muted);">รอบถัดไป: ' + esc(radar.nextSundayThai) + ' • สุ่มทำโจทย์ปิดชีต 3–5 ข้อ</div>',
          calcListHtml,
        '</div>',
        '<div class="radar-box">',
          '<h4>🧠 คิวคืนวันที่ 24 (สายจำ &amp; ภาษา A+B)</h4>',
          '<div style="font-size:12px;color:var(--text-muted);">รอบถัดไป: ' + esc(radar.next24Thai) + ' • คัดสูงสุด 3–4 บท ก่อนวันพักที่ 25</div>',
          memListHtml,
        '</div>'
      ].join('');
    }

    var subjects = ['FLAGGED', 'ALL', 'สอวน. ฟิสิกส์', 'คณิต 1', 'ฟิสิกส์', 'เคมี', 'ชีววิทยา', 'อังกฤษ', 'TPAT1', 'ภาษาไทย', 'สังคมศึกษา'];
    var chipsEl = document.getElementById('topicFilterChips');
    if (chipsEl) {
      chipsEl.innerHTML = subjects.map(function (s) {
        var label = s === 'FLAGGED' ? ('🔴/🟡 ต้องซ่อม (' + radar.allFlaggedCount + ')') : (s === 'ALL' ? 'ทุกบท (' + appState.topics.length + ')' : s);
        var cls = ui.topicFilter === s ? 'active' : '';
        return '<button type="button" class="' + cls + '" data-topic-filter="' + esc(s) + '">' + esc(label) + '</button>';
      }).join('');
    }

    var listEl = document.getElementById('topicListContainer');
    if (!listEl) return;

    var filtered = appState.topics.filter(function (t) {
      if (ui.topicFilter === 'ALL') return true;
      if (ui.topicFilter === 'FLAGGED') return t.status === 'red' || t.status === 'yellow';
      return t.subject === ui.topicFilter;
    });

    if (!filtered.length) {
      listEl.innerHTML = '<div style="padding:18px;text-align:center;color:var(--text-muted);font-size:14px;">ไม่มีบทเรียนในหมวดตัวกรองนี้ (ลองกดดู "ทุกบท")</div>';
      return;
    }

    listEl.innerHTML = filtered.map(function (t) {
      var revBadge = t.reviewType === 'CALC_AC' ? 'อาทิตย์ A+C' : 'คืนที่ 24 A+B';
      return [
        '<div class="topic-row">',
          '<div class="topic-info">',
            '<div style="display:flex;gap:6px;align-items:center;margin-bottom:2px;">',
              '<span class="badge">' + esc(t.subject) + '</span>',
              '<span class="badge accent">' + revBadge + '</span>',
            '</div>',
            '<div class="topic-title">' + esc(t.title) + '</div>',
            '<div class="topic-sub">' + esc(t.repairHint) + (t.lastReviewedAt ? (' • ทวนล่าสุด ' + esc(t.lastReviewedAt)) : '') + '</div>',
          '</div>',
          '<div class="status-pills" role="group" aria-label="ระดับความแม่นยำ">',
            '<button type="button" class="status-btn st-unseen ' + (t.status === 'unseen' ? 'selected' : '') + '" data-topic-id="' + esc(t.id) + '" data-topic-st="unseen" title="ยังไม่เรียน">⚪</button>',
            '<button type="button" class="status-btn st-red ' + (t.status === 'red' ? 'selected' : '') + '" data-topic-id="' + esc(t.id) + '" data-topic-st="red" title="<65% ต้องซ่อมด่วน">🔴</button>',
            '<button type="button" class="status-btn st-yellow ' + (t.status === 'yellow' ? 'selected' : '') + '" data-topic-id="' + esc(t.id) + '" data-topic-st="yellow" title="65–79% ยังไม่นิ่ง">🟡</button>',
            '<button type="button" class="status-btn st-green ' + (t.status === 'green' ? 'selected' : '') + '" data-topic-id="' + esc(t.id) + '" data-topic-st="green" title=">=80% แม่นแล้ว">🟢</button>',
          '</div>',
        '</div>'
      ].join('');
    }).join('');
  }

  /* --------------------------------------------------------------------------
   * 4. ZONE 3: MASTER COURSE INVENTORY & 19-BOOK UNLOCK QUEUE
   * -------------------------------------------------------------------------- */
  function renderInventoryZone(stats) {
    var invBtns = document.querySelectorAll('[data-inv-tab]');
    for (var i = 0; i < invBtns.length; i++) {
      invBtns[i].classList.toggle('active', invBtns[i].getAttribute('data-inv-tab') === ui.invTab);
    }
    var cPane = document.getElementById('inventoryCoursesPane');
    var bPane = document.getElementById('inventoryBooksPane');
    if (cPane) cPane.style.display = ui.invTab === 'courses' ? '' : 'none';
    if (bPane) bPane.style.display = ui.invTab === 'books' ? '' : 'none';

    if (ui.invTab === 'courses') {
      var phaseGrid = document.getElementById('subjectPhaseGrid');
      if (phaseGrid) {
        phaseGrid.innerHTML = stats.subjects.map(function (s) {
          return [
            '<div class="phase-mini-card">',
              '<div style="display:flex;justify-content:space-between;font-size:13px;font-weight:800;">',
                '<span>' + esc(s.group) + '</span>',
                '<span>' + s.pct + '%</span>',
              '</div>',
              '<div class="progress-track" style="height:6px;margin:6px 0;">',
                '<div class="progress-fill" style="width:' + Math.min(100, s.pct) + '%;"></div>',
              '</div>',
              '<div style="font-size:11.5px;color:var(--text-muted);">' + esc(s.phaseLabel) + '</div>',
            '</div>'
          ].join('');
        }).join('');
      }

      var groups = ['ALL', 'สอวน.', 'เคมี', 'ชีววิทยา', 'ฟิสิกส์', 'คณิต 1', 'อังกฤษ', 'TPAT1', 'ไทย-สังคม'];
      var gChips = document.getElementById('courseGroupChips');
      if (gChips) {
        gChips.innerHTML = groups.map(function (g) {
          var lbl = g === 'ALL' ? 'ทุกหมวด (23)' : g;
          return '<button type="button" class="' + (ui.courseGroupFilter === g ? 'active' : '') + '" data-course-group="' + esc(g) + '">' + esc(lbl) + '</button>';
        }).join('');
      }

      var gatesBox = document.getElementById('posnGatesBox');
      if (gatesBox) {
        if (ui.courseGroupFilter === 'ALL' || ui.courseGroupFilter === 'สอวน.') {
          var mg = Boolean(appState.settings.mathGatePassed);
          var br = appState.settings.posnBranch || 'A';
          gatesBox.innerHTML = [
            '<div class="gate-toolbar">',
              '<div style="font-size:13px;">',
                '<strong>⚙️ ด่านบังคับ สอวน. ค่าย 2:</strong> ',
                '<span style="color:var(--text-secondary);">Math Gate (21 ธ.ค.) &amp; ทางแยก Phase 3 (10 ม.ค.)</span>',
              '</div>',
              '<div style="display:flex;flex-wrap:wrap;gap:6px;">',
                '<button type="button" class="' + (mg ? 'btn-primary' : 'btn-subtle') + '" id="btnPosnMathGate" style="font-size:13px;">' +
                  (mg ? '✓ ผ่าน Math Gate แล้ว' : '☐ ติ๊กผ่าน Math Gate') +
                '</button>',
                '<button type="button" class="btn-subtle" id="btnSwitchBranch" style="font-size:13px;">🧭 Phase 3: Branch ' + esc(br) + ' (แตะเพื่อสลับ A/B)</button>',
              '</div>',
            '</div>'
          ].join('');

          document.getElementById('btnPosnMathGate').onclick = function () {
            commitMutation({ type: 'SET_SETTING', key: 'mathGatePassed', value: !mg }, !mg ? 'ปลดล็อกด่าน Math Gate สำหรับคอร์ส EM แล้ว' : 'ยกเลิกติ๊ก Math Gate');
          };
          document.getElementById('btnSwitchBranch').onclick = function () {
            var nextB = br === 'A' ? 'B' : 'A';
            commitMutation({ type: 'SET_SETTING', key: 'posnBranch', value: nextB }, 'สลับ POSN Phase 3 เป็น Branch ' + nextB + ' แล้ว');
          };
        } else {
          gatesBox.innerHTML = '';
        }
      }

      var cList = document.getElementById('courseListContainer');
      if (cList) {
        var courses = appState.courses.filter(function (c) {
          return ui.courseGroupFilter === 'ALL' || c.group === ui.courseGroupFilter;
        });

        cList.innerHTML = courses.map(function (c) {
          var lock = E.getCourseLockInfo(appState, c);
          var isDone = c.done >= c.total;
          var pct = c.total > 0 ? Math.round((c.done / c.total) * 100) : 0;
          var remH = Math.max(0, Math.round((c.total - c.done) * (c.hoursPerUnit || 1) * 10) / 10);
          var cls = 'course-card' + (lock.locked ? ' locked' : '') + (isDone ? ' done' : '');

          return [
            '<div class="' + cls + '">',
              '<div class="course-top">',
                '<div>',
                  '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:4px;">',
                    '<span class="badge">' + esc(c.group) + '</span>',
                    '<span class="badge accent">' + esc(c.phase) + '</span>',
                    '<span class="badge pink">สปีด ' + esc(c.speed) + '</span>',
                    '<span class="badge">' + esc(c.windowText) + '</span>',
                  '</div>',
                  '<div class="course-name">' + (lock.locked ? '🔒 ' : (isDone ? '✅ ' : '')) + esc(c.name) + '</div>',
                  '<div class="course-note">' + esc(lock.locked ? lock.reason : c.note) + '</div>',
                '</div>',
                '<div style="text-align:right;font-size:12.5px;color:var(--text-muted);">',
                  (isDone ? '<span class="badge green">จบ 100%</span>' : ('เหลือ ~' + remH + ' ชม.จริง')),
                '</div>',
              '</div>',
              '<div class="progress-track"><div class="progress-fill" style="width:' + pct + '%;"></div></div>',
              '<div class="course-bottom">',
                '<div class="ep-counter">' + c.done + ' / ' + c.total + ' ' + esc(c.unit) + ' <span style="font-weight:500;font-size:13px;color:var(--text-muted);">(' + pct + '%)</span></div>',
                '<div class="stepper-group">',
                  '<button type="button" class="btn-subtle" data-course-delta="-1" data-course-id="' + esc(c.id) + '" ' + (c.done <= 0 ? 'disabled' : '') + ' aria-label="ลด 1">−</button>',
                  '<button type="button" class="' + (lock.locked || isDone ? 'btn-subtle' : 'btn-primary') + '" data-course-delta="1" data-course-id="' + esc(c.id) + '" ' + (isDone ? 'disabled' : '') + '>+1 ' + esc(c.unit) + '</button>',
                '</div>',
              '</div>',
            '</div>'
          ].join('');
        }).join('');
      }
      return;
    }

    // 19-Book Unlock Queue View
    var tiers = [
      { id: 'ALL', label: 'ทั้งหมด (19 เล่ม)' },
      { id: 'TIER1', label: '🔥 Tier 1 ตัวจริง (4)' },
      { id: 'TIER2', label: '🛠️ Tier 2 สุ่มซ่อม 🔴/🟡 (9)' },
      { id: 'SKIP', label: '📦 เก็บเข้ากล่อง Skip 100% (6)' }
    ];
    var bChips = document.getElementById('bookTierChips');
    if (bChips) {
      bChips.innerHTML = tiers.map(function (t) {
        return '<button type="button" class="' + (ui.bookTierFilter === t.id ? 'active' : '') + '" data-book-tier="' + esc(t.id) + '">' + esc(t.label) + '</button>';
      }).join('');
    }

    var bList = document.getElementById('bookListContainer');
    if (bList) {
      var books = appState.books.filter(function (b) {
        return ui.bookTierFilter === 'ALL' || b.tier === ui.bookTierFilter;
      });
      bList.innerHTML = books.map(function (b) {
        var isSkip = b.tier === 'SKIP';
        var unlocked = true;
        var unlockNote = '';
        if (b.unlockCourseId) {
          var uc = E.findCourse(appState, b.unlockCourseId);
          if (uc && uc.done < uc.total) {
            unlocked = false;
            unlockNote = '🔒 ปลดล็อกอัตโนมัติเมื่อจบ ' + uc.name + ' (' + uc.done + '/' + uc.total + ')';
          }
        }
        var tierBadge = b.tier === 'TIER1' ? '<span class="badge pink">Tier 1 บังคับใช้</span>' :
          (b.tier === 'TIER2' ? '<span class="badge yellow">Tier 2 สุ่มซ่อมเฉพาะจุด</span>' : '<span class="badge">Skip 100% (เซฟ 250 ชม.)</span>');

        var controls = isSkip ? '' : [
          '<div class="course-bottom" style="margin-top:8px;">',
            '<span class="ep-counter" style="font-size:14px;">ทำแล้ว ' + b.doneSets + ' / ' + b.totalSets + ' ชุด</span>',
            '<div class="stepper-group">',
              '<button type="button" class="btn-subtle" data-book-id="' + esc(b.id) + '" data-book-delta="-1" ' + (b.doneSets <= 0 ? 'disabled' : '') + '>−</button>',
              '<button type="button" class="btn-subtle" data-book-id="' + esc(b.id) + '" data-book-delta="1" ' + (!unlocked || b.doneSets >= b.totalSets ? 'disabled' : '') + '>+1 ชุด</button>',
            '</div>',
          '</div>'
        ].join('');

        return [
          '<div class="course-card ' + (!unlocked || isSkip ? 'locked' : '') + '">',
            '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:4px;">',
              '<span class="badge accent">' + esc(b.code) + '</span>',
              '<span class="badge">' + esc(b.subject) + '</span>',
              tierBadge,
              '<span class="badge">' + esc(b.windowText) + '</span>',
            '</div>',
            '<div class="course-name">' + esc(b.title) + '</div>',
            '<div class="course-note">' + esc(unlockNote || b.role) + '</div>',
            controls,
          '</div>'
        ].join('');
      }).join('');
    }
  }

  /* --------------------------------------------------------------------------
   * 5. ZONE 4: DUAL SCORE SIMULATOR (กสพท. & NETSAT) + EXAM LOGGER
   * -------------------------------------------------------------------------- */
  function updateGspthBannerOnly() {
    var res = E.computeGspth(appState.exams.gspthDraft);
    var banner = document.getElementById('gspthLiveBanner');
    if (!banner) return;
    var colorVar = res.zone === 'PEAK_MDCU' || res.zone === 'SAFE_MDCU'
      ? 'var(--status-green)'
      : (res.zone === 'DISQUALIFIED_MIN30' ? 'var(--status-red)' : 'var(--status-yellow)');
    var warnHtml = res.minViolations.length
      ? '<div style="margin-top:6px;font-size:12.5px;color:var(--status-red);font-weight:700;">🚨 ' + esc(res.minViolations.join(' | ')) + '</div>'
      : '';
    banner.innerHTML = [
      '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;">',
        '<div>',
          '<div style="font-size:12.5px;color:var(--text-secondary);font-weight:700;">คะแนนรวม กสพท. สุทธิ (TPAT1 = ' + res.tpat1Raw + '/300)</div>',
          '<div class="score-big" style="color:' + colorVar + ';">' + res.total.toFixed(2) + '%</div>',
        '</div>',
        '<div style="text-align:right;">',
          '<div style="font-size:13px;font-weight:700;color:' + colorVar + ';">' + esc(res.zoneLabel) + '</div>',
          '<div style="font-size:12px;color:var(--text-muted);">Safe 82.97% (' + (res.gapToSafe >= 0 ? '+' : '') + res.gapToSafe.toFixed(2) + ') • Peak 87.92% (' + (res.gapToPeak >= 0 ? '+' : '') + res.gapToPeak.toFixed(2) + ')</div>',
        '</div>',
      '</div>',
      warnHtml
    ].join('');
  }

  function updateNetsatBannerOnly() {
    var res = E.computeNetsatKku(appState.exams.netsatDraft);
    var banner = document.getElementById('netsatLiveBanner');
    if (!banner) return;
    var colorVar = res.zone === 'SAFE_KKU' ? 'var(--status-green)' : (res.zone === 'MIN_GUARD_ALERT' ? 'var(--status-red)' : 'var(--status-yellow)');
    var warnHtml = res.minViolations.length
      ? '<div style="margin-top:6px;font-size:12.5px;color:var(--status-red);font-weight:700;">🚨 ' + esc(res.minViolations.join(' | ')) + '</div>'
      : '';
    banner.innerHTML = [
      '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;">',
        '<div>',
          '<div style="font-size:12.5px;color:var(--text-secondary);font-weight:700;">คะแนนรวมโควตาแพทย์ มข. (CPIRD / Inclusive)</div>',
          '<div class="score-big" style="color:' + colorVar + ';">' + res.total.toFixed(2) + '%</div>',
        '</div>',
        '<div style="text-align:right;">',
          '<div style="font-size:13px;font-weight:700;color:' + colorVar + ';">' + esc(res.zoneLabel) + '</div>',
          '<div style="font-size:12px;color:var(--text-muted);">Safe Target ≥ 72.20% (ส่วนต่าง ' + (res.gapToSafe >= 0 ? '+' : '') + res.gapToSafe.toFixed(2) + '%)</div>',
        '</div>',
      '</div>',
      warnHtml
    ].join('');
  }

  function renderScoreZone() {
    var sBtns = document.querySelectorAll('[data-score-tab]');
    for (var i = 0; i < sBtns.length; i++) {
      sBtns[i].classList.toggle('active', sBtns[i].getAttribute('data-score-tab') === ui.scoreTab);
    }

    var gPane = document.getElementById('scoreGspthPane');
    var nPane = document.getElementById('scoreNetsatPane');
    var hPane = document.getElementById('scoreHistoryPane');
    gPane.style.display = ui.scoreTab === 'gspth' ? '' : 'none';
    nPane.style.display = ui.scoreTab === 'netsat' ? '' : 'none';
    hPane.style.display = ui.scoreTab === 'history' ? '' : 'none';

    if (ui.scoreTab === 'gspth') {
      var gd = appState.exams.gspthDraft;
      var gFields = [
        ['tpat1_p1', 'TPAT1 เชาวน์ (/100)'],
        ['tpat1_p2', 'TPAT1 จริยธรรม (/100)'],
        ['tpat1_p3', 'TPAT1 เชื่อมโยง (/100)'],
        ['math1', 'คณิต 1 (14% | เป้า 87–92+)'],
        ['eng', 'อังกฤษ (14% | เป้า 87–90+)'],
        ['bio', 'ชีววิทยา (9.33% | เป้า 85–90+)'],
        ['phy', 'ฟิสิกส์ (9.33% | เป้า 83–92+)'],
        ['chem', 'เคมี (9.33% | เป้า 82–90+)'],
        ['thai', 'ภาษาไทย (7% | เป้า 80–86+)'],
        ['soc', 'สังคม (7% | เป้า 67–72+)']
      ];
      gPane.innerHTML = [
        '<div class="score-result-banner" id="gspthLiveBanner"></div>',
        '<div class="score-grid">',
          gFields.map(function (f) {
            return '<div class="field"><label>' + esc(f[1]) + '</label>' +
              '<input type="number" inputmode="decimal" min="0" max="100" step="0.5" data-gspth-key="' + f[0] + '" value="' + esc(gd[f[0]]) + '" /></div>';
          }).join(''),
        '</div>',
        '<button type="button" class="btn-subtle" id="btnLogGspthRun" style="width:100%;">+ บันทึกชุดคะแนน กสพท. นี้ลงประวัติผลสอบ</button>'
      ].join('');
      updateGspthBannerOnly();

      document.getElementById('btnLogGspthRun').onclick = function () {
        var title = prompt('ตั้งชื่อรอบสอบจำลอง/สนามสอบ (เช่น Dek-D Pre-Ad / A-Level Mock #1):', 'A-Level Full Sim');
        if (!title) return;
        var calc = E.computeGspth(appState.exams.gspthDraft);
        commitMutation({
          type: 'ADD_EXAM_LOG',
          entry: {
            id: 'ex_' + Date.now(),
            type: 'GSPTH',
            title: title,
            date: getActiveDate(),
            scores: JSON.parse(JSON.stringify(appState.exams.gspthDraft)),
            weightedTotal: calc.total,
            note: calc.zoneLabel + ' (TPAT1 ' + calc.tpat1Raw + '/300)'
          }
        }, 'บันทึกผลสอบ กสพท. ลงประวัติแล้ว');
        ui.scoreTab = 'history';
        renderScoreZone();
      };
      return;
    }

    if (ui.scoreTab === 'netsat') {
      var nd = appState.exams.netsatDraft;
      var nFields = [
        ['bio', 'ชีววิทยา (น้ำหนัก 30%!)'],
        ['chem', 'เคมี (น้ำหนัก 20%)'],
        ['math', 'คณิตศาสตร์ (น้ำหนัก 15%)'],
        ['phy', 'ฟิสิกส์ (น้ำหนัก 15%)'],
        ['thai', 'ภาษาไทย (น้ำหนัก 10%)'],
        ['eng', 'ภาษาอังกฤษ (น้ำหนัก 10%)']
      ];
      nPane.innerHTML = [
        '<div class="score-result-banner" id="netsatLiveBanner"></div>',
        '<div class="score-grid">',
          nFields.map(function (f) {
            return '<div class="field"><label>' + esc(f[1]) + '</label>' +
              '<input type="number" inputmode="decimal" min="0" max="100" step="0.5" data-netsat-key="' + f[0] + '" value="' + esc(nd[f[0]]) + '" /></div>';
          }).join(''),
        '</div>',
        '<button type="button" class="btn-subtle" id="btnLogNetsatRun" style="width:100%;">+ บันทึกชุดคะแนน NETSAT นี้ลงประวัติผลสอบ</button>'
      ].join('');
      updateNetsatBannerOnly();

      document.getElementById('btnLogNetsatRun').onclick = function () {
        var title = prompt('ตั้งชื่อรอบสอบ NETSAT (เช่น NETSAT 1/2570 สนามจริง):', 'NETSAT 1/2570');
        if (!title) return;
        var calc = E.computeNetsatKku(appState.exams.netsatDraft);
        commitMutation({
          type: 'ADD_EXAM_LOG',
          entry: {
            id: 'ex_' + Date.now(),
            type: 'NETSAT',
            title: title,
            date: getActiveDate(),
            scores: JSON.parse(JSON.stringify(appState.exams.netsatDraft)),
            weightedTotal: calc.total,
            note: calc.zoneLabel
          }
        }, 'บันทึกผลสอบ NETSAT ลงประวัติแล้ว');
        ui.scoreTab = 'history';
        renderScoreZone();
      };
      return;
    }

    // History Tab
    var logs = appState.exams.logs || [];
    hPane.innerHTML = logs.map(function (lg) {
      var scoreChips = Object.keys(lg.scores || {}).map(function (k) {
        var z = (lg.zScores && lg.zScores[k]) ? (' [Z=' + lg.zScores[k] + ']') : '';
        return '<span class="badge">' + esc(k) + ': ' + esc(lg.scores[k]) + esc(z) + '</span>';
      }).join(' ');
      var isBuiltIn = lg.id === 'ex_netsat_2_69';
      return [
        '<div class="course-card" style="margin-bottom:10px;">',
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">',
            '<div>',
              '<span class="badge accent">' + esc(lg.type) + '</span> ',
              '<strong>' + esc(lg.title) + '</strong> ',
              '<span style="font-size:12px;color:var(--text-muted);">(' + esc(lg.date) + ')</span>',
            '</div>',
            (lg.weightedTotal != null ? '<strong style="font-size:17px;color:var(--accent);">' + Number(lg.weightedTotal).toFixed(2) + '%</strong>' : (Object.keys(lg.scores || {}).length ? '<span class="badge green">บันทึกผลแล้ว (' + Object.keys(lg.scores).length + ' วิชา)</span>' : '<span class="badge yellow">รอผลสอบ</span>')),
          '</div>',
          (scoreChips ? '<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:8px;">' + scoreChips + '</div>' : ''),
          '<div class="course-note" style="margin-top:6px;">' + esc(lg.note || '') + '</div>',
          (!isBuiltIn ? '<div style="text-align:right;margin-top:6px;"><button type="button" class="btn-subtle" style="min-height:36px;padding:4px 10px;font-size:12px;color:var(--status-red);" data-del-log="' + esc(lg.id) + '">ลบรายการนี้</button></div>' : ''),
        '</div>'
      ].join('');
    }).join('');
  }

  /* --------------------------------------------------------------------------
   * 6. PAUSE WINDOWS MODAL RENDER
   * -------------------------------------------------------------------------- */
  function renderPauseModalList() {
    var box = document.getElementById('pauseListContainer');
    if (!box) return;
    var list = appState.settings.pausePeriods || [];
    if (!list.length) {
      box.innerHTML = '<p style="font-size:13px;color:var(--text-muted);">ยังไม่มีช่วงวันแช่แข็งตาราง</p>';
      return;
    }
    box.innerHTML = list.map(function (p, idx) {
      return [
        '<div class="radar-item">',
          '<div class="radar-item-info">',
            '<div class="radar-item-title">' + esc(p.label) + '</div>',
            '<div class="radar-item-hint">' + esc(p.start) + ' ถึง ' + esc(p.end) + '</div>',
          '</div>',
          '<button type="button" class="' + (p.enabled ? 'btn-primary' : 'btn-subtle') + '" data-toggle-pause="' + idx + '" style="min-height:40px;font-size:12.5px;">' + (p.enabled ? 'เปิดอยู่' : 'ปิดอยู่') + '</button>',
          '<button type="button" class="btn-subtle" data-del-pause="' + idx + '" style="min-height:40px;font-size:12.5px;color:var(--status-red);">✕</button>',
        '</div>'
      ].join('');
    }).join('');
  }

  function renderAll() {
    if (!appState) return;
    var activeDate = getActiveDate();
    var stats = E.computePortfolioStats(appState, activeDate);
    var radar = E.buildReviewRadar(appState, activeDate);
    var sched = E.buildSchedule(appState, activeDate);

    renderHeaderAndKpis(stats, sched, radar);
    renderScheduleZone(sched);
    renderTopicRadarZone(radar);
    renderInventoryZone(stats);
    renderScoreZone();
    renderPauseModalList();
  }

  /* --------------------------------------------------------------------------
   * 7. EVENT DELEGATION & MODAL WIRING
   * -------------------------------------------------------------------------- */
  function bindEvents() {
    // Sync Status Pill Updater
    S.onStatusChange(function (st) {
      var dot = document.getElementById('syncStatusDot');
      var txt = document.getElementById('syncStatusText');
      if (dot) {
        dot.className = 'sync-dot ' + (st.kind === 'ok' ? 'ok' : (st.kind === 'pending' ? 'pending' : (st.kind === 'err' ? 'err' : '')));
      }
      if (txt) txt.textContent = st.message;
    });

    // Theme toggle
    document.getElementById('btnToggleTheme').addEventListener('click', function () {
      var cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
      var next = cur === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      appState.settings.theme = next;
      S.saveLocalState(appState);
    });

    // Immediate Sync Button
    document.getElementById('btnSyncNow').addEventListener('click', function () {
      if (!S.isCloudConfigured()) {
        document.getElementById('syncModal').classList.add('open');
        populateSyncForm();
        return;
      }
      S.pullFromCloud(appState, function (merged) {
        appState = merged;
        renderAll();
      }).then(function (res) {
        if (res.ok) showToast('ซิงก์ข้อมูลล่าสุดกับ GitHub เรียบร้อย');
        else showToast('ซิงก์ไม่สำเร็จ: ' + (res.error || res.reason));
      });
    });

    // Date Simulator
    document.getElementById('inputSimDate').addEventListener('change', function (e) {
      var val = e.target.value || null;
      appState.settings.activeDateOverride = val;
      if (val) {
        var sp = val.split('-');
        ui.calYear = parseInt(sp[0], 10);
        ui.calMonth = parseInt(sp[1], 10);
        ui.calSelectedDate = val;
      }
      renderAll();
    });
    document.getElementById('btnResetToday').addEventListener('click', function () {
      appState.settings.activeDateOverride = null;
      var tp = E.getTodayBkk().split('-');
      ui.calYear = parseInt(tp[0], 10);
      ui.calMonth = parseInt(tp[1], 10);
      ui.calSelectedDate = E.getTodayBkk();
      renderAll();
      showToast('กลับมาตารางวันนี้แล้ว');
    });

    // MVD & Freeze Toggles
    document.getElementById('btnToggleMvd').addEventListener('click', function () {
      var d = getActiveDate();
      if (E.is25thRestDay(d)) {
        showToast('วันที่ 25 เป็นวันพักผ่อน 100% อยู่แล้วครับ');
        return;
      }
      var next = !E.isMvdDay(appState, d);
      commitMutation({ type: 'TOGGLE_MVD_DAY', date: d, enabled: next }, next ? 'เปิดโหมด MVD 15 นาที (เลื่อนคิวคลิปโดยไม่ทบหนี้)' : 'กลับมาตารางเรียนปกติ');
    });

    document.getElementById('btnToggleFreeze').addEventListener('click', function () {
      var next = !appState.settings.campFreezeActive;
      commitMutation({ type: 'SET_SETTING', key: 'campFreezeActive', value: next }, next ? 'พักตารางชั่วคราว (ไม่สร้างหนี้คลิปค้าง)' : 'เปิดเดินตารางเรียนต่อ');
    });

    // Global Click Delegation
    document.body.addEventListener('click', function (e) {
      var btn = e.target.closest('button');
      if (!btn) return;

      // Schedule view tabs
      if (btn.hasAttribute('data-sched-view')) {
        ui.schedView = btn.getAttribute('data-sched-view');
        renderScheduleZone(E.buildSchedule(appState, getActiveDate()));
        return;
      }

      // Monthly Calendar Navigation & Cell Selection
      if (btn.hasAttribute('data-cal-nav')) {
        var step = parseInt(btn.getAttribute('data-cal-nav'), 10);
        var nm = (ui.calMonth || 12) + step;
        var ny = ui.calYear || 2026;
        if (nm < 1) { nm = 12; ny -= 1; }
        if (nm > 12) { nm = 1; ny += 1; }
        ui.calYear = ny;
        ui.calMonth = nm;
        renderScheduleZone(E.buildSchedule(appState, getActiveDate()));
        return;
      }

      if (btn.hasAttribute('data-cal-today')) {
        var curParts = getActiveDate().split('-');
        ui.calYear = parseInt(curParts[0], 10);
        ui.calMonth = parseInt(curParts[1], 10);
        ui.calSelectedDate = getActiveDate();
        renderScheduleZone(E.buildSchedule(appState, getActiveDate()));
        return;
      }

      if (btn.hasAttribute('data-cal-date')) {
        ui.calSelectedDate = btn.getAttribute('data-cal-date');
        renderScheduleZone(E.buildSchedule(appState, getActiveDate()));
        return;
      }

      // Quick +1 EP from Today's Schedule card
      if (btn.hasAttribute('data-quick-ep')) {
        var cid = btn.getAttribute('data-quick-ep');
        var chk = E.canModifyCourseEp(appState, cid, 1);
        if (!chk.ok) { showToast(chk.reason); return; }
        var cObj = E.findCourse(appState, cid);
        commitMutation({ type: 'COURSE_SET_DONE', courseId: cid, done: chk.nextDone }, 'เยี่ยมมาก! ' + cObj.name + ' → ' + chk.nextDone + '/' + cObj.total + ' ' + cObj.unit);
        return;
      }

      // Inventory tabs
      if (btn.hasAttribute('data-inv-tab')) {
        ui.invTab = btn.getAttribute('data-inv-tab');
        renderInventoryZone(E.computePortfolioStats(appState, getActiveDate()));
        return;
      }

      if (btn.hasAttribute('data-course-group')) {
        ui.courseGroupFilter = btn.getAttribute('data-course-group');
        renderInventoryZone(E.computePortfolioStats(appState, getActiveDate()));
        return;
      }

      if (btn.hasAttribute('data-book-tier')) {
        ui.bookTierFilter = btn.getAttribute('data-book-tier');
        renderInventoryZone(E.computePortfolioStats(appState, getActiveDate()));
        return;
      }

      // Course +/- stepper
      if (btn.hasAttribute('data-course-delta')) {
        var courseId = btn.getAttribute('data-course-id');
        var delta = parseInt(btn.getAttribute('data-course-delta'), 10);
        var check = E.canModifyCourseEp(appState, courseId, delta);
        if (!check.ok) {
          showToast('🔒 ' + check.reason);
          return;
        }
        var course = E.findCourse(appState, courseId);
        commitMutation(
          { type: 'COURSE_SET_DONE', courseId: courseId, done: check.nextDone },
          course.name + ': ' + check.nextDone + '/' + course.total + ' ' + course.unit
        );
        return;
      }

      // Book +/- stepper
      if (btn.hasAttribute('data-book-delta')) {
        var bookId = btn.getAttribute('data-book-id');
        var bDelta = parseInt(btn.getAttribute('data-book-delta'), 10);
        for (var bi = 0; bi < appState.books.length; bi++) {
          if (appState.books[bi].id === bookId) {
            var bk = appState.books[bi];
            var nextSets = Math.max(0, Math.min(bk.totalSets, bk.doneSets + bDelta));
            commitMutation({ type: 'BOOK_SET_DONE', bookId: bookId, doneSets: nextSets }, bk.code + ' ' + bk.title + ': ' + nextSets + '/' + bk.totalSets + ' ชุด');
            break;
          }
        }
        return;
      }

      // Topic filter chips
      if (btn.hasAttribute('data-topic-filter')) {
        ui.topicFilter = btn.getAttribute('data-topic-filter');
        renderTopicRadarZone(E.buildReviewRadar(appState, getActiveDate()));
        return;
      }

      // Topic color status pill
      if (btn.hasAttribute('data-topic-st')) {
        var tid = btn.getAttribute('data-topic-id');
        var st = btn.getAttribute('data-topic-st');
        commitMutation({ type: 'TOPIC_SET_STATUS', topicId: tid, status: st, reviewedDate: getActiveDate() }, 'อัปเดตสีบทเรียนเรียบร้อย');
        return;
      }

      // Quick promote topic from review radar queue -> green
      if (btn.hasAttribute('data-promote-topic')) {
        var ptid = btn.getAttribute('data-promote-topic');
        commitMutation({ type: 'TOPIC_SET_STATUS', topicId: ptid, status: 'green', reviewedDate: getActiveDate() }, '🎉 ซ่อมบทเรียนผ่านแล้ว อัปป้ายเป็น 🟢');
        return;
      }

      // Score tabs
      if (btn.hasAttribute('data-score-tab')) {
        ui.scoreTab = btn.getAttribute('data-score-tab');
        renderScoreZone();
        return;
      }

      // Delete custom exam log
      if (btn.hasAttribute('data-del-log')) {
        var lid = btn.getAttribute('data-del-log');
        commitMutation({ type: 'DELETE_EXAM_LOG', logId: lid }, 'ลบรายการผลสอบแล้ว');
        return;
      }

      // Pause window toggles inside Pause Modal
      if (btn.hasAttribute('data-toggle-pause')) {
        var pIdx = parseInt(btn.getAttribute('data-toggle-pause'), 10);
        var copyP = JSON.parse(JSON.stringify(appState.settings.pausePeriods || []));
        if (copyP[pIdx]) {
          copyP[pIdx].enabled = !copyP[pIdx].enabled;
          commitMutation({ type: 'UPDATE_PAUSES', pausePeriods: copyP }, 'อัปเดตช่วงวันแช่แข็งตารางแล้ว');
        }
        return;
      }

      if (btn.hasAttribute('data-del-pause')) {
        var dIdx = parseInt(btn.getAttribute('data-del-pause'), 10);
        var copyD = JSON.parse(JSON.stringify(appState.settings.pausePeriods || []));
        copyD.splice(dIdx, 1);
        commitMutation({ type: 'UPDATE_PAUSES', pausePeriods: copyD }, 'ลบช่วงวันแช่แข็งตารางแล้ว');
        return;
      }
    });

    // Live Score Inputs (updates banner without re-creating input DOM so keyboard stays open on iPad!)
    document.body.addEventListener('input', function (e) {
      var inp = e.target;
      if (inp.hasAttribute('data-gspth-key')) {
        var gk = inp.getAttribute('data-gspth-key');
        appState.exams.gspthDraft[gk] = parseFloat(inp.value) || 0;
        updateGspthBannerOnly();
        commitMutation({ type: 'SAVE_EXAM_DRAFT', examKind: 'GSPTH', draft: appState.exams.gspthDraft }, null, true);
      } else if (inp.hasAttribute('data-netsat-key')) {
        var nk = inp.getAttribute('data-netsat-key');
        appState.exams.netsatDraft[nk] = parseFloat(inp.value) || 0;
        updateNetsatBannerOnly();
        commitMutation({ type: 'SAVE_EXAM_DRAFT', examKind: 'NETSAT', draft: appState.exams.netsatDraft }, null, true);
      }
    });

    // Modals open/close
    var syncModal = document.getElementById('syncModal');
    var pauseModal = document.getElementById('pauseModal');

    function populateSyncForm() {
      var cfg = S.loadConfig();
      document.getElementById('ghOwner').value = cfg.owner || '';
      document.getElementById('ghRepo').value = cfg.repo || 'mdcu-private-state';
      document.getElementById('ghPath').value = cfg.path || 'mdcu_state.json';
      document.getElementById('ghDevice').value = cfg.deviceLabel || 'iPad / Browser';
      document.getElementById('ghToken').value = cfg.token || '';
    }

    document.getElementById('btnOpenSyncModal').addEventListener('click', function () {
      populateSyncForm();
      syncModal.classList.add('open');
    });
    document.getElementById('btnCloseSyncModal').addEventListener('click', function () {
      syncModal.classList.remove('open');
    });

    document.getElementById('btnOpenPauseModal').addEventListener('click', function () {
      renderPauseModalList();
      pauseModal.classList.add('open');
    });
    document.getElementById('btnClosePauseModal').addEventListener('click', function () {
      pauseModal.classList.remove('open');
    });

    document.getElementById('btnAddPauseWindow').addEventListener('click', function () {
      var lbl = document.getElementById('newPauseLabel').value.trim();
      var st = document.getElementById('newPauseStart').value;
      var en = document.getElementById('newPauseEnd').value;
      if (!lbl || !st || !en || en < st) {
        showToast('กรุณากรอกชื่อภารกิจและช่วงวันที่ให้ถูกต้อง');
        return;
      }
      var copy = JSON.parse(JSON.stringify(appState.settings.pausePeriods || []));
      copy.push({ id: 'p_' + Date.now(), label: lbl, start: st, end: en, enabled: true });
      document.getElementById('newPauseLabel').value = '';
      commitMutation({ type: 'UPDATE_PAUSES', pausePeriods: copy }, 'เพิ่มช่วงวันแช่แข็งตารางแล้ว');
    });

    // Cloud Sync Config Form Submit
    document.getElementById('syncConfigForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var saved = S.saveConfig({
        owner: document.getElementById('ghOwner').value,
        repo: document.getElementById('ghRepo').value,
        path: document.getElementById('ghPath').value,
        deviceLabel: document.getElementById('ghDevice').value,
        token: document.getElementById('ghToken').value
      });
      if (!S.isCloudConfigured(saved)) {
        showToast('บันทึกโหมดเครื่องนี้แล้ว (กรอกครบทุกช่องหากต้องการต่อ GitHub)');
        syncModal.classList.remove('open');
        return;
      }
      S.pullFromCloud(appState, function (merged) {
        appState = merged;
        renderAll();
      }).then(function (res) {
        if (res.ok) {
          showToast('☁️ เชื่อมต่อและซิงก์กับ GitHub สำเร็จ!');
          syncModal.classList.remove('open');
        } else {
          showToast('เชื่อมต่อไม่สำเร็จ ตรวจสอบชื่อ Repo หรือ Token: ' + (res.error || ''));
        }
      });
    });

    document.getElementById('btnForcePull').addEventListener('click', function () {
      S.pullFromCloud(appState, function (merged) {
        appState = merged;
        renderAll();
      }).then(function (r) {
        showToast(r.ok ? 'ดึงข้อมูลจาก Cloud สำเร็จ' : 'ดึงข้อมูลไม่สำเร็จ');
      });
    });

    document.getElementById('btnForcePush').addEventListener('click', function () {
      S.pushToCloud(appState, function (merged) {
        appState = merged;
        renderAll();
      }).then(function (r) {
        showToast(r.ok ? 'ส่งข้อมูลขึ้น Cloud สำเร็จ' : 'ส่งข้อมูลไม่สำเร็จ');
      });
    });

    // JSON Export / Import / Factory Reset
    document.getElementById('btnExportJson').addEventListener('click', function () {
      var blob = new Blob([JSON.stringify(appState, null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'mdcu_state_backup_' + E.getTodayBkk() + '.json';
      a.click();
      URL.revokeObjectURL(a.href);
      showToast('ดาวน์โหลดไฟล์ Backup เรียบร้อย');
    });

    document.getElementById('inputImportJson').addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var parsed = JSON.parse(reader.result);
          if (!parsed.courses || !parsed.topics) throw new Error('Invalid schema');
          appState = parsed;
          S.setPendingQueue([]);
          S.saveLocalState(appState);
          renderAll();
          S.schedulePush(appState);
          showToast('นำเข้าข้อมูลสำเร็จ!');
          syncModal.classList.remove('open');
        } catch (err) {
          showToast('ไฟล์ JSON ไม่ถูกต้อง');
        }
      };
      reader.readAsText(file);
    });

    document.getElementById('btnResetFactory').addEventListener('click', function () {
      if (!confirm('รีเซ็ตข้อมูลกลับเป็นค่าตั้งต้น SSOT (7 ธ.ค. 2569: Rotation 2/5, Chem L4 6/38, Tinbio 31/59, Main Eng 28/283) ใช่หรือไม่?')) return;
      appState = JSON.parse(JSON.stringify(window.MDCU_SEED));
      S.setPendingQueue([]);
      S.saveLocalState(appState);
      renderAll();
      showToast('รีเซ็ตกลับเป็นค่าตั้งต้น SSOT เรียบร้อย');
    });
  }

  /* --------------------------------------------------------------------------
   * 8. BOOTSTRAP
   * -------------------------------------------------------------------------- */
  function init() {
    var savedTheme = document.documentElement.getAttribute('data-theme') || 'light';
    applyTheme(savedTheme);
    bindEvents();

    S.loadInitialState().then(function (loaded) {
      appState = loaded;
      renderAll();

      if (S.isCloudConfigured()) {
        S.pullFromCloud(appState, function (merged) {
          appState = merged;
          renderAll();
        });
      }
      S.bindLifecycleListeners(
        function () { return appState; },
        function (merged) { appState = merged; renderAll(); }
      );
    });

    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.protocol === 'http:')) {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
