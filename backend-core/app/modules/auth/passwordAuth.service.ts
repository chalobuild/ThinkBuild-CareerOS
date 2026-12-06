import crypto from "crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import {z} from "zod";
import { config } from "../../config/config";
import { platformDb } from "../../config/database";

const sha256 = (v: string) => crypto.createHash("sha256").update(v).digest('hex');
const emailHmac = (email: string)=> crypto.createHmac("sha256", config.HMAC_SECRET).update(email.trim().toLowerCase()).digest('hex');

export const userLoginSchema = z.object({
    email: z.email(),
    password: z.string().min(8),
    collegeId: z.uuid().optional()
});


export async function loginWithPassword(rawInput: z.input<typeof userLoginSchema>, meta: {ipAddress?: string, userAgent?: string}){
    const input = userLoginSchema.parse(rawInput);
    const lookup = emailHmac(input.email);

    const identifier = await platformDb
    .selectFrom("identity_identifiers as ii")
    .innerJoin("identities as i", "i.id", 'ii.identity_id')
    .select(['i.id as identity_id', 'i.status', 'i.deleted_at'])
    .where('ii.identifier_type', '=', 'email')
    .where('ii.lookup_hmac', '=', lookup)
    .where('ii.revoked_at', 'is', null)
    .executeTakeFirst();

    if(!identifier || identifier.status !== 'active' || identifier.deleted_at !== null){
        throw new Error("Invalid email or password");
    }


    const cred = await platformDb
    .selectFrom("identity_credentials")
    .select(['id', 'credential_hash'])
    .where('identity_id', '=', identifier.identity_id)
    .where('credential_type', '=', "password")
    .where('revoked_at', 'is', null)
    .executeTakeFirst();


    if(!cred || !(await bcrypt.compare(input.password, cred.credential_hash))){
        throw new Error("Invalid email or password")
    }

    let membershipQuery = platformDb
    .selectFrom('identity_tenants')
    .selectAll()
    .where("identity_id", '=', identifier.identity_id)
    .where('status', '=', 'active')
    .where('suspended_at', 'is', null)

    if(input.collegeId){
        membershipQuery = membershipQuery.where('college_id', '=', input.collegeId);
    }

    const memberships = await membershipQuery.execute();
    if(memberships.length === 0){
        throw new Error("No active college membership found")
    }

    const active = memberships[0];
    const session = await platformDb
    .insertInto('auth_sessions')
    .values({
        identity_id: identifier.identity_id,
        membership_id: active.id,
        session_context: 'tenant',
        authentication_method: 'password',
        mfa_verified: true,
        ip_address: meta.ipAddress || null,
        user_agent: meta.userAgent || null,
        status: 'active',
        expires_at: new Date(Date.now() + 8 *60*60*1000) 
    })
    .returning('id')
    .executeTakeFirstOrThrow();


    const rawRefreshToken = crypto.randomBytes(48).toString('base64url')
    await platformDb.insertInto('refresh_tokens')
    .values({
        session_id: session.id,
        token_family_id: crypto.randomUUID(),
        token_hash: sha256(rawRefreshToken),
        expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    })
    .execute();

    await platformDb
    .updateTable('identity_credentials')
    .set({ last_used_at: new Date() })
    .where("id", '=', cred.id)
    .execute();

    await platformDb
    .insertInto("auth_audit_logs")
    .values({
        identity_id: identifier.identity_id,
        college_id: active.college_id ?? null,
        session_id: session.id,
        event_type: 'login',
        event_status: 'success',
        ip_address: meta.ipAddress || null,
        user_agent: meta.userAgent || null,
        correlation_id: crypto.randomUUID(),
        metadata: JSON.stringify({ method: "password" })
    })
    .execute();

    const accessToken = jwt.sign(
        {
            sub: identifier.identity_id,
            sid: session.id,
            cid: active.college_id,
            tid: active.tenant_user_id,
            ctx: 'tenant',
            amr: 'password',
            mfa: true,
        },
        config.JWT_SECRET,
        { expiresIn: '2h' }
    );

    return {
        accessToken,
        refreshToken: rawRefreshToken,
        collegeId: active.college_id,
        availableColleges: memberships.map((m)=> m.college_id)
    };
}


