import { ZxcvbnFactory } from "@zxcvbn-ts/core";
import * as zxcvbnCommonPackage from "@zxcvbn-ts/language-common";
import * as zxcvbnEnPackage from "@zxcvbn-ts/language-en";
import { MIN_ADMIN_PASSWORD_LENGTH } from "@/lib/seed-env";

let engine: ZxcvbnFactory | null = null;

function getPasswordStrengthEngine(): ZxcvbnFactory {
  if (!engine) {
    engine = new ZxcvbnFactory({
      translations: zxcvbnEnPackage.translations,
      graphs: zxcvbnCommonPackage.adjacencyGraphs,
      dictionary: {
        ...zxcvbnCommonPackage.dictionary,
        ...zxcvbnEnPackage.dictionary,
      },
    });
  }
  return engine;
}

export interface PasswordStrengthResult {
  ok: boolean;
  score: number;
  reason?: string;
}

export function evaluatePasswordStrength(
  password: string,
  userInputs: string[] = [],
): PasswordStrengthResult {
  if (password.length < MIN_ADMIN_PASSWORD_LENGTH) {
    return {
      ok: false,
      score: 0,
      reason: `New password must be at least ${MIN_ADMIN_PASSWORD_LENGTH} characters.`,
    };
  }

  const normalizedInputs = userInputs
    .flatMap((entry) => entry.split(/[@._\-\s]+/))
    .map((part) => part.trim().toLowerCase())
    .filter((part) => part.length >= 3);

  const check = getPasswordStrengthEngine().check(password, normalizedInputs);
  if (check.score < 3) {
    const suggestion =
      check.feedback.warning ||
      check.feedback.suggestions[0] ||
      "Use a longer passphrase with unrelated words or mixed characters.";
    return {
      ok: false,
      score: check.score,
      reason: `Password is too weak: ${suggestion}`,
    };
  }

  return { ok: true, score: check.score };
}
