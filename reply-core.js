/* Shared, deterministic reply rules. No network, storage, or AI calls. */
(function (root) {
  'use strict';
  const text = value => String(value ?? '').trim();
  const indent = value => text(value).split('\n').map(s => s.trim()).filter(Boolean).join('\n　　　　　');

  function needsReceipt(value) {
    const s = text(value).normalize('NFKC');
    if (/不要|不必要|希望しない|必要(?:あり|ござい)ません|必要(?:ない|なし)/.test(s)) return false;
    return /必要|希望する|希望します/.test(s) || /^(はい|希望)$/.test(s);
  }

  function context(event, applicant, personal, options = {}) {
    const name = text(applicant.name).replace(/[（(].*?[）)]/g, '').trim();
    const slot = text(applicant.slot);
    const course = slot && !/(\d{4}年|\d{1,2}月\d{1,2}日)/.test(slot) ? slot : '';
    const withPre = !!options.includePre && !!text(event.pre_url);
    const hasPre = event.has_pre === true;
    return {
      vars: {
        '名前': name,
        'イベント名': text(event.name),
        // An application is not the authority for dates, prices, or tax treatment.
        '日時': indent(event.date),
        'コース': course ? text(event.name) : '',
        '会場': event.format === 'onsite' ? indent(event.place)
          : indent(['オンライン（Zoom）', text(event.zoom_url)].filter(Boolean).join('\n')),
        '受講料': indent(event.fee),
        '振込先': indent(event.bank),
        '領収書宛名': text(applicant.addr) || name,
        '事前学習リンク': text(event.pre_url),
        '補足': text(event.extra),
        'ひとこと': text(personal),
        'メール': text(applicant.email)
      },
      conds: {
        '新規': options.relationship === 'new',
        'リピーター': options.relationship === 'returning',
        '領収書': needsReceipt(applicant.receipt),
        '紹介': options.askReferrer === true,
        'きっかけ': options.askSource === true,
        'コース': !!course,
        '事前学習': withPre,
        'ビデオ後送': !withPre && hasPre,
        'ビデオなし': !withPre && !hasPre
      }
    };
  }

  function render(template, ctx) {
    const out = [];
    for (let line of template.split('\n')) {
      let keep = true;
      line = line.replace(/\{([^{}]+)\?\}/g, (marker, name) => {
        name = name.trim();
        if (!(name in ctx.conds)) return marker;
        if (!ctx.conds[name]) keep = false;
        return '';
      });
      if (!keep) continue;
      let hadVar = false, allEmpty = true;
      line = line.replace(/\{([^{}]+)\}/g, (marker, name) => {
        name = name.trim();
        if (!(name in ctx.vars)) return marker;
        hadVar = true;
        const value = ctx.vars[name];
        if (value) allEmpty = false;
        return value;
      });
      if (hadVar && allEmpty) continue;
      out.push(line);
    }
    return out.join('\n').replace(/\n{3,}/g, '\n\n').replace(/^\n+|\n+$/g, '');
  }

  function validate(event, applicant, options = {}) {
    const issues = [];
    if (!event) return ['イベントを選んでください。'];
    if (!text(applicant.name)) issues.push('申込者の名前が空です。');
    for (const [key, label] of [['name', 'イベント名'], ['date', '日時'], ['fee', '参加費']]) {
      if (!text(event[key])) issues.push('登録情報の「' + label + '」が空です。');
    }
    if (!['onsite', 'zoom'].includes(event.format)) issues.push('開催形式が未設定です。');
    if (event.format === 'onsite' && !text(event.place)) issues.push('登録情報の「会場」が空です。');
    if (event.format === 'zoom' && !text(event.zoom_url)) {
      issues.push('登録情報の「Zoom URL・接続案内」が空です。後日案内する場合は、その旨を登録してください。');
    }
    // Existing FST data mixes different formats in one schedule. Do not silently choose one.
    const schedule = text(event.date);
    if (/対面/.test(schedule) && /オンライン|Zoom/i.test(schedule)) {
      issues.push('日時に対面とオンラインの開催が混在しています。返信対象の開催回を分けて登録してください。');
    }
    if (options.includePre && !text(event.pre_url)) issues.push('同封する事前学習リンクが未登録です。');
    return issues;
  }

  function generate(event, applicant, personal, options, template) {
    const issues = validate(event, applicant, options);
    if (issues.length) return { body: '', issues };
    const ctx = context(event, applicant, personal, options);
    const body = render(template, ctx);
    const unknown = [...new Set(body.match(/\{[^{}\n]+\}/g) || [])];
    if (unknown.length) issues.push('テンプレートの差し込み項目を確認してください：' + unknown.join('、'));
    if (template.includes('{振込先}') && !text(event.bank)) issues.push('テンプレートで使用する振込先が未登録です。');
    if (!body.trim()) issues.push('返信テンプレートの本文が空です。');
    return { body: issues.length ? '' : body, issues };
  }

  const api = Object.freeze({ needsReceipt, context, render, validate, generate });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ReplyCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
