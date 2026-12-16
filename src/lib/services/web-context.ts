import "server-only";
import { invalidatePortfolioTags } from "@/lib/cache-tags";
import type { SessionTokenPayload } from "@/lib/auth";
import type {
  ServiceActor,
  ServiceExecutionContext,
} from "@/lib/services/context";

export function toWebActor(session: SessionTokenPayload): ServiceActor {
  return {
    actorId: session.sub,
    email: session.email,
    source: "web",
  };
}

export function toWebContext(
  session: SessionTokenPayload,
): ServiceExecutionContext {
  return {
    actor: toWebActor(session),
    invalidate: invalidatePortfolioTags,
  };
}
