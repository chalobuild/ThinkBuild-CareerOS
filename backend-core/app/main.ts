import express from "express";
import cookieParser from "cookie-parser";
import { config } from "./config/config";
import collegeDatabaseRouter from "./modules/collegeDatabase/collegeDatabase.router";
import authSsoRouter from "./modules/auth/sso/sso.router";
import studentProvisioningRouter from "./modules/auth/studentProvisioning.router";
import superAdminSignInRouter from "./modules/super-admin/sign-in/signIn.router";
import { platformDb } from "./config/database";

const app = express();
app.use(express.json());
app.use(cookieParser());

app.use("/tenants", collegeDatabaseRouter);
app.use("/auth/sso", authSsoRouter);
app.use("/students", studentProvisioningRouter);
app.use("/super-admin/sign-in", superAdminSignInRouter);

const server = app.listen(config.PORT, () => {
    console.info(`Backend listening on port ${config.PORT} (APP_ENV=${config.APP_ENV})`);
});

let isShuttingDown = false;
const shutdown = () => {
    if (isShuttingDown) return;
    isShuttingDown = true;

    server.close((error) => {
        if (error) {
            console.error("Failed to close HTTP server cleanly", error);
            process.exitCode = 1;
        }

        void platformDb.destroy().catch((dbError: unknown) => {
            console.error("Failed to close platform database connection", dbError);
            process.exitCode = 1;
        });
    });
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
