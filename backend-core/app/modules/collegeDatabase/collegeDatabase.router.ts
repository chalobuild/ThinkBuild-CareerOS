import { Router } from "express";
import { getCollegeDatabaseHandler, getProvisioningJobHandler, onboardCollegeHandler } from "./collegeDatabase.controller";

const router = Router();

router.post('/api/colleges', onboardCollegeHandler);
router.get('/api/colleges/:collegeId/databases', getCollegeDatabaseHandler);
router.get("/api/provisioning-jobs/:jobId", getProvisioningJobHandler);

export default router;