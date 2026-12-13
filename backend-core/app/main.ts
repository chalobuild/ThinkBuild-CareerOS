import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { config } from "./config/config";
import collegeDatabaseRouter from "./modules/collegeDatabase/collegeDatabase.router";
import authSsoRouter from "./modules/auth/sso/sso.router";
import studentProvisioningRouter from "./modules/auth/studentProvisioning.router";
import superAdminSignInRouter from "./modules/super-admin/sign-in/signIn.router";
import { platformDb } from "./config/database";
import authRouter from "./modules/auth/auth.router";
import superAdminRouter from "./modules/super-admin/superAdmin.router";
import invitationsRouter from "./modules/auth/invitations/invitations.router";
import mobileHomeRouter from "./modules/mobile/home/home.router";
import mobileConnectRouter from "./modules/mobile/connect/connect.router";
import mobileApplicationsRouter from "./modules/mobile/applications/applications.router";
import mobileProfileRouter from "./modules/mobile/profile/profile.router";
import mobileJobsRouter from "./modules/mobile/jobs/jobs.router";
import mobileResumeStudioRouter from "./modules/mobile/resumeStudio/resumeStudio.router";
import storageRouter from "./modules/storage/storage.router";
import aiRouter from "./modules/ai/ai.router";
import { globalErrorHandler, notFoundHandler } from "./middleware/errorHandler.middleware";

const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(cookieParser());
app.use("/auth", authRouter);
app.use("/auth/sso", authSsoRouter);
app.use("/students", studentProvisioningRouter);
app.use("/tenants", collegeDatabaseRouter);
app.use("/super-admin", superAdminRouter);
app.use("/super-admin/sign-in", superAdminSignInRouter);
app.use("/invitations", invitationsRouter);
app.use("/mobile", mobileHomeRouter);
app.use("/mobile", mobileConnectRouter);
app.use("/mobile", mobileApplicationsRouter);
app.use("/mobile", mobileProfileRouter);
app.use("/mobile", mobileJobsRouter);
app.use("/mobile", mobileResumeStudioRouter);
app.use("/storage", storageRouter);
app.use("/ai", aiRouter);


// Error Handler routers
app.use(notFoundHandler);
app.use(globalErrorHandler);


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
