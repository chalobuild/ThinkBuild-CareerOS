import express from "express";
import { config } from "./config/config";
import collegeDatabaseRouter from "./modules/collegeDatabase/collegeDatabase.router";
import { platformDb } from "./config/database";
const app = express();
app.use(express.json());

app.use('/tenants', collegeDatabaseRouter);

const server = app.listen(config.PORT, ()=>{
    console.info(`Backend listening on port ${config.PORT} (APP_ENV=${config.APP_ENV})`);
});

process.on('SIGINT', async()=>{
    server.close();
    await platformDb.destroy();
    process.exit(0);
})