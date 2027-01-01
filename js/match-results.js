(function (root, factory) {
  const api = factory(typeof module === 'object' && module.exports
    ? require('../scoring.js')
    : root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MatchResults = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (scoring) {
  function isCompleteContract(contract) {
    if (!contract || typeof contract !== 'object') return false;
    const level = String(contract.level || '');
    if (!['1', '2', '3', '4', '5', '6', '7', 'PASS'].includes(level)) return false;
    if (level === 'PASS') return true;
    if (!['C', 'D', 'H', 'S', 'NT'].includes(String(contract.strain || ''))) return false;
    if (!['', 'X', 'XX'].includes(String(contract.dbl || ''))) return false;
    if (!['N', 'E', 'S', 'W'].includes(String(contract.decl || ''))) return false;
    return ['-13', '-12', '-11', '-10', '-9', '-8', '-7', '-6', '-5', '-4', '-3', '-2', '-1', '=', '+1', '+2', '+3', '+4', '+5', '+6'].includes(String(contract.result || ''));
  }

  function computeBoardResults(matchData) {
    const data = matchData || {};
    const boardsCount = Number(data.boardsCount) || 8;
    const boards = data.boards || {};
    const rows = [];
    let totalTeamAImp = 0;
    let totalTeamBImp = 0;

    for (let board = 1; board <= boardsCount; board++) {
      const entry = boards[board] || {};
      const table1 = entry.t1;
      const table2 = entry.t2;
      const hasT1 = isCompleteContract(table1);
      const hasT2 = isCompleteContract(table2);
      const score1 = hasT1 ? scoring.contractToScore(table1, board) : null;
      const score2 = hasT2 ? scoring.contractToScore(table2, board) : null;

      let teamAImp = null;
      let teamBImp = null;
      if (hasT1 && hasT2 && score1 !== null && score2 !== null) {
        const signedTeamAImp = scoring.impFromDiff(score1 - score2);
        teamAImp = Math.max(0, signedTeamAImp);
        teamBImp = Math.max(0, -signedTeamAImp);
        totalTeamAImp += teamAImp;
        totalTeamBImp += teamBImp;
      }

      rows.push({
        board,
        meta: scoring.getBoardMeta(board),
        table1,
        table2,
        hasT1,
        hasT2,
        score1,
        score2,
        teamAImp,
        teamBImp,
      });
    }

    return {
      boardsCount,
      rows,
      totalTeamAImp,
      totalTeamBImp,
    };
  }

  return { isCompleteContract, computeBoardResults };
});
