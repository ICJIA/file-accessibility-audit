/**
 * The highest all-time count of checks this server has shown, in a file
 * OUTSIDE the database (0600). If the database ever answers with less, it was
 * replaced or damaged, and /status reports "check_count" rather than quietly
 * showing the smaller number. One whole number; nothing else is stored.
 *
 * After a loss that cannot be repaired, the operator deletes the file
 * (docs/database-backups.md).
 */
import { closeSync, openSync, readFileSync, renameSync, writeSync } from "node:fs";

export interface CheckCountMark {
  /** Record a reading. False when it is below an earlier one. */
  ok(total: number): boolean;
}

export function createCheckCountMark(file: string): CheckCountMark {
  function read(): number {
    try {
      const n: unknown = JSON.parse(readFileSync(file, "utf8"));
      return typeof n === "number" && Number.isSafeInteger(n) && n >= 0 ? n : 0;
    } catch {
      return 0;
    }
  }
  let warned = false;
  let mark = read();
  return {
    ok(total) {
      if (total < mark) {
        // The operator may have deleted the file since: only then read again.
        mark = read();
        if (total < mark) {
          if (!warned) console.error(`[check-count] ${total} is below ${mark}, already shown`);
          warned = true;
          return false;
        }
      }
      warned = false;
      if (total > mark) {
        try {
          const fd = openSync(`${file}.tmp`, "w", 0o600);
          try {
            writeSync(fd, JSON.stringify(total));
          } finally {
            closeSync(fd);
          }
          renameSync(`${file}.tmp`, file);
        } catch (err) {
          console.error("[check-count] could not save:", (err as NodeJS.ErrnoException).code);
        }
        mark = total;
      }
      return true;
    },
  };
}
