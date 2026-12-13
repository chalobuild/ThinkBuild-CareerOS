import {
  type Insertable,
  type Kysely,
  type Selectable,
  type Updateable,
} from "kysely";
import { z } from "zod";
import type { DatabaseClustersTable, PlatformDatabase } from "../../../database";

const databaseClusterSchema = z.object({
    name: z.string().trim().min(1).max(255),
    cloud_provider: z.string().trim().min(1).max(255),
    region: z.string().trim().min(1).max(255),
    host: z.string().trim().min(1).max(255),
    port: z.number().int().default(5432),
    max_tenants: z.number().int(),
    status: z.string().trim().min(1).max(255).default("active"),
});

const updateDatabaseClusterSchema = databaseClusterSchema.partial().refine((fields)=> Object.keys(fields).length > 0, {
    message: "At least one cluster field must be provided to update"
});

const listDatabaseClusterSchema = z.object({
    cloud_provider: z.string().min(1).max(255).optional(),
    status: z.string().min(1).max(255).optional(),
    limit: z.number().int().min(1).max(100).default(50),
    offset: z.number().int().min(0).default(0),
});

const providerChangeObject = z.object({
    cloud_provider: z.string().trim().min(1).max(255),
    host: z.string().trim().min(6).max(255),
    port: z.number().int().min(1).max(65535),
    region: z.string().trim().min(1).max(255),
}).partial().refine(
    (fields) => Object.values(fields).every((value) => value !== undefined),
    { message: "Provider, host, port, and region must be provided together" },
);

export type CreateDatabaseClusterInput = z.infer<typeof databaseClusterSchema>;
export type UpdateDatabaseClusterInput = z.infer<typeof updateDatabaseClusterSchema>;
export type ListDatabaseClusterOptions = z.input<typeof listDatabaseClusterSchema>;
export type DatabaseCluster = Selectable<DatabaseClustersTable>;
export type ProviderChangeObject = z.input<typeof providerChangeObject>;

export class DatabaseClusterNotFoundError extends Error {
    constructor(id: string){
        super(`DB Cluster ${id} was not found`);
        this.name = 'DatabaseClusterNotFoundError';
    }
};

export function databaseClusterService(db: Kysely<PlatformDatabase>){
    return {
        async create(input: CreateDatabaseClusterInput): Promise<DatabaseCluster>{
            const dbCluster = databaseClusterSchema.parse(input);
            const values: Insertable<DatabaseClustersTable> = {
                name: dbCluster.name,
                cloud_provider: dbCluster.cloud_provider,
                region: dbCluster.region,
                host: dbCluster.host,
                port: dbCluster.port,
                max_tenants: dbCluster.max_tenants,
                status: dbCluster.status
            }

            return db
            .insertInto("database_clusters")
            .values(values)
            .returningAll()
            .executeTakeFirstOrThrow()
        },


        async getById(id: string): Promise<DatabaseCluster> {
            const dbCluster = await db
              .selectFrom("database_clusters")
              .selectAll()
              .where("id", "=", id)
              .executeTakeFirst();
            if(!dbCluster){
                throw new DatabaseClusterNotFoundError(id);
            }
            return dbCluster;
        },


        async list(options: ListDatabaseClusterOptions = {}):Promise<DatabaseCluster[]>{
            const { status, limit, offset, cloud_provider } = listDatabaseClusterSchema.parse(options);
            let query = db.selectFrom("database_clusters").selectAll();
            if(status !== undefined){
                query = query.where("status", "=", status);
            }

            if(cloud_provider !== undefined){
                query = query.where('cloud_provider', '=', cloud_provider);
            }

            return query
              .orderBy("name")
              .orderBy("id")
              .limit(limit)
              .offset(offset)
              .execute();
        },

        async update(id: string, input: UpdateDatabaseClusterInput):Promise<DatabaseCluster>{
            const databaseCluster = updateDatabaseClusterSchema.parse(input);
            const providerObject:ProviderChangeObject = {
                cloud_provider: databaseCluster.cloud_provider,
                host: databaseCluster.host,
                port: databaseCluster.port,
                region: databaseCluster.region
            };
            const providerChange = checkProviderChange(providerObject);
            const changes: Updateable<DatabaseClustersTable> = {
                ...(databaseCluster.max_tenants === undefined ? {} : { max_tenants: databaseCluster.max_tenants }),
                ...(databaseCluster.name === undefined ? {} : { name: databaseCluster.name }),
                ...(databaseCluster.status === undefined ? {} : { status: databaseCluster.status }),
                ...(providerChange
                  ? {
                      cloud_provider: providerObject.cloud_provider,
                      host: providerObject.host,
                      port: providerObject.port,
                      region: providerObject.region,
                    }
                  : {}),
                updated_at: new Date(),
            };

            const updated = await db
              .updateTable("database_clusters")
              .set(changes)
              .where("id", "=", id)
              .returningAll()
              .executeTakeFirst();

            if (!updated) {
              throw new DatabaseClusterNotFoundError(id);
            }

            return updated;
        },

        async delete(id: string):Promise<DatabaseCluster>{
                   const deleted = await db
                     .deleteFrom('database_clusters')
                     .where('id', '=', id)
                     .returningAll()
                     .executeTakeFirst();
                   if(!deleted) throw new DatabaseClusterNotFoundError(id);
                   return deleted;
               }
    }
}


export const checkProviderChange = (input: ProviderChangeObject):boolean =>{
    const result = providerChangeObject.safeParse(input);
    if (!result.success) return false;

    const providerData = result.data;
    return providerData.cloud_provider !== undefined
      && providerData.host !== undefined
      && providerData.port !== undefined
      && providerData.region !== undefined;
}
