import { platformDb } from "../../../config/database";

export async function listAuthChallenges(limit = 50) {
  return platformDb
    .selectFrom("auth_challenges as ac")
    .leftJoin("colleges as c", "c.id", "ac.college_id")
    .select([
      "ac.id",
      "ac.challenge_type",
      "c.name as college_name",
      "ac.attempt_count",
      "ac.max_attempts",
      "ac.status",
      "ac.expires_at",
      "ac.created_at",
    ])
    .orderBy("ac.created_at", "desc")
    .limit(limit)
    .execute();
}

export async function listOauthAttempts(limit = 50) {
  return platformDb
    .selectFrom("oauth_login_attempts as oa")
    .leftJoin("colleges as c", "c.id", "oa.college_id")
    .leftJoin("auth_providers as ap", "ap.id", "oa.provider_id")
    .select([
      "oa.id",
      "c.name as college_name",
      "ap.provider_code as provider",
      "oa.status",
      "oa.expires_at",
      "oa.created_at",
    ])
    .orderBy("oa.created_at", "desc")
    .limit(limit)
    .execute();
}
