/**
 * google.script.run 대신 쓰는 통로 (깃허브 페이지 → 앱스 스크립트 웹앱)
 * 기존 화면 코드가 그대로 돌아가도록 같은 모양으로 흉내 냅니다.
 *   google.script.run.withSuccessHandler(ok).withFailureHandler(fail).함수이름(인자…)
 *   → POST { fn: '함수이름', args: [인자…] } → 서버 doPost가 { ok, result } 로 답함
 * 서버 주소: window.GAS_API (없으면 config.js의 classApi)
 */
(function () {
  function api() { return window.GAS_API || (window.APP_CONFIG || {}).classApi || ''; }
  function rpc(fn, args) {
    const url = api();
    if (!url) return Promise.reject(new Error('서버 주소가 아직 연결되지 않았어요. 설치 도우미(setup.html)에서 config.js를 만들어 주세요.'));
    // Content-Type을 text/plain으로 두어 브라우저 사전 확인(CORS preflight) 없이 보냅니다.
    return fetch(url, { method: 'POST', body: JSON.stringify({ fn: fn, args: args || [] }), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow' })
      .then(r => { if (!r.ok) throw new Error('서버에 연결하지 못했어요 (' + r.status + '). 잠시 후 다시 해 주세요.'); return r.text(); })
      .then(t => {
        let o;
        try { o = JSON.parse(t); } catch (e) { throw new Error('서버 응답을 읽지 못했어요. 웹앱 배포 설정(액세스: 모든 사용자)을 확인해 주세요.'); }
        if (!o.ok) throw new Error(o.error || '서버 오류');
        return o.result;
      });
  }
  function runner(ok, fail) {
    return new Proxy({}, {
      get(_, k) {
        if (k === 'withSuccessHandler') return f => runner(f, fail);
        if (k === 'withFailureHandler') return f => runner(ok, f);
        if (k === 'withUserObject') return () => runner(ok, fail);
        return function () {
          const args = Array.prototype.slice.call(arguments);
          rpc(k, args).then(r => { if (ok) ok(r); }).catch(e => { if (fail) fail(e instanceof Error ? e : new Error(String(e))); });
        };
      }
    });
  }
  window.google = window.google || {};
  window.google.script = {
    run: runner(null, null),
    url: {
      getLocation(cb) {
        const q = {};
        new URLSearchParams(location.search).forEach((v, k) => { q[k] = v; });
        cb({ parameter: q, hash: location.hash.slice(1) });
      }
    },
    host: { close() { } }
  };
  window.gasRpc = rpc;
})();
