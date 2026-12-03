import { Migration } from '../migrator';

/**
 * Draft PDFs each self-employed user downloaded, per calendar quarter (by the day in mainland
 * Spain): the free plan downloads one a quarter. The old total (autonomo_pdfs) has no date, so it
 * does not count against any quarter: it is only kept for the data export.
 */
export const autonomoQuarterPdfs: Migration = {
  version: 50,
  name: 'self-employed draft PDFs per quarter',
  up(db) {
    db.exec(`
      CREATE TABLE autonomo_quarter_pdfs (
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        year    INTEGER NOT NULL,
        quarter INTEGER NOT NULL,
        uses    INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (user_id, year, quarter)
      );
    `);
  },
};
