(() => {
  let match = null;
  window.addEventListener('skumic:status', event => {
    const game = event.detail;
    if (!game?.ready || game.menu || game.mode !== 'Cpu') { match = null; return; }
    if (game.phase === 'MatchOver') {
      if (match && !match.finished) {
        match.finished = true;
        const won = game.health1 > game.health2 ? 1 : 0;
        void match.ticket.then(ticket => window.SkumicScores.finish(ticket, won));
      }
      return;
    }
    if (!match || (match.finished && game.round === 1 && ['Intro', 'Fight'].includes(game.phase))) {
      if (['Intro', 'Fight'].includes(game.phase)) {
        match = { ticket: window.SkumicScores.begin('fighters'), finished: false };
      }
    }
  });
})();
