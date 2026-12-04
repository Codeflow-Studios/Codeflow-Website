const games = {
  crowd: ['Crowd Surfing', '#d9f281'],
  fighters: ['Stage Fighters', '#ff9b88'],
  rave: ['Rave Rush', '#c4b0ff'],
  dixie: ['Dixie Dash', '#ffa6d3'],
};
const table = document.querySelector('table');
const body = table.tBodies[0];
const status = document.querySelector('#status');
const buttons = [...document.querySelectorAll('[data-game]')];
let generation = 0;

async function load(game) {
  const selected = ++generation;
  const [name, color] = games[game];
  document.documentElement.style.setProperty('--accent', color);
  for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.game === game));
  document.querySelector('#game-name').textContent = name;
  status.hidden = false;
  table.hidden = true;
  if (game === 'fighters') {
    status.textContent = 'Deze minigame bevat geen highscores.';
    return;
  }
  status.textContent = 'Scores laden…';
  try {
    const result = await window.SkumicScores.leaderboard(game);
    if (selected !== generation) return;
    document.querySelector('#score-unit').textContent = result.unit;
    body.replaceChildren();
    result.leaders.forEach(({ alias, score }, index) => {
      const row = body.insertRow();
      for (const value of [index + 1, alias, score.toLocaleString('nl-BE')]) row.insertCell().textContent = value;
    });
    if (result.leaders.length) { table.hidden = false; status.hidden = true; }
    else status.textContent = 'Er staan nog geen scores op deze ranglijst.';
  } catch {
    if (selected === generation) status.textContent = 'De ranglijst is tijdelijk onbereikbaar.';
  }
}
for (const button of buttons) button.addEventListener('click', () => {
  history.replaceState(null, '', '#' + button.dataset.game);
  void load(button.dataset.game);
});
function selectHash() {
  const id = location.hash.slice(1);
  void load(Object.hasOwn(games, id) ? id : 'crowd');
}
window.addEventListener('hashchange', selectHash);
selectHash();
