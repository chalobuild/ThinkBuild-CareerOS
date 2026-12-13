import type { Insertable, Kysely, Selectable } from "kysely";
import { z } from "zod";

import type {
  CollegeSsoAllowedDomainsTable,
  PlatformDatabase,
} from "../../../database";

export type CollegeSsoAllowedDomain =
  Selectable<CollegeSsoAllowedDomainsTable>;

const collegeSsoAllowedDomainSchema = z.object({
  policy_id: z.uuid(),
  domain_id: z.uuid(),
  college_id: z.uuid(),
}).strict();

const collegeSsoAllowedDomainPolicySchema = z.uuid().optional();

const collegeSsoAllowedDomainKeySchema = z.object({
  policy_id: z.uuid(),
  domain_id: z.uuid(),
}).strict();

export type CreateCollegeSsoAllowedDomainInput = z.input<
  typeof collegeSsoAllowedDomainSchema
>;

export function createCollegeSsoAllowedDomainsService(
  db: Kysely<PlatformDatabase>,
) {
  return {
    async create(
      input: CreateCollegeSsoAllowedDomainInput,
    ): Promise<CollegeSsoAllowedDomain> {
      const parsed = collegeSsoAllowedDomainSchema.parse(input);
      const values: Insertable<CollegeSsoAllowedDomainsTable> = parsed;
      return db
        .insertInto("college_sso_allowed_domains")
        .values(values)
        .returningAll()
        .executeTakeFirstOrThrow();
    },

    async list(policyId?: string): Promise<CollegeSsoAllowedDomain[]> {
      const policy_id = collegeSsoAllowedDomainPolicySchema.parse(policyId);
      let query = db.selectFrom("college_sso_allowed_domains").selectAll();
      if (policy_id !== undefined) {
        query = query.where("policy_id", "=", policy_id);
      }
      return query.orderBy("policy_id").orderBy("domain_id").execute();
    },

    async delete(
      policyId: string,
      domainId: string,
    ): Promise<CollegeSsoAllowedDomain> {
      const key = collegeSsoAllowedDomainKeySchema.parse({
        policy_id: policyId,
        domain_id: domainId,
      });
      const deleted = await db
        .deleteFrom("college_sso_allowed_domains")
        .where("policy_id", "=", key.policy_id)
        .where("domain_id", "=", key.domain_id)
        .returningAll()
        .executeTakeFirst();
      if (!deleted) {
        throw new Error("College SSO allowed domain was not found");
      }
      return deleted;
    },
  };
}
