(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MatchShare = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function formatShareContract(contract, complete, score) {
    if (!complete) return '—';
    if (contract.level === 'PASS') return 'PAS';
    const strainSymbols = { C: '♣', D: '♦', H: '♥', S: '♠', NT: 'NT' };
    const strainSym = strainSymbols[contract.strain] || contract.strain;
    let text = `${contract.level}${strainSym}${contract.dbl ? contract.dbl.toLowerCase() : ''}`;
    if (contract.decl) text += ` ${contract.decl}`;
    let resultStr = contract.result !== undefined && contract.result !== null ? contract.result : '—';
    if (resultStr !== '—' && resultStr !== '=' && !resultStr.startsWith('+') && !resultStr.startsWith('-')) {
      resultStr = '+' + resultStr;
    }
    text += ` ${resultStr}`;
    text += score !== null && score !== undefined ? ` (${score})` : ' (—)';
    return text;
  }

  function buildMatchShareText(input) {
    const d = input.duplicate;
    const summary = input.summary;
    const rows = input.rows;
    const lang = input.lang === 'en' ? 'en' : 'pl';
    const t = input.t;

    const teamA = d.teamA || t('common.teamA');
    const teamB = d.teamB || t('common.teamB');
    const boardsCount = Number(d.boardsCount) || 8;

    const columnValues = [[], [], [], [], []];
    columnValues[0].push('Rozd');
    columnValues[1].push('Stol 1');
    columnValues[2].push('Stol 2');
    columnValues[3].push('IMP A');
    columnValues[4].push('Imp B');

    const vulShort = { none: '-', NS: 'NS', EW: 'EW', both: 'both' };
    const dataCells = [];
    for (const row of rows) {
      const boardNum = ((row.board - 1) % 16) + 1;
      const vulnerability = row.meta.vulnerability || 'none';
      const vulShortLabel = vulShort[vulnerability] || '-';
      const firstCol = `${boardNum} ${vulShortLabel}/${row.meta.dealer}`;
      const share1 = formatShareContract(row.table1, row.hasT1, row.score1);
      const share2 = formatShareContract(row.table2, row.hasT2, row.score2);
      const rowImpA = row.teamAImp === null ? '' : row.teamAImp;
      const rowImpB = row.teamBImp === null ? '' : row.teamBImp;

      columnValues[0].push(firstCol);
      columnValues[1].push(share1);
      columnValues[2].push(share2);
      columnValues[3].push(rowImpA.toString());
      columnValues[4].push(rowImpB.toString());
      dataCells.push({ firstCol, share1, share2, rowImpA, rowImpB });
    }

    const colWidths = columnValues.map(col => {
      let maxLen = 0;
      for (const val of col) maxLen = Math.max(maxLen, val.length);
      return maxLen + 2;
    });

    const tableRows = [];
    const headerCells = ['Rozd', 'Stol 1', 'Stol 2', 'IMP A', 'Imp B'];
    tableRows.push(headerCells.map((cell, i) => cell.padEnd(colWidths[i])).join(' | '));
    tableRows.push(colWidths.map(w => '-'.repeat(w)).join(' | '));
    for (const row of dataCells) {
      tableRows.push([
        row.firstCol.padEnd(colWidths[0]),
        row.share1.padEnd(colWidths[1]),
        row.share2.padEnd(colWidths[2]),
        row.rowImpA.toString().padEnd(colWidths[3]),
        row.rowImpB.toString().padEnd(colWidths[4]),
      ].join(' | '));
    }

    const dLine = d.createdAt ? new Date(d.createdAt) : null;
    const locale = lang === 'en' ? 'en-GB' : 'pl-PL';
    const lines = [];
    lines.push('```');
    lines.push(`ePierniczek — ${teamA} vs ${teamB}`);
    const dateStr = dLine ? dLine.toLocaleDateString(locale, { weekday: 'long', month: '2-digit', day: '2-digit' }) : t('common.none');
    lines.push(`Data: ${dateStr}`);
    lines.push(`${lang === 'en' ? 'Game' : 'Gra'}: Duplicate · ${boardsCount} ${t('common.boards')}`);
    lines.push('');
    lines.push(lang === 'en' ? 'Players:' : 'Zawodnicy:');
    const p1 = d.players?.t1 || {};
    const p2 = d.players?.t2 || {};
    lines.push(`${t('match.table1')} (${teamA} NS / ${teamB} EW): N: ${p1.N || t('common.none')} S: ${p1.S || t('common.none')} E: ${p1.E || t('common.none')} W: ${p1.W || t('common.none')}`);
    lines.push(`${t('match.table2')} (${teamA} EW / ${teamB} NS): N: ${p2.N || t('common.none')} S: ${p2.S || t('common.none')} E: ${p2.E || t('common.none')} W: ${p2.W || t('common.none')}`);
    lines.push('');
    lines.push(lang === 'en' ? 'Boards:' : 'Rozdania:');
    for (const row of tableRows) lines.push(row);
    const summaryLabel = lang === 'en' ? 'Summary' : 'Podsumowanie';
    const completedLabel = lang === 'en' ? 'boards completed' : 'rozdań ukończonych';
    lines.push(`${summaryLabel}: ${ summary.playedCount }/${ boardsCount } ${ completedLabel }; ${ Math.abs(summary.diff) } IMP dla ${summary.diff >= 0 ? teamA : teamB}; VP: ${summary.vpA.toFixed(1)} / ${ summary.vpB}`);
    lines.push('```');
    return lines.join('\n');
  }

  return { buildMatchShareText };
});
