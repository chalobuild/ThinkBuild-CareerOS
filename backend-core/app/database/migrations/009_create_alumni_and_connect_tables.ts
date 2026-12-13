import { sql, type Kysely } from "kysely";

import type { TenantDatabase } from "../tenant";

export async function up(db: Kysely<TenantDatabase>): Promise<void> {
    await db.insertInto('user_categories')
    .values({
        name:"Alumni",
        code:"alumni",
        description:"Graduated students participating in mentorship and referrals",
        is_system_category: true,
        status: 'active'
    })
    .onConflict((oc)=> oc.column("code").doNothing())
    .execute();


    await db.insertInto('roles')
    .values({
        name:"Alumni Mentor",
        code:"alumni",
        description: 'Alumni role for Connect mentorship, requests, and 1 on 1 chats',
        is_system_role: true,
        is_editable: false,
        status: 'active'
    })
    .onConflict((oc)=> oc.column('code').doNothing())
    .execute();

    // Alumni Profiles (1:1 wuth users)
    await db.schema
    .createTable('alumni_profiles')
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn('created_at', 'timestamptz', (c)=>c.notNull().defaultTo(sql`now()`))
    .addColumn('updated_at', "timestamptz", (c)=>c.notNull().defaultTo(sql`now()`))
    .addColumn('user_id', 'uuid', (c)=> c.notNull().references('users.id'))
    .addColumn('degree', 'text')
    .addColumn('graduation_year', 'integer', (c)=>c.notNull())
    .addColumn('current_company', 'text')
    .addColumn('current_role', 'text')
    .addColumn('open_to_requests', 'boolean', (c)=>c.notNull().defaultTo(true))
    .addColumn('monthly_request_limit', 'integer', (c)=> c.notNull().defaultTo(4))
    .addColumn('typical_reply_days', 'integer', (c)=> c.notNull().defaultTo(3))
    .addColumn('mentorship_topics', 'jsonb', (c)=>c.notNull().defaultTo(sql`'[]'::jsonb`))
    .addColumn('verification_status', 'text', (c)=> c.notNull().defaultTo('pending'))
    .addColumn("chat_access_status", "text", (c) => c.notNull().defaultTo("active"))
    .addColumn("status", "text", (c) => c.notNull().defaultTo("active"))
    .addColumn("deleted_at", "timestamptz")
    .addUniqueConstraint("alumni_profiles_user_id_key", ["user_id"])
    .execute();

      await db.schema
    .createTable("connection_requests")
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("student_user_id", "uuid", (c) => c.notNull().references("users.id"))
    .addColumn("alumni_user_id", "uuid", (c) => c.notNull().references("users.id"))
    .addColumn("help_topic", "text", (c) => c.notNull())
    .addColumn("note", "text", (c) => c.notNull())
    .addColumn("share_name_degree", "boolean", (c) => c.notNull().defaultTo(true))
    .addColumn("share_readiness_skills", "boolean", (c) => c.notNull().defaultTo(true))
    .addColumn("share_resume", "boolean", (c) => c.notNull().defaultTo(false))
    .addColumn("resume_version_id", "uuid")
    .addColumn("status", "text", (c) => c.notNull().defaultTo("pending"))
    .addColumn("responded_at", "timestamptz")
    .execute();

    await db.schema
    .createIndex('connection_requests_alumni_status_idx')
    .on("connection_requests")
    .columns(['alumni_user_id', 'status'])
    .execute();


    await db.schema
    .createIndex('connection_requests_student_created_idx')
    .on('connection_requests')
    .columns(['student_user_id', 'created_at'])
    .execute();


    await db.schema
    .createTable('connection_threads')
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("request_id", "uuid", (c) =>
      c.notNull().references("connection_requests.id")
    )
    .addColumn("student_user_id", "uuid", (c) => c.notNull().references("users.id"))
    .addColumn("alumni_user_id", "uuid", (c) => c.notNull().references("users.id"))
    .addColumn("status", "text", (c) => c.notNull().defaultTo("active"))
    .addColumn("last_message_at", "timestamptz")
    .addUniqueConstraint("connection_threads_request_id_key", ["request_id"])
    .execute();

    await db.schema
    .createTable("connection_messages")
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("thread_id", "uuid", (c) =>
      c.notNull().references("connection_threads.id")
    )
    .addColumn("sender_user_id", "uuid", (c) => c.notNull().references("users.id"))
    .addColumn("body", "text", (c) => c.notNull())
    .addColumn("is_auto_flagged", "boolean", (c) => c.notNull().defaultTo(false))
    .execute();

    await db.schema
    .createIndex("connection_messages_thread_created_idx")
    .on("connection_messages")
    .columns(["thread_id", "created_at"])
    .execute();



    await db.schema
    .createTable("mentorship_sessions")
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("thread_id", "uuid", (c) =>
      c.notNull().references("connection_threads.id")
    )
    .addColumn("offered_by_user_id", "uuid", (c) => c.notNull().references("users.id"))
    .addColumn("scheduled_at", "timestamptz", (c) => c.notNull())
    .addColumn("duration_minutes", "integer", (c) => c.notNull().defaultTo(20))
    .addColumn("meeting_mode", "text", (c) => c.notNull().defaultTo("video_call"))
    .addColumn("meeting_url", "text")
    .addColumn("status", "text", (c) => c.notNull().defaultTo("offered"))
    .execute();


    await db.schema
    .createTable("connection_flags")
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("thread_id", "uuid", (c) =>
      c.notNull().references("connection_threads.id")
    )
    .addColumn("flagged_message_id", "uuid", (c) =>
      c.notNull().references("connection_messages.id")
    )
    .addColumn("source", "text", (c) => c.notNull())
    .addColumn("reason", "text", (c) => c.notNull())
    .addColumn("severity", "text", (c) => c.notNull())
    .addColumn("status", "text", (c) => c.notNull().defaultTo("open"))
    .addColumn("resolution_action", "text")
    .addColumn("resolution_note", "text")
    .addColumn("resolved_by_identity_id", "uuid")
    .addColumn("resolved_at", "timestamptz")
    .execute();

    await db.schema
    .createIndex("connection_flags_status_severity_idx")
    .on("connection_flags")
    .columns(["status", "severity", "created_at"])
    .execute();
}

export async function down(db: Kysely<TenantDatabase>): Promise<void>{
    const tables = ['connection_flags', 'mentorship_sessions', 'connection_messages', 'connection_threads', 'connection_requests', 'alumni_profiles'] as const;

    for(const table of tables){
        await db.schema.dropTable(table).ifExists().execute();
    }
}