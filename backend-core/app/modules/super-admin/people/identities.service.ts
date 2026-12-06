import crypto from "node:crypto";
import { config } from "../../../config/config";
import { platformDb } from "../../../config/database";
import { computeEmailHmac } from "../../../utils/computeHmac.helper";


export async function listIdentities(limit = 50) {
  return platformDb
    .selectFrom("identities as i")
    .leftJoin("identity_tenants as it", "it.identity_id", "i.id")
    .select((eb) => [
      "i.id",
      "i.first_name",
      "i.last_name",
      "i.status",
      "i.last_login_at",
      eb.fn.count<string>("it.id").as("colleges_count"),
    ])
    .where("i.deleted_at", "is", null)
    .groupBy(["i.id", "i.first_name", "i.last_name", "i.status", "i.last_login_at"])
    .orderBy("i.created_at", "desc")
    .limit(limit)
    .execute();
}

export async function lookupIdentityByExactEmail(email: string) {
  const lookupHmac = computeEmailHmac(email);
  return platformDb
    .selectFrom("identity_identifiers as ii")
    .innerJoin("identities as i", "i.id", "ii.identity_id")
    .select(["i.id", "i.first_name", "i.last_name", "i.status", "i.last_login_at"])
    .where("ii.identifier_type", "=", "email")
    .where("ii.lookup_hmac", "=", lookupHmac)
    .where("ii.revoked_at", "is", null)
    .where("i.deleted_at", "is", null)
    .executeTakeFirst();
}

export async function updateIdentityStatus(
  identityId: string,
  status: "active" | "suspended"
) {
  const updated = await platformDb
    .updateTable("identities")
    .set({ status, updated_at: new Date() })
    .where("id", "=", identityId)
    .where("deleted_at", "is", null)
    .returning(["id", "first_name", "last_name", "status"])
    .executeTakeFirst();

  if (!updated) throw new Error(`Identity '${identityId}' not found`);
  return updated;
}