export async function rotateRefreshToken(rawRefreshToken: string){
    const tokenHash = sha256(rawRefreshToken);
    return platformDb.transaction().execute(async(tx)=>{
        const existing = await tx.selectFrom("refresh_tokens").selectAll().where("token_hash", '=', tokenHash)
        .executeTakeFirst();

        if(!existing || existing.revoked_at !== null || existing.expires_at < new Date()){
            throw new Error("Invalid or expired refresh token");
        }


        if(existing.consumed_at !== null){
            await tx.updateTable("refresh_tokens")
            .set({ revoked_at: new Date() })
            .where('token_family_id', '=', existing.token_family_id)
            .execute();

            throw new Error("Refresh token reuse detected");
        }

        const session = await tx.selectFrom("auth_sessions as s")
        .innerJoin("identity_tenants as it", 'it.id', 's.membership_id')
        .select([
            's.id',
            's.identity_id',
            's.status',
            "s.revoked_at",
            's.expires_at',
            's.mfa_verified',
            's.authentication_method',
            'it.college_id',
            'it.tenant_user_id'
        ])
        .where('s.id', '=', existing.session_id)
        .executeTakeFirst();


        if(!session || session.status !== 'active' || session.revoked_at !== null || session.expires_at < new Date()){
            throw new Error("Session expired or revoked");
        }

        await tx.updateTable('refresh_tokens')
        .set({ consumed_at: new Date() })
        .where('id', '=', existing.id)
        .execute();


        const nextRaw = crypto.randomBytes(48).toString('base64url');
        await tx.insertInto('refresh_tokens').values({
            session_id: session.id,
            parent_token_id: existing.id,
            token_family_id: existing.token_family_id,
            token_hash: sha256(nextRaw),
            expires_at: new Date(Date.now() + 30 * 60 * 60 * 1000)
        })
        .execute();

        const accessToken = jwt.sign(
            {
                sub: session.identity_id,
                sid: session.id,
                cid: session.college_id,
                tid: session.tenant_user_id,
                ctx: 'tenant',
                amr: session.authentication_method,
                mfa: session.mfa_verified
            },
            config.JWT_SECRET,
            { expiresIn: '2h' }
        );

        return { accessToken, refreshToken: nextRaw }
    });
}


export async function logoutTenantSession(
  identityId: string,
  sessionId: string,
  meta: { ipAddress?: string; userAgent?: string } = {}
) {
  const now = new Date();
  await platformDb.transaction().execute(async (tx) => {
    await tx
      .updateTable("auth_sessions")
      .set({ status: "revoked", revoked_at: now })
      .where("id", "=", sessionId)
      .where("identity_id", "=", identityId)
      .execute();

    await tx
      .updateTable("refresh_tokens")
      .set({ revoked_at: now })
      .where("session_id", "=", sessionId)
      .where("revoked_at", "is", null)
      .execute();

    await tx
      .insertInto("auth_audit_logs")
      .values({
        identity_id: identityId,
        session_id: sessionId,
        event_type: "logout",
        event_status: "success",
        ip_address: meta.ipAddress ?? null,
        user_agent: meta.userAgent ?? null,
        correlation_id: crypto.randomUUID(),
        metadata: JSON.stringify({}),
      })
      .execute();
  });

  return { loggedOut: true };
}

export async function switchTenantSession(input: {
  identityId: string;
  sessionId: string;
  targetCollegeId: string;
  authMethod: string;
}) {
  const membership = await platformDb
    .selectFrom("identity_tenants")
    .select(["id", "college_id", "tenant_user_id", "status", "suspended_at"])
    .where("identity_id", "=", input.identityId)
    .where("college_id", "=", input.targetCollegeId)
    .executeTakeFirst();

  if (!membership || membership.status !== "active" || membership.suspended_at !== null) {
    throw new Error("No active membership found for target college");
  }

  await platformDb
    .updateTable("auth_sessions")
    .set({ membership_id: membership.id, last_active_at: new Date() })
    .where("id", "=", input.sessionId)
    .where("identity_id", "=", input.identityId)
    .execute();

  const accessToken = jwt.sign(
    {
      sub: input.identityId,
      sid: input.sessionId,
      cid: membership.college_id,
      tid: membership.tenant_user_id,
      ctx: "tenant",
      amr: input.authMethod,
      mfa: true,
    },
    config.JWT_SECRET,
    { expiresIn: "2h" }
  );

  return {
    accessToken,
    collegeId: membership.college_id,
    tenantUserId: membership.tenant_user_id,
  };
}