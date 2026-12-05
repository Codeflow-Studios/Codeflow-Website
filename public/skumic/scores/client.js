(() => {
  const rankingPath = '/skumic/scores/?v=champs-letter-1';
  const net = location.hostname === 'localhost' || location.hostname === '127.0.0.1'
    ? location.origin : 'https://codeflow-studios-production.up.railway.app';
  const endpoint = net + '/api/skumic-scores';
  const trusted = new Set(['https://codeflowstudios.be', 'https://www.codeflowstudios.be',
    'https://codeflow-studios-production.up.railway.app', location.origin]);
  const sessionKey = 'skumic.arcade.session.v1';
  const pendingKey = 'skumic.arcade.pending.v1';
  let login;
  let toastTimer;
  let toast;
  let shared = null;
  const claimingQuestBonus = new Set();

  function read(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
  }
  function write(key, value) {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(value));
    } catch { }
  }
  function valid(session) {
    return session && typeof session.alias === 'string' && /^[a-f0-9]{64}$/.test(session.token || '') &&
      session.expires > Date.now();
  }
  function publishSession(session) {
    shared = session;
    write(sessionKey, session);
  }
  function current() {
    if (valid(shared)) return shared;
    const saved = read(sessionKey);
    return valid(saved) ? saved : null;
  }
  function notify(message, link = false) {
    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'sk-score-toast';
      toast.setAttribute('role', 'status');
      document.body.append(toast);
    }
    toast.textContent = message;
    if (link) {
      const anchor = document.createElement('a');
      anchor.href = 'https://codeflowstudios.be' + rankingPath;
      anchor.target = '_blank';
      anchor.rel = 'noopener';
      anchor.textContent = 'Skumic Hall of Champs';
      toast.append(' ', anchor);
    }
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; }, 4500);
  }
  async function request(action, data, token) {
    const method = data === undefined ? 'GET' : 'POST';
    const headers = method === 'POST' ? { 'Content-Type': 'application/json' } : {};
    if (token) headers.Authorization = 'Bearer ' + token;
    const response = await fetch(endpoint + '/' + action, {
      method, headers, body: data === undefined ? undefined : JSON.stringify(data),
      credentials: 'omit', cache: 'no-store', keepalive: action === 'finish' || action === 'quest-bonus',
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result) {
      const error = new Error(result?.error || 'De ranglijst is tijdelijk onbereikbaar. Probeer opnieuw.');
      error.status = response.status;
      throw error;
    }
    return result;
  }
  function askPlayer(festivalStart) {
    return new Promise(resolve => {
      const returnTo = document.activeElement;
      const dialog = document.createElement('dialog');
      dialog.className = 'sk-score-dialog';
      dialog.setAttribute('aria-labelledby', 'sk-score-heading');
      dialog.innerHTML = '<form>' +
        '<h2 id="sk-score-heading">Speel voor de top</h2>' +
        '<p>' + (festivalStart
          ? 'Meld je één keer aan voor alle vier de games op het festival.'
          : 'Voor topspelers zijn er prijzen te winnen.') + '</p>' +
        '<label for="sk-score-email">E-mailadres</label>' +
        '<input id="sk-score-email" type="email" name="email" placeholder="jij@voorbeeld.be" autocomplete="email" maxlength="254" required>' +
        '<label for="sk-score-name">Spelersnaam</label>' +
        '<input id="sk-score-name" type="text" name="playerName" placeholder="Je bijnaam" autocomplete="nickname" minlength="2" maxlength="32" required aria-describedby="sk-score-purpose">' +
        '<p class="sk-score-purpose" id="sk-score-purpose">Je naam verschijnt bij je score in de Skumic Hall of Champs. Je e-mailadres blijft privé. We gebruiken het om je scores te koppelen en winnaars te contacteren.</p>' +
        '<p class="sk-score-error" role="alert" hidden></p>' +
        '<div class="sk-score-actions"><button type="button" class="sk-score-back">' +
        (festivalStart ? 'Verder zonder scores' : 'Terug') + '</button><button type="submit">' +
        (festivalStart ? 'Start festival' : 'Verder spelen') + '</button></div>' +
        '<a href="https://codeflowstudios.be' + rankingPath + '" target="_blank" rel="noopener">Bekijk de Skumic Hall of Champs</a>' +
        '</form>';
      const form = dialog.querySelector('form');
      const email = form.elements.email;
      const name = form.elements.playerName;
      const button = dialog.querySelector('[type=submit]');
      const warning = dialog.querySelector('.sk-score-error');
      let confirmed = null;
      dialog.querySelector('.sk-score-back').addEventListener('click', () => dialog.close());
      dialog.addEventListener('close', () => {
        dialog.remove();
        if (!confirmed) returnTo?.focus({ preventScroll: true });
        resolve(confirmed);
      }, { once: true });
      form.addEventListener('submit', async event => {
        event.preventDefault();
        if (button.disabled) return;
        button.disabled = true;
        warning.hidden = true;
        try {
          const session = await request('register', { email: email.value, name: name.value });
          if (!dialog.open) return;
          publishSession(session);
          confirmed = session;
          dialog.close();
        } catch (error) {
          warning.textContent = error.message;
          warning.hidden = false;
        } finally {
          button.disabled = false;
        }
      });
      document.body.append(dialog);
      dialog.showModal();
      email.focus();
    });
  }
  function frameSession() {
    if (parent === window) return Promise.resolve(null);
    return new Promise(resolve => {
      const timer = setTimeout(() => {
        window.removeEventListener('message', response);
        resolve(null);
      }, 450);
      function response(event) {
        if (event.source !== parent || !trusted.has(event.origin) ||
            event.data?.type !== 'skumic-scores:session' || !valid(event.data.session)) return;
        clearTimeout(timer);
        window.removeEventListener('message', response);
        publishSession(event.data.session);
        resolve(shared);
      }
      window.addEventListener('message', response);
      for (const origin of trusted) parent.postMessage({ type: 'skumic-scores:request' }, origin);
    });
  }
  async function identify({ festivalStart = false } = {}) {
    if (!login) {
      login = (async () => {
        const festivalFrame = new URL(location.href).searchParams.has('skumicSession');
        const session = (festivalFrame && await frameSession()) || current();
        return session?.named ? session : await askPlayer(festivalStart);
      })();
    }
    try { return await login; } finally { login = null; }
  }
  window.addEventListener('message', event => {
    if (event.data?.type !== 'skumic-scores:request' || !trusted.has(event.origin)) return;
    const frame = [...document.querySelectorAll('iframe[data-skumic-scores]')].find(candidate =>
      candidate.contentWindow === event.source && new URL(candidate.src, location.href).origin === event.origin);
    const session = frame && current();
    if (session) event.source.postMessage({ type: 'skumic-scores:session', session }, event.origin);
  });
  async function begin(game, mayRenew = true) {
    const session = await identify();
    if (!session) return null;
    try {
      const { run } = await request('run', { game }, session.token);
      return { run, token: session.token };
    } catch (error) {
      if (mayRenew && error.status === 401) {
        publishSession(null);
        return begin(game, false);
      }
      notify(error.message);
      return null;
    }
  }
  function pending() {
    const saved = read(pendingKey);
    return Array.isArray(saved) ? saved.filter(row =>
      row && typeof row.run === 'string' && Number.isSafeInteger(row.score)).slice(-16) : [];
  }
  const sending = new Set();
  async function send(record, token, announce) {
    if (sending.has(record.run)) return;
    sending.add(record.run);
    let keep = true;
    try {
      const result = await request('finish', record, token);
      keep = false;
      if (announce) notify(result.rank === null ? 'Ronde opgeslagen.' : 'Score opgeslagen · plek ' + result.rank, true);
    } catch (error) {
      if ([400,401,404,409,422].includes(error.status)) keep = false;
      if (announce) notify(keep ? 'Score wacht op verbinding.' : error.message);
    } finally {
      sending.delete(record.run);
      if (!keep) write(pendingKey, pending().filter(row => row.run !== record.run));
    }
  }
  function flush() {
    const player = current();
    if (player) for (const record of pending()) void send(record, player.token, false);
  }
  function finish(ticket, value) {
    const score = Math.floor(value);
    if (!ticket || !Number.isSafeInteger(score) || score < 0) return;
    const record = { run: ticket.run, score };
    write(pendingKey, [...pending().filter(row => row.run !== record.run).slice(-15), record]);
    void send(record, ticket.token, true);
  }
  async function claimQuestBonus(quests) {
    const session = current();
    if (!session || session.questBonus || claimingQuestBonus.has(session.token)) return;
    claimingQuestBonus.add(session.token);
    try {
      const result = await request('quest-bonus', { quests }, session.token);
      if (result.questBonus && current()?.token === session.token) publishSession({ ...session, questBonus: true });
    } catch { /* Completed quests remain available to sync at the next sign-in or connection. */ }
    finally { claimingQuestBonus.delete(session.token); }
  }
  window.addEventListener('online', flush);
  window.SkumicScores = { identify, begin, finish, claimQuestBonus,
    leaderboard: game => request('leaderboard?game=' + encodeURIComponent(game)),
    standScores: game => request('leaderboard?game=' + encodeURIComponent(game) + '&scope=stand', undefined, current()?.token),
  };
  flush();
})();
