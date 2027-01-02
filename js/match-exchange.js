(function (root, factory) {
  const matchResults = typeof module === 'object' && module.exports
    ? require('./match-results.js')
    : root.MatchResults;
  const api = factory(matchResults);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MatchExchange = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (matchResults) {
  function buildJoinPayload(matchId, duplicate) {
    return {
      kind: 'join',
      match: {
        id: matchId,
        teamA: duplicate.teamA,
        teamB: duplicate.teamB,
        boardsCount: duplicate.boardsCount,
        vpScale: duplicate.vpScale,
      },
    };
  }

  function buildResultsPayload(matchId, duplicate, role) {
    const tableId = role === 't2' ? 't2' : 't1';
    const boardsCount = Number(duplicate.boardsCount) || 8;
    const results = [];
    for (let board = 1; board <= boardsCount; board++) {
      const entry = duplicate.boards && duplicate.boards[board]
        ? duplicate.boards[board][tableId]
        : null;
      if (matchResults.isCompleteContract(entry)) {
        results.push({ board, contract: { ...entry } });
      }
    }
    if (results.length === 0) return null;
    return {
      kind: 'results',
      matchId,
      tableId,
      results,
    };
  }

  function isValidJoinPayload(payload) {
    return !!(payload && payload.match && payload.match.id);
  }

  function isValidResultsPayload(payload) {
    return !!(payload && payload.matchId && payload.tableId && Array.isArray(payload.results));
  }

  return { buildJoinPayload, buildResultsPayload, isValidJoinPayload, isValidResultsPayload };
});
