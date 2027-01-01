(function (root, factory) {
  const api = factory(typeof module === 'object' && module.exports
    ? require('../scoring.js')
    : root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else Object.assign(root, api);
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

  function calculateMatchSummary(matchData) {
    const data = matchData || {};
    const boardsCount = Number(data.boardsCount) || 8;
    const vpScale = Number(data.vpScale) || 20;
    const boards = data.boards || {};
    let playedCount = 0;
    let impA = 0;
    let impB = 0;

    for (let board = 1; board <= boardsCount; board++) {
      const entry = boards[board];
      if (!entry) continue;
      const table1 = entry.t1;
      const table2 = entry.t2;
      if (!isCompleteContract(table1) || !isCompleteContract(table2)) continue;
      const score1 = scoring.contractToScore(table1, board);
      const score2 = scoring.contractToScore(table2, board);
      if (score1 === null || score2 === null) continue;

      playedCount++;
      const signedImpA = scoring.impFromDiff(score1 - score2);
      impA += Math.max(0, signedImpA);
      impB += Math.max(0, -signedImpA);
    }

    const diff = impA - impB;
    const vpA = scoring.vpFromImpDiff(diff, boardsCount, vpScale);

    return {
      boardsCount,
      vpScale,
      playedCount,
      impA,
      impB,
      diff,
      vpA,
      vpB: vpScale - vpA
    };
  }

  return { calculateMatchSummary };
});
