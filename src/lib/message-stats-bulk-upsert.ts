import { Prisma } from "@prisma/client";

type Sql = Prisma.Sql;

const COLS = [
  "globalHash",
  "userId",
  "application",
  "role",
  "date",
  "projectHash",
  "conversationHash",
  "localHash",
  "uuid",
  "sessionName",
  "inputTokens",
  "outputTokens",
  "cacheCreationTokens",
  "cacheReadTokens",
  "cachedTokens",
  "reasoningTokens",
  "cost",
  "model",
  "toolCalls",
  "fileTypes",
  "terminalCommands",
  "fileSearches",
  "fileContentSearches",
  "filesRead",
  "filesAdded",
  "filesEdited",
  "filesDeleted",
  "linesRead",
  "linesEdited",
  "linesAdded",
  "linesDeleted",
  "bytesRead",
  "bytesAdded",
  "bytesEdited",
  "bytesDeleted",
  "codeLines",
  "docsLines",
  "dataLines",
  "mediaLines",
  "configLines",
  "otherLines",
  "todosCreated",
  "todosCompleted",
  "todosInProgress",
  "todoWrites",
  "todoReads",
] as const;

type Col = (typeof COLS)[number];

export type MessageStatsUpsertRow = Record<Col, unknown>;

const INSERT_COLUMNS_SQL = Prisma.raw(COLS.map((c) => `"${c}"`).join(","));

// globalHash is the conflict key and userId says who owns the row; neither
// changes on update.
const UPDATE_COLS = COLS.filter((c) => c !== "globalHash" && c !== "userId");

const UPDATE_SET_SQL = Prisma.raw(
  UPDATE_COLS.map((c) => `"${c}" = EXCLUDED."${c}"`).join(",")
);

const STORED_ROW_SQL = Prisma.raw(
  UPDATE_COLS.map((c) => `"message_stats"."${c}"`).join(",")
);
const INCOMING_ROW_SQL = Prisma.raw(
  UPDATE_COLS.map((c) => `EXCLUDED."${c}"`).join(",")
);

/**
 * Inserts new messages and overwrites ones the same user uploaded before, so
 * a re-upload from a newer CLI replaces costs and token counts priced by an
 * older one.
 *
 * globalHash is unique across all users, so the update only applies to rows
 * owned by the uploader: a hash that belongs to someone else is left alone
 * and the incoming row is dropped. Rows whose values haven't changed are
 * skipped, so re-sending the same data doesn't rewrite it. The statement
 * returns the number of rows inserted or updated.
 */
export function bulkUpsertMessageStatsSql(rows: MessageStatsUpsertRow[]) {
  const valuesSql: Sql[] = rows.map(
    (row) =>
      Prisma.sql`(${Prisma.join(
        COLS.map((col) => Prisma.sql`${row[col]}`),
        ","
      )})`
  );

  return Prisma.sql`
    INSERT INTO "message_stats" (${INSERT_COLUMNS_SQL})
    VALUES ${Prisma.join(valuesSql, ",")}
    ON CONFLICT ("globalHash") DO UPDATE SET ${UPDATE_SET_SQL}
    WHERE "message_stats"."userId" = EXCLUDED."userId"
      AND (${STORED_ROW_SQL}) IS DISTINCT FROM (${INCOMING_ROW_SQL})
  `;
}
