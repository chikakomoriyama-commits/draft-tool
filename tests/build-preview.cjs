// An isolated UI fixture: no production authentication or data access.
const fs = require('node:fs');
const path = require('node:path');
const out = process.argv[2];
if (!out) throw new Error('Specify an output directory outside the deployed application.');
const base = path.resolve(__dirname, '..');
const fixtures = [
  { id: 'demo-online', name: '検証用オンライン講座', format: 'zoom', date: '2027年1月9日 10:00–12:00', fee: '12,000円（税別）', zoom_url: 'https://example.invalid/meeting', bank: '検証用の振込案内', has_pre: false },
  { id: 'demo-missing', name: '検証用・接続案内が未登録', format: 'zoom', date: '2027年2月1日 10:00–12:00', fee: '無料', zoom_url: '', bank: '検証用の振込案内', has_pre: false }
];
const stub = `<script>
const demoEvents = ${JSON.stringify(fixtures)};
window.supabase = { createClient: () => ({
  auth: {
    onAuthStateChange: () => {},
    getSession: async () => ({ data: { session: { user: { id: 'demo-user' } } } }),
    signOut: async () => ({ error: null }),
    signInWithOAuth: async () => ({ error: { message: '検証画面ではログインしません。' } })
  },
  from: () => ({ select: () => ({ eq: () => ({ order: async () => ({ data: demoEvents, error: null }) }) }) })
}) };
window.fetch = async () => { throw new Error('検証画面では外部通信しません。'); };
</script>`;
let html = fs.readFileSync(path.join(base, 'index.html'), 'utf8');
html = html.replace(/<script src="https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@[^\"]+"><\/script>/, stub);
html = html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" /><meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'none'; img-src 'self' data:">`);
html = html.replace(/const DEFAULT_BANK = '[^']*';/, "const DEFAULT_BANK = '検証用の振込案内';");
html = html.replace('<div class="header">', '<p style="color:#A8432F;font-weight:500">検証用：架空の講座・申込者のみ。本番への保存・送信はできません。</p><div class="header">');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'index.html'), html);
fs.copyFileSync(path.join(base, 'reply-core.js'), path.join(out, 'reply-core.js'));
console.log('Isolated preview ready.');
