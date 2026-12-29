(function () {
  'use strict';

  const STATE = {
    isPro: (typeof window !== "undefined" && !!window.CLINE_EXIT_CONFIG && window.CLINE_EXIT_CONFIG.offlinePro === true),
    proPriceUsd: 15,
    checkoutUrl: '',
    unlockPrefix: 'CLINE-PRO-',
    filesLoaded: [],
    lastScan: null
  };

  const SAMPLES = {
    vscodeCline: {
      name: '.vscode/settings.json',
      text: JSON.stringify({
        "cline.apiProvider": "cline",
        "cline.clineAccountId": "acct_sample_example_invalid",
        "cline.cloudTasksEnabled": true,
        "cline.modelId": "anthropic/claude-sonnet-4.5"
      }, null, 2)
    },
    clineRules: {
      name: '.clinerules',
      text: [
        '# Sample project rules (example.invalid)',
        'Use Cline provider with ClinePass for cloud tasks.',
        'Run background refactoring via Cline Cloud tasks before PR.',
        'Export invoices from Cline dashboard monthly.'
      ].join('\n')
    },
    byokReady: {
      name: '.vscode/settings-byok.json',
      text: JSON.stringify({
        "cline.apiProvider": "anthropic",
        "cline.apiModelId": "claude-sonnet-4-5",
        "cline.telemetrySetting": "disabled"
      }, null, 2)
    }
  };

  function classifyAccount(accountKind, remainingCredits, dailyBurn, daysLeft) {
    let headline = '';
    let refundRule = '';
    let couponNote = '';
    let burnProjection = Math.max(0, dailyBurn) * Math.max(0, daysLeft);
    let unusedAtCutoff = Math.max(0, remainingCredits - burnProjection);

    if (accountKind === 'clinepass') {
      headline = 'ClinePass active through Jan 15, 2027 — Request Refund in Dashboard Before Jan 15 & Claim Replit Core Coupon';
      refundRule = 'Personal ClinePass subscriptions do NOT auto-renew and are eligible for a refund request via the account dashboard refund page. Because login and the account dashboard shut down on 2027-01-15, submit your refund request before Jan 15, 2027.';
      couponNote = 'ClinePass users also receive a 1-month free Replit Core coupon (note: official wording is "Replit Core", not Replit Pro). Claim it before the dashboard closes on 2027-01-15.';
    } else if (accountKind === 'personal_credits') {
      headline = 'Personal Cline Credits usable through Jan 15, 2027 — Burn or Request Refund in Dashboard Before Jan 15';
      refundRule = 'Personal Cline Credits are NOT non-refundable: official docs state you can switch to another provider or request a refund via the dashboard refund page. Because the dashboard shuts down on 2027-01-15, submit any refund request before Jan 15, 2027.';
      couponNote = 'The 1-month free Replit Core coupon applies to ClinePass users. Your open-source Cline extension (Apache 2.0) keeps working with BYOK providers after Jan 15.';
    } else if (accountKind === 'teams') {
      headline = 'Active Cline Teams usable through Jan 15, 2027 — Automatically Refunded';
      refundRule = 'Active Cline Teams purchases are automatically refunded (no manual refund ticket needed) and remain usable through 2027-01-15. Still export any billing/usage records before login & dashboard shut down on Jan 15.';
      couponNote = 'Organization creation and new Cline Cloud tasks already stopped on 2026-12-16. Move team seats to BYOK providers (Anthropic, OpenAI, Bedrock, Vertex, OpenRouter, or local Ollama) in the Apache 2.0 Cline extension.';
    } else {
      headline = 'BYOK / Open-Source Extension Only — No Cline Account Cutoff Impact';
      refundRule = 'The Cline VS Code extension remains Apache 2.0 open source on GitHub. If you already use your own API key (BYOK) or local Ollama and hold no Cline Credits / ClinePass, the Jan 15, 2027 dashboard shutdown does not stop Cline from working.';
      couponNote = 'No Cline Cloud tasks or Cline provider credentials to migrate.';
    }

    const dataNote = 'User data deletion: Per Cline\'s announcement, user data will be deleted within 60 days of the 2026-12-16 announcement (by ~2027-02-14) under the privacy notice, except data legally required to be retained.';

    return {
      headline,
      refundRule,
      couponNote,
      dataNote,
      burnProjection,
      unusedAtCutoff
    };
  }

  function scanConfigFiles(files) {
    const findings = [];
    const fileSummaries = [];

    files.forEach((file) => {
      const text = file.text || '';
      const lines = text.split(/\r?\n/);
      let hits = 0;
      let hasClineProvider = false;
      let hasCloudTask = false;

      lines.forEach((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return;

        if (/"cline\.apiProvider"\s*:\s*"cline"|apiProvider["']?\s*[:=]\s*["']cline["']|\bclineAccountId\b/i.test(line)) {
          hits += 1;
          hasClineProvider = true;
          findings.push({
            file: file.name,
            line: idx + 1,
            category: 'Retired Cline Provider / Account Reference',
            severity: 'high',
            action: 'Switch cline.apiProvider to a BYOK provider (anthropic, openai, openrouter, bedrock, vertex, or ollama) before 2027-01-15.',
            snippet: trimmed.slice(0, 140)
          });
        }
        if (/cloudTasksEnabled|cline\s+cloud\s+task|\bClinePass\b/i.test(line)) {
          hits += 1;
          hasCloudTask = true;
          findings.push({
            file: file.name,
            line: idx + 1,
            category: 'Deprecated Cline Cloud Tasks / ClinePass Reference',
            severity: 'high',
            action: 'Cline Cloud tasks were deprecated on 2026-12-16 (no new tasks) and ClinePass ends 2027-01-15. Update workflow rules to local Apache 2.0 Cline + BYOK.',
            snippet: trimmed.slice(0, 140)
          });
        }
        if (/cline\s+dashboard/i.test(line)) {
          hits += 1;
          findings.push({
            file: file.name,
            line: idx + 1,
            category: 'Cline Dashboard Dependency (Closes 2027-01-15)',
            severity: 'medium',
            action: 'Export invoices, usage logs, and submit any personal credit/ClinePass refund requests before login & dashboard stop on 2027-01-15.',
            snippet: trimmed.slice(0, 140)
          });
        }
      });

      fileSummaries.push({
        name: file.name,
        hasClineProvider,
        hasCloudTask,
        hits,
        status: hits > 0 ? 'Action Needed Before Jan 15' : 'BYOK / Clean'
      });
    });

    return { findings, fileSummaries };
  }

  function generateByokConfig(provider) {
    const map = {
      anthropic: {
        "cline.apiProvider": "anthropic",
        "cline.apiModelId": "claude-sonnet-4-5",
        "// note": "Set your Anthropic API key in Cline extension settings (stored in VS Code SecretStorage, never commit keys)."
      },
      openai: {
        "cline.apiProvider": "openai-native",
        "cline.apiModelId": "gpt-4.1",
        "// note": "Set your OpenAI API key in Cline extension settings."
      },
      openrouter: {
        "cline.apiProvider": "openrouter",
        "cline.openRouterModelId": "anthropic/claude-sonnet-4.5",
        "// note": "Set your OpenRouter API key in Cline extension settings (independent BYOK, no affiliate link)."
      },
      ollama: {
        "cline.apiProvider": "ollama",
        "cline.ollamaBaseUrl": "http://localhost:11434",
        "cline.ollamaModelId": "qwen2.5-coder:32b",
        "// note": "100% local inference with Apache 2.0 Cline extension."
      },
      bedrock: {
        "cline.apiProvider": "bedrock",
        "cline.awsRegion": "us-east-1",
        "cline.apiModelId": "anthropic.claude-sonnet-4-5-v1:0",
        "// note": "Uses your AWS credentials profile in VS Code."
      }
    };
    return JSON.stringify(map[provider] || map.anthropic, null, 2);
  }

  function generateIcs() {
    return [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//ClineExit//Cline Jan 15 2027 Cutoff//EN',
      'BEGIN:VEVENT',
      'UID:clineexit-20270115-cutoff@clineexit.local',
      'DTSTAMP:20261226T151500Z',
      'DTSTART;VALUE=DATE:20270115',
      'DTEND;VALUE=DATE:20270116',
      'SUMMARY:Cline Credits, ClinePass & Account Dashboard Shutdown (Jan 15, 2027)',
      'DESCRIPTION:1) Submit any personal Cline Credits or ClinePass refund request in the account dashboard BEFORE Jan 15 2027. 2) Claim ClinePass 1-month free Replit Core coupon. 3) Export invoices/records. 4) Switch Apache 2.0 Cline extension to BYOK provider. (Active Cline Teams purchases auto-refund; user data deleted within 60 days of Dec 16 2026 announcement.)',
      'BEGIN:VALARM',
      'TRIGGER:-P10D',
      'ACTION:DISPLAY',
      'DESCRIPTION:10 days before Cline Jan 15 2027 dashboard & credit shutdown',
      'END:VALARM',
      'BEGIN:VALARM',
      'TRIGGER:-P3D',
      'ACTION:DISPLAY',
      'DESCRIPTION:3 days before Cline Jan 15 2027 dashboard & credit shutdown',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');
  }

  function escapeCsv(val) {
    const s = String(val == null ? '' : val);
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function downloadBlob(filename, content, mime) {
    const blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function el(id) { return document.getElementById(id); }

  function renderPlan() {
    if (typeof document === 'undefined') return;
    const kind = el('accountKind').value;
    const credits = Number(el('remainingCredits').value) || 0;
    const burn = Number(el('dailyBurn').value) || 0;
    const days = Number(el('daysLeft').value) || 0;

    const res = classifyAccount(kind, credits, burn, days);
    el('planHeadline').textContent = res.headline;
    el('planRefund').textContent = res.refundRule;
    el('planCoupon').textContent = res.couponNote;
    el('planData').textContent = res.dataNote;

    el('statBurn').textContent = '$' + res.burnProjection.toFixed(2);
    el('statUnused').textContent = '$' + res.unusedAtCutoff.toFixed(2);
    el('statAction').textContent = kind === 'teams'
      ? 'Auto-Refund'
      : (kind === 'byok_only' ? 'No Refund Needed' : (res.unusedAtCutoff > 0 ? 'Request Refund < Jan 15' : 'Burn Before Jan 15'));

    el('byokSnippet').textContent = generateByokConfig(el('targetProvider').value);
  }

  function runScan() {
    const pasted = el('pasteCode').value.trim();
    const files = STATE.filesLoaded.slice();
    if (pasted) {
      files.push({ name: 'pasted-config.json', text: pasted });
    }
    if (!files.length) {
      el('scanSummary').innerHTML = '<div class="alert warn">Load a sample or upload/paste a .vscode/settings.json or .clinerules file first.</div>';
      el('scanTableBody').innerHTML = '';
      el('fileStatusBody').innerHTML = '';
      return;
    }

    const effectiveFiles = STATE.isPro ? files : files.slice(0, 1);
    const res = scanConfigFiles(effectiveFiles);
    STATE.lastScan = res;

    let msg = 'Scanned <strong>' + effectiveFiles.length + '</strong> local file(s) — found <strong>' + res.findings.length + '</strong> Cline account / Cloud-task reference(s).';
    if (!STATE.isPro && files.length > 1) {
      msg += ' (Free mode scans 1 file at a time; unlock Pro for multi-workspace batch scanning.)';
    }
    el('scanSummary').innerHTML = '<div class="alert ' + (res.findings.length ? 'danger' : 'ok') + '">' + msg + '</div>';

    const fsBody = el('fileStatusBody');
    fsBody.innerHTML = '';
    res.fileSummaries.forEach((fs) => {
      const tr = document.createElement('tr');
      tr.innerHTML =
        '<td><code>' + fs.name + '</code></td>' +
        '<td>' + (fs.hasClineProvider ? '<span class="badge danger">Yes</span>' : '<span class="badge ok">No</span>') + '</td>' +
        '<td>' + (fs.hasCloudTask ? '<span class="badge danger">Yes</span>' : '<span class="badge ok">No</span>') + '</td>' +
        '<td><span class="badge ' + (fs.hits ? 'warn' : 'ok') + '">' + fs.status + '</span></td>';
      fsBody.appendChild(tr);
    });

    const tbody = el('scanTableBody');
    tbody.innerHTML = '';
    res.findings.forEach((f) => {
      const tr = document.createElement('tr');
      tr.innerHTML =
        '<td><code>' + f.file + ':' + f.line + '</code></td>' +
        '<td><span class="badge ' + (f.severity === 'high' ? 'danger' : 'warn') + '">' + f.category + '</span></td>' +
        '<td>' + f.action + '</td>' +
        '<td><code>' + f.snippet.replace(/</g, '&lt;') + '</code></td>';
      tbody.appendChild(tr);
    });
  }


  function initDom() {
    if (typeof document === 'undefined') return;

    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
        document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
        btn.classList.add('active');
        el(btn.dataset.tab).classList.add('active');
      });
    });

    ['accountKind', 'remainingCredits', 'dailyBurn', 'daysLeft', 'targetProvider'].forEach((id) => {
      el(id).addEventListener('input', renderPlan);
      el(id).addEventListener('change', renderPlan);
    });

    el('fileInput').addEventListener('change', (ev) => {
      const list = Array.from(ev.target.files || []);
      STATE.filesLoaded = [];
      Promise.all(list.map((file) => file.text().then((text) => ({ name: file.name, text })))).then((loaded) => {
        STATE.filesLoaded = loaded;
        el('fileCountNote').textContent = loaded.length + ' local file(s) staged (zero upload).';
        runScan();
      });
    });

    el('btnScan').addEventListener('click', runScan);
    el('btnSampleVscode').addEventListener('click', () => {
      STATE.filesLoaded = [];
      el('pasteCode').value = SAMPLES.vscodeCline.text;
      runScan();
    });
    el('btnSampleRules').addEventListener('click', () => {
      STATE.filesLoaded = [];
      el('pasteCode').value = SAMPLES.clineRules.text;
      runScan();
    });
    el('btnSampleByok').addEventListener('click', () => {
      STATE.filesLoaded = [];
      el('pasteCode').value = SAMPLES.byokReady.text;
      runScan();
    });

    el('btnExportCsv').addEventListener('click', () => {
      if (!STATE.lastScan) runScan();
      if (!STATE.lastScan) return;
      const rows = STATE.isPro ? STATE.lastScan.findings : STATE.lastScan.findings.slice(0, 5);
      const header = ['file', 'line', 'category', 'severity', 'action', 'snippet'];
      const lines = [header.join(',')].concat(rows.map((r) => [r.file, r.line, r.category, r.severity, r.action, r.snippet].map(escapeCsv).join(',')));
      downloadBlob('clineexit-audit.csv', lines.join('\n'), 'text/csv;charset=utf-8');
    });

    el('btnExportRunbook').addEventListener('click', () => {
      if (!STATE.isPro) {
        alert('Unlock ClineExit Pro (offline package) to export the Markdown migration & refund runbook.');
        return;
      }
      const res = classifyAccount(el('accountKind').value, Number(el('remainingCredits').value) || 0, Number(el('dailyBurn').value) || 0, Number(el('daysLeft').value) || 0);
      const md = [
        '# Cline Jan 15, 2027 Account Shutdown & BYOK Migration Runbook',
        '',
        '- **Status**: ' + res.headline,
        '- **Refund Policy**: ' + res.refundRule,
        '- **Coupon / Open Source**: ' + res.couponNote,
        '- **Data Deletion**: ' + res.dataNote,
        '',
        '## Apache 2.0 Cline Extension — BYOK Settings Template',
        '```json',
        generateByokConfig(el('targetProvider').value),
        '```'
      ].join('\n');
      downloadBlob('clineexit-jan15-runbook.md', md, 'text/markdown;charset=utf-8');
    });

    el('btnExportIcs').addEventListener('click', () => {
      if (!STATE.isPro) {
        alert('Unlock ClineExit Pro (offline package) to export the Jan 15, 2027 .ics calendar reminder.');
        return;
      }
      downloadBlob('cline-jan15-2027-dashboard-cutoff.ics', generateIcs(), 'text/calendar;charset=utf-8');
    });



    renderPlan();
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { SAMPLES, classifyAccount, scanConfigFiles, generateByokConfig, generateIcs,  STATE };
  } else {
    window.addEventListener('DOMContentLoaded', initDom);
  }
})();

;(function () {
  function renderProPurchase() {
    var cfg = window.CLINE_EXIT_CONFIG || {};
    var box = document.getElementById("pro-purchase");
    if (!box) return;
    var price = cfg.proPriceLabel || ("$" + (cfg.proPriceUsd || cfg.priceUsd));
    if (!/one[ -]?time/i.test(price)) price += " one-time";
    document.getElementById("pro-purchase-price").textContent = price;
    var target = document.getElementById("pro-checkout");
    target.textContent = "";
    var url = typeof cfg.checkoutUrl === "string" ? cfg.checkoutUrl.trim() : "";
    if (url && /^https:\/\//i.test(url)) {
      var link = document.createElement("a");
      link.id = "pro-get-link";
      link.className = "btn";
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "Get Pro";
      target.appendChild(link);
    } else {
      target.textContent = "Coming soon on SellApp";
    }
    if (cfg.offlinePro === true) {
      target.textContent = "You are using the Pro offline package.";
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", renderProPurchase);
  else renderProPurchase();
})();
