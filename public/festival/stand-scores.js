export function createStandScores(panel, getScores) {
  const rows = panel.querySelector('ol');
  const status = panel.querySelector('[role="status"]');
  const game = panel.querySelector('#stand-score-game');
  const unit = panel.querySelector('#stand-score-unit');
  const own = panel.querySelector('#stand-own-score');
  const summary = panel.querySelector('.stand-score-label');
  const personal = panel.querySelector('.stand-own-score');
  const formatScore = new Intl.NumberFormat('nl-BE');
  let active = null;
  let generation = 0;

  function show(venue) {
    if (venue === active) return;
    active = venue;
    const request = ++generation;
    panel.hidden = !venue;
    if (!venue) return;

    panel.style.setProperty('--accent', venue.color);
    game.textContent = venue.title;
    const scored = venue.scored !== false;
    summary.hidden = personal.hidden = !scored;
    panel.setAttribute('aria-busy', String(scored));
    status.hidden = false;
    status.textContent = scored ? 'Scores laden…' : 'Deze minigame bevat geen highscores.';
    unit.textContent = '';
    own.textContent = '—';
    rows.replaceChildren();

    if (scored) void load(venue, request);
  }

  async function load(venue, request) {
    try {
      const { leaders, unit: scoreUnit, signedIn, ownScore } = await getScores(venue.id);
      if (request !== generation) return;
      unit.textContent = scoreUnit;
      own.textContent = Number.isSafeInteger(ownScore) ? formatScore.format(ownScore) :
        signedIn ? 'Nog geen score' : 'Aanmelden om je score te zien';
      for (const { alias, score } of leaders) {
        const row = document.createElement('li');
        const name = document.createElement('span');
        const value = document.createElement('strong');
        name.textContent = alias;
        value.textContent = formatScore.format(score);
        row.append(name, value);
        rows.append(row);
      }
      if (leaders.length) status.hidden = true;
      else status.textContent = 'Nog geen scores.';
    } catch {
      if (request === generation) status.textContent = 'Scores tijdelijk onbereikbaar.';
    } finally {
      if (request === generation) panel.setAttribute('aria-busy', 'false');
    }
  }

  return show;
}
